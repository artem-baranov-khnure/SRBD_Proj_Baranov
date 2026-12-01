import { DatePipe } from '@angular/common';
import { Component, effect, inject } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { InvitationsStore } from './core/invitations.store';
import { Avatar } from './shared/avatar';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatBadgeModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    Avatar,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected auth = inject(AuthService);
  protected invitations = inject(InvitationsStore);
  private router = inject(Router);

  protected links = [
    { path: '/', label: 'Home', icon: 'home', exact: true },
    { path: '/sessions', label: 'Sessions', icon: 'casino', exact: false },
    { path: '/games', label: 'Games', icon: 'extension', exact: false },
    { path: '/players', label: 'Players', icon: 'group', exact: false },
    { path: '/leaderboard', label: 'Leaderboard', icon: 'emoji_events', exact: false },
  ];

  constructor() {
    effect(() => {
      if (this.auth.isLoggedIn()) this.invitations.refresh();
      else this.invitations.clear();
    });
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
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
