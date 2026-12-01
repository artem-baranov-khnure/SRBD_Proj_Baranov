import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { GamesApi } from '../../api/games.api';
import { Game, LeaderboardEntry, SessionSummary } from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { Avatar } from '../../shared/avatar';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';

@Component({
  selector: 'app-game-detail',
  imports: [RouterLink, DecimalPipe, MatButtonModule, MatIconModule, Avatar, SessionCard],
  template: `
    @if (game(); as g) {
      <div class="page">
        <a mat-button routerLink="/games"><mat-icon>arrow_back</mat-icon> Games</a>
        <div class="page-header">
          <h1>{{ g.name }}</h1>
          <button mat-flat-button (click)="newSession(g.gameId)"><mat-icon>play_arrow</mat-icon> Start a session</button>
        </div>
        <p class="muted">{{ g.description }}</p>
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ g.minPlayers }}–{{ g.maxPlayers }}</div><div class="label">Players</div></div>
          <div class="stat"><div class="value">{{ sessions().length }}</div><div class="label">Sessions</div></div>
          <div class="stat"><div class="value">{{ leaderboard().length }}</div><div class="label">Ranked players</div></div>
        </div>

        <h2 class="section-title"><mat-icon>emoji_events</mat-icon> Leaderboard <span class="muted small">fn_GetGameLeaderboard</span></h2>
        @if (leaderboard().length) {
          <div class="ranks">
            @for (e of leaderboard(); track e.playerId) {
              <a class="tile clickable rank-row" [routerLink]="['/players', e.playerId]">
                <span class="rank" [class]="'rank r' + e.rank">{{ e.rank }}</span>
                <app-avatar [name]="e.nickname" [size]="36" />
                <strong class="name">{{ e.nickname }}</strong>
                <div class="bar-wrap">
                  <div class="winrate-bar"><div [style.width.%]="e.winRate"></div></div>
                </div>
                <span class="pct">{{ e.winRate | number: '1.0-0' }}%</span>
                <span class="muted small">{{ e.wins }}/{{ e.gamesPlayed }} won</span>
              </a>
            }
          </div>
        } @else {
          <div class="empty"><mat-icon>leaderboard</mat-icon><p>No finished sessions yet.</p></div>
        }

        <h2 class="section-title"><mat-icon>history</mat-icon> Sessions
          <span class="spacer"></span>
          <a mat-button routerLink="/sessions" [queryParams]="{ gameId: g.gameId }">See all</a>
        </h2>
        <div class="grid">
          @for (s of sessions().slice(0, 6); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      </div>
    }
  `,
  styles: `
    .ranks { display: flex; flex-direction: column; gap: 8px; }
    .rank-row { display: flex; align-items: center; gap: 12px; padding: 10px 16px; color: inherit; }
    .rank { width: 28px; font-family: Fredoka, sans-serif; font-weight: 600; font-size: 20px; text-align: center; color: var(--mat-sys-on-surface-variant); }
    .r1 { color: var(--app-gold); } .r2 { color: var(--app-silver); } .r3 { color: var(--app-bronze); }
    .name { width: 120px; }
    .bar-wrap { flex: 1; }
    .pct { font-weight: 600; width: 48px; text-align: right; }
    .small { font-size: 12px; font-weight: 400; font-family: Inter, sans-serif; }
  `,
})
export class GameDetailPage implements OnInit {
  id = input.required<string>();

  private api = inject(GamesApi);
  private sessionsApi = inject(SessionsApi);
  protected newSession = injectNewSession();

  game = signal<Game | null>(null);
  leaderboard = signal<LeaderboardEntry[]>([]);
  sessions = signal<SessionSummary[]>([]);

  ngOnInit() {
    const id = +this.id();
    this.api.get(id).subscribe((g) => this.game.set(g));
    this.api.leaderboard(id).subscribe((l) => this.leaderboard.set(l));
    this.sessionsApi.getAll({ gameId: id }).subscribe((s) => this.sessions.set(s));
  }
}
