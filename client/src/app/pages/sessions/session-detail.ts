import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { EveryNthScore, Participant, Player, SessionDetails, SessionWinrate } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { confirm } from '../../shared/confirm-dialog';
import { toLocalInput } from './session-create-dialog';

@Component({
  selector: 'app-session-detail',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './session-detail.html',
  styles: `
    .score-input { width: 100px; }
    .inline-form { display: flex; gap: 12px; flex-wrap: wrap; align-items: baseline; }
    h2 { margin-top: 24px; }
  `,
})
export class SessionDetailPage implements OnInit {
  id = input.required<string>();

  protected auth = inject(AuthService);
  private api = inject(SessionsApi);
  private playersApi = inject(PlayersApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  session = signal<SessionDetails | null>(null);
  players = signal<Player[]>([]);
  everyNth = signal<EveryNthScore[] | null>(null);
  winrates = signal<SessionWinrate[] | null>(null);

  editable = computed(() => this.auth.isAdmin() && this.session()?.status === 'InProgress');
  availablePlayers = computed(() => {
    const taken = new Set(this.session()?.participants.map((p) => p.playerId));
    return this.players().filter((p) => !taken.has(p.playerId));
  });

  playedAt = '';
  notes = '';
  newPlayerId: number | null = null;
  newScore: number | null = null;
  step = 2;

  participantColumns = ['nickname', 'score', 'isWinner', 'actions'];
  nthColumns = ['position', 'nickname', 'score', 'isWinner'];
  winrateColumns = ['nickname', 'gamesPlayed', 'wins', 'winRate', 'overallWinRate'];

  ngOnInit() {
    this.api.get(this.sessionId).subscribe((s) => this.setSession(s));
    if (this.auth.isAdmin()) this.playersApi.getAll().subscribe((p) => this.players.set(p));
  }

  private get sessionId() {
    return +this.id();
  }

  private setSession(s: SessionDetails) {
    this.session.set(s);
    this.playedAt = toLocalInput(new Date(s.playedAt));
    this.notes = s.notes ?? '';
  }

  saveInfo() {
    this.api.update(this.sessionId, this.playedAt, this.notes.trim() || null).subscribe((s) => this.setSession(s));
  }

  saveScore(p: Participant, value: string) {
    if (value === '') return;
    this.api.setScore(this.sessionId, p.playerId, +value).subscribe((s) => this.setSession(s));
  }

  removeParticipant(p: Participant) {
    this.api.removeParticipant(this.sessionId, p.playerId).subscribe((s) => this.setSession(s));
  }

  addParticipant() {
    if (this.newPlayerId === null) return;
    this.api.addParticipant(this.sessionId, this.newPlayerId, this.newScore).subscribe((s) => {
      this.newPlayerId = null;
      this.newScore = null;
      this.setSession(s);
    });
  }

  finish() {
    this.api.finish(this.sessionId).subscribe((s) => this.setSession(s));
  }

  reopen() {
    this.everyNth.set(null);
    this.api.reopen(this.sessionId).subscribe((s) => this.setSession(s));
  }

  recalculate() {
    this.api.recalculateWinrates(this.sessionId).subscribe((w) => this.winrates.set(w));
  }

  runEveryNth() {
    this.api.everyNthScore(this.sessionId, this.step).subscribe((r) => this.everyNth.set(r));
  }

  deleteSession() {
    confirm(this.dialog, `Delete session #${this.sessionId}? Stats will be recalculated.`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(this.sessionId)))
      .subscribe(() => this.router.navigate(['/sessions']));
  }
}
