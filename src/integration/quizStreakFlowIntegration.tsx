/**
 * Quiz Streak Flow Integration
 *
 * Integration component that connects the streak tracker system with the quiz flow logic.
 * Handles:
 * - Quiz answer processing with streak updates
 * - Streak freeze activation during quiz
 * - Streak celebration animations on milestones
 * - Streak warnings before loss
 * - Quiz completion with streak bonuses
 * - Streak reset protection with freeze
 *
 * @author Task #112
 * @version 1.0.0
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Alert, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useStreakTracker } from '@/hooks/useStreakTracker';
import { useQuizFlow } from '@/context/QuizFlowContext';
import QuizStreakTracker from '@/components/quiz/QuizStreakTracker';
import {
  QuizStreakState,
  FreezeInventory,
  StreakReward,
  StreakCalculationResult,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';
import { streakUtils } from '@/utils/streakTrackerUtils';
import { calculatePoints } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

interface QuizStreakFlowIntegrationProps {
  /**
   * Whether to show the streak tracker UI
   */
  showUI?: boolean;

  /**
   * Whether to use compact mode for the tracker
   */
  compact?: boolean;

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

interface StreakWarningState {
  showWarning: boolean;
  streakAtRisk: number;
  hasFreezeAvailable: boolean;
}

// ============================================================================
// MILESTONE CONFIGURATION
// ============================================================================

const STREAK_MILESTONES = [5, 10, 15, 20, 25, 30, 50, 100];

const WARNING_CONFIG = {
  // Show warning when streak is at risk (freeze available but not activated)
  showWarningOnWrongAnswer: true,
  // Warning threshold - show warning if streak >= this value
  warningThreshold: 3,
  // Show celebration on milestones
  celebrateMilestones: true,
  // Show celebration on tier upgrades
  celebrateTierUpgrades: true,
};

// ============================================================================
// MAIN INTEGRATION COMPONENT
// ============================================================================

export const QuizStreakFlowIntegration: React.FC<QuizStreakFlowIntegrationProps> = ({
  showUI = true,
  compact = false,
  onStreakUpdate,
  onStreakLost,
  onTierUpgrade,
  onFreezeActivated,
  onMilestone,
}) => {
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
  } = useStreakTracker(true);

  // Get quiz flow context
  const quizFlow = useQuizFlow();

  // Local state
  const [warningState, setWarningState] = useState<StreakWarningState>({
    showWarning: false,
    streakAtRisk: 0,
    hasFreezeAvailable: false,
  });
  const [showCelebration, setShowCelebration] = useState(false);
  const [currentReward, setCurrentReward] = useState<StreakReward | null>(null);

  // Track previous state for comparisons
  const previousStreakRef = useRef<number>(0);
  const previousTierRef = useRef<string>('bronze');

  // ============================================================================
  // QUIZ ANSWER PROCESSING WITH STREAK UPDATES
  // ============================================================================

  /**
   * Process quiz answer through the streak tracker
   * Called when user submits an answer in the quiz
   */
  const processQuizAnswerWithStreak = useCallback(async (
    isCorrect: boolean,
    difficulty: string = 'medium',
    timeSpent?: number
  ): Promise<StreakCalculationResult> => {
    try {
      // Calculate base points for this question
      const basePoints = calculatePoints(difficulty, false);

      // Process answer through streak tracker
      const calculationResult = await processAnswer(isCorrect, basePoints);

      // Update previous state refs
      const previousStreak = previousStreakRef.current;
      const previousTier = previousTierRef.current;

      // Handle correct answer
      if (isCorrect) {
        // Check for tier upgrade
        if (calculationResult.isTierUpgrade && onTierUpgrade) {
          onTierUpgrade(calculationResult.tier, calculationResult.previousTier!);

          // Trigger haptic feedback for tier upgrade
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

          // Show celebration if enabled
          if (WARNING_CONFIG.celebrateTierUpgrades) {
            const reward = streakUtils.generateStreakReward(
              calculationResult.newStreak,
              calculationResult.tier,
              basePoints
            );
            setCurrentReward(reward);
            setShowCelebration(true);
          }

          // Log tier upgrade
          console.log(`🎉 Tier Upgraded: ${previousTier} → ${calculationResult.tier}`);
        }

        // Check for milestones
        if (WARNING_CONFIG.celebrateMilestones) {
          const milestone = STREAK_MILESTONES.find(m => calculationResult.newStreak === m);
          if (milestone && onMilestone) {
            onMilestone(calculationResult.newStreak, milestone);

            // Trigger haptic feedback for milestone
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            // Show celebration
            const reward = streakUtils.generateStreakReward(
              calculationResult.newStreak,
              calculationResult.tier,
              basePoints
            );
            setCurrentReward(reward);
            setShowCelebration(true);

            console.log(`🏆 Milestone Reached: ${milestone} streak!`);
          }
        }

        // Update callback
        if (onStreakUpdate) {
          onStreakUpdate(calculationResult.newStreak, calculationResult.tier);
        }

        // Update refs
        previousStreakRef.current = calculationResult.newStreak;
        previousTierRef.current = calculationResult.tier;
      }

      // Handle wrong answer
      if (!isCorrect) {
        // Check if streak was lost
        if (calculationResult.newStreak === 0 && previousStreak > 0) {
          if (onStreakLost) {
            onStreakLost(previousStreak);
          }

          // Trigger haptic feedback for streak loss
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

          console.log(`💔 Streak Lost: ${previousStreak} streak ended`);
        } else if (calculationResult.newStreak === previousStreak) {
          // Streak was protected by freeze
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          console.log(`❄️ Streak Protected by Freeze`);
        }

        // Update refs
        previousStreakRef.current = calculationResult.newStreak;
        previousTierRef.current = calculationResult.tier;
      }

      return calculationResult;
    } catch (error) {
      console.error('[QuizStreakFlowIntegration] Error processing answer:', error);
      throw error;
    }
  }, [processAnswer, onStreakUpdate, onStreakLost, onTierUpgrade, onMilestone]);

  // ============================================================================
  // STREAK FREEZE ACTIVATION DURING QUIZ
  // ============================================================================

  /**
   * Activate streak freeze to protect current streak
   * Called when user chooses to activate freeze after wrong answer
   */
  const activateStreakFreeze = useCallback(async (): Promise<boolean> => {
    try {
      const result = await activateFreeze();

      if (result.success) {
        // Trigger haptic feedback
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

        // Callback
        if (onFreezeActivated) {
          onFreezeActivated(true);
        }

        console.log('✅ Freeze activated successfully');
        return true;
      } else {
        // Show error message
        Alert.alert('Freeze Activation Failed', result.message);

        // Callback
        if (onFreezeActivated) {
          onFreezeActivated(false);
        }

        console.log('❌ Freeze activation failed:', result.message);
        return false;
      }
    } catch (error) {
      console.error('[QuizStreakFlowIntegration] Error activating freeze:', error);

      // Show error message
      Alert.alert('Freeze Error', 'Failed to activate freeze. Please try again.');

      // Callback
      if (onFreezeActivated) {
        onFreezeActivated(false);
      }

      return false;
    }
  }, [activateFreeze, onFreezeActivated]);

  // ============================================================================
  // STREAK WARNINGS BEFORE LOSS
  // ============================================================================

  /**
   * Show streak warning when at risk
   * Called when user answers incorrectly and streak is at risk
   */
  const showStreakWarning = useCallback(() => {
    const currentStreak = getCurrentStreak();
    const hasFreezes = hasAvailableFreezes();

    // Only show warning if streak is significant and freezes are available
    if (currentStreak >= WARNING_CONFIG.warningThreshold && hasFreezes && WARNING_CONFIG.showWarningOnWrongAnswer) {
      setWarningState({
        showWarning: true,
        streakAtRisk: currentStreak,
        hasFreezeAvailable: hasFreezes,
      });

      // Trigger haptic feedback
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      // Show alert (platform-specific)
      if (Platform.OS === 'ios') {
        Alert.alert(
          '⚠️ Streak at Risk!',
          `You have a ${currentStreak} streak! Activate a freeze to protect it?`,
          [
            {
              text: 'Let it end',
              style: 'destructive',
              onPress: () => {
                setWarningState({ showWarning: false, streakAtRisk: 0, hasFreezeAvailable: false });
              },
            },
            {
              text: 'Protect Streak',
              style: 'default',
              onPress: async () => {
                const success = await activateStreakFreeze();
                if (success) {
                  setWarningState({ showWarning: false, streakAtRisk: 0, hasFreezeAvailable: false });
                }
              },
            },
          ]
        );
      } else {
        // Android simpler alert
        Alert.alert(
          'Streak at Risk!',
          `Activate freeze to protect your ${currentStreak} streak?`,
          [
            { text: 'No', style: 'cancel' },
            { text: 'Yes', onPress: async () => await activateStreakFreeze() },
          ]
        );
      }
    }
  }, [getCurrentStreak, hasAvailableFreezes, activateStreakFreeze]);

  // ============================================================================
  // QUIZ COMPLETION WITH STREAK BONUSES
  // ============================================================================

  /**
   * Calculate total points with streak bonus
   * Called when quiz is completed to calculate final score
   */
  const calculateQuizScoreWithStreak = useCallback((baseScore: number): number => {
    const totalPoints = calculateTotalPoints(baseScore);
    const bonusMultiplier = getBonusMultiplier();
    const currentStreak = getCurrentStreak();

    console.log(`📊 Score Calculation: ${baseScore} → ${totalPoints} (${bonusMultiplier}x multiplier, ${currentStreak} streak)`);

    return totalPoints;
  }, [calculateTotalPoints, getBonusMultiplier, getCurrentStreak]);

  // ============================================================================
  // QUIZ FLOW INTEGRATION
  // ============================================================================

  /**
   * Setup quiz flow callbacks
   * This integrates with QuizFlowContext to monitor quiz progress
   */
  useEffect(() => {
    if (!quizFlow.currentQuiz) return;

    // Set up quiz progress callback to monitor answers
    const setupQuizCallbacks = async () => {
      // We'll integrate with quiz flow when answers are submitted
      // This is handled by the processQuizAnswerWithStreak function
      // which should be called from the quiz screen's answer handler
    };

    setupQuizCallbacks();
  }, [quizFlow.currentQuiz]);

  // ============================================================================
  // CLEANUP CELEBRATION ANIMATION
  // ============================================================================

  /**
   * Hide celebration animation after timeout
   */
  useEffect(() => {
    if (showCelebration) {
      const timer = setTimeout(() => {
        setShowCelebration(false);
        setCurrentReward(null);
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [showCelebration]);

  // ============================================================================
  // RENDER
  // ============================================================================

  if (isLoading) {
    return null; // Don't render anything while loading
  }

  return (
    <View style={{ position: 'absolute', pointerEvents: 'box-none' }}>
      {/* Streak Tracker UI */}
      {showUI && (
        <QuizStreakTracker
          streakState={streakState}
          freezeInventory={freezeInventory}
          onActivateFreeze={activateStreakFreeze}
          showAnimation={showCelebration}
          compact={compact}
        />
      )}

      {/* Celebration Animation */}
      {showCelebration && currentReward && (
        <View style={{
          position: 'absolute',
          top: 100,
          right: 10,
          zIndex: 1000,
        }}>
          {/* Reward animation is handled by QuizStreakTracker component */}
        </View>
      )}
    </View>
  );
};

// ============================================================================
// UTILITY HOOKS
// ============================================================================

/**
 * Custom hook for using the streak flow integration
 * Provides convenient methods for integrating with quiz screens
 */
export const useQuizStreakFlow = () => {
  const integrationRef = useRef<{
    processQuizAnswerWithStreak: ReturnType<typeof QuizStreakFlowIntegration>;
    activateStreakFreeze: ReturnType<typeof QuizStreakFlowIntegration>;
    showStreakWarning: ReturnType<typeof QuizStreakFlowIntegration>;
    calculateQuizScoreWithStreak: ReturnType<typeof QuizStreakFlowIntegration>;
  } | null>(null);

  return {
    /**
     * Process quiz answer with streak tracking
     * Call this when user submits an answer
     */
    processQuizAnswer: async (isCorrect: boolean, difficulty?: string, timeSpent?: number) => {
      if (!integrationRef.current) {
        throw new Error('QuizStreakFlowIntegration not initialized');
      }
      return await integrationRef.current.processQuizAnswerWithStreak(isCorrect, difficulty, timeSpent);
    },

    /**
     * Activate streak freeze
     * Call this when user chooses to protect their streak
     */
    activateFreeze: async () => {
      if (!integrationRef.current) {
        throw new Error('QuizStreakFlowIntegration not initialized');
      }
      return await integrationRef.current.activateStreakFreeze();
    },

    /**
     * Show streak warning
     * Call this to show warning when streak is at risk
     */
    showWarning: () => {
      if (!integrationRef.current) {
        throw new Error('QuizStreakFlowIntegration not initialized');
      }
      return integrationRef.current.showStreakWarning();
    },

    /**
     * Calculate quiz score with streak bonus
     * Call this when quiz is completed
     */
    calculateScore: (baseScore: number) => {
      if (!integrationRef.current) {
        throw new Error('QuizStreakFlowIntegration not initialized');
      }
      return integrationRef.current.calculateQuizScoreWithStreak(baseScore);
    },
  };
};

export default QuizStreakFlowIntegration;