import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { PagedResult, PlayerOverallStats } from './models';
import { PageParams, toParams } from './params';

export interface LeaderboardQuery extends PageParams {
  search?: string;
  sort?: 'winRate' | 'wins' | 'games';
  minGames?: number;
}

@Injectable({ providedIn: 'root' })
export class StatsApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/stats`;

  leaderboard(query: LeaderboardQuery = {}) {
    return this.http.get<PagedResult<PlayerOverallStats>>(`${this.url}/players`, { params: toParams(query) });
  }

  recalculateAll() {
    return this.http.post<PlayerOverallStats[]>(`${this.url}/recalculate-all`, {});
  }
}
