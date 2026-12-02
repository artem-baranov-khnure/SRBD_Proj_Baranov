import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { GamesApi } from '../../api/games.api';
import { Game, SessionStatus } from '../../api/models';
import { SessionSort, SessionsApi } from '../../api/sessions.api';
import { debounced, loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { SessionCard } from '../../shared/session-card';
import { Skeleton } from '../../shared/skeleton';
import { injectNewSession } from './new-session';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-sessions-list',
  imports: [
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    SessionCard,
    Pager,
    Skeleton,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Sessions</h1>
        <button mat-flat-button (click)="newSession(gameFilter() ?? undefined)">New session</button>
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <input matInput placeholder="Search game, player or notes" [ngModel]="search()" (ngModelChange)="search.set($event)" />
          @if (search()) {
            <button matSuffix mat-icon-button (click)="search.set('')" aria-label="Clear"><mat-icon>close</mat-icon></button>
          }
        </mat-form-field>
        <mat-form-field appearance="outline" class="compact">
          <mat-label>Game</mat-label>
          <mat-select [ngModel]="gameFilter()" (ngModelChange)="gameFilter.set($event)">
            <mat-option [value]="null">All games</mat-option>
            @for (g of games(); track g.gameId) { <mat-option [value]="g.gameId">{{ g.name }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" class="compact">
          <mat-label>Sort by</mat-label>
          <mat-select [ngModel]="sort()" (ngModelChange)="sort.set($event)">
            <mat-option value="newest">Newest first</mat-option>
            <mat-option value="oldest">Oldest first</mat-option>
            <mat-option value="upcoming">Upcoming first</mat-option>
            <mat-option value="status">Status</mat-option>
            <mat-option value="game">Game A–Z</mat-option>
            <mat-option value="players">Most players</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <div class="toolbar-row">
        <mat-button-toggle-group [ngModel]="mine()" (ngModelChange)="mine.set($event)" aria-label="Scope">
          <mat-button-toggle [value]="false">Everyone's</mat-button-toggle>
          <mat-button-toggle [value]="true">Mine</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-button-toggle-group [ngModel]="status()" (ngModelChange)="status.set($event)" aria-label="Status">
          <mat-button-toggle [value]="null">All</mat-button-toggle>
          <mat-button-toggle value="Planned">Planned</mat-button-toggle>
          <mat-button-toggle value="InProgress">In progress</mat-button-toggle>
          <mat-button-toggle value="Finished">Finished</mat-button-toggle>
        </mat-button-toggle-group>
        <span class="spacer"></span>
        @if (sessions.value(); as r) { <span class="muted small">{{ r.totalCount }} sessions</span> }
      </div>

      @if (sessions.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="sessions.loading()">
            @for (s of r.items; track s.sessionId) { <app-session-card [session]="s" /> }
          </div>
          <app-pager [total]="r.totalCount" [pageSize]="pageSize" [(page)]="page" />
        } @else {
          <div class="empty"><p>No sessions match these filters.</p></div>
        }
      } @else if (sessions.loading()) {
        <app-skeleton variant="cards" [count]="6" />
      }
    </div>
  `,
})
export class SessionsListPage {
  gameId = input<string>();

  private api = inject(SessionsApi);
  private gamesApi = inject(GamesApi);
  protected newSession = injectNewSession();
  protected pageSize = PAGE_SIZE;

  games = signal<Game[]>([]);
  search = signal('');
  private term = debounced(this.search);
  gameFilter = linkedSignal<number | null>(() => (this.gameId() ? +this.gameId()! : null));
  status = signal<SessionStatus | null>(null);
  mine = signal(false);
  sort = signal<SessionSort>('newest');
  page = linkedSignal({
    source: () => [this.term(), this.gameFilter(), this.status(), this.mine(), this.sort()],
    computation: () => 1,
  });

  sessions = loader(
    () => ({
      search: this.term().trim(),
      gameId: this.gameFilter(),
      status: this.status(),
      mine: this.mine(),
      sort: this.sort(),
      page: this.page(),
      pageSize: PAGE_SIZE,
    }),
    (q) => this.api.getPage(q),
  );

  constructor() {
    this.gamesApi.lookup().subscribe((g) => this.games.set(g));
  }
}

