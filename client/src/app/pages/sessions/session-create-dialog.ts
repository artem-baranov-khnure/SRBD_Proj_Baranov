import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { GamesApi } from '../../api/games.api';
import { CreateSessionRequest, Game } from '../../api/models';
import { AuthService } from '../../core/auth.service';
import { fromLocalInput, toLocalInput } from '../../shared/dates';
import { PlayerPicker } from '../../shared/player-picker';

@Component({
  selector: 'app-session-create-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, PlayerPicker],
  template: `
    <h2 mat-dialog-title>Нова партія</h2>
    <mat-dialog-content class="dialog-form">
      <mat-form-field>
        <mat-label>Яка гра?</mat-label>
        <mat-select [ngModel]="gameId()" (ngModelChange)="gameId.set($event)">
          @for (g of games(); track g.gameId) {
            <mat-option [value]="g.gameId">{{ g.name }} · {{ g.minPlayers }}–{{ g.maxPlayers }} гравців</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field>
        <mat-label>Коли</mat-label>
        <input matInput type="datetime-local" [(ngModel)]="playedAt" />
      </mat-form-field>

      <app-player-picker [exclude]="me()" [max]="maxInvites()" [(selected)]="invites" />

      @if (game(); as g) {
        <p class="muted hint">
          Ви будете редактором. Для «{{ g.name }}» треба {{ g.minPlayers }}–{{ g.maxPlayers }} гравців.
          Запрошені мають прийняти запрошення, щоб партію можна було завершити.
        </p>
      }

      <mat-form-field>
        <mat-label>Нотатки (необов’язково)</mat-label>
        <textarea matInput [(ngModel)]="notes" maxlength="500" rows="2"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Скасувати</button>
      <button mat-flat-button [disabled]="!gameId() || !playedAt" (click)="save()">
        Створити{{ invites().length ? ' і запросити ' + invites().length : '' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `.hint { font-size: 13px; margin: 0; }`,
})
export class SessionCreateDialog implements OnInit {
  private ref = inject(MatDialogRef<SessionCreateDialog, CreateSessionRequest>);
  private data = inject<{ gameId?: number } | null>(MAT_DIALOG_DATA, { optional: true });
  private gamesApi = inject(GamesApi);
  private auth = inject(AuthService);

  games = signal<Game[]>([]);
  gameId = signal<number | null>(this.data?.gameId ?? null);
  invites = signal<number[]>([]);
  playedAt = toLocalInput(new Date());
  notes = '';

  me = computed(() => [this.auth.user()?.playerId ?? 0]);
  game = computed(() => this.games().find((g) => g.gameId === this.gameId()) ?? null);
  maxInvites = computed(() => (this.game() ? this.game()!.maxPlayers - 1 : null));

  ngOnInit() {
    this.gamesApi.lookup().subscribe((g) => this.games.set(g));
  }

  save() {
    this.ref.close({
      gameId: this.gameId()!,
      invitePlayerIds: this.invites(),
      playedAt: this.playedAt ? fromLocalInput(this.playedAt) : null,
      notes: this.notes.trim() || null,
    });
  }
}
