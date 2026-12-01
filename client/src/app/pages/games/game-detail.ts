import { DecimalPipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { GamesApi } from '../../api/games.api';
import { SessionsApi } from '../../api/sessions.api';
import { Avatar } from '../../shared/avatar';
import { loader } from '../../shared/loader';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';
import { Skeleton } from '../../shared/skeleton';

@Component({
  selector: 'app-game-detail',
  imports: [RouterLink, DecimalPipe, MatButtonModule, Avatar, SessionCard, Skeleton],
  template: `
    @if (game.value(); as g) {
      <div class="page">
        <a class="back" routerLink="/games">Games</a>
        <div class="page-header">
          <h1>{{ g.name }}</h1>
          <button mat-flat-button (click)="newSession(g.gameId)">Start a session</button>
        </div>
        @if (g.description) { <p class="muted desc">{{ g.description }}</p> }
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ g.minPlayers }}–{{ g.maxPlayers }}</div><div class="label">Players</div></div>
          <div class="stat"><div class="value">{{ sessions.value()?.totalCount ?? '–' }}</div><div class="label">Sessions</div></div>
          <div class="stat"><div class="value">{{ leaderboard.value()?.length ?? '–' }}</div><div class="label">Ranked players</div></div>
        </div>

        <h2 class="section-title">Leaderboard</h2>
        @if (leaderboard.value()?.length) {
          <div class="list">
            @for (e of leaderboard.value(); track e.playerId) {
              <a class="list-row clickable" [routerLink]="['/players', e.playerId]">
                <span class="rank" [class.first]="e.place === 1">{{ e.place }}</span>
                <app-avatar [name]="e.username" [size]="28" />
                <span class="name">{{ e.username }}</span>
                <div class="bar-wrap"><div class="winrate-bar"><div [style.width.%]="e.winRate"></div></div></div>
                <span class="muted small won">{{ e.wins }} of {{ e.gamesPlayed }}</span>
                <strong class="pct">{{ e.winRate | number: '1.0-0' }}%</strong>
              </a>
            }
          </div>
        } @else if (leaderboard.value()) {
          <div class="empty"><p>No finished sessions yet.</p></div>
        } @else if (leaderboard.loading()) {
          <app-skeleton variant="list" [count]="3" />
        }

        <h2 class="section-title">Sessions
          <span class="spacer"></span>
          <a class="small" routerLink="/sessions" [queryParams]="{ gameId: g.gameId }">See all</a>
        </h2>
        @if (sessions.value(); as r) {
          <div class="grid">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
        } @else if (sessions.loading()) {
          <app-skeleton variant="cards" [count]="3" />
        }
      </div>
    } @else if (game.loading()) {
      <div class="page"><app-skeleton variant="header" /><app-skeleton variant="tiles" [count]="3" /></div>
    }
  `,
  styles: `
    .desc { max-width: 65ch; margin: -12px 0 24px; }
    .rank { width: 20px; color: var(--muted); }
    .rank.first { color: var(--win); font-weight: 600; }
    .name { width: 140px; font-weight: 500; }
    .bar-wrap { flex: 1; }
    .won { width: 64px; text-align: right; }
    .pct { width: 44px; text-align: right; }
    @media (max-width: 600px) { .won, .bar-wrap { display: none; } .name { flex: 1; } }
  `,
})
export class GameDetailPage {
  id = input.required<string>();

  private api = inject(GamesApi);
  private sessionsApi = inject(SessionsApi);
  protected newSession = injectNewSession();

  private gameId = () => +this.id();

  game = loader(this.gameId, (id) => this.api.get(id));
  leaderboard = loader(this.gameId, (id) => this.api.leaderboard(id));
  sessions = loader(this.gameId, (id) => this.sessionsApi.getPage({ gameId: id, pageSize: 6 }));
}
