import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { PlayerOverallStats } from '../../api/models';
import { StatsApi } from '../../api/stats.api';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-stats',
  imports: [MatTableModule, MatButtonModule, MatIconModule, DecimalPipe],
  template: `
    <div class="page-header">
      <h1>Player stats <span class="muted">(vw_PlayerOverallStats)</span></h1>
      @if (auth.isAdmin()) {
        <button mat-stroked-button (click)="recalculate()"><mat-icon>refresh</mat-icon> Recalculate all</button>
      }
    </div>

    <table mat-table [dataSource]="stats()">
      <ng-container matColumnDef="place">
        <th mat-header-cell *matHeaderCellDef>#</th>
        <td mat-cell *matCellDef="let s; let i = index">{{ i + 1 }}</td>
      </ng-container>
      <ng-container matColumnDef="nickname">
        <th mat-header-cell *matHeaderCellDef>Player</th>
        <td mat-cell *matCellDef="let s">{{ s.nickname }}</td>
      </ng-container>
      <ng-container matColumnDef="totalGames">
        <th mat-header-cell *matHeaderCellDef>Games</th>
        <td mat-cell *matCellDef="let s">{{ s.totalGames }}</td>
      </ng-container>
      <ng-container matColumnDef="totalWins">
        <th mat-header-cell *matHeaderCellDef>Wins</th>
        <td mat-cell *matCellDef="let s">{{ s.totalWins }}</td>
      </ng-container>
      <ng-container matColumnDef="totalLosses">
        <th mat-header-cell *matHeaderCellDef>Losses</th>
        <td mat-cell *matCellDef="let s">{{ s.totalLosses }}</td>
      </ng-container>
      <ng-container matColumnDef="distinctGamesPlayed">
        <th mat-header-cell *matHeaderCellDef>Distinct games</th>
        <td mat-cell *matCellDef="let s">{{ s.distinctGamesPlayed }}</td>
      </ng-container>
      <ng-container matColumnDef="winRate">
        <th mat-header-cell *matHeaderCellDef>Win rate</th>
        <td mat-cell *matCellDef="let s">{{ s.winRate | number: '1.0-2' }}%</td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let s; columns: columns" class="clickable" (click)="open(s)"></tr>
    </table>
  `,
})
export class StatsPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(StatsApi);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  stats = signal<PlayerOverallStats[]>([]);
  columns = ['place', 'nickname', 'totalGames', 'totalWins', 'totalLosses', 'distinctGamesPlayed', 'winRate'];

  ngOnInit() {
    this.api.players().subscribe((s) => this.stats.set(s));
  }

  recalculate() {
    this.api.recalculateAll().subscribe(() => {
      this.snackBar.open('All stats recalculated', 'Close', { duration: 3000 });
      this.ngOnInit();
    });
  }

  open(s: PlayerOverallStats) {
    this.router.navigate(['/players', s.playerId]);
  }
}
