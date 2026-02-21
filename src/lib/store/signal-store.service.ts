import { Injectable, signal, Signal, WritableSignal } from '@angular/core';
import { EMPTY, from, isObservable, mergeMap, Observable, Subject } from 'rxjs';
import { catchError, filter } from 'rxjs/operators';
import { effectHandlersMeta, onHandlersMeta, stateMetaMap } from '../metadata';
import { Action, ActionConstructor, AnyConstructor, RegisteredHandler } from '../types';

/**
 * Core signal store. Registered via `provideSignalStore()` — do not instantiate
 * directly.
 *
 * Responsibilities:
 * - Holds all state slices as `WritableSignal`s
 * - Routes dispatched actions through `@On` handlers (synchronous state patches)
 * - Triggers `@Effect` handlers (async side effects that can re-dispatch)
 * - Broadcasts a raw action stream for devtools and middleware
 */
@Injectable()
export class SignalStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly stateMap = new Map<string, WritableSignal<any>>();
  private readonly handlerMap = new Map<string, RegisteredHandler[]>();
  private readonly actionStream = new Subject<Action>();

  /** Observable stream of all dispatched actions — emits **after** all `@On` state patches
   * have been applied. Used by effects and devtools.
   */
  readonly actions$ = this.actionStream.asObservable();

  /**
   * Register a state class instance with the store.
   * Called automatically by `provideSignalStore` during app initialisation.
   */
  register<T extends object>(StateClass: AnyConstructor, instance: T): void {
    const meta = stateMetaMap.get(StateClass);
    if (!meta) {
      throw new Error(
        `[SignalStore] ${StateClass.name} is not decorated with @SignalState. ` +
          `Make sure to add @SignalState({ name, defaults }) to the class.`,
      );
    }

    // Create the state signal with a fresh copy of the defaults
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sig: WritableSignal<any> = signal({ ...meta.defaults });
    this.stateMap.set(meta.name, sig);

    // Wire @On handlers
    const handlers = onHandlersMeta.get(StateClass.prototype) ?? [];
    for (const h of handlers) {
      const list = this.handlerMap.get(h.actionType) ?? [];
      const instanceRecord = instance as Record<string, (...args: unknown[]) => unknown>;
      list.push({
        signal: sig,
        fn: (state, action) => instanceRecord[h.methodKey](state, action),
      });
      this.handlerMap.set(h.actionType, list);
    }

    // Wire @Effect handlers
    const effects = effectHandlersMeta.get(StateClass.prototype) ?? [];
    for (const e of effects) {
      const instanceRecord = instance as Record<string, (...args: unknown[]) => unknown>;

      this.actions$
        .pipe(
          filter((a): a is Action => {
            const aType = (a as object & { constructor: { type?: string } }).constructor?.type;
            return aType === e.actionType;
          }),
          mergeMap((action) => {
            const result = instanceRecord[e.methodKey](action);

            if (result == null) return EMPTY;
            if (isObservable(result)) return result as Observable<unknown>;
            if (result instanceof Promise) return from(result);
            return EMPTY;
          }),
          catchError((err, caught) => {
            console.error(
              `[SignalStore] Unhandled effect error in ${StateClass.name}.${e.methodKey}:`,
              err,
            );
            // Re-subscribe so a single error doesn't kill all future effects
            return caught;
          }),
        )
        .subscribe((resultAction) => {
          if (
            resultAction != null &&
            typeof resultAction === 'object' &&
            typeof (resultAction.constructor as { type?: string }).type === 'string'
          ) {
            this.dispatch(resultAction);
          }
        });
    }
  }

  /**
   * Dispatch an action.
   *
   * 1. All matching `@On` handlers run synchronously — state is patched
   * 2. The action is emitted on `actions$` — `@Effect` handlers react
   *
   * The action type is derived from `action.constructor.type` — action instances
   * do NOT need to declare a `readonly type` instance property.
   */
  dispatch(action: object): void {
    const actionType = (action.constructor as ActionConstructor).type;
    if (!actionType) {
      console.warn(
        '[SignalStore] dispatch() called with an object that has no static `type`. Skipping.',
        action,
      );
      return;
    }

    const handlers = this.handlerMap.get(actionType) ?? [];

    for (const { signal: sig, fn } of handlers) {
      const patch = fn(sig(), action);
      if (patch != null && typeof patch === 'object') {
        sig.update((prev: object) => ({ ...prev, ...(patch as object) }));
      }
    }

    // Emit after state is updated — effects and devtools see the new state
    this.actionStream.next(action);
  }

  /**
   * Return the state signal for a given state name.
   * Prefer `injectState()` over calling this directly.
   */
  getSignal<T extends object>(name: string): Signal<T> {
    const sig = this.stateMap.get(name);
    if (!sig) {
      throw new Error(
        `[SignalStore] No state registered with name "${name}". ` +
          `Did you add it to provideSignalStore()?`,
      );
    }
    return sig as Signal<T>;
  }

  /**
   * Synchronously read the current value of a state slice.
   * Prefer `injectState()` in components. Use this in guards and resolvers
   * where you need a one-shot read.
   */
  snapshot<T extends object>(name: string): T {
    return this.getSignal<T>(name)();
  }

  /**
   * Return a snapshot of all registered state slices.
   * Used by devtools to capture the full store state.
   */
  getAllState(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [name, sig] of this.stateMap) {
      result[name] = sig();
    }
    return result;
  }
}
