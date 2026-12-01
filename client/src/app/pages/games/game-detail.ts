import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { GamesApi } from '../../api/games.api';
import { Game, LeaderboardEntry, SessionSummary } from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { Avatar } from '../../shared/avatar';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';

@Component({
  selector: 'app-game-detail',
  imports: [RouterLink, DecimalPipe, MatButtonModule, Avatar, SessionCard],
  template: `
    @if (game(); as g) {
      <div class="page">
        <a class="back" routerLink="/games">Games</a>
        <div class="page-header">
          <h1>{{ g.name }}</h1>
          <button mat-flat-button (click)="newSession(g.gameId)">Start a session</button>
        </div>
        @if (g.description) { <p class="muted desc">{{ g.description }}</p> }
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ g.minPlayers }}–{{ g.maxPlayers }}</div><div class="label">Players</div></div>
          <div class="stat"><div class="value">{{ sessions().length }}</div><div class="label">Sessions</div></div>
          <div class="stat"><div class="value">{{ leaderboard().length }}</div><div class="label">Ranked players</div></div>
        </div>

        <h2 class="section-title">Leaderboard <code>fn_GetGameLeaderboard</code></h2>
        @if (leaderboard().length) {
          <div class="list">
            @for (e of leaderboard(); track e.playerId) {
              <a class="list-row clickable" [routerLink]="['/players', e.playerId]">
                <span class="rank" [class.first]="e.rank === 1">{{ e.rank }}</span>
                <app-avatar [name]="e.nickname" [size]="28" />
                <span class="name">{{ e.nickname }}</span>
                <div class="bar-wrap"><div class="winrate-bar"><div [style.width.%]="e.winRate"></div></div></div>
                <span class="muted small won">{{ e.wins }} of {{ e.gamesPlayed }}</span>
                <strong class="pct">{{ e.winRate | number: '1.0-0' }}%</strong>
              </a>
            }
          </div>
        } @else {
          <div class="empty"><p>No finished sessions yet.</p></div>
        }

        <h2 class="section-title">Sessions
          <span class="spacer"></span>
          <a class="small" routerLink="/sessions" [queryParams]="{ gameId: g.gameId }">See all</a>
        </h2>
        <div class="grid">
          @for (s of sessions().slice(0, 6); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      </div>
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
