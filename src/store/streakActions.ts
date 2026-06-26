/**
 * Streak Action Creators
 *
 * Type-safe action creators for streak tracking state management.
 * Follows Flux Standard Action (FSA) format.
 */

import * as ActionTypes from './streakActionTypes';
import {
  QuizStreakState,
  StreakTier,
  StreakFreeze,
  FreezeInventory,
  StreakBonus,
  StreakReward,
  StreakConfig,
  StreakAnalytics,
  StreakSession,
  StreakCalculationResult,
  FreezeActivationResult,
  StreakHistoryEntry,
} from '@/types/quizStreak';

// ============================================================================
// STREAK TRACKING ACTION CREATORS
// ============================================================================

export const startStreak = (timestamp?: number) => ({
  type: ActionTypes.STREAK_START,
  payload: { timestamp: timestamp || Date.now() },
});

export const endStreak = (reason: 'wrong_answer' | 'quiz_complete' | 'manual') => ({
  type: ActionTypes.STREAK_END,
  payload: { reason, timestamp: Date.now() },
});

export const resetStreak = () => ({
  type: ActionTypes.STREAK_RESET,
  payload: null,
});

export const updateStreak = (updates: Partial<QuizStreakState>) => ({
  type: ActionTypes.STREAK_UPDATE,
  payload: updates,
});

export const incrementStreak = (amount: number = 1) => ({
  type: ActionTypes.STREAK_INCREMENT,
  payload: { amount },
});

export const decrementStreak = (amount: number = 1) => ({
  type: ActionTypes.STREAK_DECREMENT,
  payload: { amount },
});

// ============================================================================
// STREAK FREEZE ACTION CREATORS
// ============================================================================

export const activateStreakFreeze = (freezeId: string) => ({
  type: ActionTypes.STREAK_FREEZE_ACTIVATE,
  payload: { freezeId, timestamp: Date.now() },
});

export const deactivateStreakFreeze = () => ({
  type: ActionTypes.STREAK_FREEZE_DEACTIVATE,
  payload: null,
});

export const addStreakFreeze = (freeze: StreakFreeze) => ({
  type: ActionTypes.STREAK_FREEZE_ADD,
  payload: { freeze },
});

export const removeStreakFreeze = (freezeId: string) => ({
  type: ActionTypes.STREAK_FREEZE_REMOVE,
  payload: { freezeId },
});

export const updateStreakFreeze = (freezeId: string, updates: Partial<StreakFreeze>) => ({
  type: ActionTypes.STREAK_FREEZE_UPDATE,
  payload: { freezeId, updates },
});

export const useStreakFreeze = () => ({
  type: ActionTypes.STREAK_FREEZE_USE,
  payload: { timestamp: Date.now() },
});

export const expireStreakFreeze = () => ({
  type: ActionTypes.STREAK_FREEZE_EXPIRE,
  payload: { timestamp: Date.now() },
});

// ============================================================================
// STREAK BONUS ACTION CREATORS
// ============================================================================

export const claimStreakBonus = (bonusId: string, bonusAmount: number) => ({
  type: ActionTypes.STREAK_BONUS_CLAIM,
  payload: { bonusId, bonusAmount, timestamp: Date.now() },
});

export const updateStreakBonus = (bonusData: Partial<StreakBonus>) => ({
  type: ActionTypes.STREAK_BONUS_UPDATE,
  payload: bonusData,
});

export const unlockStreakBonus = (bonus: StreakBonus) => ({
  type: ActionTypes.STREAK_BONUS_UNLOCK,
  payload: { bonus, timestamp: Date.now() },
});

// ============================================================================
// STREAK TIER ACTION CREATORS
// ============================================================================

export const updateStreakTier = (tier: StreakTier) => ({
  type: ActionTypes.STREAK_TIER_UPDATE,
  payload: { tier, timestamp: Date.now() },
});

export const unlockStreakTier = (newTier: StreakTier, previousTier: StreakTier) => ({
  type: ActionTypes.STREAK_TIER_UNLOCK,
  payload: {
    newTier,
    previousTier,
    timestamp: Date.now(),
  },
});

export const resetStreakTier = () => ({
  type: ActionTypes.STREAK_TIER_RESET,
  payload: null,
});

// ============================================================================
// STREAK HISTORY ACTION CREATORS
// ============================================================================

export const addStreakHistory = (entry: StreakHistoryEntry) => ({
  type: ActionTypes.STREAK_HISTORY_ADD,
  payload: { entry },
});

export const clearStreakHistory = () => ({
  type: ActionTypes.STREAK_HISTORY_CLEAR,
  payload: null,
});

export const updateStreakAnalytics = (analytics: Partial<StreakAnalytics>) => ({
  type: ActionTypes.STREAK_ANALYTICS_UPDATE,
  payload: analytics,
});

// ============================================================================
// STREAK INVENTORY ACTION CREATORS
// ============================================================================

export const updateStreakInventory = (inventory: Partial<FreezeInventory>) => ({
  type: ActionTypes.STREAK_INVENTORY_UPDATE,
  payload: inventory,
});

export const clearStreakInventory = () => ({
  type: ActionTypes.STREAK_INVENTORY_CLEAR,
  payload: null,
});

// ============================================================================
// STREAK SESSION ACTION CREATORS
// ============================================================================

export const startStreakSession = (sessionId: string) => ({
  type: ActionTypes.STREAK_SESSION_START,
  payload: { sessionId, timestamp: Date.now() },
});

export const endStreakSession = (sessionId: string, sessionData: Partial<StreakSession>) => ({
  type: ActionTypes.STREAK_SESSION_END,
  payload: { sessionId, sessionData, timestamp: Date.now() },
});

export const updateStreakSession = (sessionId: string, updates: Partial<StreakSession>) => ({
  type: ActionTypes.STREAK_SESSION_UPDATE,
  payload: { sessionId, updates },
});

// ============================================================================
// STREAK CONFIG ACTION CREATORS
// ============================================================================

export const updateStreakConfig = (config: Partial<StreakConfig>) => ({
  type: ActionTypes.STREAK_CONFIG_UPDATE,
  payload: config,
});

export const resetStreakConfig = () => ({
  type: ActionTypes.STREAK_CONFIG_RESET,
  payload: null,
});

// ============================================================================
// STREAK ERROR ACTION CREATORS
// ============================================================================

export const setStreakError = (error: string) => ({
  type: ActionTypes.STREAK_ERROR_SET,
  payload: { error },
});

export const clearStreakError = () => ({
  type: ActionTypes.STREAK_ERROR_CLEAR,
  payload: null,
});

// ============================================================================
// STREAK PERSISTENCE ACTION CREATORS
// ============================================================================

export const loadStreakState = () => ({
  type: ActionTypes.STREAK_STATE_LOAD,
  payload: null,
});

export const saveStreakState = () => ({
  type: ActionTypes.STREAK_STATE_SAVE,
  payload: null,
});

export const clearStreakState = () => ({
  type: ActionTypes.STREAK_STATE_CLEAR,
  payload: null,
});

// ============================================================================
// COMPLEX ACTION CREATORS
// ============================================================================

/**
 * Action creator for processing a quiz answer and updating streak accordingly
 */
export const processStreakAnswer = (isCorrect: boolean, calculationResult: StreakCalculationResult) => ({
  type: 'STREAK_ANSWER_PROCESS',
  payload: {
    isCorrect,
    calculationResult,
    timestamp: Date.now(),
  },
});

/**
 * Action creator for rewarding streak bonuses
 */
export const rewardStreakBonus = (reward: StreakReward) => ({
  type: 'STREAK_BONUS_REWARD',
  payload: {
    reward,
    timestamp: Date.now(),
  },
});

/**
 * Action creator for streak freeze activation result
 */
export const streakFreezeActivationResult = (result: FreezeActivationResult) => ({
  type: 'STREAK_FREEZE_ACTIVATION_RESULT',
  payload: {
    result,
    timestamp: Date.now(),
  },
});

/**
 * Action creator for daily streak reset
 */
export const resetDailyStreak = () => ({
  type: 'STREAK_DAILY_RESET',
  payload: { timestamp: Date.now() },
});

/**
 * Action creator for awarding streak freeze power-up
 */
export const awardStreakFreeze = (freeze: StreakFreeze, reason: string) => ({
  type: 'STREAK_FREEZE_AWARD',
  payload: {
    freeze,
    reason,
    timestamp: Date.now(),
  },
});

/**
 * Action creator for streak milestone achievement
 */
export const achieveStreakMilestone = (milestone: number, tier: StreakTier) => ({
  type: 'STREAK_MILESTONE_ACHIEVE',
  payload: {
    milestone,
    tier,
    timestamp: Date.now(),
  },
});

/**
 * Action creator for comprehensive streak update after answer
 */
export const updateStreakAfterAnswer = (params: {
  isCorrect: boolean;
  currentStreak: number;
  freezeActive: boolean;
  calculationResult: StreakCalculationResult;
}) => ({
  type: 'STREAK_UPDATE_AFTER_ANSWER',
  payload: {
    ...params,
    timestamp: Date.now(),
  },
});
