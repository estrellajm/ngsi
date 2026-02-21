import { EnvironmentProviders } from '@angular/core';
import { provideSignalStore } from '../di/provide-signal-store';
import { SignalStore } from '../store/signal-store.service';
import { AnyConstructor } from '../types';

/**
 * Configure the `SignalStore` for unit tests.
 *
 * Identical to `provideSignalStore()` but named for clarity in spec files.
 * No devtools or extra features are registered by default.
 *
 * @example
 * ```typescript
 * await TestBed.configureTestingModule({
 *   imports: [MyComponent],
 *   providers: [provideSignalStoreTesting(AuthState)],
 * }).compileComponents();
 * ```
 */
export function provideSignalStoreTesting(...states: AnyConstructor[]): EnvironmentProviders {
  return provideSignalStore(states);
}

/**
 * Helper to dispatch an action directly in a test without going through a component.
 *
 * @example
 * ```typescript
 * const store = TestBed.inject(SignalStore);
 * dispatchInTest(store, new LoginSuccess(mockUser, 'token'));
 * ```
 */
export function dispatchInTest(store: SignalStore, ...actions: object[]): void {
  for (const action of actions) {
    store.dispatch(action);
  }
}
