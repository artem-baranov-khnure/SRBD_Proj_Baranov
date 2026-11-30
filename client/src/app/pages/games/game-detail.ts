import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { GamesApi } from '../../api/games.api';
import { Game, LeaderboardEntry } from '../../api/models';

@Component({
  selector: 'app-game-detail',
  imports: [RouterLink, DecimalPipe, MatCardModule, MatTableModule, MatButtonModule, MatIconModule],
  template: `
    @if (game(); as g) {
      <div class="page-header">
        <a mat-icon-button routerLink="/games" aria-label="Back"><mat-icon>arrow_back</mat-icon></a>
        <h1>{{ g.name }}</h1>
        <a mat-stroked-button routerLink="/sessions" [queryParams]="{ gameId: g.gameId }">Sessions</a>
      </div>
      <p>{{ g.minPlayers }}–{{ g.maxPlayers }} players</p>
      @if (g.description) {
        <p class="muted">{{ g.description }}</p>
      }

      <h2>Leaderboard <span class="muted">(fn_GetGameLeaderboard)</span></h2>
      @if (leaderboard().length === 0) {
        <p class="muted">No finished sessions yet.</p>
      } @else {
        <table mat-table [dataSource]="leaderboard()">
          <ng-container matColumnDef="rank">
            <th mat-header-cell *matHeaderCellDef>#</th>
            <td mat-cell *matCellDef="let e">{{ e.rank }}</td>
          </ng-container>
          <ng-container matColumnDef="nickname">
            <th mat-header-cell *matHeaderCellDef>Player</th>
            <td mat-cell *matCellDef="let e">{{ e.nickname }}</td>
          </ng-container>
          <ng-container matColumnDef="gamesPlayed">
            <th mat-header-cell *matHeaderCellDef>Played</th>
            <td mat-cell *matCellDef="let e">{{ e.gamesPlayed }}</td>
          </ng-container>
          <ng-container matColumnDef="wins">
            <th mat-header-cell *matHeaderCellDef>Wins</th>
            <td mat-cell *matCellDef="let e">{{ e.wins }}</td>
          </ng-container>
          <ng-container matColumnDef="winRate">
            <th mat-header-cell *matHeaderCellDef>Win rate</th>
            <td mat-cell *matCellDef="let e">{{ e.winRate | number: '1.0-2' }}%</td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let e; columns: columns" class="clickable" (click)="openPlayer(e)"></tr>
        </table>
      }
    }
  `,
})
export class GameDetailPage implements OnInit {
  id = input.required<string>();

  private api = inject(GamesApi);
  private router = inject(Router);

  game = signal<Game | null>(null);
  leaderboard = signal<LeaderboardEntry[]>([]);
  columns = ['rank', 'nickname', 'gamesPlayed', 'wins', 'winRate'];

  ngOnInit() {
    this.api.get(+this.id()).subscribe((g) => this.game.set(g));
    this.api.leaderboard(+this.id()).subscribe((l) => this.leaderboard.set(l));
  }

  openPlayer(e: LeaderboardEntry) {
    this.router.navigate(['/players', e.playerId]);
  }
}
