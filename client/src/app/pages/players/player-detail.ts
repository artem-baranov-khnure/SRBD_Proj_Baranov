import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { GamesApi } from '../../api/games.api';
import { Game, Player, PlayerHistoryItem } from '../../api/models';
import { PlayersApi } from '../../api/players.api';

@Component({
  selector: 'app-player-detail',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatTableModule,
    MatSelectModule,
    MatFormFieldModule,
    MatButtonModule,
    MatIconModule,
  ],
  template: `
    @if (player(); as p) {
      <div class="page-header">
        <a mat-icon-button routerLink="/players" aria-label="Back"><mat-icon>arrow_back</mat-icon></a>
        <h1>{{ p.nickname }}</h1>
      </div>

      <div class="cards">
        <mat-card>
          <mat-card-header><mat-card-title>Overall</mat-card-title></mat-card-header>
          <mat-card-content>
            <p>Games: {{ p.totalGames }} · Wins: {{ p.totalWins }} · Win rate: {{ p.winRate | number: '1.0-2' }}%</p>
            <p class="muted">Joined {{ p.createdAt | date: 'mediumDate' }}</p>
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header>
            <mat-card-title>Most won game</mat-card-title>
            <mat-card-subtitle>fn_GetPlayerMostWonGameId</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            @if (mostWon(); as g) {
              <p><a [routerLink]="['/games', g.gameId]">{{ g.name }}</a></p>
            } @else {
              <p class="muted">No wins yet</p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-header>
            <mat-card-title>Win rate by game</mat-card-title>
            <mat-card-subtitle>fn_GetPlayerWinRate</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <mat-form-field class="full-width">
              <mat-label>Game</mat-label>
              <mat-select [(ngModel)]="selectedGame" (selectionChange)="loadWinRate()">
                <mat-option [value]="null">All games</mat-option>
                @for (g of games(); track g.gameId) {
                  <mat-option [value]="g.gameId">{{ g.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <p>Win rate: <strong>{{ winRate() | number: '1.0-2' }}%</strong></p>
          </mat-card-content>
        </mat-card>
      </div>

      <h2>History <span class="muted">(fn_GetPlayerHistory)</span></h2>
      <table mat-table [dataSource]="history()">
        <ng-container matColumnDef="playedAt">
          <th mat-header-cell *matHeaderCellDef>Played</th>
          <td mat-cell *matCellDef="let h">{{ h.playedAt | date: 'medium' }}</td>
        </ng-container>
        <ng-container matColumnDef="gameName">
          <th mat-header-cell *matHeaderCellDef>Game</th>
          <td mat-cell *matCellDef="let h">{{ h.gameName }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let h"><span [class]="'status-' + h.status">{{ h.status }}</span></td>
        </ng-container>
        <ng-container matColumnDef="participantCount">
          <th mat-header-cell *matHeaderCellDef>Players</th>
          <td mat-cell *matCellDef="let h">{{ h.participantCount }}</td>
        </ng-container>
        <ng-container matColumnDef="score">
          <th mat-header-cell *matHeaderCellDef>Score</th>
          <td mat-cell *matCellDef="let h">{{ h.score ?? '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="isWinner">
          <th mat-header-cell *matHeaderCellDef>Won</th>
          <td mat-cell *matCellDef="let h">
            @if (h.isWinner) { <mat-icon>emoji_events</mat-icon> }
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let h; columns: columns" class="clickable" (click)="openSession(h)"></tr>
      </table>
    }
  `,
})
export class PlayerDetailPage implements OnInit {
  id = input.required<string>();

  private api = inject(PlayersApi);
  private gamesApi = inject(GamesApi);
  private router = inject(Router);

  player = signal<Player | null>(null);
  mostWon = signal<Game | null>(null);
  history = signal<PlayerHistoryItem[]>([]);
  games = signal<Game[]>([]);
  winRate = signal(0);
  selectedGame: number | null = null;
  columns = ['playedAt', 'gameName', 'status', 'participantCount', 'score', 'isWinner'];

  ngOnInit() {
    const id = +this.id();
    this.api.get(id).subscribe((p) => this.player.set(p));
    this.api.mostWonGame(id).subscribe((g) => this.mostWon.set(g));
    this.api.history(id).subscribe((h) => this.history.set(h));
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
    this.loadWinRate();
  }

  loadWinRate() {
    this.api.winRate(+this.id(), this.selectedGame).subscribe((r) => this.winRate.set(r.winRate));
  }

  openSession(h: PlayerHistoryItem) {
    this.router.navigate(['/sessions', h.sessionId]);
  }
}
