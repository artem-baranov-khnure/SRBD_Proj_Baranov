import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Player } from '../../api/models';
import { PlayerPicker } from '../../shared/player-picker';
import { toLocalInput } from './session-create-dialog';

export interface InviteDialogData {
  players: Player[];
  exclude: number[];
  seatsLeft: number;
}

@Component({
  selector: 'app-invite-dialog',
  imports: [MatDialogModule, MatButtonModule, PlayerPicker],
  template: `
    <h2 mat-dialog-title>Invite players</h2>
    <mat-dialog-content class="dialog-form">
      <p class="muted">{{ data.seatsLeft }} seat(s) left. Invited players see the invitation on their home page.</p>
      <app-player-picker [players]="data.players" [exclude]="data.exclude" [max]="data.seatsLeft" [(selected)]="selected" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="!selected().length" [mat-dialog-close]="selected()">Send invites</button>
    </mat-dialog-actions>
  `,
})
export class InviteDialog {
  data = inject<InviteDialogData>(MAT_DIALOG_DATA);
  selected = signal<number[]>([]);
}

export interface DetailsDialogData {
  playedAt: string;
  notes: string | null;
}

@Component({
  selector: 'app-session-details-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Edit details</h2>
    <mat-dialog-content class="dialog-form">
      <mat-form-field>
        <mat-label>When</mat-label>
        <input matInput type="datetime-local" [(ngModel)]="playedAt" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Notes</mat-label>
        <textarea matInput [(ngModel)]="notes" maxlength="500" rows="3"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="!playedAt" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class SessionDetailsDialog {
  private data = inject<DetailsDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<SessionDetailsDialog, DetailsDialogData>);

  playedAt = toLocalInput(new Date(this.data.playedAt));
  notes = this.data.notes ?? '';

  save() {
    this.ref.close({ playedAt: this.playedAt, notes: this.notes.trim() || null });
  }
}
