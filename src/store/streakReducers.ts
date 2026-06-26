/**
 * Streak Reducers
 *
 * Pure functions that handle state updates for streak tracking operations.
 * Each reducer handles a specific slice of state following Redux best practices.
 */

import * as ActionTypes from './streakActionTypes';
import {
  QuizStreakState,
  StreakTier,
  FreezeInventory,
  StreakConfig,
  StreakAnalytics,
  StreakSession,
  StreakHistoryEntry,
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';
import { streakUtils } from '@/utils/streakTrackerUtils';

// ============================================================================
// STREAK STATE REDUCER
// ============================================================================

interface StreakStateWrapper {
  streakState: QuizStreakState;
  isLoading: boolean;
  error: string | null;
}

const initialStreakStateWrapper: StreakStateWrapper = {
  streakState: INITIAL_STREAK_STATE,
  isLoading: false,
  error: null,
};

export const streakStateReducer = (
  state: StreakStateWrapper = initialStreakStateWrapper,
  action: any
): StreakStateWrapper => {
  switch (action.type) {
    case ActionTypes.STREAK_START:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          currentStreak: 1,
          streakStartedAt: action.payload.timestamp,
          lastAnswerCorrect: true,
          lastAnswerTime: action.payload.timestamp,
          todayStreakCount: state.streakState.todayStreakCount + 1,
        },
        error: null,
      };

    case ActionTypes.STREAK_END:
      const historyEntry = streakUtils.createStreakHistoryEntry(
        state.streakState.currentStreak,
        state.streakState.freezeActive,
        state.streakState.totalBonusPoints
      );

      return {
        ...state,
        streakState: {
          ...state.streakState,
          currentStreak: 0,
          streakStartedAt: null,
          lastAnswerCorrect: false,
          freezeActive: false,
          freezeRemainingTurns: 0,
          streakHistory: [...state.streakState.streakHistory, historyEntry],
          bestStreak: Math.max(state.streakState.bestStreak, state.streakState.currentStreak),
          allTimeBestStreak: Math.max(
            state.streakState.allTimeBestStreak,
            state.streakState.currentStreak
          ),
        },
      };

    case ActionTypes.STREAK_RESET:
      return {
        ...state,
        streakState: INITIAL_STREAK_STATE,
      };

    case ActionTypes.STREAK_UPDATE:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          ...action.payload,
        },
      };

    case ActionTypes.STREAK_INCREMENT:
      const newStreak = state.streakState.currentStreak + action.payload.amount;
      const newTier = streakUtils.calculateStreakTier(newStreak);
      const currentTier = state.streakState.streakTier;

      return {
        ...state,
        streakState: {
          ...state.streakState,
          currentStreak: newStreak,
          streakTier: newTier,
          bestStreak: Math.max(state.streakState.bestStreak, newStreak),
          allTimeBestStreak: Math.max(state.streakState.allTimeBestStreak, newStreak),
          lastAnswerCorrect: true,
          lastAnswerTime: action.payload.timestamp || Date.now(),
        },
      };

    case ActionTypes.STREAK_DECREMENT:
      const decreasedStreak = Math.max(0, state.streakState.currentStreak - action.payload.amount);
      const decreasedTier = streakUtils.calculateStreakTier(decreasedStreak);

      return {
        ...state,
        streakState: {
          ...state.streakState,
          currentStreak: decreasedStreak,
          streakTier: decreasedTier,
          lastAnswerCorrect: false,
          lastAnswerTime: action.payload.timestamp || Date.now(),
        },
      };

    case ActionTypes.STREAK_TIER_UPDATE:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          streakTier: action.payload.tier,
        },
      };

    case ActionTypes.STREAK_TIER_UNLOCK:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          streakTier: action.payload.newTier,
        },
      };

    case ActionTypes.STREAK_BONUS_CLAIM:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          totalBonusPoints: state.streakState.totalBonusPoints + action.payload.bonusAmount,
        },
      };

    case ActionTypes.STREAK_FREEZE_USE:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          totalFreezesUsed: state.streakState.totalFreezesUsed + 1,
          freezeRemainingTurns: Math.max(0, state.streakState.freezeRemainingTurns - 1),
        },
      };

    case ActionTypes.STREAK_FREEZE_EXPIRE:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          freezeActive: false,
          freezeRemainingTurns: 0,
        },
      };

    case ActionTypes.STREAK_HISTORY_ADD:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          streakHistory: [...state.streakState.streakHistory, action.payload.entry],
        },
      };

    case ActionTypes.STREAK_HISTORY_CLEAR:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          streakHistory: [],
        },
      };

    case ActionTypes.STREAK_DAILY_RESET:
      return {
        ...state,
        streakState: {
          ...state.streakState,
          todayStreakCount: 0,
        },
      };

    case ActionTypes.STREAK_ERROR_SET:
      return {
        ...state,
        error: action.payload.error,
      };

    case ActionTypes.STREAK_ERROR_CLEAR:
      return {
        ...state,
        error: null,
      };

    case 'STREAK_UPDATE_AFTER_ANSWER':
      const { isCorrect, calculationResult, freezeActive } = action.payload;

      if (isCorrect) {
        return {
          ...state,
          streakState: {
            ...state.streakState,
            currentStreak: calculationResult.newStreak,
            streakTier: calculationResult.tier,
            lastAnswerCorrect: true,
            lastAnswerTime: action.payload.timestamp,
            bestStreak: Math.max(state.streakState.bestStreak, calculationResult.newStreak),
            allTimeBestStreak: Math.max(state.streakState.allTimeBestStreak, calculationResult.newStreak),
            totalBonusPoints: state.streakState.totalBonusPoints + calculationResult.bonusPoints,
          },
        };
      } else if (!freezeActive) {
        // Wrong answer without freeze - streak ends
        const wrongHistoryEntry = streakUtils.createStreakHistoryEntry(
          state.streakState.currentStreak,
          false,
          state.streakState.totalBonusPoints
        );

        return {
          ...state,
          streakState: {
            ...state.streakState,
            currentStreak: 0,
            streakStartedAt: null,
            lastAnswerCorrect: false,
            lastAnswerTime: action.payload.timestamp,
            streakHistory: [...state.streakState.streakHistory, wrongHistoryEntry],
            bestStreak: Math.max(state.streakState.bestStreak, state.streakState.currentStreak),
            allTimeBestStreak: Math.max(state.streakState.allTimeBestStreak, state.streakState.currentStreak),
          },
        };
      } else {
        // Wrong answer with freeze - streak protected
        return {
          ...state,
          streakState: {
            ...state.streakState,
            lastAnswerCorrect: false,
            lastAnswerTime: action.payload.timestamp,
            freezeRemainingTurns: Math.max(0, state.streakState.freezeRemainingTurns - 1),
          },
        };
      }

    default:
      return state;
  }
};

// ============================================================================
// FREEZE INVENTORY REDUCER
// ============================================================================

interface FreezeInventoryWrapper {
  inventory: FreezeInventory;
  isLoading: boolean;
  error: string | null;
}

const initialFreezeInventoryWrapper: FreezeInventoryWrapper = {
  inventory: INITIAL_FREEZE_INVENTORY,
  isLoading: false,
  error: null,
};

export const freezeInventoryReducer = (
  state: FreezeInventoryWrapper = initialFreezeInventoryWrapper,
  action: any
): FreezeInventoryWrapper => {
  switch (action.type) {
    case ActionTypes.STREAK_FREEZE_ADD:
      const existingFreezeIndex = state.inventory.availableFreezes.findIndex(
        (f) => f.freezeId === action.payload.freeze.freezeId
      );

      let updatedFreezes;
      if (existingFreezeIndex >= 0) {
        updatedFreezes = state.inventory.availableFreezes.map((f, index) =>
          index === existingFreezeIndex
            ? { ...f, quantity: f.quantity + action.payload.freeze.quantity }
            : f
        );
      } else {
        updatedFreezes = [...state.inventory.availableFreezes, action.payload.freeze];
      }

      return {
        ...state,
        inventory: {
          ...state.inventory,
          availableFreezes: updatedFreezes,
          totalFreezesEarned: state.inventory.totalFreezesEarned + 1,
          lastFreezeReward: action.payload.timestamp || Date.now(),
        },
      };

    case ActionTypes.STREAK_FREEZE_REMOVE:
      return {
        ...state,
        inventory: {
          ...state.inventory,
          availableFreezes: state.inventory.availableFreezes.filter(
            (f) => f.freezeId !== action.payload.freezeId
          ),
        },
      };

    case ActionTypes.STREAK_FREEZE_UPDATE:
      return {
        ...state,
        inventory: {
          ...state.inventory,
          availableFreezes: state.inventory.availableFreezes.map((f) =>
            f.freezeId === action.payload.freezeId
              ? { ...f, ...action.payload.updates }
              : f
          ),
        },
      };

    case ActionTypes.STREAK_FREEZE_ACTIVATE:
      const freezeToActivate = state.inventory.availableFreezes.find(
        (f) => f.freezeId === action.payload.freezeId
      );

      if (!freezeToActivate) {
        return state;
      }

      return {
        ...state,
        inventory: {
          ...state.inventory,
          activeFreeze: {
            ...freezeToActivate,
            isActive: true,
            activatedAt: action.payload.timestamp,
          },
          availableFreezes: state.inventory.availableFreezes.map((f) =>
            f.freezeId === action.payload.freezeId
              ? { ...f, quantity: Math.max(0, f.quantity - 1), isActive: true }
              : f
          ).filter((f) => f.quantity > 0),
        },
      };

    case ActionTypes.STREAK_FREEZE_DEACTIVATE:
      return {
        ...state,
        inventory: {
          ...state.inventory,
          activeFreeze: null,
        },
      };

    case ActionTypes.STREAK_FREEZE_USE:
      if (!state.inventory.activeFreeze) {
        return state;
      }

      const remainingTurns = Math.max(0, state.inventory.activeFreeze.duration - 1);

      if (remainingTurns <= 0) {
        return {
          ...state,
          inventory: {
            ...state.inventory,
            activeFreeze: null,
            totalFreezesUsed: state.inventory.totalFreezesUsed + 1,
          },
        };
      }

      return {
        ...state,
        inventory: {
          ...state.inventory,
          activeFreeze: {
            ...state.inventory.activeFreeze,
            duration: remainingTurns,
          },
        },
      };

    case ActionTypes.STREAK_INVENTORY_UPDATE:
      return {
        ...state,
        inventory: {
          ...state.inventory,
          ...action.payload,
        },
      };

    case ActionTypes.STREAK_INVENTORY_CLEAR:
      return {
        ...state,
        inventory: INITIAL_FREEZE_INVENTORY,
      };

    case 'STREAK_FREEZE_AWARD':
      const awardedFreeze = action.payload.freeze;
      const existingAwardedIndex = state.inventory.availableFreezes.findIndex(
        (f) => f.freezeId === awardedFreeze.freezeId
      );

      let awardedFreezes;
      if (existingAwardedIndex >= 0) {
        awardedFreezes = state.inventory.availableFreezes.map((f, index) =>
          index === existingAwardedIndex
            ? { ...f, quantity: f.quantity + 1 }
            : f
        );
      } else {
        awardedFreezes = [...state.inventory.availableFreezes, { ...awardedFreeze, quantity: 1 }];
      }

      return {
        ...state,
        inventory: {
          ...state.inventory,
          availableFreezes: awardedFreezes,
          totalFreezesEarned: state.inventory.totalFreezesEarned + 1,
          lastFreezeReward: action.payload.timestamp,
        },
      };

    default:
      return state;
  }
};

// ============================================================================
// STREAK CONFIG REDUCER
// ============================================================================

interface StreakConfigWrapper {
  config: StreakConfig;
  isLoading: boolean;
  error: string | null;
}

const initialStreakConfigWrapper: StreakConfigWrapper = {
  config: DEFAULT_STREAK_CONFIG,
  isLoading: false,
  error: null,
};

export const streakConfigReducer = (
  state: StreakConfigWrapper = initialStreakConfigWrapper,
  action: any
): StreakConfigWrapper => {
  switch (action.type) {
    case ActionTypes.STREAK_CONFIG_UPDATE:
      return {
        ...state,
        config: {
          ...state.config,
          ...action.payload,
        },
      };

    case ActionTypes.STREAK_CONFIG_RESET:
      return {
        ...state,
        config: DEFAULT_STREAK_CONFIG,
      };

    default:
      return state;
  }
};

// ============================================================================
// STREAK ANALYTICS REDUCER
// ============================================================================

interface StreakAnalyticsWrapper {
  analytics: StreakAnalytics;
  isLoading: boolean;
  error: string | null;
}

const initialStreakAnalyticsWrapper: StreakAnalyticsWrapper = {
  analytics: {
    totalStreaksStarted: 0,
    totalStreaksCompleted: 0,
    averageStreakLength: 0,
    longestStreak: 0,
    currentDayStreak: 0,
    currentWeekStreak: 0,
    currentMonthStreak: 0,
    totalBonusPointsEarned: 0,
    totalFreezesUsed: 0,
    mostCommonBreakPoint: 0,
    streakCompletionRate: 0,
  },
  isLoading: false,
  error: null,
};

export const streakAnalyticsReducer = (
  state: StreakAnalyticsWrapper = initialStreakAnalyticsWrapper,
  action: any
): StreakAnalyticsWrapper => {
  switch (action.type) {
    case ActionTypes.STREAK_ANALYTICS_UPDATE:
      return {
        ...state,
        analytics: {
          ...state.analytics,
          ...action.payload,
        },
      };

    case ActionTypes.STREAK_START:
      return {
        ...state,
        analytics: {
          ...state.analytics,
          totalStreaksStarted: state.analytics.totalStreaksStarted + 1,
        },
      };

    case ActionTypes.STREAK_END:
      return {
        ...state,
        analytics: {
          ...state.analytics,
          totalStreaksCompleted: state.analytics.totalStreaksCompleted + 1,
        },
      };

    default:
      return state;
  }
};

// ============================================================================
// ROOT STREAK REDUCER
// ============================================================================

export interface StreakRootState {
  streakState: StreakStateWrapper;
  freezeInventory: FreezeInventoryWrapper;
  streakConfig: StreakConfigWrapper;
  streakAnalytics: StreakAnalyticsWrapper;
}

const initialStreakRootState: StreakRootState = {
  streakState: initialStreakStateWrapper,
  freezeInventory: initialFreezeInventoryWrapper,
  streakConfig: initialStreakConfigWrapper,
  streakAnalytics: initialStreakAnalyticsWrapper,
};

export const streakRootReducer = (
  state: StreakRootState = initialStreakRootState,
  action: any
): StreakRootState => {
  return {
    streakState: streakStateReducer(state.streakState, action),
    freezeInventory: freezeInventoryReducer(state.freezeInventory, action),
    streakConfig: streakConfigReducer(state.streakConfig, action),
    streakAnalytics: streakAnalyticsReducer(state.streakAnalytics, action),
  };
};
