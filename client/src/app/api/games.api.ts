import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { Game, GameRequest, GameWithStats, LeaderboardEntry } from './models';

@Injectable({ providedIn: 'root' })
export class GamesApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/games`;

  getAll() {
    return this.http.get<GameWithStats[]>(this.url);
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
