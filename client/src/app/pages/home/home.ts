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
import { Skeleton } from '../../shared/skeleton';
import { injectNewSession } from '../sessions/new-session';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, DecimalPipe, MatButtonModule, SessionCard, Skeleton],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Привіт, {{ auth.user()?.username }}</h1>
        <button mat-flat-button (click)="newSession()">Нова партія</button>
      </div>

      @if (me.value(); as p) {
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.gamesPlayed }}</div><div class="label">Зіграно партій</div></div>
          <div class="stat"><div class="value">{{ p.wins }}</div><div class="label">Перемоги</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">% перемог</div></div>
          <div class="stat">
            <div class="value">
              @if (favorite.value(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { – }
            </div>
            <div class="label">Найбільше перемог у</div>
          </div>
        </div>
      } @else if (me.loading()) {
        <app-skeleton variant="tiles" [count]="4" />
      }

      @if (invitations.count() > 0) {
        <h2 class="section-title">Запрошення <span class="count">{{ invitations.count() }}</span></h2>
        <div class="list">
          @for (inv of invitations.invitations(); track inv.sessionId) {
            <div class="list-row invite">
              <div class="grow">
                <a [routerLink]="['/sessions', inv.sessionId]"><strong>{{ inv.gameName }}</strong></a>
                <div class="muted small">{{ inv.invitedByUsername ?? 'Хтось' }} запрошує вас,
                  {{ inv.playedAt | date: 'EEE, d MMM, HH:mm' }}. Уже в грі: {{ inv.participantCount }} з {{ inv.maxPlayers }}.</div>
              </div>
              <button mat-button (click)="respond(inv.sessionId, false)">Відхилити</button>
              <button mat-flat-button (click)="respond(inv.sessionId, true)">Прийняти</button>
            </div>
          }
        </div>
      }

      <h2 class="section-title">Відкриті партії
        @if (open.value(); as r) { <span class="count">{{ r.totalCount }}</span> }
        <span class="spacer"></span><a class="small" routerLink="/sessions">Усі партії</a></h2>
      @if (open.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="open.loading()">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
        } @else {
          <div class="empty">
            <p>Відкритих партій немає.</p>
            <button mat-stroked-button (click)="newSession()">Почати партію</button>
          </div>
        }
      } @else if (open.loading()) {
        <app-skeleton variant="cards" [count]="3" />
      }

      <h2 class="section-title">Останні результати</h2>
      @if (recent.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="recent.loading()">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
        } @else {
          <p class="muted">Завершених партій ще немає.</p>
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
