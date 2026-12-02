import { DatePipe } from '@angular/common';
import { Component, effect, inject } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, skip } from 'rxjs';
import { AuthService } from './core/auth.service';
import { HttpActivity } from './core/http-activity';
import { InvitationsStore } from './core/invitations.store';
import { Avatar } from './shared/avatar';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    MatIconModule,
    MatButtonModule,
    MatBadgeModule,
    MatMenuModule,
    MatProgressBarModule,
    Avatar,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected auth = inject(AuthService);
  protected invitations = inject(InvitationsStore);
  protected activity = inject(HttpActivity);
  private router = inject(Router);

  protected links = [
    { path: '/', label: 'Home', exact: true },
    { path: '/sessions', label: 'Sessions', exact: false },
    { path: '/games', label: 'Games', exact: false },
    { path: '/players', label: 'Players', exact: false },
    { path: '/leaderboard', label: 'Leaderboard', exact: false },
  ];

  constructor() {
    effect(() => {
      if (this.auth.isLoggedIn()) this.invitations.refresh();
      else this.invitations.clear();
    });
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), skip(1))
      .subscribe(() => this.auth.isLoggedIn() && this.invitations.refresh());
  }

  respond(sessionId: number, accept: boolean) {
    this.invitations.respond(sessionId, accept).subscribe(() => {
      if (accept) this.router.navigate(['/sessions', sessionId]);
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
