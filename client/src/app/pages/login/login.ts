import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatTabsModule, MatIconModule],
  template: `
    <div class="wrapper">
      <section class="intro">
        <mat-icon class="logo">casino</mat-icon>
        <h1>Board Game Tracker</h1>
        <p>Plan game nights, invite friends, keep score and see who really rules the table.</p>
        <ul>
          <li><mat-icon>mail</mat-icon> Invite players to your sessions</li>
          <li><mat-icon>scoreboard</mat-icon> Track scores live</li>
          <li><mat-icon>emoji_events</mat-icon> Win rates per game and overall</li>
        </ul>
      </section>

      <section class="tile card">
        <mat-tab-group (selectedIndexChange)="registerMode.set($event === 1)" mat-stretch-tabs>
          <mat-tab label="Log in" />
          <mat-tab label="Create account" />
        </mat-tab-group>
        <form [formGroup]="form" (ngSubmit)="submit()" class="dialog-form">
          <mat-form-field>
            <mat-label>Username</mat-label>
            <input matInput formControlName="username" autocomplete="username" />
            @if (registerMode()) { <mat-hint>This is also your player name</mat-hint> }
          </mat-form-field>
          <mat-form-field>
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
    .wrapper { min-height: 100vh; display: flex; align-items: center; justify-content: center; gap: 48px;
      padding: 32px 16px; box-sizing: border-box; flex-wrap: wrap;
      background: radial-gradient(circle at 20% 20%, var(--mat-sys-primary-container), transparent 50%),
                  radial-gradient(circle at 80% 80%, var(--mat-sys-tertiary-container), transparent 50%); }
    .intro { max-width: 380px; }
    .intro h1 { font-size: 38px; margin: 8px 0; }
    .intro ul { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .intro li { display: flex; align-items: center; gap: 10px; }
    .intro li mat-icon { color: var(--mat-sys-primary); }
    .logo { font-size: 48px; width: 48px; height: 48px; color: var(--mat-sys-primary); }
    .card { width: 100%; max-width: 380px; padding: 8px 24px 24px; }
    form { margin-top: 20px; gap: 8px; }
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
