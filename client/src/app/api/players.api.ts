import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { Game, Player, PlayerHistoryItem, WinRateResponse } from './models';

@Injectable({ providedIn: 'root' })
export class PlayersApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/players`;

  getAll() {
    return this.http.get<Player[]>(this.url);
  }

  get(id: number) {
    return this.http.get<Player>(`${this.url}/${id}`);
  }

  create(nickname: string) {
    return this.http.post<Player>(this.url, { nickname });
  }

  update(id: number, nickname: string) {
    return this.http.put<Player>(`${this.url}/${id}`, { nickname });
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  mostWonGame(id: number) {
    return this.http.get<Game | null>(`${this.url}/${id}/most-won-game`);
  }

  history(id: number) {
    return this.http.get<PlayerHistoryItem[]>(`${this.url}/${id}/history`);
  }

  winRate(id: number, gameId: number | null) {
    let params = new HttpParams();
    if (gameId !== null) params = params.set('gameId', gameId);
    return this.http.get<WinRateResponse>(`${this.url}/${id}/winrate`, { params });
  }
}
