import {
  ENVIRONMENT_INITIALIZER,
  EnvironmentProviders,
  Injector,
  makeEnvironmentProviders,
} from '@angular/core';
import { SignalStore } from '../store/signal-store.service';
import { AnyConstructor } from '../types';

/**
 * Register the `SignalStore` and one or more state classes with Angular's DI.
 *
 * Place in `app.config.ts` `providers` array (or lazy feature providers).
 * State classes decorated with `@SignalState` are automatically instantiated
 * and registered with the store during app initialisation.
 *
 * @example
 * ```typescript
 * // app.config.ts
 * export const appConfig: ApplicationConfig = {
 *   providers: [
 *     provideSignalStore([AuthState, UserState], withDevtools()),
 *   ],
 * };
 * ```
 */
export function provideSignalStore(
  states: AnyConstructor[],
  ...features: EnvironmentProviders[]
): EnvironmentProviders {
  return makeEnvironmentProviders([
    // Register the core store
    SignalStore,

    // Provide each state class so Angular DI can instantiate it (and inject services into it)
    ...states,

    // Initialise — register each state instance with the store after DI is ready
    {
      provide: ENVIRONMENT_INITIALIZER,
      useFactory: (store: SignalStore, injector: Injector) => () => {
        for (const StateClass of states) {
          const instance = injector.get(StateClass);
          store.register(StateClass, instance);
        }
      },
      deps: [SignalStore, Injector],
      multi: true,
    },

    // Spread any additional features (withDevtools, etc.)
    ...features,
  ]);
}
