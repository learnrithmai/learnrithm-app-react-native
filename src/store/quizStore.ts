/**
 * Quiz Store
 *
 * Provides a simplified Redux-like store implementation for quiz state management.
 * This coexists with React Context providers and offers an alternative state management approach.
 * Uses AsyncStorage for persistence and includes middleware for logging and analytics.
 */

import * as actionTypes from './quizActionTypes';
import { quizRootReducer, QuizStoreState } from './quizReducers';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

export type Action = {
  type: string;
  payload?: any;
};

export type Dispatch = (action: Action) => void;
export type GetState = () => QuizStoreState;
export type Subscribe = (listener: () => void) => () => void;
export type Middleware = (
  store: QuizStore
) => (next: Dispatch) => (action: Action) => Action;

export interface QuizStore {
  dispatch: Dispatch;
  getState: GetState;
  subscribe: Subscribe;
  replaceReducer: (reducer: typeof quizRootReducer) => void;
}

// ============================================================================
// MIDDLEWARE
// ============================================================================

// Logger middleware for development
const loggerMiddleware: Middleware = (store) => (next) => (action) => {
  if (__DEV__) {
    console.log('[Quiz Store] Action:', action.type, action.payload);
    console.log('[Quiz Store] Previous State:', store.getState());
  }

  const result = next(action);

  if (__DEV__) {
    console.log('[Quiz Store] Next State:', store.getState());
  }

  return result;
};

// Analytics middleware for tracking user actions
const analyticsMiddleware: Middleware = (store) => (next) => (action) => {
  // Track specific actions for analytics
  const analyticsActions = [
    actionTypes.QUIZ_SESSION_START,
    actionTypes.QUIZ_COMPLETE,
    actionTypes.QUIZ_ANSWER_SUBMIT,
    actionTypes.TOPIC_LESSON_COMPLETE,
    actionTypes.TOPIC_QUIZ_COMPLETE,
    actionTypes.COURSE_COMPLETE,
  ];

  if (analyticsActions.includes(action.type)) {
    // In production, this would send to analytics service
    if (__DEV__) {
      console.log('[Quiz Analytics] Tracked:', action.type);
    }
  }

  return next(action);
};

// Persistence middleware for AsyncStorage
const persistenceMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);

  // Persist state after certain actions
  const persistActions = [
    actionTypes.QUIZ_SESSION_UPDATE,
    actionTypes.QUIZ_COMPLETE,
    actionTypes.TOPIC_PROGRESS_UPDATE,
    actionTypes.QUIZ_ATTEMPT_RECORD,
  ];

  if (persistActions.includes(action.type)) {
    persistState(store.getState());
  }

  return result;
};

// ============================================================================
// STORE IMPLEMENTATION
// ============================================================================

let currentReducer = quizRootReducer;
let currentState: QuizStoreState;
let currentListeners: Set<() => void> = new Set();
let nextListeners: Set<() => void> = new Set();
let isDispatching = false;

const initialState: QuizStoreState = {
  quizSession: {
    currentQuiz: null,
    isLoading: false,
    error: null,
  },
  quizNavigation: {
    navigationHistory: [],
    currentScreen: '',
    previousScreen: undefined,
    canGoBack: true,
    backTopicId: undefined,
    backLessonId: undefined,
    backCourseId: undefined,
    isFinalQuiz: false,
    navigationContext: {
      flowType: 'learning',
      entryPoint: 'dashboard',
    },
    quizFlowState: {
      isInQuiz: false,
      canSkipQuestions: true,
      showImmediateFeedback: true,
    },
  },
  topicProgress: {
    topicProgress: [],
    isLoading: false,
    error: null,
  },
  quizHistory: {
    quizAttempts: [],
    quizHistory: null,
    isLoading: false,
    error: null,
  },
};

currentState = initialState;

// ============================================================================
// STORE FUNCTIONS
// ============================================================================

function ensureCanMutateNextListeners() {
  if (nextListeners === currentListeners) {
    nextListeners = new Set(currentListeners);
  }
}

export function createQuizStore(
  reducer: typeof quizRootReducer = quizRootReducer,
  preloadedState: QuizStoreState = initialState,
  middleware: Middleware[] = [loggerMiddleware, analyticsMiddleware, persistenceMiddleware]
): QuizStore {
  currentReducer = reducer;
  currentState = preloadedState;

  // Chain middleware
  let dispatch: Dispatch = (action: Action) => {
    if (typeof action.type === 'undefined') {
      throw new Error('Actions may not have an undefined "type" property');
    }

    if (isDispatching) {
      throw new Error('Reducers may not dispatch actions');
    }

    try {
      isDispatching = true;
      currentState = currentReducer(currentState, action);
    } finally {
      isDispatching = false;
    }

    const listeners = (currentListeners = nextListeners);
    listeners.forEach((listener) => listener());

    return action;
  };

  // Apply middleware
  if (middleware.length > 0) {
    dispatch = middleware.reverse().reduce((acc, md) => md(acc), dispatch) as Dispatch;
  }

  return {
    dispatch,

    getState: (): QuizStoreState => {
      if (isDispatching) {
        throw new Error('You may not call store.getState() while the reducer is executing');
      }
      return currentState;
    },

    subscribe: (listener: () => void) => {
      if (typeof listener !== 'function') {
        throw new Error('Expected the listener to be a function');
      }

      if (isDispatching) {
        throw new Error('You may not call store.subscribe() while the reducer is executing');
      }

      let isSubscribed = true;

      ensureCanMutateNextListeners();
      nextListeners.add(listener);

      return () => {
        if (!isSubscribed) {
          return;
        }

        if (isDispatching) {
          throw new Error('You may not unsubscribe from a store listener while the reducer is executing');
        }

        isSubscribed = false;

        ensureCanMutateNextListeners();
        nextListeners.delete(listener);
        currentListeners = null;
      };
    },

    replaceReducer: (nextReducer: typeof quizRootReducer) => {
      currentReducer = nextReducer;
      dispatch({ type: actionTypes.STATE_RESET });
    },
  };
}

// ============================================================================
// STATE PERSISTENCE
// ============================================================================

const STATE_KEY = 'quiz_store_state';

export async function persistState(state: QuizStoreState): Promise<void> {
  try {
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('[Quiz Store] Failed to persist state:', error);
  }
}

export async function loadPersistedState(): Promise<QuizStoreState | null> {
  try {
    const stored = await AsyncStorage.getItem(STATE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('[Quiz Store] Failed to load persisted state:', error);
  }
  return null;
}

export async function clearPersistedState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STATE_KEY);
  } catch (error) {
    console.error('[Quiz Store] Failed to clear persisted state:', error);
  }
}

// ============================================================================
// HOOKS FOR REACT INTEGRATION
// ============================================================================

import { useEffect, useState, useReducer } from 'react';

// Create a singleton store instance
let quizStoreInstance: QuizStore | null = null;

export function getQuizStore(): QuizStore {
  if (!quizStoreInstance) {
    // Load persisted state and create store
    let preloadedState = initialState;

    // Async load - will be initialized on first render
    loadPersistedState().then((persisted) => {
      if (persisted && quizStoreInstance) {
        quizStoreInstance.dispatch({
          type: actionTypes.STATE_LOAD,
          payload: persisted,
        });
      }
    }).catch((error) => {
      console.error('[Quiz Store] Failed to load initial state:', error);
    });

    quizStoreInstance = createQuizStore(quizRootReducer, preloadedState);
  }

  return quizStoreInstance;
}

// Custom hook to access the store
export function useQuizStore() {
  const store = getQuizStore();
  const [state, setState] = useState(store.getState());

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setState(store.getState());
    });

    // Initial state sync
    setState(store.getState());

    return unsubscribe;
  }, [store]);

  return {
    state,
    dispatch: store.dispatch,
    getState: store.getState,
  };
}

// Custom hook to access specific state slices
export function useQuizSession() {
  const { state, dispatch } = useQuizStore();
  return {
    quizSession: state.quizSession,
    dispatch,
  };
}

export function useQuizNavigation() {
  const { state, dispatch } = useQuizStore();
  return {
    navigationState: state.quizNavigation,
    dispatch,
  };
}

export function useTopicProgress() {
  const { state, dispatch } = useQuizStore();
  return {
    topicProgress: state.topicProgress.topicProgress,
    dispatch,
  };
}

export function useQuizHistory() {
  const { state, dispatch } = useQuizStore();
  return {
    quizHistory: state.quizHistory,
    quizAttempts: state.quizHistory.quizAttempts,
    dispatch,
  };
}

// ============================================================================
// SELECTORS (Optimized state access)
// ============================================================================

export const selectCurrentQuiz = (state: QuizStoreState) => state.quizSession.currentQuiz;
export const selectQuizIsLoading = (state: QuizStoreState) => state.quizSession.isLoading;
export const selectQuizError = (state: QuizStoreState) => state.quizSession.error;

export const selectNavigationHistory = (state: QuizStoreState) => state.quizNavigation.navigationHistory;
export const selectCurrentScreen = (state: QuizStoreState) => state.quizNavigation.currentScreen;
export const selectNavigationContext = (state: QuizStoreState) => state.quizNavigation.navigationContext;

export const selectAllTopicProgress = (state: QuizStoreState) => state.topicProgress.topicProgress;
export const selectTopicProgressById = (state: QuizStoreState, topicId: string) =>
  state.topicProgress.topicProgress.find((t) => t.topicId === topicId);

export const selectQuizAttempts = (state: QuizStoreState) => state.quizHistory.quizAttempts;
export const selectQuizHistorySummary = (state: QuizStoreState) => state.quizHistory.quizHistory;

// ============================================================================
// ACTION CREATORS HELPERS
// ============================================================================

export * as quizActions from './quizActions';
export * as actionTypes from './quizActionTypes';

// ============================================================================
// EXPORT DEFAULT STORE
// ============================================================================

export default createQuizStore;
