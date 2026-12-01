import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { GamesApi } from '../../api/games.api';
import { Game, Player, PlayerHistoryItem } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { RoleChip, SessionStatusChip } from '../../shared/chips';
import { PlayerDialog } from './player-dialog';

@Component({
  selector: 'app-player-detail',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatFormFieldModule,
    MatSelectModule,
    Avatar,
    RoleChip,
    SessionStatusChip,
  ],
  template: `
    @if (player(); as p) {
      <div class="page">
        <a class="back" routerLink="/players">Players</a>
        <section class="profile">
          <app-avatar [name]="p.nickname" [size]="56" />
          <div>
            <h1>{{ p.nickname }}</h1>
            <span class="muted small">Playing since {{ p.createdAt | date: 'MMMM y' }}</span>
          </div>
          <span class="spacer"></span>
          @if (canRename()) {
            <button mat-stroked-button (click)="rename(p)">Rename</button>
          }
        </section>

        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.totalGames }}</div><div class="label">Games played</div></div>
          <div class="stat"><div class="value">{{ p.totalWins }}</div><div class="label">Wins</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">Overall win rate</div></div>
          <div class="stat">
            <div class="value">
              @if (mostWon(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { – }
            </div>
            <div class="label">Most wins in <code>fn_GetPlayerMostWonGameId</code></div>
          </div>
        </div>

        <h2 class="section-title">Win rate by game <code>fn_GetPlayerWinRate</code></h2>
        <div class="tile">
          <mat-chip-listbox [ngModel]="selectedGame()" (ngModelChange)="selectGame($event)" aria-label="Game">
            <mat-chip-option [value]="null">All games</mat-chip-option>
            @for (g of playedGames(); track g.gameId) {
              <mat-chip-option [value]="g.gameId">{{ g.name }}</mat-chip-option>
            }
          </mat-chip-listbox>
          <div class="big-rate">
            <span class="value">{{ winRate() | number: '1.0-1' }}%</span>
            <div class="winrate-bar"><div [style.width.%]="winRate()"></div></div>
          </div>
        </div>

        <h2 class="section-title">History <span class="count">{{ filteredHistory().length }}</span></h2>
        <div class="toolbar-row">
          <mat-form-field appearance="outline" class="compact">
            <mat-label>Game</mat-label>
            <mat-select [ngModel]="historyGame()" (ngModelChange)="historyGame.set($event)">
              <mat-option [value]="null">All games</mat-option>
              @for (g of playedGames(); track g.gameId) { <mat-option [value]="g.gameId">{{ g.name }}</mat-option> }
            </mat-select>
          </mat-form-field>
          <mat-button-toggle-group [ngModel]="result()" (ngModelChange)="result.set($event)" aria-label="Result">
            <mat-button-toggle value="all">All</mat-button-toggle>
            <mat-button-toggle value="won">Won</mat-button-toggle>
            <mat-button-toggle value="lost">Lost</mat-button-toggle>
            <mat-button-toggle value="open">In progress</mat-button-toggle>
            <mat-button-toggle value="planned">Planned</mat-button-toggle>
          </mat-button-toggle-group>
        </div>
        @if (filteredHistory().length) {
          <div class="list">
            @for (h of filteredHistory(); track h.sessionId) {
              <a class="list-row clickable history-row" [routerLink]="['/sessions', h.sessionId]">
                <div class="grow">
                  <strong>{{ h.gameName }}</strong>
                  <div class="muted small">{{ h.playedAt | date: 'MMM d, y' }}, {{ h.participantCount }} players</div>
                </div>
                @if (h.isWinner) { <span class="pill trophy">Won</span> }
                <app-role-chip [status]="h.participationStatus" />
                <app-session-status [status]="h.status" />
                <span class="score">{{ h.score ?? '–' }}</span>
              </a>
            }
          </div>
        } @else {
          <div class="empty"><p>No games here yet.</p></div>
        }
      </div>
    }
  `,
  styles: `
    .profile { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 28px; }
    .profile h1 { margin: 0; font-size: 28px; }
    .big-rate { display: flex; align-items: center; gap: 16px; margin-top: 16px; }
    .big-rate .value { font-size: 32px; font-weight: 600; min-width: 100px; }
    .big-rate .winrate-bar { flex: 1; height: 6px; }
    .history-row { flex-wrap: wrap; gap: 8px 16px; }
    .grow { flex: 1; min-width: 160px; }
    .score { font-size: 20px; font-weight: 600; min-width: 48px; text-align: right; }
  `,
})
export class PlayerDetailPage implements OnInit {
  id = input.required<string>();

  protected auth = inject(AuthService);
  private api = inject(PlayersApi);
  private gamesApi = inject(GamesApi);
  private dialog = inject(MatDialog);

  player = signal<Player | null>(null);
  mostWon = signal<Game | null>(null);
  history = signal<PlayerHistoryItem[]>([]);
  games = signal<Game[]>([]);
  winRate = signal(0);
  selectedGame = signal<number | null>(null);
  historyGame = signal<number | null>(null);
  result = signal<'all' | 'won' | 'lost' | 'open' | 'planned'>('all');

  canRename = computed(() => this.auth.isAdmin() || this.auth.user()?.playerId === +this.id());

  playedGames = computed(() => {
    const ids = new Set(this.history().map((h) => h.gameId));
    return this.games().filter((g) => ids.has(g.gameId));
  });

  filteredHistory = computed(() =>
    this.history().filter((h) => {
      if (this.historyGame() !== null && h.gameId !== this.historyGame()) return false;
      switch (this.result()) {
        case 'won':
          return h.isWinner;
        case 'lost':
          return h.status === 'Finished' && !h.isWinner;
        case 'open':
          return h.status === 'InProgress';
        case 'planned':
          return h.status === 'Planned';
        default:
          return true;
      }
    }),
  );

  ngOnInit() {
    const id = +this.id();
    this.api.get(id).subscribe((p) => this.player.set(p));
    this.api.mostWonGame(id).subscribe((g) => this.mostWon.set(g));
    this.api.history(id).subscribe((h) => this.history.set(h));
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
    this.loadWinRate();
  }

  selectGame(gameId: number | null | undefined) {
    this.selectedGame.set(gameId ?? null);
    this.loadWinRate();
  }

  private loadWinRate() {
    this.api.winRate(+this.id(), this.selectedGame()).subscribe((r) => this.winRate.set(r.winRate));
  }

  rename(p: Player) {
    this.dialog
      .open(PlayerDialog, { data: p.nickname })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((name: string) => this.api.rename(p.playerId, name)))
      .subscribe((updated) => {
        this.player.set(updated);
        if (updated.playerId === this.auth.user()?.playerId) this.auth.updateNickname(updated.nickname);
      });
  }
}
