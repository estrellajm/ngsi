import {
  ENVIRONMENT_INITIALIZER,
  EnvironmentProviders,
  makeEnvironmentProviders,
} from '@angular/core';
import { SignalStore } from '../store/signal-store.service';

export interface DevtoolsConfig {
  /** Name shown in the Redux DevTools panel. Defaults to 'SignalStore'. */
  name?: string;
  /** Disable in production. Default: false */
  disabled?: boolean;
  /** Maximum number of actions to keep in history. Default: 50 */
  maxAge?: number;
}

// Redux DevTools Extension interface (minimal)
interface ReduxDevtoolsExtension {
  connect(options: { name: string; maxAge?: number }): ReduxDevtoolsConnection;
}

interface ReduxDevtoolsConnection {
  send(action: { type: string }, state: unknown): void;
  init(state: unknown): void;
}

declare global {
  interface Window {
    __REDUX_DEVTOOLS_EXTENSION__?: ReduxDevtoolsExtension;
  }
}

/**
 * Enable Redux DevTools integration.
 * Install the browser extension: https://github.com/reduxjs/redux-devtools
 *
 * @example
 * ```typescript
 * provideSignalStore([AuthState], withDevtools({ disabled: environment.production }))
 * ```
 */
export function withDevtools(config: DevtoolsConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: ENVIRONMENT_INITIALIZER,
      useFactory: (store: SignalStore) => () => {
        if (config.disabled) return;

        const extension = window.__REDUX_DEVTOOLS_EXTENSION__;
        if (!extension) return;

        const devtools = extension.connect({
          name: config.name ?? 'SignalStore',
          maxAge: config.maxAge ?? 50,
        });

        // Send initial state snapshot
        devtools.init(store.getAllState());

        // Send action + new state after every dispatch
        store.actions$.subscribe((action) => {
          const actionType = (action.constructor as { type?: string }).type ?? 'UNKNOWN';
          devtools.send(
            { type: actionType, ...(action as Record<string, unknown>) },
            store.getAllState(),
          );
        });
      },
      deps: [SignalStore],
      multi: true,
    },
  ]);
}
