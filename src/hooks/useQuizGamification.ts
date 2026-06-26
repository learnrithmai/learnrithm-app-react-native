/**
 * Quiz Gamification Hook
 *
 * Custom hook for integrating gamification features with quiz completion
 */

import { useState, useCallback, useRef } from 'react';
import { useQuizGamification as useQuizGamificationService } from '@/services/quizGamificationService';
import {
  XPCalculationParams,
  QuizResult,
  QuizXPReward,
  LevelUpCelebration,
  AchievementUnlockEvent,
  DailyChallenge,
} from '@/types/quizGamification';

interface UseQuizGamificationReturn {
  // State
  xpReward: QuizXPReward | null;
  levelUp: LevelUpCelebration | null;
  achievements: AchievementUnlockEvent[];
  dailyChallengeCompleted: boolean;
  dailyChallenge: DailyChallenge | null;
  showGamificationPanel: boolean;
  processingGamification: boolean;

  // Actions
  processQuizGamification: (params: XPCalculationParams, quizResult: QuizResult) => Promise<void>;
  showGamification: () => void;
  hideGamificationPanel: () => void;
  dismissLevelUp: () => void;
  dismissAchievements: () => void;
  startDailyChallenge: (challengeId: string) => Promise<void>;
}

export function useQuizGamification(): UseQuizGamificationReturn {
  const { state, service } = useQuizGamificationService();

  const [xpReward, setXpReward] = useState<QuizXPReward | null>(null);
  const [levelUp, setLevelUp] = useState<LevelUpCelebration | null>(null);
  const [achievements, setAchievements] = useState<AchievementUnlockEvent[]>([]);
  const [dailyChallengeCompleted, setDailyChallengeCompleted] = useState(false);
  const [showGamificationPanel, setShowGamificationPanel] = useState(false);
  const [processingGamification, setProcessingGamification] = useState(false);

  const processingRef = useRef(false);

  const processQuizGamification = useCallback(async (
    params: XPCalculationParams,
    quizResult: QuizResult
  ) => {
    if (processingRef.current || !service) {
      return;
    }

    processingRef.current = true;
    setProcessingGamification(true);

    try {
      const result = await service.processQuizResult(params, quizResult);

      setXpReward(result.xpReward);
      setLevelUp(result.levelUp);
      setAchievements(result.achievements);
      setDailyChallengeCompleted(result.dailyChallengeCompleted);

      // Auto-show gamification panel if anything interesting happened
      if (
        result.levelUp ||
        result.achievements.length > 0 ||
        result.dailyChallengeCompleted
      ) {
        setTimeout(() => {
          setShowGamificationPanel(true);
        }, 500);
      }
    } catch (error) {
      console.error('Failed to process quiz gamification:', error);
    } finally {
      setProcessingGamification(false);
      processingRef.current = false;
    }
  }, [service]);

  const showGamification = useCallback(() => {
    setShowGamificationPanel(true);
  }, []);

  const hideGamificationPanel = useCallback(() => {
    setShowGamificationPanel(false);
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUp(null);
  }, []);

  const dismissAchievements = useCallback(async () => {
    if (service && achievements.length > 0) {
      for (const achievement of achievements) {
        await service.markAchievementCelebrationShown(achievement.achievement.id);
      }
    }
    setAchievements([]);
  }, [service, achievements]);

  const startDailyChallenge = useCallback(async (challengeId: string) => {
    if (service) {
      await service.startDailyChallenge(challengeId);
    }
  }, [service]);

  return {
    // State
    xpReward,
    levelUp,
    achievements,
    dailyChallengeCompleted,
    dailyChallenge: state?.dailyChallenge || null,
    showGamificationPanel,
    processingGamification,

    // Actions
    processQuizGamification,
    showGamification,
    hideGamificationPanel,
    dismissLevelUp,
    dismissAchievements,
    startDailyChallenge,
  };
}
