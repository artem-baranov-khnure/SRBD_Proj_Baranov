import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import {
  CreateSessionRequest,
  EveryNthScore,
  SessionDetails,
  SessionStatus,
  SessionSummary,
  SessionWinrate,
} from './models';

@Injectable({ providedIn: 'root' })
export class SessionsApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/sessions`;

  getAll(gameId: number | null, status: SessionStatus | null) {
    let params = new HttpParams();
    if (gameId !== null) params = params.set('gameId', gameId);
    if (status !== null) params = params.set('status', status);
    return this.http.get<SessionSummary[]>(this.url, { params });
  }

  get(id: number) {
    return this.http.get<SessionDetails>(`${this.url}/${id}`);
  }

  create(request: CreateSessionRequest) {
    return this.http.post<SessionDetails>(this.url, request);
  }

  update(id: number, playedAt: string, notes: string | null) {
    return this.http.put<SessionDetails>(`${this.url}/${id}`, { playedAt, notes });
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  addParticipant(id: number, playerId: number, score: number | null) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/participants`, { playerId, score });
  }

  setScore(id: number, playerId: number, score: number) {
    return this.http.put<SessionDetails>(`${this.url}/${id}/participants/${playerId}`, { score });
  }

  removeParticipant(id: number, playerId: number) {
    return this.http.delete<SessionDetails>(`${this.url}/${id}/participants/${playerId}`);
  }

  finish(id: number) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/finish`, {});
  }

  reopen(id: number) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/reopen`, {});
  }

  recalculateWinrates(id: number) {
    return this.http.post<SessionWinrate[]>(`${this.url}/${id}/recalculate-winrates`, {});
  }

  everyNthScore(id: number, step: number) {
    return this.http.get<EveryNthScore[]>(`${this.url}/${id}/every-nth-score`, {
      params: new HttpParams().set('step', step),
    });
  }
}
