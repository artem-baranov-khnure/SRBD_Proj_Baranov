import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api.config';
import { PagedResult, Role, User } from './models';
import { PageParams, toParams } from './params';

export interface UserQuery extends PageParams {
  search?: string;
  role?: Role | null;
}

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private http = inject(HttpClient);
  private url = `${API_URL}/users`;

  getPage(query: UserQuery = {}) {
    return this.http.get<PagedResult<User>>(this.url, { params: toParams(query) });
  }

  create(username: string, password: string, role: Role) {
    return this.http.post<User>(this.url, { username, password, role });
  }

  setRole(id: number, role: Role) {
    return this.http.put<User>(`${this.url}/${id}/role`, { role });
  }
}
