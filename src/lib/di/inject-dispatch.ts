import { inject } from '@angular/core';
import { SignalStore } from '../store/signal-store.service';

/**
 * Inject a typed `dispatch` function bound to the `SignalStore`.
 *
 * Must be called in an injection context.
 *
 * @example
 * ```typescript
 * export class AuthService {
 *   private readonly dispatch = injectDispatch();
 *
 *   login(): void {
 *     this.dispatch(new LoginSuccess(user, token));
 *   }
 * }
 * ```
 */
export function injectDispatch(): (action: object) => void {
  const store = inject(SignalStore);
  return (action: object) => store.dispatch(action);
}
