import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { PlayerOverallStats } from '../../api/models';
import { StatsApi } from '../../api/stats.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';

type SortKey = 'winRate' | 'wins' | 'games';

@Component({
  selector: 'app-stats',
  imports: [FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, Avatar],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Leaderboard</h1>
        @if (auth.isAdmin()) {
          <button mat-stroked-button (click)="recalculate()">Recalculate all stats</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-label>Find a player</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-button-toggle-group [ngModel]="sort()" (ngModelChange)="sort.set($event)" aria-label="Rank by">
          <mat-button-toggle value="winRate">Win rate</mat-button-toggle>
          <mat-button-toggle value="wins">Wins</mat-button-toggle>
          <mat-button-toggle value="games">Games</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-button-toggle-group [ngModel]="minGames()" (ngModelChange)="minGames.set($event)" aria-label="Minimum games">
          <mat-button-toggle [value]="0">All</mat-button-toggle>
          <mat-button-toggle [value]="3">3+ games</mat-button-toggle>
          <mat-button-toggle [value]="5">5+ games</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      @if (!search() && podium().length) {
        <div class="podium">
          @for (p of podium(); track p.stat.playerId) {
            <a class="tile clickable step" [class.first]="p.place === 1" [routerLink]="['/players', p.stat.playerId]">
              <span class="place">{{ p.place }}</span>
              <app-avatar [name]="p.stat.nickname" [size]="40" />
              <strong>{{ p.stat.nickname }}</strong>
              <span class="metric">{{ metric(p.stat) }}</span>
            </a>
          }
        </div>
      }

      @if (rest().length) {
        <div class="list">
          @for (s of rest(); track s.stat.playerId) {
            <a class="list-row clickable" [routerLink]="['/players', s.stat.playerId]" [class.me]="s.stat.playerId === auth.user()?.playerId">
              <span class="rank">{{ s.place }}</span>
              <app-avatar [name]="s.stat.nickname" [size]="28" />
              <span class="name">{{ s.stat.nickname }}</span>
              <div class="bar"><div class="winrate-bar"><div [style.width.%]="s.stat.winRate"></div></div></div>
              <span class="muted cell">{{ s.stat.totalWins }} W, {{ s.stat.totalLosses }} L</span>
              <span class="muted cell">{{ s.stat.distinctGamesPlayed }} games</span>
              <strong class="metric">{{ metric(s.stat) }}</strong>
            </a>
          }
        </div>
      } @else if (!podium().length || search()) {
        <div class="empty"><p>No players match.</p></div>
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
    .list-row .metric { width: 72px; text-align: right; }
    @media (max-width: 700px) { .cell, .bar { display: none; } .name { flex: 1; } .podium { grid-template-columns: 1fr; } }
  `,
})
export class StatsPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(StatsApi);
  private snackBar = inject(MatSnackBar);

  stats = signal<PlayerOverallStats[]>([]);
  search = signal('');
  sort = signal<SortKey>('winRate');
  minGames = signal(0);

  private ranked = computed(() => {
    const key = this.sort();
    const value = (s: PlayerOverallStats) => (key === 'wins' ? s.totalWins : key === 'games' ? s.totalGames : s.winRate);
    const sorted = this.stats()
      .filter((s) => s.totalGames >= this.minGames())
      .sort((a, b) => value(b) - value(a) || b.totalGames - a.totalGames);

    let place = 0;
    return sorted.map((stat, i) => {
      if (i === 0 || value(stat) !== value(sorted[i - 1])) place = i + 1;
      return { stat, place };
    });
  });

  podium = computed(() => this.ranked().slice(0, 3));
  rest = computed(() => {
    const q = this.search().toLowerCase().trim();
    return q ? this.ranked().filter((r) => r.stat.nickname.toLowerCase().includes(q)) : this.ranked().slice(3);
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.players().subscribe((s) => this.stats.set(s));
  }

  metric(s: PlayerOverallStats) {
    switch (this.sort()) {
      case 'wins':
        return `${s.totalWins} wins`;
      case 'games':
        return `${s.totalGames} games`;
      default:
        return `${Math.round(s.winRate)}%`;
    }
  }

  recalculate() {
    this.api.recalculateAll().subscribe((s) => {
      this.stats.set(s);
      this.snackBar.open('All stats recalculated (usp_RecalculateAllStats)', 'Close', { duration: 3000 });
    });
  }
}
