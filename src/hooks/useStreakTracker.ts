/**
 * useStreakTracker Hook
 *
 * Custom hook for managing quiz streak tracking with integration into quiz flow.
 * Handles streak updates, freeze activation, and bonus calculations.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import {
  QuizStreakState,
  StreakTier,
  FreezeInventory,
  StreakFreeze,
  StreakReward,
  StreakCalculationResult,
  FreezeActivationResult,
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';
import { streakUtils } from '@/utils/streakTrackerUtils';
import { streakStorage } from '@/services/streakStorage';

// ============================================================================
// HOOK STATE
// ============================================================================

interface UseStreakTrackerState {
  streakState: QuizStreakState;
  freezeInventory: FreezeInventory;
  isLoading: boolean;
  error: string | null;
}

interface UseStreakTrackerReturn extends UseStreakTrackerState {
  // Actions
  processAnswer: (isCorrect: boolean, basePoints?: number) => Promise<StreakCalculationResult>;
  activateFreeze: (freezeId?: string) => Promise<FreezeActivationResult>;
  resetStreak: () => Promise<void>;
  clearAllData: () => Promise<void>;

  // Getters
  getCurrentStreak: () => number;
  getStreakTier: () => StreakTier;
  getBonusMultiplier: () => number;
  isFreezeActive: () => boolean;
  hasAvailableFreezes: () => boolean;

  // Utilities
  calculateTotalPoints: (basePoints: number) => number;
}

// ============================================================================
// MAIN HOOK
// ============================================================================

export const useStreakTracker = (
  autoLoad: boolean = true
): UseStreakTrackerReturn => {
  const [state, setState] = useState<UseStreakTrackerState>({
    streakState: INITIAL_STREAK_STATE,
    freezeInventory: INITIAL_FREEZE_INVENTORY,
    isLoading: autoLoad,
    error: null,
  });

  const isInitialized = useRef(false);

  // Load initial data
  useEffect(() => {
    if (autoLoad && !isInitialized.current) {
      loadStreakData();
      isInitialized.current = true;
    }
  }, [autoLoad]);

  // Load streak data from storage
  const loadStreakData = async () => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const [streakState, freezeInventory] = await Promise.all([
        streakStorage.loadStreakState(),
        streakStorage.loadFreezeInventory(),
      ]);

      // Check if daily streak should be reset
      const config = await streakStorage.loadStreakConfig();
      if (streakUtils.shouldResetDailyStreak(streakState.lastAnswerTime, config.dailyStreakResetTime)) {
        streakState.todayStreakCount = 0;
        await streakStorage.saveStreakState(streakState);
      }

      setState({
        streakState,
        freezeInventory,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      console.error('[useStreakTracker] Failed to load data:', error);
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: 'Failed to load streak data',
      }));
    }
  };

  // Save current state
  const saveState = async () => {
    try {
      await Promise.all([
        streakStorage.saveStreakState(state.streakState),
        streakStorage.saveFreezeInventory(state.freezeInventory),
      ]);
    } catch (error) {
      console.error('[useStreakTracker] Failed to save data:', error);
    }
  };

  // Process quiz answer and update streak
  const processAnswer = useCallback(
    async (isCorrect: boolean, basePoints: number = 100): Promise<StreakCalculationResult> => {
      try {
        const { streakState, freezeInventory } = state;

        // Calculate new streak
        const calculationResult = streakUtils.calculateStreakResult(
          streakState.currentStreak,
          isCorrect,
          streakState.streakTier,
          streakState.freezeActive,
          DEFAULT_STREAK_CONFIG
        );

        // Calculate bonus points
        const bonusPoints = streakUtils.calculateBonusPoints(
          basePoints,
          calculationResult.newStreak,
          calculationResult.tier
        );

        calculationResult.bonusPoints = bonusPoints;

        let updatedStreakState = { ...streakState };
        let updatedFreezeInventory = { ...freezeInventory };

        if (isCorrect) {
          // Handle correct answer
          updatedStreakState = {
            ...updatedStreakState,
            currentStreak: calculationResult.newStreak,
            streakTier: calculationResult.tier,
            lastAnswerCorrect: true,
            lastAnswerTime: Date.now(),
            bestStreak: Math.max(updatedStreakState.bestStreak, calculationResult.newStreak),
            allTimeBestStreak: Math.max(updatedStreakState.allTimeBestStreak, calculationResult.newStreak),
            totalBonusPoints: updatedStreakState.totalBonusPoints + bonusPoints,
          };

          // Haptic feedback for correct answer
          if (calculationResult.newStreak > 0 && calculationResult.newStreak % 5 === 0) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }

          // Award freeze for tier upgrades
          if (calculationResult.isTierUpgrade) {
            const newFreeze: StreakFreeze = {
              freezeId: `freeze_${Date.now()}`,
              name: `${calculationResult.tier} Freeze`,
              description: `Protect your streak for 1 wrong answer`,
              duration: 1,
              icon: '❄️',
              rarity: calculationResult.tier === 'diamond' ? 'legendary' :
                       calculationResult.tier === 'platinum' ? 'epic' :
                       calculationResult.tier === 'gold' ? 'rare' : 'common',
              cost: 0,
              quantity: 1,
              isActive: false,
              activatedAt: null,
              expiresAt: null,
              cooldown: 0,
              lastUsed: null,
            };

            updatedFreezeInventory = streakUtils.awardFreeze(updatedFreezeInventory, newFreeze);
          }
        } else {
          // Handle wrong answer
          if (updatedStreakState.freezeActive) {
            // Use freeze protection
            const freezeResult = streakUtils.processWrongAnswerWithFreeze(updatedFreezeInventory);
            updatedFreezeInventory = freezeResult.inventory;

            if (freezeResult.freezeExpired) {
              updatedStreakState.freezeActive = false;
              updatedStreakState.freezeRemainingTurns = 0;
              updatedStreakState.totalFreezesUsed = updatedStreakState.totalFreezesUsed + 1;
            } else {
              updatedStreakState.freezeRemainingTurns = updatedFreezeInventory.activeFreeze?.duration || 0;
            }

            updatedStreakState.lastAnswerCorrect = false;
            updatedStreakState.lastAnswerTime = Date.now();
          } else {
            // Streak ends
            const historyEntry = streakUtils.createStreakHistoryEntry(
              updatedStreakState.currentStreak,
              false,
              updatedStreakState.totalBonusPoints
            );

            updatedStreakState = {
              ...INITIAL_STREAK_STATE,
              streakHistory: [...updatedStreakState.streakHistory, historyEntry],
              bestStreak: Math.max(updatedStreakState.bestStreak, updatedStreakState.currentStreak),
              allTimeBestStreak: Math.max(updatedStreakState.allTimeBestStreak, updatedStreakState.currentStreak),
              todayStreakCount: updatedStreakState.todayStreakCount,
            };
          }
        }

        setState({
          streakState: updatedStreakState,
          freezeInventory: updatedFreezeInventory,
          isLoading: false,
          error: null,
        });

        // Save to storage
        await saveState();

        return calculationResult;
      } catch (error) {
        console.error('[useStreakTracker] Failed to process answer:', error);
        setState((prev) => ({
          ...prev,
          error: 'Failed to process answer',
        }));
        throw error;
      }
    },
    [state]
  );

  // Activate streak freeze
  const activateFreeze = useCallback(
    async (freezeId?: string): Promise<FreezeActivationResult> => {
      try {
        const { freezeInventory } = state;

        const activationResult = streakUtils.canActivateFreeze(freezeInventory, freezeId);

        if (!activationResult.success || !activationResult.activeFreeze) {
          return activationResult;
        }

        const { success, inventory, result } = streakUtils.activateFreeze(freezeInventory, freezeId);

        if (success) {
          const updatedStreakState = {
            ...state.streakState,
            freezeActive: true,
            freezeRemainingTurns: result.remainingTurns,
          };

          setState({
            streakState: updatedStreakState,
            freezeInventory: inventory,
            isLoading: false,
            error: null,
          });

          await saveState();

          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }

        return result;
      } catch (error) {
        console.error('[useStreakTracker] Failed to activate freeze:', error);
        setState((prev) => ({
          ...prev,
          error: 'Failed to activate freeze',
        }));
        return {
          success: false,
          message: 'Failed to activate freeze',
          remainingTurns: 0,
          activeFreeze: null,
        };
      }
    },
    [state]
  );

  // Reset streak
  const resetStreak = useCallback(async () => {
    try {
      const resetState = {
        ...INITIAL_STREAK_STATE,
        streakHistory: state.streakState.streakHistory,
        bestStreak: state.streakState.bestStreak,
        allTimeBestStreak: state.streakState.allTimeBestStreak,
      };

      setState({
        streakState: resetState,
        freezeInventory: state.freezeInventory,
        isLoading: false,
        error: null,
      });

      await streakStorage.saveStreakState(resetState);
    } catch (error) {
      console.error('[useStreakTracker] Failed to reset streak:', error);
      setState((prev) => ({
        ...prev,
        error: 'Failed to reset streak',
      }));
    }
  }, [state]);

  // Clear all data
  const clearAllData = useCallback(async () => {
    try {
      await streakStorage.clearAllStreakData();

      setState({
        streakState: INITIAL_STREAK_STATE,
        freezeInventory: INITIAL_FREEZE_INVENTORY,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      console.error('[useStreakTracker] Failed to clear data:', error);
      setState((prev) => ({
        ...prev,
        error: 'Failed to clear data',
      }));
    }
  }, []);

  // Getters
  const getCurrentStreak = useCallback(() => state.streakState.currentStreak, [state.streakState.currentStreak]);

  const getStreakTier = useCallback(() => state.streakState.streakTier, [state.streakState.streakTier]);

  const getBonusMultiplier = useCallback(() => {
    const tier = state.streakState.streakTier;
    return DEFAULT_STREAK_CONFIG.tierBonuses[tier].bonusMultiplier;
  }, [state.streakState.streakTier]);

  const isFreezeActive = useCallback(() => state.streakState.freezeActive, [state.streakState.freezeActive]);

  const hasAvailableFreezes = useCallback(() => state.freezeInventory.availableFreezes.length > 0, [state.freezeInventory.availableFreezes.length]);

  const calculateTotalPoints = useCallback((basePoints: number) => {
    return streakUtils.calculateTotalPoints(
      basePoints,
      state.streakState.currentStreak,
      state.streakState.streakTier
    );
  }, [state.streakState.currentStreak, state.streakState.streakTier]);

  return {
    ...state,
    processAnswer,
    activateFreeze,
    resetStreak,
    clearAllData,
    getCurrentStreak,
    getStreakTier,
    getBonusMultiplier,
    isFreezeActive,
    hasAvailableFreezes,
    calculateTotalPoints,
  };
};

export default useStreakTracker;
