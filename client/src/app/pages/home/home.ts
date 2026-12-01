import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Game, Player, SessionSummary } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { InvitationsStore } from '../../core/invitations.store';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, DecimalPipe, MatButtonModule, SessionCard],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Hi, {{ auth.user()?.nickname }}</h1>
        <button mat-flat-button (click)="newSession()">New session</button>
      </div>

      @if (me(); as p) {
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.totalGames }}</div><div class="label">Games played</div></div>
          <div class="stat"><div class="value">{{ p.totalWins }}</div><div class="label">Wins</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">Win rate</div></div>
          <div class="stat">
            <div class="value">
              @if (favorite(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { – }
            </div>
            <div class="label">Most wins in</div>
          </div>
        </div>
      }

      @if (invitations.count() > 0) {
        <h2 class="section-title">Invitations <span class="count">{{ invitations.count() }}</span></h2>
        <div class="list">
          @for (inv of invitations.invitations(); track inv.sessionId) {
            <div class="list-row invite">
              <div class="grow">
                <a [routerLink]="['/sessions', inv.sessionId]"><strong>{{ inv.gameName }}</strong></a>
                <div class="muted small">{{ inv.invitedByNickname ?? 'Someone' }} invited you,
                  {{ inv.playedAt | date: 'EEE, MMM d, HH:mm' }}. {{ inv.participantCount }} of {{ inv.maxPlayers }} joined.</div>
              </div>
              <button mat-button (click)="respond(inv.sessionId, false)">Decline</button>
              <button mat-flat-button (click)="respond(inv.sessionId, true)">Join</button>
            </div>
          }
        </div>
      }

      <h2 class="section-title">Open sessions <span class="count">{{ open().length }}</span></h2>
      @if (open().length) {
        <div class="grid">
          @for (s of open(); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      } @else {
        <div class="empty">
          <p>You have no open sessions.</p>
          <button mat-stroked-button (click)="newSession()">Start a session</button>
        </div>
      }

      <h2 class="section-title">Recent results
        <span class="spacer"></span><a class="small" routerLink="/sessions">All sessions</a></h2>
      @if (recent().length) {
        <div class="grid">
          @for (s of recent(); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      } @else {
        <p class="muted">No finished games yet.</p>
      }
    </div>
  `,
  styles: `
    .invite { flex-wrap: wrap; }
    .grow { flex: 1; min-width: 200px; }
  `,
})
export class HomePage implements OnInit {
  protected auth = inject(AuthService);
  protected invitations = inject(InvitationsStore);
  private sessionsApi = inject(SessionsApi);
  private playersApi = inject(PlayersApi);
  private router = inject(Router);
  protected newSession = injectNewSession();

  me = signal<Player | null>(null);
  favorite = signal<Game | null>(null);
  mine = signal<SessionSummary[]>([]);

  open = computed(() =>
    this.mine()
      .filter((s) => s.status === 'InProgress')
      .sort((a, b) => a.playedAt.localeCompare(b.playedAt)),
  );
  recent = computed(() => this.mine().filter((s) => s.status === 'Finished').slice(0, 6));

  ngOnInit() {
    const id = this.auth.user()!.playerId;
    this.playersApi.get(id).subscribe((p) => this.me.set(p));
    this.playersApi.mostWonGame(id).subscribe((g) => this.favorite.set(g));
    this.sessionsApi.getAll({ mine: true }).subscribe((s) => this.mine.set(s));
  }

  respond(sessionId: number, accept: boolean) {
    this.invitations.respond(sessionId, accept).subscribe(() => {
      if (accept) this.router.navigate(['/sessions', sessionId]);
    });
  }
}
