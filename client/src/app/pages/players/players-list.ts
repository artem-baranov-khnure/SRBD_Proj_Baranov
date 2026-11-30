import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { Player } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { confirm } from '../../shared/confirm-dialog';
import { PlayerDialog } from './player-dialog';

@Component({
  selector: 'app-players-list',
  imports: [MatTableModule, MatButtonModule, MatIconModule, DecimalPipe],
  template: `
    <div class="page-header">
      <h1>Players</h1>
      @if (auth.isAdmin()) {
        <button mat-flat-button (click)="create()"><mat-icon>add</mat-icon> New player</button>
      }
    </div>

    <table mat-table [dataSource]="players()">
      <ng-container matColumnDef="nickname">
        <th mat-header-cell *matHeaderCellDef>Nickname</th>
        <td mat-cell *matCellDef="let p">{{ p.nickname }}</td>
      </ng-container>
      <ng-container matColumnDef="totalGames">
        <th mat-header-cell *matHeaderCellDef>Games</th>
        <td mat-cell *matCellDef="let p">{{ p.totalGames }}</td>
      </ng-container>
      <ng-container matColumnDef="totalWins">
        <th mat-header-cell *matHeaderCellDef>Wins</th>
        <td mat-cell *matCellDef="let p">{{ p.totalWins }}</td>
      </ng-container>
      <ng-container matColumnDef="winRate">
        <th mat-header-cell *matHeaderCellDef>Win rate</th>
        <td mat-cell *matCellDef="let p">{{ p.winRate | number: '1.0-2' }}%</td>
      </ng-container>
      <ng-container matColumnDef="actions">
        <th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let p">
          @if (auth.isAdmin()) {
            <button mat-icon-button (click)="edit(p); $event.stopPropagation()" aria-label="Edit"><mat-icon>edit</mat-icon></button>
            <button mat-icon-button (click)="remove(p); $event.stopPropagation()" aria-label="Delete"><mat-icon>delete</mat-icon></button>
          }
        </td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let p; columns: columns" class="clickable" (click)="open(p)"></tr>
    </table>
  `,
})
export class PlayersListPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(PlayersApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  players = signal<Player[]>([]);
  columns = ['nickname', 'totalGames', 'totalWins', 'winRate', 'actions'];

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((p) => this.players.set(p));
  }

  open(p: Player) {
    this.router.navigate(['/players', p.playerId]);
  }

  create() {
    this.dialog
      .open(PlayerDialog, { data: null })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((name: string) => this.api.create(name)))
      .subscribe(() => this.load());
  }

  edit(p: Player) {
    this.dialog
      .open(PlayerDialog, { data: p.nickname })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((name: string) => this.api.update(p.playerId, name)))
      .subscribe(() => this.load());
  }

  remove(p: Player) {
    confirm(this.dialog, `Delete player "${p.nickname}"?`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(p.playerId)))
      .subscribe(() => this.load());
  }
}
