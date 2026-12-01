import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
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
  imports: [FormsModule, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatIconModule, Avatar],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Leaderboard</h1>
        @if (auth.isAdmin()) {
          <button mat-stroked-button (click)="recalculate()"><mat-icon>refresh</mat-icon> Recalculate all stats</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-icon matPrefix>search</mat-icon>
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
            <a class="step" [class]="'step step-' + p.place" [routerLink]="['/players', p.stat.playerId]">
              <app-avatar [name]="p.stat.nickname" [size]="p.place === 1 ? 64 : 52" />
              <strong>{{ p.stat.nickname }}</strong>
              <span class="metric">{{ metric(p.stat) }}</span>
              <div class="block">{{ p.place }}</div>
            </a>
          }
        </div>
      }

      <div class="list">
        @for (s of rest(); track s.stat.playerId) {
          <a class="tile clickable rank-row" [routerLink]="['/players', s.stat.playerId]" [class.me]="s.stat.playerId === auth.user()?.playerId">
            <span class="rank">{{ s.place }}</span>
            <app-avatar [name]="s.stat.nickname" [size]="36" />
            <strong class="name">{{ s.stat.nickname }}</strong>
            <div class="bar"><div class="winrate-bar"><div [style.width.%]="s.stat.winRate"></div></div></div>
            <span class="muted cell">{{ s.stat.totalWins }}W · {{ s.stat.totalLosses }}L</span>
            <span class="muted cell">{{ s.stat.distinctGamesPlayed }} games</span>
            <span class="metric">{{ metric(s.stat) }}</span>
          </a>
        } @empty {
          @if (!podium().length || search()) { <div class="empty"><p>No players match.</p></div> }
        }
      </div>
    </div>
  `,
  styles: `
    .podium { display: flex; justify-content: center; align-items: flex-end; gap: 12px; margin: 8px 0 24px; }
    .step { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 140px; color: inherit; }
    .step .block { width: 100%; border-radius: 12px 12px 0 0; display: grid; place-items: center;
      font-family: Fredoka, sans-serif; font-size: 28px; font-weight: 600; color: #fff; }
    .step-1 { order: 2; } .step-1 .block { height: 120px; background: var(--app-gold); }
    .step-2 { order: 1; } .step-2 .block { height: 90px; background: var(--app-silver); }
    .step-3 { order: 3; } .step-3 .block { height: 70px; background: var(--app-bronze); }
    .metric { font-family: Fredoka, sans-serif; font-weight: 600; font-size: 18px; }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .rank-row { display: flex; align-items: center; gap: 12px; padding: 10px 16px; color: inherit; }
    .rank-row.me { box-shadow: inset 4px 0 0 var(--mat-sys-primary); }
    .rank { width: 28px; text-align: center; font-family: Fredoka, sans-serif; font-weight: 600; color: var(--mat-sys-on-surface-variant); }
    .name { width: 120px; }
    .bar { flex: 1; }
    .cell { font-size: 13px; width: 90px; text-align: right; }
    .rank-row .metric { width: 64px; text-align: right; }
    @media (max-width: 700px) { .cell { display: none; } }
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
