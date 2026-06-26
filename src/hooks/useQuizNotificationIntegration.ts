/**
 * Quiz Notification Integration Hook
 *
 * Provides easy integration of quiz notifications with quiz lifecycle events:
 * - Quiz started (with first quiz detection)
 * - Quiz completed (with achievement tracking)
 * - Quiz abandoned (with continued reminders)
 * - Quiz paused (with resume reminders)
 *
 * Usage:
 * ```tsx
 * const { handleQuizStart, handleQuizComplete } = useQuizNotificationIntegration();
 *
 * // When quiz starts
 * await handleQuizStart(quizId, quizTitle, quizType, deadline);
 *
 * // When quiz completes
 * await handleQuizComplete(quizId, score, accuracy, streak, quizTitle, topics);
 * ```
 */

import { useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  onQuizStarted,
  onQuizCompleted,
  onQuizAbandoned,
  onQuizPaused,
} from '@/services/quizNotificationIntegration';
import { markFirstActionCompleted } from '@/services/notificationPermissionManager';

export interface QuizStartOptions {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: Date;
  isResumed?: boolean;
}

export interface QuizCompletionOptions {
  quizId: string;
  score: number;
  accuracy: number;
  streak?: number;
  achievement?: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  topicsCovered?: string[];
  totalQuestions?: number;
}

export interface QuizAbandonOptions {
  quizId: string;
  quizTitle?: string;
  progress?: number; // 0-1
}

export interface QuizPauseOptions {
  quizId: string;
  quizTitle?: string;
  progress?: number; // 0-1
}

export function useQuizNotificationIntegration() {
  /**
   * Check if this is the user's first quiz
   */
  const checkIsFirstQuiz = useCallback(async (): Promise<boolean> => {
    try {
      const hasCompletedQuizBefore = await AsyncStorage.getItem('@has_completed_quiz_before');
      return !hasCompletedQuizBefore;
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to check first quiz status:', error);
      return false;
    }
  }, []);

  /**
   * Mark that user has completed a quiz
   */
  const markQuizCompleted = useCallback(async () => {
    try {
      await AsyncStorage.setItem('@has_completed_quiz_before', 'true');
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to mark quiz completed:', error);
    }
  }, []);

  /**
   * Handle quiz started event
   */
  const handleQuizStart = useCallback(async (options: QuizStartOptions) => {
    try {
      const {
        quizId,
        quizTitle = 'Quiz',
        quizType = 'solo',
        deadline,
        isResumed = false,
      } = options;

      // Only track starts (not resumes)
      if (!isResumed) {
        const isFirstQuiz = await checkIsFirstQuiz();

        // Call notification integration
        await onQuizStarted(
          quizId,
          quizTitle,
          quizType,
          deadline
        );

        // If it's the first quiz, mark first action as completed for notification permissions
        if (isFirstQuiz) {
          await markFirstActionCompleted('quiz', quizId);
          console.log('[QuizNotificationIntegration] First quiz detected and tracked');
        }

        console.log(`[QuizNotificationIntegration] Quiz started: ${quizId} (first: ${isFirstQuiz})`);
      }
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to handle quiz start:', error);
      // Don't throw - notifications shouldn't break the quiz flow
    }
  }, [checkIsFirstQuiz]);

  /**
   * Handle quiz completed event
   */
  const handleQuizComplete = useCallback(async (options: QuizCompletionOptions) => {
    try {
      const {
        quizId,
        score,
        accuracy,
        streak,
        achievement,
        quizTitle = 'Quiz',
        quizType = 'solo',
        topicsCovered = [],
        totalQuestions,
      } = options;

      // Mark that user has completed a quiz
      await markQuizCompleted();

      // Determine achievement level based on score
      let achievementText = achievement;
      if (!achievementText && score >= 90) {
        achievementText = 'Excellent Work!';
      } else if (!achievementText && score >= 70) {
        achievementText = 'Good Job!';
      }

      // Call notification integration
      await onQuizCompleted({
        quizId,
        quizTitle,
        quizType,
        score,
        accuracy,
        streak,
        achievement: achievementText,
        topicsCovered,
      });

      console.log(`[QuizNotificationIntegration] Quiz completed: ${quizId} (${score}%)`);
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to handle quiz completion:', error);
      // Don't throw - notifications shouldn't break the quiz flow
    }
  }, [markQuizCompleted]);

  /**
   * Handle quiz abandoned event
   */
  const handleQuizAbandon = useCallback(async (options: QuizAbandonOptions) => {
    try {
      const {
        quizId,
        quizTitle = 'Quiz',
        progress = 0,
      } = options;

      await onQuizAbandoned(quizId, quizTitle);

      console.log(`[QuizNotificationIntegration] Quiz abandoned: ${quizId} (${Math.round(progress * 100)}% complete)`);
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to handle quiz abandonment:', error);
      // Don't throw - notifications shouldn't break the quiz flow
    }
  }, []);

  /**
   * Handle quiz paused event
   */
  const handleQuizPause = useCallback(async (options: QuizPauseOptions) => {
    try {
      const {
        quizId,
        quizTitle = 'Quiz',
        progress = 0.5,
      } = options;

      await onQuizPaused(quizId, quizTitle, progress);

      console.log(`[QuizNotificationIntegration] Quiz paused: ${quizId} (${Math.round(progress * 100)}% complete)`);
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to handle quiz pause:', error);
      // Don't throw - notifications shouldn't break the quiz flow
    }
  }, []);

  /**
   * Cleanup function for when user navigates away without completing
   * This should be called in useEffect cleanup
   */
  const handleQuizCleanup = useCallback(async (quizId: string, progress: number, completed: boolean) => {
    try {
      if (!completed && progress > 0) {
        // Quiz was abandoned
        await handleQuizAbandon({ quizId, progress });
      }
    } catch (error) {
      console.error('[QuizNotificationIntegration] Failed to handle quiz cleanup:', error);
    }
  }, [handleQuizAbandon]);

  return {
    handleQuizStart,
    handleQuizComplete,
    handleQuizAbandon,
    handleQuizPause,
    handleQuizCleanup,
    checkIsFirstQuiz,
  };
}