import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import {
  CreateSessionRequest,
  EveryNthScore,
  GameWinRate,
  Invitation,
  PagedResult,
  ParticipationStatus,
  SessionDetails,
  SessionStatus,
  SessionSummary,
  SessionWinRate,
} from './models';
import { PageParams, toParams } from './params';

export type SessionSort = 'newest' | 'oldest' | 'upcoming' | 'status' | 'game' | 'players';

export interface SessionQuery extends PageParams {
  gameId?: number | null;
  status?: SessionStatus | 'Open' | null;
  playerId?: number | null;
  mine?: boolean;
  search?: string | null;
  sort?: SessionSort;
}

@Injectable({ providedIn: 'root' })
export class SessionsApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/sessions`;

  getPage(query: SessionQuery = {}) {
    return this.http.get<PagedResult<SessionSummary>>(this.url, { params: toParams(query) });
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

  setParticipationStatus(id: number, playerId: number, participationStatus: ParticipationStatus) {
    return this.http.put<SessionDetails>(`${this.url}/${id}/participants/${playerId}/status`, { participationStatus });
  }

  finish(id: number) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/finish`, {});
  }

  reopen(id: number) {
    return this.http.post<SessionDetails>(`${this.url}/${id}/reopen`, {});
  }

  recalculateWinRates(id: number) {
    return this.http.post<SessionWinRate[]>(`${this.url}/${id}/recalculate-winrates`, {});
  }

  gameWinRates(id: number) {
    return this.http.get<GameWinRate[]>(`${this.url}/${id}/game-winrates`);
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
