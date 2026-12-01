import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { GamesApi } from '../../api/games.api';
import { GameRequest, GameWithStats } from '../../api/models';
import { AuthService } from '../../core/auth.service';
import { confirm } from '../../shared/confirm-dialog';
import { injectNewSession } from '../sessions/new-session';
import { GameDialog } from './game-dialog';

type SortKey = 'name' | 'popular' | 'recent';

@Component({
  selector: 'app-games-list',
  imports: [
    FormsModule,
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatMenuModule,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Games</h1>
        @if (auth.isAdmin()) {
          <button mat-flat-button (click)="create()">Add game</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-label>Search games</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="compact">
          <mat-label>Sort by</mat-label>
          <mat-select [ngModel]="sort()" (ngModelChange)="sort.set($event)">
            <mat-option value="name">Name A–Z</mat-option>
            <mat-option value="popular">Most played</mat-option>
            <mat-option value="recent">Recently played</mat-option>
          </mat-select>
        </mat-form-field>
      </div>
      <div class="toolbar-row">
        <span class="muted small">Players</span>
        <mat-button-toggle-group [ngModel]="playerCount()" (ngModelChange)="playerCount.set($event)" aria-label="Player count">
          <mat-button-toggle [value]="null">Any</mat-button-toggle>
          @for (n of [2, 3, 4, 5, 6]; track n) {
            <mat-button-toggle [value]="n">{{ n }}{{ n === 6 ? '+' : '' }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
      </div>

      @if (visible().length) {
        <div class="grid">
          @for (g of visible(); track g.gameId) {
            <div class="tile clickable game" (click)="open(g)">
              <div class="row">
                <h3 class="tile-title">{{ g.name }}</h3>
                <span class="spacer"></span>
                @if (auth.isAdmin()) {
                  <button mat-icon-button [matMenuTriggerFor]="menu" (click)="$event.stopPropagation()" aria-label="Game actions">
                    <mat-icon>more_horiz</mat-icon>
                  </button>
                  <mat-menu #menu="matMenu">
                    <button mat-menu-item (click)="edit(g)">Edit</button>
                    <button mat-menu-item (click)="remove(g)">Delete</button>
                  </mat-menu>
                }
              </div>
              <p class="muted desc">{{ g.description || 'No description' }}</p>
              <div class="row foot">
                <span class="muted small">{{ g.minPlayers }}–{{ g.maxPlayers }} players, {{ g.sessionCount }} sessions{{ g.lastPlayedAt ? ', last ' + (g.lastPlayedAt | date: 'MMM d') : '' }}</span>
                <span class="spacer"></span>
                <button mat-button (click)="newSession(g.gameId); $event.stopPropagation()">Play</button>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="empty"><p>No games match.</p></div>
      }
    </div>
  `,
  styles: `
    .game { display: flex; flex-direction: column; gap: 6px; padding-bottom: 8px; }
    .game .row { min-height: 32px; }
    .desc { margin: 0; font-size: 14px; flex: 1; }
    .foot { margin-right: -8px; }
  `,
})
export class GamesListPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(GamesApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  protected newSession = injectNewSession();

  games = signal<GameWithStats[]>([]);
  search = signal('');
  sort = signal<SortKey>('name');
  playerCount = signal<number | null>(null);

  visible = computed(() => {
    const q = this.search().toLowerCase().trim();
    const n = this.playerCount();
    const list = this.games().filter(
      (g) =>
        (!q || g.name.toLowerCase().includes(q) || (g.description ?? '').toLowerCase().includes(q)) &&
        (n === null || (n === 6 ? g.maxPlayers >= 6 : g.minPlayers <= n && g.maxPlayers >= n)),
    );
    switch (this.sort()) {
      case 'popular':
        return list.sort((a, b) => b.sessionCount - a.sessionCount || a.name.localeCompare(b.name));
      case 'recent':
        return list.sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''));
      default:
        return list.sort((a, b) => a.name.localeCompare(b.name));
    }
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((g) => this.games.set(g));
  }

  open(g: GameWithStats) {
    this.router.navigate(['/games', g.gameId]);
  }

  create() {
    this.dialog
      .open(GameDialog, { data: null })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.create(req)))
      .subscribe(() => this.load());
  }

  edit(g: GameWithStats) {
    this.dialog
      .open(GameDialog, { data: g })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.update(g.gameId, req)))
      .subscribe(() => this.load());
  }

  remove(g: GameWithStats) {
    confirm(this.dialog, `Delete "${g.name}"? Games with sessions cannot be deleted.`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(g.gameId)))
      .subscribe(() => this.load());
  }
}
