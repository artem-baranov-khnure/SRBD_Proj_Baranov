import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime, switchMap } from 'rxjs';
import { GamesApi } from '../../api/games.api';
import { Game, SessionStatus, SessionSummary } from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from './new-session';

type SortKey = 'newest' | 'oldest' | 'upcoming' | 'status' | 'game' | 'players';

const statusOrder: Record<SessionStatus, number> = { Planned: 0, InProgress: 1, Finished: 2 };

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
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Sessions</h1>
        <button mat-flat-button (click)="newSession(gameFilter() ?? undefined)">New session</button>
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-label>Search game, player or notes</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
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
        <span class="muted small">{{ sorted().length }} sessions</span>
      </div>

      @if (sorted().length) {
        <div class="grid">
          @for (s of sorted(); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      } @else {
        <div class="empty"><p>No sessions match these filters.</p></div>
      }
    </div>
  `,
})
export class SessionsListPage implements OnInit {
  gameId = input<string>();

  private api = inject(SessionsApi);
  private gamesApi = inject(GamesApi);
  protected newSession = injectNewSession();

  games = signal<Game[]>([]);
  search = signal('');
  gameFilter = signal<number | null>(null);
  status = signal<SessionStatus | null>(null);
  mine = signal(false);
  sort = signal<SortKey>('newest');

  private query = computed(() => ({
    search: this.search().trim(),
    gameId: this.gameFilter(),
    status: this.status(),
    mine: this.mine(),
  }));

  private sessions = toSignal(
    toObservable(this.query).pipe(
      debounceTime(250),
      switchMap((q) => this.api.getAll(q)),
    ),
    { initialValue: [] as SessionSummary[] },
  );

  sorted = computed(() => {
    const list = [...this.sessions()];
    switch (this.sort()) {
      case 'oldest':
        return list.sort((a, b) => a.playedAt.localeCompare(b.playedAt));
      case 'upcoming':
        return list.sort(
          (a, b) =>
            Number(b.status === 'Planned') - Number(a.status === 'Planned') ||
            (a.status === 'Planned' ? a.playedAt.localeCompare(b.playedAt) : b.playedAt.localeCompare(a.playedAt)),
        );
      case 'status':
        return list.sort(
          (a, b) => statusOrder[a.status] - statusOrder[b.status] || b.playedAt.localeCompare(a.playedAt),
        );
      case 'game':
        return list.sort((a, b) => a.gameName.localeCompare(b.gameName) || b.playedAt.localeCompare(a.playedAt));
      case 'players':
        return list.sort((a, b) => b.participantCount - a.participantCount);
      default:
        return list.sort((a, b) => b.playedAt.localeCompare(a.playedAt));
    }
  });

  ngOnInit() {
    if (this.gameId()) this.gameFilter.set(+this.gameId()!);
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
  }
}
