import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { CreateSessionRequest } from '../../api/models';
import { SessionsApi } from '../../api/sessions.api';
import { SessionCreateDialog } from './session-create-dialog';

export function injectNewSession() {
  const dialog = inject(MatDialog);
  const api = inject(SessionsApi);
  const router = inject(Router);

  return (gameId?: number) =>
    dialog
      .open(SessionCreateDialog, { data: { gameId }, width: '520px' })
      .afterClosed()
      .pipe(filter(Boolean), switchMap((req: CreateSessionRequest) => api.create(req)))
      .subscribe((s) => router.navigate(['/sessions', s.sessionId]));
}
