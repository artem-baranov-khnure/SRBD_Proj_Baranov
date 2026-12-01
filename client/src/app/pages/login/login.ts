import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatTabsModule],
  template: `
    <div class="wrapper">
      <section class="card">
        <h1>Board Game Tracker</h1>
        <p class="muted">Keep score at game night and see who wins most.</p>
        <mat-tab-group (selectedIndexChange)="registerMode.set($event === 1)" mat-stretch-tabs>
          <mat-tab label="Log in" />
          <mat-tab label="Create account" />
        </mat-tab-group>
        <form [formGroup]="form" (ngSubmit)="submit()" class="dialog-form">
          <mat-form-field appearance="outline">
            <mat-label>Username</mat-label>
            <input matInput formControlName="username" autocomplete="username" />
            @if (registerMode()) { <mat-hint>This is also your player name</mat-hint> }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Password</mat-label>
            <input matInput type="password" formControlName="password"
                   [autocomplete]="registerMode() ? 'new-password' : 'current-password'" />
            @if (registerMode()) { <mat-hint>At least 6 characters</mat-hint> }
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="form.invalid || busy()">
            {{ registerMode() ? 'Create account' : 'Log in' }}
          </button>
        </form>
      </section>
    </div>
  `,
  styles: `
    .wrapper { min-height: 100vh; display: grid; place-items: center; padding: 32px 16px; box-sizing: border-box; }
    .card { width: 100%; max-width: 360px; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    p { margin: 0 0 24px; }
    form { margin-top: 24px; gap: 4px; min-width: 0; }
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
