import { effectHandlersMeta } from '../metadata';
import { ActionConstructor } from '../types';

/**
 * Marks a method as a side-effect handler triggered after an action is dispatched.
 *
 * Effects run **after** all `@On` handlers have updated state. They may return:
 * - `Observable<Action>` — emitted actions are re-dispatched automatically
 * - `Observable<void>` — pure side effect, no follow-up action
 * - `void` — synchronous side effect
 *
 * Effects can inject Angular services via `inject()` since state classes are
 * `@Injectable()`. Effects use `mergeMap` internally — concurrent effects are
 * supported by default.
 *
 * @example
 * ```typescript
 * @SignalState({ name: 'auth', defaults: authDefaults })
 * export class AuthState {
 *   private readonly http = inject(HttpClient);
 *   private readonly router = inject(Router);
 *
 *   @On(LoginSuccess)
 *   loginSuccess(state: AuthStateModel, action: LoginSuccess): Partial<AuthStateModel> {
 *     return { isAuthenticated: true, currentUser: action.user };
 *   }
 *
 *   @Effect(LoginSuccess)
 *   onLoginSuccess(action: LoginSuccess): Observable<SetUser | LoginFailure> {
 *     return this.http.get<User>('/me').pipe(
 *       map(user => new SetUser(user)),
 *       catchError(() => of(new LoginFailure('Failed to load profile'))),
 *     );
 *   }
 *
 *   @Effect(LogoutSuccess)
 *   onLogout(): Observable<void> {
 *     return from(this.router.navigate(['/']));
 *   }
 * }
 * ```
 */
export function Effect(...actions: ActionConstructor[]): MethodDecorator {
  return (target: object, propertyKey: string | symbol) => {
    const existing = effectHandlersMeta.get(target) ?? [];
    for (const action of actions) {
      existing.push({
        actionType: action.type,
        methodKey: String(propertyKey),
      });
    }
    effectHandlersMeta.set(target, existing);
  };
}
