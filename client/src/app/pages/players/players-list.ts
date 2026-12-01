import { DecimalPipe } from '@angular/common';
import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { Player } from '../../api/models';
import { PlayerQuery, PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { confirm } from '../../shared/confirm-dialog';
import { debounced, loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { Skeleton } from '../../shared/skeleton';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-players-list',
  imports: [FormsModule, DecimalPipe, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatMenuModule, Avatar, Pager, Skeleton],
  template: `
    <div class="page">
      <div class="page-header"><h1>Players</h1></div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <input matInput placeholder="Search players" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="compact">
          <mat-label>Sort by</mat-label>
          <mat-select [ngModel]="sort()" (ngModelChange)="sort.set($event)">
            <mat-option value="name">Name A–Z</mat-option>
            <mat-option value="winRate">Win rate</mat-option>
            <mat-option value="wins">Wins</mat-option>
            <mat-option value="games">Games played</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (players.value(); as r) {
        @if (r.items.length) {
          <div class="grid" [class.stale]="players.loading()">
            @for (p of r.items; track p.playerId) {
              <div class="tile clickable player" (click)="open(p)">
                <div class="row">
                  <app-avatar [name]="p.username" [size]="36" />
                  <div>
                    <h3 class="tile-title">{{ p.username }}</h3>
                    @if (p.playerId === auth.user()?.playerId) { <span class="muted small">You</span> }
                  </div>
                  <span class="spacer"></span>
                  @if (auth.isAdmin() && p.playerId !== auth.user()?.playerId) {
                    <button mat-icon-button [matMenuTriggerFor]="menu" (click)="$event.stopPropagation()" aria-label="Player actions">
                      <mat-icon>more_horiz</mat-icon>
                    </button>
                    <mat-menu #menu="matMenu">
                      <button mat-menu-item (click)="remove(p)">Delete player and account</button>
                    </mat-menu>
                  }
                </div>
                <div class="numbers">
                  <div><strong>{{ p.totalGames }}</strong><span class="muted">games</span></div>
                  <div><strong>{{ p.totalWins }}</strong><span class="muted">wins</span></div>
                  <div><strong>{{ p.winRate | number: '1.0-0' }}%</strong><span class="muted">win rate</span></div>
                </div>
              </div>
            }
          </div>
          <app-pager [total]="r.totalCount" [pageSize]="pageSize" [(page)]="page" />
        } @else {
          <div class="empty"><p>No players match.</p></div>
        }
      } @else if (players.loading()) {
        <app-skeleton variant="cards" [count]="6" />
      }
    </div>
  `,
  styles: `
    .player { display: flex; flex-direction: column; gap: 14px; }
    .player .row { min-height: 40px; }
    .numbers { display: flex; gap: 28px; }
    .numbers div { display: flex; flex-direction: column; }
    .numbers strong { font-size: 18px; font-weight: 600; }
    .numbers .muted { font-size: 12px; }
  `,
})
export class PlayersListPage {
  protected auth = inject(AuthService);
  private api = inject(PlayersApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  protected pageSize = PAGE_SIZE;

  search = signal('');
  private term = debounced(this.search);
  sort = signal<NonNullable<PlayerQuery['sort']>>('name');
  page = linkedSignal({ source: () => [this.term(), this.sort()], computation: () => 1 });

  players = loader(
    () => ({ search: this.term().trim(), sort: this.sort(), page: this.page(), pageSize: PAGE_SIZE }),
    (q) => this.api.getPage(q),
  );

  load() {
    this.players.reload();
  }

  open(p: Player) {
    this.router.navigate(['/players', p.playerId]);
  }

  remove(p: Player) {
    confirm(this.dialog, `Delete ${p.username} and their account? Players who took part in sessions cannot be deleted.`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(p.playerId)))
      .subscribe(() => this.load());
  }
}
