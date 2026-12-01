import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { PlayerOverallStats, Role, User } from './models';

@Injectable({ providedIn: 'root' })
export class StatsApi {
  private http = inject(HttpClient);

  players() {
    return this.http.get<PlayerOverallStats[]>(`${API_URL}/stats/players`);
  }

  recalculateAll() {
    return this.http.post<PlayerOverallStats[]>(`${API_URL}/stats/recalculate-all`, {});
  }
}

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private http = inject(HttpClient);

  getAll() {
    return this.http.get<User[]>(`${API_URL}/users`);
  }

  create(username: string, password: string, role: Role) {
    return this.http.post<User>(`${API_URL}/users`, { username, password, role });
  }

  setRole(id: number, role: Role) {
    return this.http.put<User>(`${API_URL}/users/${id}/role`, { role });
  }
}
