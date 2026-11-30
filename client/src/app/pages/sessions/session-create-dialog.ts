import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { GamesApi } from '../../api/games.api';
import { CreateSessionRequest, Game, Player } from '../../api/models';
import { PlayersApi } from '../../api/players.api';

export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

@Component({
  selector: 'app-session-create-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>New session</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <mat-form-field>
          <mat-label>Game</mat-label>
          <mat-select formControlName="gameId">
            @for (g of games(); track g.gameId) {
              <mat-option [value]="g.gameId">{{ g.name }} ({{ g.minPlayers }}–{{ g.maxPlayers }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Players</mat-label>
          <mat-select formControlName="playerIds" multiple>
            @for (p of players(); track p.playerId) {
              <mat-option [value]="p.playerId">{{ p.nickname }}</mat-option>
            }
          </mat-select>
          @if (selectedGame(); as g) {
            <mat-hint>{{ g.name }} needs {{ g.minPlayers }}–{{ g.maxPlayers }} players</mat-hint>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Played at</mat-label>
          <input matInput type="datetime-local" formControlName="playedAt" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Notes</mat-label>
          <textarea matInput formControlName="notes" maxlength="500" rows="2"></textarea>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="form.invalid" (click)="save()">Create</button>
    </mat-dialog-actions>
  `,
})
export class SessionCreateDialog implements OnInit {
  private ref = inject(MatDialogRef<SessionCreateDialog, CreateSessionRequest>);
  private gamesApi = inject(GamesApi);
  private playersApi = inject(PlayersApi);

  games = signal<Game[]>([]);
  players = signal<Player[]>([]);

  form = inject(FormBuilder).group({
    gameId: [null as number | null, Validators.required],
    playerIds: [[] as number[], Validators.required],
    playedAt: [toLocalInput(new Date()), Validators.required],
    notes: [''],
  });

  private gameId = toSignal(this.form.controls.gameId.valueChanges, { initialValue: null });
  selectedGame = computed(() => this.games().find((g) => g.gameId === this.gameId()) ?? null);

  ngOnInit() {
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
    this.playersApi.getAll().subscribe((p) => this.players.set(p));
  }

  save() {
    const v = this.form.getRawValue();
    this.ref.close({
      gameId: v.gameId!,
      playerIds: v.playerIds ?? [],
      playedAt: v.playedAt || null,
      notes: v.notes?.trim() || null,
    });
  }
}
