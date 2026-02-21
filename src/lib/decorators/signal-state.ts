import { Injectable } from '@angular/core';
import { stateMetaMap } from '../metadata';
import { AnyConstructor } from '../types';

export interface SignalStateConfig<T extends object> {
  /** Unique name used as the state slice key. Use lowercase kebab-case. */
  name: string;
  /** Default/initial state. Must be a plain object. */
  defaults: T;
}

/**
 * Marks a class as a signal state slice.
 *
 * The class is automatically made `@Injectable()` so it can use `inject()`
 * for services needed by `@Effect` methods.
 *
 * @example
 * ```typescript
 * @SignalState({ name: 'auth', defaults: { isAuthenticated: false, currentUser: null } })
 * export class AuthState {
 *   @On(LoginSuccess)
 *   loginSuccess(state: AuthStateModel, action: LoginSuccess): Partial<AuthStateModel> {
 *     return { isAuthenticated: true, currentUser: action.user };
 *   }
 * }
 * ```
 */
export function SignalState<T extends object>(config: SignalStateConfig<T>): ClassDecorator {
  return (target) => {
    // Apply @Injectable so state classes can use inject() for effects
    Injectable()(target);

    stateMetaMap.set(target as unknown as AnyConstructor, {
      name: config.name,
      defaults: config.defaults,
    });
  };
}
