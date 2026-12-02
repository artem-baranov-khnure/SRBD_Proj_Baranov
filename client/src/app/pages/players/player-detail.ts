import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { filter, map, switchMap } from 'rxjs';
import { Player } from '../../api/models';
import { HistoryResult, PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { RoleChip, SessionStatusChip } from '../../shared/chips';
import { loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { Skeleton } from '../../shared/skeleton';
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
    Pager,
    Skeleton,
  ],
  template: `
    @if (player.value(); as p) {
      <div class="page">
        <a class="back" routerLink="/players">Players</a>
        <section class="profile">
          <app-avatar [name]="p.username" [size]="56" />
          <div>
            <h1>{{ p.username }}</h1>
            <span class="muted small">Playing since {{ p.createdAt | date: 'MMMM y' }}</span>
          </div>
          <span class="spacer"></span>
          @if (canRename()) {
            <button mat-stroked-button (click)="rename(p)">Rename</button>
          }
        </section>

        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.gamesPlayed }}</div><div class="label">Games played</div></div>
          <div class="stat"><div class="value">{{ p.wins }}</div><div class="label">Wins</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">Overall win rate</div></div>
          <div class="stat">
            <div class="value">
              @if (mostWon.value(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { – }
            </div>
            <div class="label">Most wins in</div>
          </div>
        </div>

        <h2 class="section-title">Win rate by game</h2>
        <div class="tile">
          <mat-chip-listbox [ngModel]="selectedGame()" (ngModelChange)="selectGame($event)" aria-label="Game">
            <mat-chip-option [value]="null">All games</mat-chip-option>
            @for (g of playedGames.value(); track g.gameId) {
              <mat-chip-option [value]="g.gameId">{{ g.name }}</mat-chip-option>
            }
          </mat-chip-listbox>
          <div class="big-rate">
            <span class="value">{{ winRate.value() ?? 0 | number: '1.0-1' }}%</span>
            <div class="winrate-bar"><div [style.width.%]="winRate.value() ?? 0"></div></div>
          </div>
        </div>

        <h2 class="section-title">History
          @if (history.value(); as r) { <span class="count">{{ r.totalCount }}</span> }</h2>
        <div class="toolbar-row">
          <mat-form-field appearance="outline" class="compact">
            <mat-label>Game</mat-label>
            <mat-select [ngModel]="historyGame()" (ngModelChange)="historyGame.set($event)">
              <mat-option [value]="null">All games</mat-option>
              @for (g of playedGames.value(); track g.gameId) { <mat-option [value]="g.gameId">{{ g.name }}</mat-option> }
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
        @if (history.value(); as r) {
          @if (r.items.length) {
            <div class="list" [class.stale]="history.loading()">
              @for (h of r.items; track h.sessionId) {
                <a class="list-row clickable history-row" [routerLink]="['/sessions', h.sessionId]">
                  <div class="grow">
                    <strong>{{ h.gameName }}</strong>
                    <div class="muted small">{{ h.playedAt | date: 'MMM d, y' }}, {{ h.participantCount }} players</div>
                  </div>
                  @if (h.isWinner) { <span class="pill trophy">Won</span> }
                  <app-role-chip [status]="h.participationStatus" />
                  <app-session-status [status]="h.sessionStatus" />
                  <span class="score">{{ h.score ?? '–' }}</span>
                </a>
              }
            </div>
            <app-pager [total]="r.totalCount" [pageSize]="historyPageSize" [(page)]="historyPage" />
          } @else {
            <div class="empty"><p>No games here yet.</p></div>
          }
        } @else if (history.loading()) {
          <app-skeleton variant="list" [count]="5" />
        }
      </div>
    } @else if (player.loading()) {
      <div class="page"><app-skeleton variant="header" /><app-skeleton variant="tiles" [count]="4" /></div>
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
export class PlayerDetailPage {
  id = input.required<string>();

  protected auth = inject(AuthService);
  private api = inject(PlayersApi);
  private dialog = inject(MatDialog);

  protected historyPageSize = 10;
  private playerId = () => +this.id();

  selectedGame = linkedSignal<number, number | null>({ source: this.playerId, computation: () => null });
  historyGame = linkedSignal<number, number | null>({ source: this.playerId, computation: () => null });
  result = linkedSignal<number, HistoryResult>({ source: this.playerId, computation: () => 'all' });
  historyPage = linkedSignal({
    source: () => [this.playerId(), this.historyGame(), this.result()],
    computation: () => 1,
  });

  player = loader(this.playerId, (id) => this.api.get(id));
  mostWon = loader(this.playerId, (id) => this.api.mostWonGame(id));
  playedGames = loader(this.playerId, (id) => this.api.playedGames(id));
  winRate = loader(
    () => ({ id: this.playerId(), gameId: this.selectedGame() }),
    (q) => this.api.winRate(q.id, q.gameId).pipe(map((r) => r.winRate)),
  );
  history = loader(
    () => ({ id: this.playerId(), gameId: this.historyGame(), result: this.result(), page: this.historyPage(), pageSize: this.historyPageSize }),
    ({ id, ...q }) => this.api.history(id, q),
  );

  canRename = computed(() => this.auth.isAdmin() || this.auth.user()?.playerId === this.playerId());

  selectGame(gameId: number | null | undefined) {
    this.selectedGame.set(gameId ?? null);
  }

  rename(p: Player) {
    this.dialog
      .open(PlayerDialog, { data: p.username })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((name: string) => this.api.rename(p.playerId, name)))
      .subscribe((updated) => {
        this.player.reload();
        if (updated.playerId === this.auth.user()?.playerId) this.auth.updateUsername(updated.username);
      });
  }
}
