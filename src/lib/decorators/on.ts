import { onHandlersMeta } from '../metadata';
import { ActionConstructor } from '../types';

/**
 * Marks a method as a synchronous state handler for one or more action types.
 *
 * The method receives the **current state snapshot** and the **action**, and
 * must return a `Partial<StateModel>` patch. Returning `null` or `undefined`
 * skips the update.
 *
 * Handlers are pure — do not perform side effects here. Use `@Effect` instead.
 *
 * @example
 * ```typescript
 * @On(LoginSuccess)
 * loginSuccess(state: AuthStateModel, action: LoginSuccess): Partial<AuthStateModel> {
 *   return { isAuthenticated: true, currentUser: action.user, isLoading: false };
 * }
 *
 * // Handle multiple actions with the same handler
 * @On(Logout, SessionExpired)
 * clearSession(): Partial<AuthStateModel> {
 *   return { isAuthenticated: false, currentUser: null, accessToken: null };
 * }
 * ```
 */
export function On(...actions: ActionConstructor[]): MethodDecorator {
  return (target: object, propertyKey: string | symbol) => {
    const existing = onHandlersMeta.get(target) ?? [];
    for (const action of actions) {
      existing.push({
        actionType: action.type,
        methodKey: String(propertyKey),
      });
    }
    onHandlersMeta.set(target, existing);
  };
}
