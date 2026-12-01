import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { PagedResult, PlayerOverallStats, Role, User } from './models';
import { PageParams, toParams } from './params';

export interface LeaderboardQuery extends PageParams {
  search?: string;
  sort?: 'winRate' | 'wins' | 'games';
  minGames?: number;
}

export interface UserQuery extends PageParams {
  search?: string;
  role?: Role | null;
}

@Injectable({ providedIn: 'root' })
export class StatsApi {
  private http = inject(HttpClient);

  leaderboard(query: LeaderboardQuery = {}) {
    return this.http.get<PagedResult<PlayerOverallStats>>(`${API_URL}/stats/players`, { params: toParams(query) });
  }

  recalculateAll() {
    return this.http.post<PlayerOverallStats[]>(`${API_URL}/stats/recalculate-all`, {});
  }
}

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private http = inject(HttpClient);

  getPage(query: UserQuery = {}) {
    return this.http.get<PagedResult<User>>(`${API_URL}/users`, { params: toParams(query) });
  }

  create(username: string, password: string, role: Role) {
    return this.http.post<User>(`${API_URL}/users`, { username, password, role });
  }

  setRole(id: number, role: Role) {
    return this.http.put<User>(`${API_URL}/users/${id}/role`, { role });
  }
}
