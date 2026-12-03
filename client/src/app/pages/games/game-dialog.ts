import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Game, GameRequest } from '../../api/models';

@Component({
  selector: 'app-game-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Змінити гру' : 'Нова гра' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <mat-form-field>
          <mat-label>Назва</mat-label>
          <input matInput formControlName="name" maxlength="100" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Мін. гравців</mat-label>
          <input matInput type="number" formControlName="minPlayers" min="1" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Макс. гравців</mat-label>
          <input matInput type="number" formControlName="maxPlayers" min="1" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Опис</mat-label>
          <textarea matInput formControlName="description" maxlength="500" rows="3"></textarea>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Скасувати</button>
      <button mat-flat-button [disabled]="form.invalid" (click)="save()">Зберегти</button>
    </mat-dialog-actions>
  `,
})
export class GameDialog {
  data = inject<Game | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<GameDialog, GameRequest>);

  form = inject(FormBuilder).nonNullable.group({
    name: [this.data?.name ?? '', [Validators.required, Validators.maxLength(100)]],
    minPlayers: [this.data?.minPlayers ?? 2, [Validators.required, Validators.min(1), Validators.max(255)]],
    maxPlayers: [this.data?.maxPlayers ?? 4, [Validators.required, Validators.min(1), Validators.max(255)]],
    description: [this.data?.description ?? ''],
  });

  save() {
    const v = this.form.getRawValue();
    this.ref.close({ ...v, name: v.name.trim(), description: v.description.trim() || null });
  }
}
