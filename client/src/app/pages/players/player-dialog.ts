import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-player-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Edit player' : 'New player' }}</h2>
    <mat-dialog-content class="dialog-form">
      <mat-form-field>
        <mat-label>Nickname</mat-label>
        <input matInput [formControl]="nickname" maxlength="50" cdkFocusInitial />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="nickname.invalid" [mat-dialog-close]="nickname.value.trim()">Save</button>
    </mat-dialog-actions>
  `,
})
export class PlayerDialog {
  data = inject<string | null>(MAT_DIALOG_DATA);
  nickname = new FormControl(this.data ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] });
}
