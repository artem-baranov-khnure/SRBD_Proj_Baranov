import { HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

const SHOW_DELAY_MS = 150;

/** Counts API requests in flight; the shell shows a progress bar while any are pending (fast ones never flash it). */
@Injectable({ providedIn: 'root' })
export class HttpActivity {
  private pending = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private visible = signal(false);
  readonly busy = this.visible.asReadonly();

  track() {
    if (this.pending++ === 0) this.timer = setTimeout(() => this.visible.set(true), SHOW_DELAY_MS);
    return () => {
      if (--this.pending > 0) return;
      clearTimeout(this.timer);
      this.visible.set(false);
    };
  }
}

export const activityInterceptor: HttpInterceptorFn = (req, next) => {
  const done = inject(HttpActivity).track();
  return next(req).pipe(finalize(done));
};
