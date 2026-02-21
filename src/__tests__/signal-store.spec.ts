import { computed, inject, Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import {
  createSelector,
  dispatchInTest,
  Effect,
  injectDispatch,
  injectState,
  On,
  provideSignalStore,
  provideSignalStoreTesting,
  SignalState,
  SignalStore,
} from '../index';

// ---------------------------------------------------------------------------
// Test domain — actions
// ---------------------------------------------------------------------------

class Increment {
  static readonly type = '[Counter] Increment';
  constructor(public amount = 1) {}
}

class Decrement {
  static readonly type = '[Counter] Decrement';
  constructor(public amount = 1) {}
}

class Reset {
  static readonly type = '[Counter] Reset';
}

class LoadData {
  static readonly type = '[Counter] Load Data';
}

class LoadDataSuccess {
  static readonly type = '[Counter] Load Data Success';
  constructor(public value: number) {}
}

class LoadDataFailure {
  static readonly type = '[Counter] Load Data Failure';
  constructor(public error: string) {}
}

// ---------------------------------------------------------------------------
// Test domain — state
// ---------------------------------------------------------------------------

interface CounterStateModel {
  count: number;
  error: string | null;
  loading: boolean;
}

const counterDefaults: CounterStateModel = { count: 0, error: null, loading: false };

@SignalState({ name: 'counter', defaults: counterDefaults })
class CounterState {
  @On(Increment)
  increment(state: CounterStateModel, action: Increment): Partial<CounterStateModel> {
    return { count: state.count + action.amount };
  }

  @On(Decrement)
  decrement(state: CounterStateModel, action: Decrement): Partial<CounterStateModel> {
    return { count: state.count - action.amount };
  }

  @On(Reset)
  reset(): Partial<CounterStateModel> {
    return { count: 0, error: null };
  }

  @On(Increment, Decrement)
  clearError(): Partial<CounterStateModel> {
    return { error: null };
  }

  @On(LoadData)
  onLoad(): Partial<CounterStateModel> {
    return { loading: true };
  }

  @On(LoadDataSuccess)
  onLoadSuccess(_state: CounterStateModel, action: LoadDataSuccess): Partial<CounterStateModel> {
    return { count: action.value, loading: false, error: null };
  }

  @On(LoadDataFailure)
  onLoadFailure(_state: CounterStateModel, action: LoadDataFailure): Partial<CounterStateModel> {
    return { loading: false, error: action.error };
  }

  // Effect: LoadData → LoadDataSuccess or LoadDataFailure
  @Effect(LoadData)
  loadData(_action: LoadData) {
    return of(new LoadDataSuccess(42));
  }
}

// ---------------------------------------------------------------------------
// Error recovery state (effect throws)
// ---------------------------------------------------------------------------

@SignalState({ name: 'erroneous', defaults: { triggered: false } })
class ErroneousState {
  @Effect(LoadData)
  badEffect() {
    return throwError(() => new Error('boom'));
  }
}

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

const selectCount = createSelector(CounterState, (s: CounterStateModel) => s.count);
const selectDoubled = createSelector(CounterState, (s: CounterStateModel) => s.count * 2);
const selectError = createSelector(CounterState, (s: CounterStateModel) => s.error);

function selectIsPositive(): Signal<boolean> {
  const count = selectCount();
  return computed(() => count() > 0);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SignalStore', () => {
  let store: SignalStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideSignalStoreTesting(CounterState)],
    });
    store = TestBed.inject(SignalStore);
  });

  describe('initialisation', () => {
    it('registers state with default values', () => {
      const state = store.snapshot<CounterStateModel>('counter');
      expect(state).toEqual(counterDefaults);
    });

    it('throws when accessing unregistered state', () => {
      expect(() => store.getSignal('nonexistent')).toThrowError(/No state registered/);
    });

    it('throws when @SignalState is missing', () => {
      class NotAState {}
      expect(() => store.register(NotAState, new NotAState())).toThrowError(/@SignalState/);
    });
  });

  describe('@On handlers', () => {
    it('increments count', () => {
      store.dispatch(new Increment());
      expect(store.snapshot<CounterStateModel>('counter').count).toBe(1);
    });

    it('increments by custom amount', () => {
      store.dispatch(new Increment(5));
      expect(store.snapshot<CounterStateModel>('counter').count).toBe(5);
    });

    it('decrements count', () => {
      store.dispatch(new Increment(10));
      store.dispatch(new Decrement(3));
      expect(store.snapshot<CounterStateModel>('counter').count).toBe(7);
    });

    it('resets count to 0', () => {
      store.dispatch(new Increment(99));
      store.dispatch(new Reset());
      expect(store.snapshot<CounterStateModel>('counter').count).toBe(0);
    });

    it('handles multiple actions on one @On handler', () => {
      store.dispatch(new Increment());
      expect(store.snapshot<CounterStateModel>('counter').error).toBeNull();
      store.dispatch(new Decrement());
      expect(store.snapshot<CounterStateModel>('counter').error).toBeNull();
    });

    it('preserves unaffected state slices on patch', () => {
      store.dispatch(new Increment());
      const state = store.snapshot<CounterStateModel>('counter');
      expect(state.error).toBeNull();
      expect(state.loading).toBe(false);
    });
  });

  describe('@Effect handlers', () => {
    it('dispatches LoadDataSuccess after LoadData', () => {
      store.dispatch(new LoadData());
      const state = store.snapshot<CounterStateModel>('counter');
      expect(state.count).toBe(42);
      expect(state.loading).toBe(false);
    });

    it('emits LoadData on actions$', () => {
      const emitted: string[] = [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      store.actions$.subscribe((a) => emitted.push((a.constructor as any).type as string));
      store.dispatch(new LoadData());
      expect(emitted).toContain(LoadData.type);
      expect(emitted).toContain(LoadDataSuccess.type);
    });
  });

  describe('error resilience', () => {
    it('does not crash when effect throws — store remains functional', async () => {
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        providers: [provideSignalStoreTesting(CounterState, ErroneousState)],
      });
      const s = TestBed.inject(SignalStore);

      // Triggering bad effect should not throw
      expect(() => s.dispatch(new LoadData())).not.toThrow();

      // Store should still work
      s.dispatch(new Increment(3));
      expect(s.snapshot<CounterStateModel>('counter').count).toBe(45); // 42 from effect + 3
    });
  });

  describe('getAllState()', () => {
    it('returns all registered state slices', () => {
      store.dispatch(new Increment(7));
      const all = store.getAllState();
      expect((all['counter'] as CounterStateModel).count).toBe(7);
    });
  });

  describe('dispatchInTest()', () => {
    it('dispatches multiple actions in sequence', () => {
      dispatchInTest(store, new Increment(2), new Increment(3));
      expect(store.snapshot<CounterStateModel>('counter').count).toBe(5);
    });
  });
});

describe('createSelector', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideSignalStoreTesting(CounterState)],
    });
  });

  it('returns projected value as a Signal', () => {
    const count = TestBed.runInInjectionContext(() => selectCount());
    expect(count()).toBe(0);
  });

  it('updates when state changes', () => {
    const store = TestBed.inject(SignalStore);
    const count = TestBed.runInInjectionContext(() => selectCount());
    store.dispatch(new Increment(10));
    expect(count()).toBe(10);
  });

  it('memoizes projection — computed tracks correctly', () => {
    const store = TestBed.inject(SignalStore);
    const doubled = TestBed.runInInjectionContext(() => selectDoubled());
    store.dispatch(new Increment(5));
    expect(doubled()).toBe(10);
  });

  it('composes selectors via computed()', () => {
    const store = TestBed.inject(SignalStore);
    const isPositive = TestBed.runInInjectionContext(() => selectIsPositive());
    expect(isPositive()).toBe(false);
    store.dispatch(new Increment());
    expect(isPositive()).toBe(true);
  });

  it('selectError reflects state patch', () => {
    const store = TestBed.inject(SignalStore);
    const error = TestBed.runInInjectionContext(() => selectError());
    expect(error()).toBeNull();
    store.dispatch(new LoadDataFailure('oops'));
    expect(error()).toBe('oops');
    store.dispatch(new Increment());
    expect(error()).toBeNull();
  });
});

describe('injectDispatch', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideSignalStoreTesting(CounterState)],
    });
  });

  it('dispatches an action via the store', () => {
    const store = TestBed.inject(SignalStore);
    const dispatch = TestBed.runInInjectionContext(() => injectDispatch());
    dispatch(new Increment(99));
    expect(store.snapshot<CounterStateModel>('counter').count).toBe(99);
  });
});

describe('injectState', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideSignalStoreTesting(CounterState)],
    });
  });

  it('returns the state signal', () => {
    const state = TestBed.runInInjectionContext(() => injectState<CounterStateModel>(CounterState));
    expect(state().count).toBe(0);
  });

  it('reflects dispatched changes reactively', () => {
    const store = TestBed.inject(SignalStore);
    const state = TestBed.runInInjectionContext(() => injectState<CounterStateModel>(CounterState));
    store.dispatch(new Increment(7));
    expect(state().count).toBe(7);
  });
});

describe('provideSignalStore', () => {
  it('supports multiple state classes', async () => {
    @SignalState({ name: 'extra', defaults: { value: 'hello' } })
    class ExtraState {}

    await TestBed.configureTestingModule({
      providers: [provideSignalStore([CounterState, ExtraState])],
    });

    const s = TestBed.inject(SignalStore);
    expect(s.snapshot<{ value: string }>('extra').value).toBe('hello');
    expect(s.snapshot<CounterStateModel>('counter').count).toBe(0);
  });

  it('inject() works in state classes', async () => {
    // State classes are Injectable — they can inject services
    const injectedValues: string[] = [];

    @SignalState({ name: 'service-test', defaults: {} })
    class ServiceTestState {
      private readonly store = inject(SignalStore);
      constructor() {
        // Verify inject() is available — if it throws, the test fails
        injectedValues.push(this.store ? 'ok' : 'fail');
      }
    }

    await TestBed.configureTestingModule({
      providers: [provideSignalStore([ServiceTestState])],
    });

    TestBed.inject(SignalStore); // trigger initialization
    expect(injectedValues).toContain('ok');
  });
});
