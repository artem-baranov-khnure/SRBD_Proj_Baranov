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
          <button mat-flat-button (click)="create()"><mat-icon>add</mat-icon> Add game</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-icon matPrefix>search</mat-icon>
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
        <span class="muted">Players:</span>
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
                <div class="game-icon" [style.background]="hue(g.name)"><mat-icon>extension</mat-icon></div>
                <h3 class="tile-title">{{ g.name }}</h3>
                <span class="spacer"></span>
                @if (auth.isAdmin()) {
                  <button mat-icon-button [matMenuTriggerFor]="menu" (click)="$event.stopPropagation()" aria-label="Game actions">
                    <mat-icon>more_vert</mat-icon>
                  </button>
                  <mat-menu #menu="matMenu">
                    <button mat-menu-item (click)="edit(g)"><mat-icon>edit</mat-icon> Edit</button>
                    <button mat-menu-item (click)="remove(g)"><mat-icon>delete</mat-icon> Delete</button>
                  </mat-menu>
                }
              </div>
              <p class="muted desc">{{ g.description || 'No description' }}</p>
              <div class="row meta muted">
                <mat-icon>group</mat-icon>{{ g.minPlayers }}–{{ g.maxPlayers }}
                <mat-icon>casino</mat-icon>{{ g.sessionCount }} sessions
                @if (g.lastPlayedAt) { <mat-icon>schedule</mat-icon>{{ g.lastPlayedAt | date: 'MMM d' }} }
              </div>
              <button mat-stroked-button class="play" (click)="newSession(g.gameId); $event.stopPropagation()">
                <mat-icon>play_arrow</mat-icon> Play
              </button>
            </div>
          }
        </div>
      } @else {
        <div class="empty"><mat-icon>search_off</mat-icon><p>No games match.</p></div>
      }
    </div>
  `,
  styles: `
    .game { display: flex; flex-direction: column; gap: 8px; }
    .game-icon { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: #fff; flex: none; }
    .desc { margin: 0; min-height: 40px; font-size: 14px; }
    .meta { font-size: 13px; gap: 4px; flex-wrap: wrap; }
    .meta mat-icon { font-size: 16px; width: 16px; height: 16px; margin-left: 6px; }
    .meta mat-icon:first-child { margin-left: 0; }
    .play { align-self: flex-start; }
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

  hue(name: string) {
    let h = 0;
    for (const ch of name) h = (h * 17 + ch.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${h} 70% 55%), hsl(${(h + 40) % 360} 70% 45%))`;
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
