import { AnyConstructor, EffectMeta, HandlerMeta, StateMeta } from './types';

/**
 * Metadata set by `@SignalState`, keyed by the state class constructor.
 */
export const stateMetaMap = new WeakMap<AnyConstructor, StateMeta>();

/**
 * Metadata set by `@On`, keyed by the **prototype** of the state class.
 * Each entry maps an action type to a method key.
 */
export const onHandlersMeta = new WeakMap<object, HandlerMeta[]>();

/**
 * Metadata set by `@Effect`, keyed by the **prototype** of the state class.
 */
export const effectHandlersMeta = new WeakMap<object, EffectMeta[]>();
