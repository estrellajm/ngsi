// Decorators
export { SignalState } from './lib/decorators/signal-state';
export type { SignalStateConfig } from './lib/decorators/signal-state';
export { On } from './lib/decorators/on';
export { Effect } from './lib/decorators/effect';

// Core store
export { SignalStore } from './lib/store/signal-store.service';

// DI
export { injectState, createSelector } from './lib/di/inject-state';
export { injectDispatch } from './lib/di/inject-dispatch';
export { provideSignalStore } from './lib/di/provide-signal-store';

// Features
export { withDevtools } from './lib/features/devtools';
export type { DevtoolsConfig } from './lib/features/devtools';

// Testing
export { provideSignalStoreTesting, dispatchInTest } from './lib/testing/testing';

// Types
export type { Action, ActionConstructor, AnyConstructor, SelectorFactory, EffectResult } from './lib/types';
