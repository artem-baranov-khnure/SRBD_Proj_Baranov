import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatTabsModule],
  template: `
    <div class="wrapper">
      <mat-card class="card">
        <mat-card-header>
          <mat-card-title>Board Game Tracker</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-tab-group (selectedIndexChange)="registerMode.set($event === 1)">
            <mat-tab label="Login" />
            <mat-tab label="Register" />
          </mat-tab-group>
          <form [formGroup]="form" (ngSubmit)="submit()" class="dialog-form">
            <mat-form-field>
              <mat-label>Username</mat-label>
              <input matInput formControlName="username" autocomplete="username" />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Password</mat-label>
              <input matInput type="password" formControlName="password"
                     [autocomplete]="registerMode() ? 'new-password' : 'current-password'" />
              @if (registerMode()) {
                <mat-hint>At least 6 characters</mat-hint>
              }
            </mat-form-field>
            <button mat-flat-button type="submit" [disabled]="form.invalid || busy()">
              {{ registerMode() ? 'Create account' : 'Log in' }}
            </button>
          </form>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: `
    .wrapper { display: flex; justify-content: center; padding: 64px 16px; }
    .card { width: 100%; max-width: 400px; }
    form { margin-top: 16px; }
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  registerMode = signal(false);
  busy = signal(false);

  form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  submit() {
    const { username, password } = this.form.getRawValue();
    const request: Observable<unknown> = this.registerMode()
      ? this.auth.register(username, password)
      : this.auth.login(username, password);

    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe(() => this.router.navigate(['/']));
  }
}
