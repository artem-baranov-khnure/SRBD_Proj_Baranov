import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Role, User } from '../../api/models';
import { UsersApi } from '../../api/stats.api';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-users',
  imports: [MatTableModule, MatSelectModule, DatePipe],
  template: `
    <div class="page-header"><h1>Users</h1></div>

    <table mat-table [dataSource]="users()">
      <ng-container matColumnDef="username">
        <th mat-header-cell *matHeaderCellDef>Username</th>
        <td mat-cell *matCellDef="let u">{{ u.username }}</td>
      </ng-container>
      <ng-container matColumnDef="createdAt">
        <th mat-header-cell *matHeaderCellDef>Created</th>
        <td mat-cell *matCellDef="let u">{{ u.createdAt | date: 'medium' }}</td>
      </ng-container>
      <ng-container matColumnDef="role">
        <th mat-header-cell *matHeaderCellDef>Role</th>
        <td mat-cell *matCellDef="let u">
          <mat-select [value]="u.role" (selectionChange)="setRole(u, $event.value)"
                      [disabled]="u.userId === auth.user()?.userId" style="width: 120px" aria-label="Role">
            <mat-option value="User">User</mat-option>
            <mat-option value="Admin">Admin</mat-option>
          </mat-select>
        </td>
      </ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let u; columns: columns"></tr>
    </table>
  `,
})
export class UsersPage implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(UsersApi);

  users = signal<User[]>([]);
  columns = ['username', 'createdAt', 'role'];

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getAll().subscribe((u) => this.users.set(u));
  }

  setRole(user: User, role: Role) {
    this.api.setRole(user.userId, role).pipe(finalize(() => this.load())).subscribe();
  }
}
