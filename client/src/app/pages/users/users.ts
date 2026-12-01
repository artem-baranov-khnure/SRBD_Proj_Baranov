import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { filter, finalize, switchMap } from 'rxjs';
import { Role, User } from '../../api/models';
import { UsersApi } from '../../api/stats.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { CreateUserDialog, CreateUserResult } from './create-user-dialog';

@Component({
  selector: 'app-users',
  imports: [FormsModule, DatePipe, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatIconModule, Avatar],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Users</h1>
        <button mat-flat-button (click)="create()"><mat-icon>person_add</mat-icon> Create user</button>
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <mat-icon matPrefix>search</mat-icon>
          <mat-label>Search users</mat-label>
          <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-button-toggle-group [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event)" aria-label="Role">
          <mat-button-toggle [value]="null">All</mat-button-toggle>
          <mat-button-toggle value="Admin">Admins</mat-button-toggle>
          <mat-button-toggle value="User">Users</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      <div class="list">
        @for (u of visible(); track u.userId) {
          <div class="tile user-row">
            <app-avatar [name]="u.nickname" [size]="40" />
            <div class="grow">
              <strong>{{ u.username }}</strong>
              <div class="muted small">player “{{ u.nickname }}” · joined {{ u.createdAt | date: 'mediumDate' }}</div>
            </div>
            <mat-button-toggle-group [value]="u.role" (change)="setRole(u, $event.value)"
                                     [disabled]="u.userId === auth.user()?.userId" aria-label="Role">
              <mat-button-toggle value="User">User</mat-button-toggle>
              <mat-button-toggle value="Admin">Admin</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .list { display: flex; flex-direction: column; gap: 8px; }
    .user-row { display: flex; align-items: center; gap: 12px; padding: 10px 16px; flex-wrap: wrap; }
    .grow { flex: 1; }
    .small { font-size: 12px; }
  `,
})
export class UsersPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(UsersApi);
  private dialog = inject(MatDialog);

  users = signal<User[]>([]);
  search = signal('');
  roleFilter = signal<Role | null>(null);

  visible = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.users().filter(
      (u) => (!q || u.username.toLowerCase().includes(q) || u.nickname.toLowerCase().includes(q)) &&
        (this.roleFilter() === null || u.role === this.roleFilter()),
    );
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((u) => this.users.set(u));
  }

  setRole(user: User, role: Role) {
    this.api.setRole(user.userId, role).pipe(finalize(() => this.load())).subscribe();
  }

  create() {
    this.dialog
      .open(CreateUserDialog)
      .afterClosed()
      .pipe(
        filter((r): r is CreateUserResult => !!r),
        switchMap((r) => this.api.create(r.username, r.password, r.role)),
      )
      .subscribe(() => this.load());
  }
}
