import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { filter, finalize, switchMap } from 'rxjs';
import { Role, User } from '../../api/models';
import { UsersApi } from '../../api/users.api';
import { AuthService } from '../../core/auth.service';
import { Avatar } from '../../shared/avatar';
import { debounced, loader } from '../../shared/loader';
import { Pager } from '../../shared/pager';
import { Skeleton } from '../../shared/skeleton';
import { CreateUserDialog, CreateUserResult } from './create-user-dialog';

@Component({
  selector: 'app-users',
  imports: [FormsModule, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatInputModule, Avatar, Pager, Skeleton],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>Користувачі</h1>
        <button mat-flat-button (click)="create()">Новий користувач</button>
      </div>

      <div class="toolbar-row">
        <mat-form-field appearance="outline" class="search compact">
          <input matInput placeholder="Пошук користувачів" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        </mat-form-field>
        <mat-button-toggle-group [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event)" aria-label="Роль">
          <mat-button-toggle [value]="null">Усі</mat-button-toggle>
          <mat-button-toggle value="Admin">Адміни</mat-button-toggle>
          <mat-button-toggle value="User">Користувачі</mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      @if (users.value(); as r) {
        <div class="list" [class.stale]="users.loading()">
          @for (u of r.items; track u.userId) {
            <div class="list-row user-row">
              <app-avatar [name]="u.username" [size]="32" />
              <strong class="grow">{{ u.username }}</strong>
              <mat-button-toggle-group [value]="u.role" (change)="setRole(u, $event.value)"
                                       [disabled]="u.userId === auth.user()?.userId" aria-label="Роль">
                <mat-button-toggle value="User">Користувач</mat-button-toggle>
                <mat-button-toggle value="Admin">Адмін</mat-button-toggle>
              </mat-button-toggle-group>
            </div>
          } @empty {
            <div class="empty"><p>Користувачів не знайдено.</p></div>
          }
        </div>
        <app-pager [total]="r.totalCount" [pageSize]="pageSize" [(page)]="page" />
      } @else if (users.loading()) {
        <app-skeleton variant="list" [count]="6" />
      }
    </div>
  `,
  styles: `
    .user-row { flex-wrap: wrap; }
    .grow { flex: 1; min-width: 180px; }
  `,
})
export class UsersPage {
  protected auth = inject(AuthService);
  private api = inject(UsersApi);
  private dialog = inject(MatDialog);

  protected pageSize = 20;

  search = signal('');
  private term = debounced(this.search);
  roleFilter = signal<Role | null>(null);
  page = linkedSignal({ source: () => [this.term(), this.roleFilter()], computation: () => 1 });

  users = loader(
    () => ({ search: this.term().trim(), role: this.roleFilter(), page: this.page(), pageSize: this.pageSize }),
    (q) => this.api.getPage(q),
  );

  setRole(user: User, role: Role) {
    this.api.setRole(user.userId, role).pipe(finalize(() => this.users.reload())).subscribe();
  }

  create() {
    this.dialog
      .open(CreateUserDialog)
      .afterClosed()
      .pipe(
        filter((r): r is CreateUserResult => !!r),
        switchMap((r) => this.api.create(r.username, r.password, r.role)),
      )
      .subscribe(() => this.users.reload());
  }
}
