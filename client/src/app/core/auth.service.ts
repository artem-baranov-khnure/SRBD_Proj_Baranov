import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { API_URL } from '../api/api.config';
import { AuthResponse } from '../api/models';

const STORAGE_KEY = 'bgt_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private session = signal<AuthResponse | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'Admin');

  login(username: string, password: string) {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/login`, { username, password })
      .pipe(tap((r) => this.store(r)));
  }

  register(username: string, password: string) {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/register`, { username, password })
      .pipe(tap((r) => this.store(r)));
  }

  updateUsername(username: string) {
    const current = this.session();
    if (current) this.store({ ...current, user: { ...current.user, username } });
  }

  logout() {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  private store(response: AuthResponse) {
    this.session.set(response);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(response));
    } catch {}
  }

  private restore(): AuthResponse | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthResponse;
      return new Date(parsed.expiresAt) > new Date() ? parsed : null;
    } catch {
      return null;
    }
  }
}
