import { DatePipe } from '@angular/common';
import { Component, inject, linkedSignal, signal } from '@angular/core';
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
import { GameQuery, GamesApi } from '../../api/games.api';
import { GameRequest, GameWithStats } from '../../api/models';
import { AuthService } from '../../core/auth.service';
import { confirm } from '../../shared/confirm-dialog';
import { debounced, loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { Skeleton } from '../../shared/skeleton';
import { injectNewSession } from '../sessions/new-session';
import { GameDialog } from './game-dialog';

const PAGE_SIZE = 12;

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
    Pager,
    Skeleton,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Ігри</h1>
        @if (auth.isAdmin()) {
          <button mat-flat-button (click)="create()">Додати гру</button>
        }
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <input matInput placeholder="Пошук ігор" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="compact">
          <mat-label>Сортування</mat-label>
          <mat-select [ngModel]="sort()" (ngModelChange)="sort.set($event)">
            <mat-option value="name">Назва А–Я</mat-option>
            <mat-option value="popular">Найпопулярніші</mat-option>
            <mat-option value="recent">Нещодавні</mat-option>
          </mat-select>
        </mat-form-field>
      </div>
      <div class="toolbar-row">
        <span class="muted small">Гравців</span>
        <mat-button-toggle-group [ngModel]="playerCount()" (ngModelChange)="playerCount.set($event)" aria-label="Кількість гравців">
          <mat-button-toggle [value]="null">Будь-яка</mat-button-toggle>
          @for (n of [2, 3, 4, 5, 6]; track n) {
            <mat-button-toggle [value]="n">{{ n }}{{ n === 6 ? '+' : '' }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
      </div>

      @if (games.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="games.loading()">
            @for (g of r.items; track g.gameId) {
              <div class="tile clickable game" (click)="open(g)">
                <div class="row">
                  <h3 class="tile-title">{{ g.name }}</h3>
                  <span class="spacer"></span>
                  @if (auth.isAdmin()) {
                    <button mat-icon-button [matMenuTriggerFor]="menu" (click)="$event.stopPropagation()" aria-label="Дії з грою">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                    <mat-menu #menu="matMenu">
                      <button mat-menu-item (click)="edit(g)">Змінити</button>
                      <button mat-menu-item (click)="remove(g)">Видалити</button>
                    </mat-menu>
                  }
                </div>
                <p class="muted desc">{{ g.description || 'Без опису' }}</p>
                <div class="row foot">
                  <span class="muted small">{{ g.minPlayers }}–{{ g.maxPlayers }} гравців, партій: {{ g.sessionCount }}{{ g.lastPlayedAt ? ', остання ' + (g.lastPlayedAt | date: 'd MMM') : '' }}</span>
                  <span class="spacer"></span>
                  <button mat-button (click)="newSession(g.gameId); $event.stopPropagation()">Грати</button>
                </div>
              </div>
            }
          </div>
          <app-pager [total]="r.totalCount" [pageSize]="pageSize" [(page)]="page" />
        } @else {
          <div class="empty"><p>Ігор не знайдено.</p></div>
        }
      } @else if (games.loading()) {
        <app-skeleton variant="cards" [count]="6" />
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
export class GamesListPage {
  protected auth = inject(AuthService);
  private api = inject(GamesApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  protected newSession = injectNewSession();

  protected pageSize = PAGE_SIZE;

  search = signal('');
  private term = debounced(this.search);
  sort = signal<NonNullable<GameQuery['sort']>>('name');
  playerCount = signal<number | null>(null);
  page = linkedSignal({ source: () => [this.term(), this.sort(), this.playerCount()], computation: () => 1 });

  games = loader(
    () => ({ search: this.term().trim(), sort: this.sort(), players: this.playerCount(), page: this.page(), pageSize: PAGE_SIZE }),
    (q) => this.api.getPage(q),
  );

  open(g: GameWithStats) {
    this.router.navigate(['/games', g.gameId]);
  }

  create() {
    this.dialog
      .open(GameDialog, { data: null })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.create(req)))
      .subscribe(() => this.games.reload());
  }

  edit(g: GameWithStats) {
    this.dialog
      .open(GameDialog, { data: g })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.update(g.gameId, req)))
      .subscribe(() => this.games.reload());
  }

  remove(g: GameWithStats) {
    confirm(this.dialog, `Видалити «${g.name}»? Гру, у яку вже грали, видалити не можна.`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(g.gameId)))
      .subscribe(() => this.games.reload());
  }
}
