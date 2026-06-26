/**
 * useQuizRetry Hook
 *
 * Custom hook for managing quiz retry functionality including:
 * - Retry availability checking
 * - Retry count tracking
 * - Retry limit enforcement
 * - Retry state management
 */

import { useCallback, useMemo } from 'react';
import { useQuizStore, useQuizHistory } from '@/store/quizStore';
import {
  retryQuiz,
  retryQuizWithOptions,
  setQuizRetryLimit,
  incrementRetryCount,
  checkRetryAvailability,
  type QuizRetryOptions,
} from '@/store/quizActions';

interface UseQuizRetryOptions {
  maxRetries?: number;
  quizId: string;
}

interface RetryState {
  currentRetries: number;
  remainingRetries: number;
  isRetryAvailable: boolean;
  isRetryLimitReached: boolean;
  retryAttempts: {
    attemptId: string;
    attemptedAt: string;
    score: number;
    passed: boolean;
  }[];
  lastRetryAt?: string;
}

export const useQuizRetry = ({ maxRetries = 3, quizId }: UseQuizRetryOptions) => {
  const { state, dispatch } = useQuizStore();
  const { quizAttempts } = useQuizHistory();

  // Calculate retry state from quiz attempts
  const retryState: RetryState = useMemo(() => {
    const quizAttemptHistory = quizAttempts.filter((attempt) => attempt.quizId === quizId);

    const currentRetries = quizAttemptHistory.length;
    const remainingRetries = Math.max(0, maxRetries - currentRetries);
    const isRetryAvailable = currentRetries < maxRetries && maxRetries > 0;
    const isRetryLimitReached = currentRetries >= maxRetries && maxRetries > 0;

    const retryAttempts = quizAttemptHistory.map((attempt) => ({
      attemptId: attempt.attemptId,
      attemptedAt: attempt.attemptedAt,
      score: attempt.score,
      passed: attempt.passed,
    }));

    const lastRetryAt = quizAttemptHistory.length > 0
      ? quizAttemptHistory[quizAttemptHistory.length - 1].attemptedAt
      : undefined;

    return {
      currentRetries,
      remainingRetries,
      isRetryAvailable,
      isRetryLimitReached,
      retryAttempts,
      lastRetryAt,
    };
  }, [quizAttempts, quizId, maxRetries]);

  // Handle retry with options
  const handleRetry = useCallback((options?: QuizRetryOptions) => {
    if (!retryState.isRetryAvailable) {
      console.warn('[useQuizRetry] Retry not available for quiz:', quizId);
      return;
    }

    if (options && Object.keys(options).length > 0) {
      dispatch(retryQuizWithOptions(quizId, options));
    } else {
      dispatch(retryQuiz(options));
    }

    dispatch(incrementRetryCount(quizId, `retry-${Date.now()}`));
  }, [dispatch, quizId, retryState.isRetryAvailable]);

  // Check retry availability
  const checkAvailability = useCallback(() => {
    dispatch(checkRetryAvailability(quizId));
    return retryState.isRetryAvailable;
  }, [dispatch, quizId, retryState.isRetryAvailable]);

  // Set retry limit for quiz
  const setRetryLimit = useCallback((limit: number) => {
    dispatch(setQuizRetryLimit(quizId, limit));
  }, [dispatch, quizId]);

  // Get retry statistics
  const getRetryStats = useCallback(() => {
    const quizAttemptHistory = quizAttempts.filter((attempt) => attempt.quizId === quizId);

    if (quizAttemptHistory.length === 0) {
      return {
        totalRetries: 0,
        averageScore: 0,
        bestScore: 0,
        improvementRate: 0,
        passedRetries: 0,
      };
    }

    const scores = quizAttemptHistory.map((a) => a.score);
    const passedRetries = quizAttemptHistory.filter((a) => a.passed).length;

    // Calculate improvement rate (if there are multiple attempts)
    let improvementRate = 0;
    if (quizAttemptHistory.length > 1) {
      const firstScore = quizAttemptHistory[0].score;
      const lastScore = quizAttemptHistory[quizAttemptHistory.length - 1].score;
      improvementRate = firstScore > 0 ? ((lastScore - firstScore) / firstScore) * 100 : 0;
    }

    return {
      totalRetries: quizAttemptHistory.length,
      averageScore: scores.reduce((a, b) => a + b, 0) / scores.length,
      bestScore: Math.max(...scores),
      improvementRate,
      passedRetries,
    };
  }, [quizAttempts, quizId]);

  return {
    retryState,
    handleRetry,
    checkAvailability,
    setRetryLimit,
    getRetryStats,
    maxRetries,
    isRetryAvailable: retryState.isRetryAvailable,
    currentRetries: retryState.currentRetries,
    remainingRetries: retryState.remainingRetries,
    isRetryLimitReached: retryState.isRetryLimitReached,
  };
};