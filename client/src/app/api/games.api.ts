import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { Game, GameRequest, GameWithStats, LeaderboardEntry, PagedResult } from './models';
import { PageParams, toParams } from './params';

export interface GameQuery extends PageParams {
  search?: string;
  players?: number | null;
  sort?: 'name' | 'popular' | 'recent';
}

@Injectable({ providedIn: 'root' })
export class GamesApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/games`;

  getPage(query: GameQuery = {}) {
    return this.http.get<PagedResult<GameWithStats>>(this.url, { params: toParams(query) });
  }

  lookup() {
    return this.http.get<Game[]>(`${this.url}/lookup`);
  }

  get(id: number) {
    return this.http.get<Game>(`${this.url}/${id}`);
  }

  create(game: GameRequest) {
    return this.http.post<Game>(this.url, game);
  }

  update(id: number, game: GameRequest) {
    return this.http.put<Game>(`${this.url}/${id}`, game);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  leaderboard(id: number) {
    return this.http.get<LeaderboardEntry[]>(`${this.url}/${id}/leaderboard`);
  }
}
