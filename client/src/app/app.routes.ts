import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'sessions', pathMatch: 'full' },
      { path: 'sessions', loadComponent: () => import('./pages/sessions/sessions-list').then((m) => m.SessionsListPage) },
      { path: 'sessions/:id', loadComponent: () => import('./pages/sessions/session-detail').then((m) => m.SessionDetailPage) },
      { path: 'players', loadComponent: () => import('./pages/players/players-list').then((m) => m.PlayersListPage) },
      { path: 'players/:id', loadComponent: () => import('./pages/players/player-detail').then((m) => m.PlayerDetailPage) },
      { path: 'games', loadComponent: () => import('./pages/games/games-list').then((m) => m.GamesListPage) },
      { path: 'games/:id', loadComponent: () => import('./pages/games/game-detail').then((m) => m.GameDetailPage) },
      { path: 'stats', loadComponent: () => import('./pages/stats/stats').then((m) => m.StatsPage) },
      { path: 'users', canActivate: [adminGuard], loadComponent: () => import('./pages/users/users').then((m) => m.UsersPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
