import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { PlayersApi } from '../../api/players.api';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { InvitationsStore } from '../../core/invitations.store';
import { loader } from '../../shared/loader';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';
import { Skeleton } from '../../shared/skeleton';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, DecimalPipe, MatButtonModule, SessionCard, Skeleton],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Hi, {{ auth.user()?.username }}</h1>
        <button mat-flat-button (click)="newSession()">New session</button>
      </div>

      @if (me.value(); as p) {
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.totalGames }}</div><div class="label">Games played</div></div>
          <div class="stat"><div class="value">{{ p.totalWins }}</div><div class="label">Wins</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">Win rate</div></div>
          <div class="stat">
            <div class="value">
              @if (favorite.value(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { – }
            </div>
            <div class="label">Most wins in</div>
          </div>
        </div>
      } @else if (me.loading()) {
        <app-skeleton variant="tiles" [count]="4" />
      }

      @if (invitations.count() > 0) {
        <h2 class="section-title">Invitations <span class="count">{{ invitations.count() }}</span></h2>
        <div class="list">
          @for (inv of invitations.invitations(); track inv.sessionId) {
            <div class="list-row invite">
              <div class="grow">
                <a [routerLink]="['/sessions', inv.sessionId]"><strong>{{ inv.gameName }}</strong></a>
                <div class="muted small">{{ inv.invitedByUsername ?? 'Someone' }} invited you,
                  {{ inv.playedAt | date: 'EEE, MMM d, HH:mm' }}. {{ inv.participantCount }} of {{ inv.maxPlayers }} joined.</div>
              </div>
              <button mat-button (click)="respond(inv.sessionId, false)">Decline</button>
              <button mat-flat-button (click)="respond(inv.sessionId, true)">Join</button>
            </div>
          }
        </div>
      }

      <h2 class="section-title">Open sessions
        @if (open.value(); as r) { <span class="count">{{ r.totalCount }}</span> }
        <span class="spacer"></span><a class="small" routerLink="/sessions">All sessions</a></h2>
      @if (open.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="open.loading()">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
        } @else {
          <div class="empty">
            <p>You have no open sessions.</p>
            <button mat-stroked-button (click)="newSession()">Start a session</button>
          </div>
        }
      } @else if (open.loading()) {
        <app-skeleton variant="cards" [count]="3" />
      }

      <h2 class="section-title">Recent results</h2>
      @if (recent.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="recent.loading()">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
        } @else {
          <p class="muted">No finished games yet.</p>
        }
      } @else if (recent.loading()) {
        <app-skeleton variant="cards" [count]="3" />
      }
    </div>
  `,
  styles: `
    .invite { flex-wrap: wrap; }
    .grow { flex: 1; min-width: 200px; }
  `,
})
export class HomePage {
  protected auth = inject(AuthService);
  protected invitations = inject(InvitationsStore);
  private sessionsApi = inject(SessionsApi);
  private playersApi = inject(PlayersApi);
  private router = inject(Router);
  protected newSession = injectNewSession();

  private playerId = () => this.auth.user()!.playerId;

  me = loader(this.playerId, (id) => this.playersApi.get(id));
  favorite = loader(this.playerId, (id) => this.playersApi.mostWonGame(id));
  open = loader(
    () => ({ mine: true, status: 'Open' as const, sort: 'oldest' as const, pageSize: 12 }),
    (q) => this.sessionsApi.getPage(q),
  );
  recent = loader(
    () => ({ mine: true, status: 'Finished' as const, sort: 'newest' as const, pageSize: 6 }),
    (q) => this.sessionsApi.getPage(q),
  );

  respond(sessionId: number, accept: boolean) {
    this.invitations.respond(sessionId, accept).subscribe(() => {
      if (accept) this.router.navigate(['/sessions', sessionId]);
    });
  }
}
