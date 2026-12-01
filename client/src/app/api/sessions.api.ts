import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import {
  CreateSessionRequest,
  EveryNthScore,
  GameWinrate,
  Invitation,
  ParticipationStatus,
  SessionDetails,
  SessionStatus,
  SessionSummary,
  SessionWinrate,
} from './models';

export interface SessionQuery {
  gameId?: number | null;
  status?: SessionStatus | null;
  playerId?: number | null;
  mine?: boolean;
  search?: string | null;
}

@Injectable({ providedIn: 'root' })
export class SessionsApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/sessions`;

  getAll(query: SessionQuery = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined && value !== '' && value !== false) params = params.set(key, value);
    }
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

  invite(id: number, playerId: number) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/invites`, { playerId });
  }

  respond(id: number, accept: boolean) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/respond`, { accept });
  }

  leave(id: number) {
    return this.http.post<void>(`${this.url}/${id}/leave`, {});
  }

  removeParticipant(id: number, playerId: number) {
    return this.http.delete<SessionDetails>(`${this.url}/${id}/participants/${playerId}`);
  }

  setScore(id: number, playerId: number, score: number) {
    return this.http.put<SessionDetails>(`${this.url}/${id}/participants/${playerId}/score`, { score });
  }

  setRole(id: number, playerId: number, status: ParticipationStatus) {
    return this.http.put<SessionDetails>(`${this.url}/${id}/participants/${playerId}/role`, { status });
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

  gameWinrates(id: number) {
    return this.http.get<GameWinrate[]>(`${this.url}/${id}/game-winrates`);
  }

  everyNthScore(id: number, step: number) {
    return this.http.get<EveryNthScore[]>(`${this.url}/${id}/every-nth-score`, {
      params: new HttpParams().set('step', step),
    });
  }

  invitations() {
    return this.http.get<Invitation[]>(`${API_URL}/invitations`);
  }
}
