import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected auth = inject(AuthService);
  private router = inject(Router);

  protected links = [
    { path: '/sessions', label: 'Sessions', icon: 'casino' },
    { path: '/players', label: 'Players', icon: 'group' },
    { path: '/games', label: 'Games', icon: 'extension' },
    { path: '/stats', label: 'Stats', icon: 'leaderboard' },
  ];

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
