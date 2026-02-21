import { Signal } from '@angular/core';
import { Observable } from 'rxjs';

// ---------------------------------------------------------------------------
// Action
// ---------------------------------------------------------------------------

/** Any action class — must have a static `type` string. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyConstructor = new (...args: any[]) => any;

/**
 * An action class constructor. The static `type` string is the dispatch key.
 * Constructor parameters may be typed — use `any[]` rest args to avoid
 * TypeScript contravariance errors when passing action classes to `@On` / `@Effect`.
 */
export interface ActionConstructor<T = unknown> {
  readonly type: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  new (...args: any[]): T;
}

/**
 * A dispatchable action instance. The `type` is read from the class constructor
 * automatically — instance classes do NOT need to declare `readonly type`.
 */
export type Action = object;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export interface StateMeta<T extends object = object> {
  name: string;
  defaults: T;
}

export interface HandlerMeta {
  /** Full action type string e.g. '[Auth] Login Success' */
  actionType: string;
  methodKey: string;
}

export interface EffectMeta {
  actionType: string;
  methodKey: string;
}

// ---------------------------------------------------------------------------
// Store internals
// ---------------------------------------------------------------------------

export interface RegisteredHandler {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  signal: import('@angular/core').WritableSignal<any>;

  fn: (state: unknown, action: Action) => unknown;
}

// ---------------------------------------------------------------------------
// Selector
// ---------------------------------------------------------------------------

/**
 * A selector factory — call it inside an injection context (component field
 * initializer or constructor) to get a memoized `Signal<R>`.
 *
 * @example
 * export const selectCurrentUser = createSelector(AuthState, s => s.currentUser);
 *
 * // In component:
 * protected readonly currentUser = selectCurrentUser();
 */
export type SelectorFactory<R> = () => Signal<R>;

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

/** Return type for `@Effect` methods */
export type EffectResult<A extends Action = Action> =
  | Observable<A | void>
  | Promise<A | void>
  | void;
