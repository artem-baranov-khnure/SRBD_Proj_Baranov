import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { Game, PagedResult, Player, PlayerHistoryItem, WinRateResponse } from './models';
import { PageParams, toParams } from './params';

export interface PlayerQuery extends PageParams {
  search?: string;
  sort?: 'name' | 'winRate' | 'wins' | 'games';
  exclude?: number[];
}

export type HistoryResult = 'all' | 'won' | 'lost' | 'open' | 'planned';

export interface HistoryQuery extends PageParams {
  gameId?: number | null;
  result?: HistoryResult;
}

@Injectable({ providedIn: 'root' })
export class PlayersApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/players`;

  getPage(query: PlayerQuery = {}) {
    return this.http.get<PagedResult<Player>>(this.url, { params: toParams(query) });
  }

  get(id: number) {
    return this.http.get<Player>(`${this.url}/${id}`);
  }

  rename(id: number, username: string) {
    return this.http.put<Player>(`${this.url}/${id}`, { username });
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  mostWonGame(id: number) {
    return this.http.get<Game | null>(`${this.url}/${id}/most-won-game`);
  }

  history(id: number, query: HistoryQuery = {}) {
    return this.http.get<PagedResult<PlayerHistoryItem>>(`${this.url}/${id}/history`, { params: toParams(query) });
  }

  playedGames(id: number) {
    return this.http.get<Game[]>(`${this.url}/${id}/games`);
  }

  winRate(id: number, gameId: number | null) {
    let params = new HttpParams();
    if (gameId !== null) params = params.set('gameId', gameId);
    return this.http.get<WinRateResponse>(`${this.url}/${id}/winrate`, { params });
  }
}
