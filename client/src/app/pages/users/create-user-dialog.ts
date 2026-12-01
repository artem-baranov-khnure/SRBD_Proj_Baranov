import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Role } from '../../api/models';

export interface CreateUserResult {
  username: string;
  password: string;
  role: Role;
}

@Component({
  selector: 'app-create-user-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Create user</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <p class="muted">A player profile with the same name is created too.</p>
        <mat-form-field>
          <mat-label>Username</mat-label>
          <input matInput formControlName="username" autocomplete="off" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Initial password</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="new-password" />
          <mat-hint>At least 6 characters</mat-hint>
        </mat-form-field>
        <mat-button-toggle-group formControlName="role" aria-label="Role">
          <mat-button-toggle value="User">User</mat-button-toggle>
          <mat-button-toggle value="Admin">Admin</mat-button-toggle>
        </mat-button-toggle-group>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="form.invalid" (click)="ref.close(form.getRawValue())">Create</button>
    </mat-dialog-actions>
  `,
})
export class CreateUserDialog {
  ref = inject(MatDialogRef<CreateUserDialog, CreateUserResult>);
  form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['User' as Role],
  });
}
