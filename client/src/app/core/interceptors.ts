import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { EMPTY, catchError } from 'rxjs';
import { ProblemDetails } from '../api/models';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snackBar = inject(MatSnackBar);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.endsWith('/auth/login')) {
        auth.logout();
        router.navigate(['/login']);
      }
      snackBar.open(describeError(err), 'Close', { duration: 6000, panelClass: 'error-toast' });
      // Errors are fully handled here; failed requests complete without emitting.
      return EMPTY;
    }),
  );
};

function describeError(err: HttpErrorResponse): string {
  if (err.status === 0) return 'Cannot reach the API.';
  if (err.status === 403) return 'You do not have permission for this action.';
  const problem = err.error as ProblemDetails | null;
  if (problem?.errors) return Object.values(problem.errors).flat().join(' ');
  const message = problem?.detail || problem?.title || err.message;
  return problem?.sqlErrorNumber ? `${message} (SQL error ${problem.sqlErrorNumber})` : message;
}
