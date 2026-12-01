import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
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
import { PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { confirm } from '../../shared/confirm-dialog';

type SortKey = 'name' | 'winRate' | 'games' | 'wins';

@Component({
  selector: 'app-players-list',
  imports: [FormsModule, DecimalPipe, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatMenuModule, Avatar],
  template: `
    <div class="page">
      <div class="page-header"><h1>Players</h1></div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-icon matPrefix>search</mat-icon>
          <mat-label>Search players</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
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

      <div class="grid">
        @for (p of visible(); track p.playerId) {
          <div class="tile clickable player" (click)="open(p)">
            <div class="row">
              <app-avatar [name]="p.nickname" [size]="48" />
              <div>
                <h3 class="tile-title">{{ p.nickname }}</h3>
                @if (p.playerId === auth.user()?.playerId) { <span class="muted">That's you</span> }
              </div>
              <span class="spacer"></span>
              @if (auth.isAdmin() && p.playerId !== auth.user()?.playerId) {
                <button mat-icon-button [matMenuTriggerFor]="menu" (click)="$event.stopPropagation()" aria-label="Player actions">
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #menu="matMenu">
                  <button mat-menu-item (click)="remove(p)"><mat-icon>delete</mat-icon> Delete player & account</button>
                </mat-menu>
              }
            </div>
            <div class="numbers">
              <div><strong>{{ p.totalGames }}</strong><span class="muted">games</span></div>
              <div><strong>{{ p.totalWins }}</strong><span class="muted">wins</span></div>
              <div><strong>{{ p.winRate | number: '1.0-0' }}%</strong><span class="muted">win rate</span></div>
            </div>
            <div class="winrate-bar"><div [style.width.%]="p.winRate"></div></div>
          </div>
        } @empty {
          <div class="empty"><mat-icon>search_off</mat-icon><p>No players match.</p></div>
        }
      </div>
    </div>
  `,
  styles: `
    .player { display: flex; flex-direction: column; gap: 12px; }
    .numbers { display: flex; justify-content: space-between; text-align: center; }
    .numbers div { display: flex; flex-direction: column; }
    .numbers strong { font-family: Fredoka, sans-serif; font-size: 20px; }
    .numbers .muted { font-size: 12px; }
  `,
})
export class PlayersListPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(PlayersApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  players = signal<Player[]>([]);
  search = signal('');
  sort = signal<SortKey>('name');

  visible = computed(() => {
    const q = this.search().toLowerCase().trim();
    const list = this.players().filter((p) => !q || p.nickname.toLowerCase().includes(q));
    switch (this.sort()) {
      case 'winRate':
        return list.sort((a, b) => b.winRate - a.winRate || b.totalGames - a.totalGames);
      case 'wins':
        return list.sort((a, b) => b.totalWins - a.totalWins);
      case 'games':
        return list.sort((a, b) => b.totalGames - a.totalGames);
      default:
        return list.sort((a, b) => a.nickname.localeCompare(b.nickname));
    }
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((p) => this.players.set(p));
  }

  open(p: Player) {
    this.router.navigate(['/players', p.playerId]);
  }

  remove(p: Player) {
    confirm(this.dialog, `Delete ${p.nickname} and their account? Players who took part in sessions cannot be deleted.`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(p.playerId)))
      .subscribe(() => this.load());
  }
}
