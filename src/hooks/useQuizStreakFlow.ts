/**
 * useQuizStreakFlow Hook
 *
 * Custom hook that simplifies the integration between quiz flow and streak tracking.
 * Provides convenient methods for processing answers, managing freezes, and handling streak events.
 *
 * @author Task #112
 * @version 1.0.0
 */

import { useCallback, useRef, useEffect } from 'react';
import { useStreakTracker } from './useStreakTracker';
import { useQuizFlow } from '@/context/QuizFlowContext';
import {
  StreakCalculationResult,
  FreezeActivationResult,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';
import { streakUtils } from '@/utils/streakTrackerUtils';
import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';
import { calculatePoints } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

interface UseQuizStreakFlowProps {
  /**
   * Whether to auto-load streak data on mount
   */
  autoLoad?: boolean;

  /**
   * Callback when streak is updated
   */
  onStreakUpdate?: (streak: number, tier: string) => void;

  /**
   * Callback when streak is lost
   */
  onStreakLost?: (finalStreak: number) => void;

  /**
   * Callback when tier is upgraded
   */
  onTierUpgrade?: (newTier: string, previousTier: string) => void;

  /**
   * Callback when freeze is activated
   */
  onFreezeActivated?: (success: boolean) => void;

  /**
   * Callback when milestone is reached
   */
  onMilestone?: (streak: number, milestone: number) => void;
}

interface UseQuizStreakFlowReturn {
  // State
  currentStreak: number;
  streakTier: string;
  bonusMultiplier: number;
  freezeActive: boolean;
  hasAvailableFreezes: boolean;
  isLoading: boolean;

  // Actions
  processQuizAnswer: (isCorrect: boolean, difficulty?: string, timeSpent?: number) => Promise<StreakCalculationResult>;
  activateStreakFreeze: (freezeId?: string) => Promise<FreezeActivationResult>;
  showStreakWarning: () => void;
  calculateQuizScoreWithBonus: (baseScore: number) => number;

  // Utilities
  getCurrentStreak: () => number;
  getStreakTier: () => string;
  getBonusMultiplier: () => number;
  isFreezeActive: () => boolean;
  hasAvailableFreezes: () => boolean;
  calculateTotalPoints: (basePoints: number) => number;
}

// ============================================================================
// STREAK MILESTONES
// ============================================================================

const STREAK_MILESTONES = [5, 10, 15, 20, 25, 30, 50, 100];

const WARNING_CONFIG = {
  showWarningOnWrongAnswer: true,
  warningThreshold: 3,
  celebrateMilestones: true,
  celebrateTierUpgrades: true,
};

// ============================================================================
// MAIN HOOK
// ============================================================================

export const useQuizStreakFlow = (props: UseQuizStreakFlowProps = {}): UseQuizStreakFlowReturn => {
  const {
    autoLoad = true,
    onStreakUpdate,
    onStreakLost,
    onTierUpgrade,
    onFreezeActivated,
    onMilestone,
  } = props;

  // Initialize streak tracker
  const {
    streakState,
    freezeInventory,
    processAnswer,
    activateFreeze,
    getCurrentStreak,
    getStreakTier,
    getBonusMultiplier,
    isFreezeActive,
    hasAvailableFreezes,
    calculateTotalPoints,
    isLoading,
  } = useStreakTracker(autoLoad);

  // Get quiz flow context
  const quizFlow = useQuizFlow();

  // Track previous state for comparisons
  const previousStreakRef = useRef<number>(0);
  const previousTierRef = useRef<string>('bronze');

  // ============================================================================
  // QUIZ ANSWER PROCESSING WITH STREAK UPDATES
  // ============================================================================

  /**
   * Process quiz answer through the streak tracker
   * Integrates with quiz flow to update streak based on answer correctness
   */
  const processQuizAnswer = useCallback(
    async (
      isCorrect: boolean,
      difficulty: string = 'medium',
      timeSpent?: number
    ): Promise<StreakCalculationResult> => {
      try {
        // Calculate base points for this question
        const basePoints = calculatePoints(difficulty, false);

        // Process answer through streak tracker
        const calculationResult = await processAnswer(isCorrect, basePoints);

        // Get previous state
        const previousStreak = previousStreakRef.current;
        const previousTier = previousTierRef.current;

        // Handle correct answer
        if (isCorrect) {
          // Check for tier upgrade
          if (calculationResult.isTierUpgrade) {
            if (onTierUpgrade) {
              onTierUpgrade(calculationResult.tier, calculationResult.previousTier!);
            }

            // Trigger haptic feedback
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            // Log tier upgrade
            console.log(`🎉 Tier Upgraded: ${previousTier} → ${calculationResult.tier}`);
          }

          // Check for milestones
          const milestone = STREAK_MILESTONES.find((m) => calculationResult.newStreak === m);
          if (milestone && WARNING_CONFIG.celebrateMilestones) {
            if (onMilestone) {
              onMilestone(calculationResult.newStreak, milestone);
            }

            // Trigger haptic feedback
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            // Log milestone
            console.log(`🏆 Milestone Reached: ${milestone} streak!`);
          }

          // Update callback
          if (onStreakUpdate) {
            onStreakUpdate(calculationResult.newStreak, calculationResult.tier);
          }
        }

        // Handle wrong answer
        if (!isCorrect) {
          // Check if streak was lost
          if (calculationResult.newStreak === 0 && previousStreak > 0) {
            if (onStreakLost) {
              onStreakLost(previousStreak);
            }

            // Trigger haptic feedback
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

            // Log streak loss
            console.log(`💔 Streak Lost: ${previousStreak} streak ended`);
          } else if (calculationResult.newStreak === previousStreak) {
            // Streak was protected by freeze
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            console.log(`❄️ Streak Protected by Freeze`);
          }
        }

        // Update refs
        previousStreakRef.current = calculationResult.newStreak;
        previousTierRef.current = calculationResult.tier;

        return calculationResult;
      } catch (error) {
        console.error('[useQuizStreakFlow] Error processing answer:', error);
        throw error;
      }
    },
    [
      processAnswer,
      onStreakUpdate,
      onStreakLost,
      onTierUpgrade,
      onMilestone,
    ]
  );

  // ============================================================================
  // STREAK FREEZE ACTIVATION
  // ============================================================================

  /**
   * Activate streak freeze to protect current streak
   */
  const activateStreakFreezeFlow = useCallback(
    async (freezeId?: string): Promise<FreezeActivationResult> => {
      try {
        const result = await activateFreeze(freezeId);

        if (result.success) {
          // Trigger haptic feedback
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

          // Callback
          if (onFreezeActivated) {
            onFreezeActivated(true);
          }

          console.log('✅ Freeze activated successfully');
        } else {
          // Show error message
          Alert.alert('Freeze Activation Failed', result.message);

          // Callback
          if (onFreezeActivated) {
            onFreezeActivated(false);
          }

          console.log('❌ Freeze activation failed:', result.message);
        }

        return result;
      } catch (error) {
        console.error('[useQuizStreakFlow] Error activating freeze:', error);

        // Show error message
        Alert.alert('Freeze Error', 'Failed to activate freeze. Please try again.');

        // Callback
        if (onFreezeActivated) {
          onFreezeActivated(false);
        }

        return {
          success: false,
          message: 'Failed to activate freeze',
          remainingTurns: 0,
          activeFreeze: null,
        };
      }
    },
    [activateFreeze, onFreezeActivated]
  );

  // ============================================================================
  // STREAK WARNINGS
  // ============================================================================

  /**
   * Show streak warning when at risk
   */
  const showStreakWarningFlow = useCallback(() => {
    const currentStreak = getCurrentStreak();
    const hasFreezes = hasAvailableFreezes();

    // Only show warning if streak is significant and freezes are available
    if (currentStreak >= WARNING_CONFIG.warningThreshold && hasFreezes && WARNING_CONFIG.showWarningOnWrongAnswer) {
      // Trigger haptic feedback
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      // Show alert
      Alert.alert(
        '⚠️ Streak at Risk!',
        `You have a ${currentStreak} streak! Activate a freeze to protect it?`,
        [
          {
            text: 'Let it end',
            style: 'destructive',
            onPress: () => {
              console.log('User chose to let streak end');
            },
          },
          {
            text: 'Protect Streak',
            style: 'default',
            onPress: async () => {
              await activateStreakFreezeFlow();
            },
          },
        ]
      );
    }
  }, [getCurrentStreak, hasAvailableFreezes, activateStreakFreezeFlow]);

  // ============================================================================
  // QUIZ SCORE CALCULATION
  // ============================================================================

  /**
   * Calculate quiz score with streak bonus
   */
  const calculateQuizScoreWithBonus = useCallback(
    (baseScore: number): number => {
      const totalPoints = calculateTotalPoints(baseScore);
      const bonusMultiplier = getBonusMultiplier();
      const currentStreak = getCurrentStreak();

      console.log(
        `📊 Score Calculation: ${baseScore} → ${totalPoints} (${bonusMultiplier}x multiplier, ${currentStreak} streak)`
      );

      return totalPoints;
    },
    [calculateTotalPoints, getBonusMultiplier, getCurrentStreak]
  );

  // ============================================================================
  // QUIZ FLOW INTEGRATION
  // ============================================================================

  /**
   * Setup quiz flow callbacks
   * Automatically integrates with quiz progress updates
   */
  useEffect(() => {
    if (!quizFlow.currentQuiz) return;

    // Set up quiz progress callback to monitor answers
    // This is handled by the processQuizAnswer function
    // which should be called from the quiz screen's answer handler
  }, [quizFlow.currentQuiz]);

  // ============================================================================
  // RETURN VALUE
  // ============================================================================

  return {
    // State
    currentStreak: streakState.currentStreak,
    streakTier: streakState.streakTier,
    bonusMultiplier: getBonusMultiplier(),
    freezeActive: streakState.freezeActive,
    hasAvailableFreezes: freezeInventory.availableFreezes.length > 0,
    isLoading,

    // Actions
    processQuizAnswer,
    activateStreakFreeze: activateStreakFreezeFlow,
    showStreakWarning: showStreakWarningFlow,
    calculateQuizScoreWithBonus,

    // Utilities
    getCurrentStreak,
    getStreakTier,
    getBonusMultiplier,
    isFreezeActive,
    hasAvailableFreezes,
    calculateTotalPoints,
  };
};

export default useQuizStreakFlow;