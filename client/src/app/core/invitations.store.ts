import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { Invitation, SessionDetails } from '../api/models';
import { SessionsApi } from '../api/sessions.api';

@Injectable({ providedIn: 'root' })
export class InvitationsStore {
  private api = inject(SessionsApi);

  readonly invitations = signal<Invitation[]>([]);
  readonly count = computed(() => this.invitations().length);
  readonly loading = signal(false);

  refresh() {
    this.loading.set(true);
    this.api
      .invitations()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((i) => this.invitations.set(i));
  }

  respond(sessionId: number, accept: boolean): Observable<SessionDetails> {
    return this.api.respond(sessionId, accept).pipe(
      tap(() => this.invitations.update((list) => list.filter((i) => i.sessionId !== sessionId))),
    );
  }

  clear() {
    this.invitations.set([]);
  }
}
