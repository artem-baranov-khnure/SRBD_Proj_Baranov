import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { concatMap, filter, finalize, from, switchMap } from 'rxjs';
import {
  EveryNthScore,
  GameWinrate,
  Participant,
  SessionDetails,
  SessionWinrate,
  isActive,
} from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { InvitationsStore } from '../../core/invitations.store';
import { Avatar } from '../../shared/avatar';
import { RoleChip, SessionStatusChip } from '../../shared/chips';
import { confirm } from '../../shared/confirm-dialog';
import { Skeleton } from '../../shared/skeleton';
import { DetailsDialogData, InviteDialog, SessionDetailsDialog } from './session-dialogs';

@Component({
  selector: 'app-session-detail',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    Avatar,
    RoleChip,
    SessionStatusChip,
    Skeleton,
  ],
  templateUrl: './session-detail.html',
  styleUrl: './session-detail.scss',
})
export class SessionDetailPage implements OnInit {
  id = input.required<string>();

  protected auth = inject(AuthService);
  private api = inject(SessionsApi);
  private invitations = inject(InvitationsStore);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  session = signal<SessionDetails | null>(null);
  loading = signal(true);
  winrates = signal<GameWinrate[]>([]);
  everyNth = signal<EveryNthScore[] | null>(null);
  recalculated = signal<SessionWinrate[] | null>(null);
  drafts = signal<Record<number, number | null>>({});
  step = 2;

  meId = computed(() => this.auth.user()?.playerId);
  myRow = computed(() => this.session()?.participants.find((p) => p.playerId === this.meId()) ?? null);
  finished = computed(() => this.session()?.status === 'Finished');
  editable = computed(() => !!this.session()?.canEdit && !this.finished());

  // Participants arrive ordered and ranked by the API; here they are only grouped by status.
  active = computed(() => this.session()?.participants.filter((p) => isActive(p.status)) ?? []);
  invited = computed(() => this.session()?.participants.filter((p) => p.status === 'Invited') ?? []);
  declined = computed(() => this.session()?.participants.filter((p) => p.status === 'Declined') ?? []);
  editorCount = computed(() => this.active().filter((p) => p.status === 'Editor').length);

  winrateFor = computed(() => new Map(this.winrates().map((w) => [w.playerId, w])));

  seatsLeft = computed(() => {
    const s = this.session();
    return s ? s.maxPlayers - this.active().length - this.invited().length : 0;
  });

  checklist = computed(() => {
    const s = this.session();
    if (!s) return [];
    const missing = this.active().filter((p) => p.score === null).length;
    return [
      { ok: this.active().length >= s.minPlayers, text: `${this.active().length}/${s.minPlayers} players needed have joined` },
      { ok: missing === 0, text: missing ? `${missing} score(s) missing` : 'All scores entered' },
      { ok: this.invited().length === 0, text: this.invited().length ? `${this.invited().length} pending invite(s) will be declined` : 'No pending invites', soft: true },
    ];
  });
  canFinish = computed(() => this.checklist().every((c) => c.ok || c.soft));

  ngOnInit() {
    this.load();
  }

  private get sessionId() {
    return +this.id();
  }

  // Session and winrates are requested in parallel; after an action only the winrates are refreshed.
  load() {
    this.loading.set(true);
    this.api
      .get(this.sessionId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((s) => this.set(s, false));
    this.loadWinrates();
  }

  private set(s: SessionDetails, refreshWinrates = true) {
    this.session.set(s);
    this.drafts.set({});
    if (refreshWinrates) this.loadWinrates();
  }

  private loadWinrates() {
    this.api.gameWinrates(this.sessionId).subscribe((w) => this.winrates.set(w));
  }

  isMe(p: Participant) {
    return p.playerId === this.meId();
  }

  // Score editing
  scoreValue(p: Participant) {
    const d = this.drafts();
    return p.playerId in d ? d[p.playerId] : p.score;
  }

  draft(p: Participant, value: number | null) {
    this.drafts.update((d) => ({ ...d, [p.playerId]: value }));
  }

  bump(p: Participant, delta: number) {
    this.saveScore(p, (this.scoreValue(p) ?? 0) + delta);
  }

  saveScore(p: Participant, value: number | null = this.scoreValue(p)) {
    if (value === null || value === undefined || Number.isNaN(value) || value === p.score) return;
    this.api.setScore(this.sessionId, p.playerId, value).subscribe((s) => this.set(s));
  }

  // Invitations & membership
  respond(accept: boolean) {
    this.invitations.respond(this.sessionId, accept).subscribe((s) => this.set(s));
  }

  leave() {
    confirm(this.dialog, 'Leave this session?')
      .pipe(filter(Boolean), switchMap(() => this.api.leave(this.sessionId)))
      .subscribe(() => this.router.navigate(['/']));
  }

  openInvite() {
    const exclude = [...this.active(), ...this.invited()].map((p) => p.playerId);
    this.dialog
      .open(InviteDialog, { data: { exclude, seatsLeft: this.seatsLeft() }, width: '480px' })
      .afterClosed()
      .pipe(
        filter((ids): ids is number[] => !!ids?.length),
        switchMap((ids) => from(ids).pipe(concatMap((id) => this.api.invite(this.sessionId, id)))),
      )
      .subscribe({ complete: () => this.load() });
  }

  reinvite(p: Participant) {
    this.api.invite(this.sessionId, p.playerId).subscribe((s) => this.set(s));
  }

  remove(p: Participant) {
    const verb = p.status === 'Invited' ? 'Cancel the invitation for' : 'Remove';
    confirm(this.dialog, `${verb} ${p.username}?`)
      .pipe(filter(Boolean), switchMap(() => this.api.removeParticipant(this.sessionId, p.playerId)))
      .subscribe((s) => this.set(s));
  }

  toggleEditor(p: Participant) {
    const role = p.status === 'Editor' ? 'Participant' : 'Editor';
    this.api.setRole(this.sessionId, p.playerId, role).subscribe((s) => this.set(s));
  }

  // Session lifecycle
  editDetails() {
    const s = this.session()!;
    this.dialog
      .open(SessionDetailsDialog, { data: { playedAt: s.playedAt, notes: s.notes } satisfies DetailsDialogData })
      .afterClosed()
      .pipe(
        filter((r): r is DetailsDialogData => !!r),
        switchMap((r) => this.api.update(this.sessionId, r.playedAt, r.notes)),
      )
      .subscribe((s) => this.set(s));
  }

  finish() {
    const pending = this.invited().length;
    const message = pending
      ? `Finish the game? ${pending} pending invite(s) will be declined and winrates recalculated.`
      : 'Finish the game? Winners are decided by the highest score and winrates are recalculated.';
    confirm(this.dialog, message)
      .pipe(filter(Boolean), switchMap(() => this.api.finish(this.sessionId)))
      .subscribe((s) => this.set(s));
  }

  reopen() {
    this.everyNth.set(null);
    this.api.reopen(this.sessionId).subscribe((s) => this.set(s));
  }

  deleteSession() {
    confirm(this.dialog, 'Delete this session for everyone? Stats will be recalculated.')
      .pipe(filter(Boolean), switchMap(() => this.api.delete(this.sessionId)))
      .subscribe(() => this.router.navigate(['/sessions']));
  }

  // Database tools
  recalculate() {
    this.api.recalculateWinrates(this.sessionId).subscribe((w) => {
      this.recalculated.set(w);
      this.loadWinrates();
    });
  }

  runEveryNth() {
    this.api.everyNthScore(this.sessionId, this.step).subscribe((r) => this.everyNth.set(r));
  }
}
