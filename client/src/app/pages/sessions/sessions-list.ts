import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { GamesApi } from '../../api/games.api';
import { CreateSessionRequest, Game, SessionStatus, SessionSummary } from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { SessionCreateDialog } from './session-create-dialog';

@Component({
  selector: 'app-sessions-list',
  imports: [FormsModule, DatePipe, MatTableModule, MatButtonModule, MatIconModule, MatSelectModule, MatFormFieldModule],
  template: `
    <div class="page-header">
      <h1>Sessions</h1>
      @if (auth.isAdmin()) {
        <button mat-flat-button (click)="create()"><mat-icon>add</mat-icon> New session</button>
      }
    </div>

    <div class="filters">
      <mat-form-field>
        <mat-label>Game</mat-label>
        <mat-select [(ngModel)]="gameFilter" (selectionChange)="load()">
          <mat-option [value]="null">All</mat-option>
          @for (g of games(); track g.gameId) {
            <mat-option [value]="g.gameId">{{ g.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Status</mat-label>
        <mat-select [(ngModel)]="statusFilter" (selectionChange)="load()">
          <mat-option [value]="null">All</mat-option>
          <mat-option value="InProgress">In progress</mat-option>
          <mat-option value="Finished">Finished</mat-option>
        </mat-select>
      </mat-form-field>
    </div>

    <table mat-table [dataSource]="sessions()">
      <ng-container matColumnDef="sessionId">
        <th mat-header-cell *matHeaderCellDef>#</th>
        <td mat-cell *matCellDef="let s">{{ s.sessionId }}</td>
      </ng-container>
      <ng-container matColumnDef="playedAt">
        <th mat-header-cell *matHeaderCellDef>Played</th>
        <td mat-cell *matCellDef="let s">{{ s.playedAt | date: 'medium' }}</td>
      </ng-container>
      <ng-container matColumnDef="gameName">
        <th mat-header-cell *matHeaderCellDef>Game</th>
        <td mat-cell *matCellDef="let s">{{ s.gameName }}</td>
      </ng-container>
      <ng-container matColumnDef="status">
        <th mat-header-cell *matHeaderCellDef>Status</th>
        <td mat-cell *matCellDef="let s"><span [class]="'status-' + s.status">{{ s.status }}</span></td>
      </ng-container>
      <ng-container matColumnDef="participantCount">
        <th mat-header-cell *matHeaderCellDef>Players</th>
        <td mat-cell *matCellDef="let s">{{ s.participantCount }}</td>
      </ng-container>
      <ng-container matColumnDef="topScore">
        <th mat-header-cell *matHeaderCellDef>Top score</th>
        <td mat-cell *matCellDef="let s">{{ s.topScore ?? '—' }}</td>
      </ng-container>
      <ng-container matColumnDef="winners">
        <th mat-header-cell *matHeaderCellDef>Winners</th>
        <td mat-cell *matCellDef="let s">{{ s.winners ?? '—' }}</td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let s; columns: columns" class="clickable" (click)="open(s.sessionId)"></tr>
    </table>
  `,
})
export class SessionsListPage implements OnInit {
  gameId = input<string>();

  protected auth = inject(AuthService);
  private api = inject(SessionsApi);
  private gamesApi = inject(GamesApi);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  sessions = signal<SessionSummary[]>([]);
  games = signal<Game[]>([]);
  gameFilter: number | null = null;
  statusFilter: SessionStatus | null = null;
  columns = ['sessionId', 'playedAt', 'gameName', 'status', 'participantCount', 'topScore', 'winners'];

  ngOnInit() {
    this.gameFilter = this.gameId() ? +this.gameId()! : null;
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
    this.load();
  }

  load() {
    this.api.getAll(this.gameFilter, this.statusFilter).subscribe((s) => this.sessions.set(s));
  }

  open(id: number) {
    this.router.navigate(['/sessions', id]);
  }

  create() {
    this.dialog
      .open(SessionCreateDialog, { width: '480px' })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: CreateSessionRequest) => this.api.create(req)))
      .subscribe((s) => this.open(s.sessionId));
  }
}
