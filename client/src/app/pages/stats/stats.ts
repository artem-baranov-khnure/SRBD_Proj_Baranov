import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { PlayerOverallStats } from '../../api/models';
import { LeaderboardQuery, StatsApi } from '../../api/stats.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { debounced, loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { Skeleton } from '../../shared/skeleton';

type SortKey = NonNullable<LeaderboardQuery['sort']>;

const PAGE_SIZE = 20;

@Component({
  selector: 'app-stats',
  imports: [FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, Avatar, Pager, Skeleton],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Рейтинг</h1>
        @if (auth.isAdmin()) {
          <button mat-stroked-button (click)="recalculate()">Перерахувати все</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <input matInput placeholder="Знайти гравця" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-button-toggle-group [ngModel]="sort()" (ngModelChange)="sort.set($event)" aria-label="Сортувати за">
          <mat-button-toggle value="winRate">% перемог</mat-button-toggle>
          <mat-button-toggle value="wins">Перемоги</mat-button-toggle>
          <mat-button-toggle value="games">Партії</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-button-toggle-group [ngModel]="minGames()" (ngModelChange)="minGames.set($event)" aria-label="Мінімум партій">
          <mat-button-toggle [value]="0">Усі</mat-button-toggle>
          <mat-button-toggle [value]="3">3+ партії</mat-button-toggle>
          <mat-button-toggle [value]="5">5+ партій</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      @if (board.value(); as r) {
        @if (podium().length) {
          <div class="podium">
            @for (p of podium(); track p.playerId) {
              <a class="tile clickable step" [class.first]="p.place === 1" [routerLink]="['/players', p.playerId]">
                <span class="place">{{ p.place }}</span>
                <app-avatar [name]="p.username" [size]="40" />
                <strong>{{ p.username }}</strong>
                <span class="metric">{{ metric(p) }}</span>
              </a>
            }
          </div>
        }

        @if (rest().length) {
          <div class="list" [class.stale]="board.loading()">
            @for (s of rest(); track s.playerId) {
              <a class="list-row clickable" [routerLink]="['/players', s.playerId]" [class.me]="s.playerId === auth.user()?.playerId">
                <span class="rank">{{ s.place }}</span>
                <app-avatar [name]="s.username" [size]="28" />
                <span class="name">{{ s.username }}</span>
                <div class="bar"><div class="winrate-bar"><div [style.width.%]="s.winRate"></div></div></div>
                <span class="muted cell" title="Перемоги / поразки">{{ s.wins }} В / {{ s.losses }} П</span>
                <span class="muted cell">ігор: {{ s.distinctGamesPlayed }}</span>
                <strong class="metric">{{ metric(s) }}</strong>
              </a>
            }
          </div>
        } @else if (!r.items.length) {
          <div class="empty"><p>Гравців не знайдено.</p></div>
        }
        <app-pager [total]="r.totalCount" [pageSize]="pageSize" [(page)]="page" />
      } @else if (board.loading()) {
        <app-skeleton variant="list" [count]="8" />
      }
    </div>
  `,
  styles: `
    .podium { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 12px; }
    .step { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; color: inherit; }
    .place { font-size: 32px; font-weight: 600; line-height: 1; color: var(--muted); }
    .step.first .place { color: var(--win); }
    .step .metric { font-size: 20px; font-weight: 600; }
    .rank { width: 24px; color: var(--muted); }
    .list-row.me { background: var(--felt-soft); }
    .name { width: 140px; font-weight: 500; }
    .bar { flex: 1; }
    .cell { font-size: 13px; width: 90px; text-align: right; }
    .list-row .metric { width: 100px; text-align: right; }
    @media (max-width: 700px) { .cell, .bar { display: none; } .name { flex: 1; } .podium { grid-template-columns: 1fr; } }
  `,
})
export class StatsPage {
  protected auth = inject(AuthService);
  private api = inject(StatsApi);
  private snackBar = inject(MatSnackBar);

  protected pageSize = PAGE_SIZE;

  search = signal('');
  private term = debounced(this.search);
  sort = signal<SortKey>('winRate');
  minGames = signal(0);
  page = linkedSignal({ source: () => [this.term(), this.sort(), this.minGames()], computation: () => 1 });

  board = loader(
    () => ({ search: this.term().trim(), sort: this.sort(), minGames: this.minGames(), page: this.page(), pageSize: PAGE_SIZE }),
    (q) => this.api.leaderboard(q),
  );

  // The first three places of an unfiltered first page are shown as a podium.
  private showPodium = computed(() => this.page() === 1 && !this.term().trim());
  podium = computed(() => (this.showPodium() ? (this.board.value()?.items ?? []).slice(0, 3) : []));
  rest = computed(() => (this.board.value()?.items ?? []).slice(this.podium().length));

  metric(s: PlayerOverallStats) {
    switch (this.sort()) {
      case 'wins':
        return `Перемог: ${s.wins}`;
      case 'games':
        return `Партій: ${s.gamesPlayed}`;
      default:
        return `${Math.round(s.winRate)}%`;
    }
  }

  recalculate() {
    this.api.recalculateAll().subscribe(() => {
      this.board.reload();
      this.snackBar.open('Статистику перераховано', 'Закрити', { duration: 3000 });
    });
  }
}
