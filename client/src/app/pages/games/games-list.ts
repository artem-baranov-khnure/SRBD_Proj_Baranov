import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { GamesApi } from '../../api/games.api';
import { Game, GameRequest } from '../../api/models';
import { AuthService } from '../../core/auth.service';
import { confirm } from '../../shared/confirm-dialog';
import { GameDialog } from './game-dialog';

@Component({
  selector: 'app-games-list',
  imports: [MatTableModule, MatButtonModule, MatIconModule],
  template: `
    <div class="page-header">
      <h1>Games</h1>
      @if (auth.isAdmin()) {
        <button mat-flat-button (click)="create()"><mat-icon>add</mat-icon> New game</button>
      }
    </div>

    <table mat-table [dataSource]="games()">
      <ng-container matColumnDef="name">
        <th mat-header-cell *matHeaderCellDef>Name</th>
        <td mat-cell *matCellDef="let g">{{ g.name }}</td>
      </ng-container>
      <ng-container matColumnDef="players">
        <th mat-header-cell *matHeaderCellDef>Players</th>
        <td mat-cell *matCellDef="let g">{{ g.minPlayers }}–{{ g.maxPlayers }}</td>
      </ng-container>
      <ng-container matColumnDef="description">
        <th mat-header-cell *matHeaderCellDef>Description</th>
        <td mat-cell *matCellDef="let g" class="muted">{{ g.description }}</td>
      </ng-container>
      <ng-container matColumnDef="actions">
        <th mat-header-cell *matHeaderCellDef></th>
        <td mat-cell *matCellDef="let g">
          @if (auth.isAdmin()) {
            <button mat-icon-button (click)="edit(g); $event.stopPropagation()" aria-label="Edit"><mat-icon>edit</mat-icon></button>
            <button mat-icon-button (click)="remove(g); $event.stopPropagation()" aria-label="Delete"><mat-icon>delete</mat-icon></button>
          }
        </td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let g; columns: columns" class="clickable" (click)="open(g)"></tr>
    </table>
  `,
})
export class GamesListPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(GamesApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  games = signal<Game[]>([]);
  columns = ['name', 'players', 'description', 'actions'];

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((g) => this.games.set(g));
  }

  open(g: Game) {
    this.router.navigate(['/games', g.gameId]);
  }

  create() {
    this.dialog
      .open(GameDialog, { data: null })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.create(req)))
      .subscribe(() => this.load());
  }

  edit(g: Game) {
    this.dialog
      .open(GameDialog, { data: g })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: GameRequest) => this.api.update(g.gameId, req)))
      .subscribe(() => this.load());
  }

  remove(g: Game) {
    confirm(this.dialog, `Delete game "${g.name}"?`)
      .pipe(filter(Boolean), switchMap(() => this.api.delete(g.gameId)))
      .subscribe(() => this.load());
  }
}
