import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { GamesApi } from '../../api/games.api';
import { CreateSessionRequest, Game, Player } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { AuthService } from '../../core/auth.service';
import { PlayerPicker } from '../../shared/player-picker';

export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

@Component({
  selector: 'app-session-create-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, PlayerPicker],
  template: `
    <h2 mat-dialog-title>New game session</h2>
    <mat-dialog-content class="dialog-form">
      <mat-form-field>
        <mat-label>What are you playing?</mat-label>
        <mat-select [ngModel]="gameId()" (ngModelChange)="gameId.set($event)">
          @for (g of games(); track g.gameId) {
            <mat-option [value]="g.gameId">{{ g.name }} · {{ g.minPlayers }}–{{ g.maxPlayers }} players</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field>
        <mat-label>When</mat-label>
        <input matInput type="datetime-local" [(ngModel)]="playedAt" />
      </mat-form-field>

      <app-player-picker [players]="players()" [exclude]="me()" [max]="maxInvites()" [(selected)]="invites" />

      @if (game(); as g) {
        <p class="muted hint">
          <mat-icon inline>info</mat-icon>
          You join as the editor. {{ g.name }} needs {{ g.minPlayers }}–{{ g.maxPlayers }} players;
          invited players must accept before the session can be finished.
        </p>
      }

      <mat-form-field>
        <mat-label>Notes (optional)</mat-label>
        <textarea matInput [(ngModel)]="notes" maxlength="500" rows="2"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="!gameId() || !playedAt" (click)="save()">
        <mat-icon>add</mat-icon> Create{{ invites().length ? ' & invite ' + invites().length : '' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `.hint { font-size: 13px; margin: 0 0 16px; }`,
})
export class SessionCreateDialog implements OnInit {
  private ref = inject(MatDialogRef<SessionCreateDialog, CreateSessionRequest>);
  private data = inject<{ gameId?: number } | null>(MAT_DIALOG_DATA, { optional: true });
  private gamesApi = inject(GamesApi);
  private playersApi = inject(PlayersApi);
  private auth = inject(AuthService);

  games = signal<Game[]>([]);
  players = signal<Player[]>([]);
  gameId = signal<number | null>(this.data?.gameId ?? null);
  invites = signal<number[]>([]);
  playedAt = toLocalInput(new Date());
  notes = '';

  me = computed(() => [this.auth.user()?.playerId ?? 0]);
  game = computed(() => this.games().find((g) => g.gameId === this.gameId()) ?? null);
  maxInvites = computed(() => (this.game() ? this.game()!.maxPlayers - 1 : null));

  ngOnInit() {
    this.gamesApi.getAll().subscribe((g) => this.games.set(g));
    this.playersApi.getAll().subscribe((p) => this.players.set(p));
  }

  save() {
    this.ref.close({
      gameId: this.gameId()!,
      invitePlayerIds: this.invites(),
      playedAt: this.playedAt || null,
      notes: this.notes.trim() || null,
    });
  }
}
