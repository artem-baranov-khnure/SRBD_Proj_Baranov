import { Signal, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, debounceTime, defer, finalize, switchMap } from 'rxjs';

export interface Loader<T> {
  value: Signal<T | undefined>;
  loading: Signal<boolean>;
  reload(): void;
}

/**
 * Re-fetches whenever the params change (previous request is cancelled) and keeps the last value
 * while loading. Must be called in an injection context.
 */
export function loader<P, T>(params: () => P, fetch: (params: P) => Observable<T>): Loader<T> {
  const value = signal<T | undefined>(undefined);
  const loading = signal(true);
  const version = signal(0);
  const request = computed(() => ({ params: params(), version: version() }));

  toObservable(request)
    .pipe(
      switchMap((r) =>
        defer(() => {
          loading.set(true);
          return fetch(r.params);
        }).pipe(finalize(() => loading.set(false))),
      ),
      takeUntilDestroyed(),
    )
    .subscribe((v) => value.set(v));

  return { value: value.asReadonly(), loading: loading.asReadonly(), reload: () => version.update((v) => v + 1) };
}

export function debounced<T>(source: Signal<T>, ms = 300): Signal<T> {
  return toSignal(toObservable(source).pipe(debounceTime(ms)), { initialValue: source() });
}
