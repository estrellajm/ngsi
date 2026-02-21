import { computed, inject, Signal } from '@angular/core';
import { stateMetaMap } from '../metadata';
import { SignalStore } from '../store/signal-store.service';
import { AnyConstructor, SelectorFactory } from '../types';

/**
 * Inject the state signal for a given `@SignalState` class.
 *
 * Must be called in an injection context (field initializer or constructor).
 * Returns a **readonly** `Signal<T>` — use `injectDispatch()` to update state.
 *
 * @example
 * ```typescript
 * // In a state class or component:
 * private readonly authState = injectState(AuthState);
 * protected readonly isAuthenticated = computed(() => this.authState().isAuthenticated);
 * ```
 */
export function injectState<T extends object>(StateClass: AnyConstructor): Signal<T> {
  const store = inject(SignalStore);
  const meta = stateMetaMap.get(StateClass);
  if (!meta) {
    throw new Error(
      `[SignalStore] injectState(): ${StateClass.name} is not decorated with @SignalState.`,
    );
  }
  return store.getSignal<T>(meta.name);
}

/**
 * Create a memoized selector factory from a state class and a projection function.
 *
 * Returns a **factory function** — call it inside an injection context to receive
 * a `Signal<R>`. The signal is memoized via `computed()` so it only re-evaluates
 * when the relevant state changes.
 *
 * Co-locate selectors with the state they project:
 *
 * @example
 * ```typescript
 * // auth.selectors.ts
 * export const selectCurrentUser    = createSelector(AuthState, s => s.currentUser);
 * export const selectIsAuthenticated = createSelector(AuthState, s => s.isAuthenticated);
 * export const selectIsAdmin         = createSelector(AuthState, s => s.currentUser?.role === UserRole.ADMIN);
 *
 * // Compose selectors — call both inside the same injection context
 * export function selectDisplayName(): Signal<string> {
 *   const currentUser = selectCurrentUser();
 *   return computed(() => currentUser()?.name ?? 'Guest');
 * }
 *
 * // In a component (injection context ✅):
 * protected readonly currentUser = selectCurrentUser();
 * protected readonly isAdmin     = selectIsAdmin();
 * protected readonly displayName = selectDisplayName();
 * ```
 */
export function createSelector<T extends object, R>(
  StateClass: AnyConstructor,
  projector: (state: T) => R,
): SelectorFactory<R> {
  return () => {
    const state = injectState<T>(StateClass);
    return computed(() => projector(state()));
  };
}
