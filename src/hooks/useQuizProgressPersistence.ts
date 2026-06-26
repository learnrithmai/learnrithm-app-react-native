/**
 * Quiz Progress Persistence Hook
 *
 * Custom React hook that provides automatic quiz progress persistence:
 * - Automatically saves quiz state on answer submission
 * - Restores quiz state on app restart
 * - Handles incomplete quizzes
 * - Provides quiz resumption functionality
 * - Manages quiz expiration
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { QuizProgressStorage, QuizState } from '@/services/quizProgressStorage';
import * as Haptics from 'expo-haptics';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizProgressSummary {
  currentQuestion: number;
  answeredQuestions: number;
  score: number;
  timeElapsed: number;
  completionPercentage: number;
}

export interface UseQuizProgressPersistenceReturn {
  // State
  quizState: QuizState | null;
  hasSavedProgress: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  saveProgress: (state: QuizState) => Promise<void>;
  updateAnswer: (questionId: number, answer: number, isCorrect: boolean, points: number) => Promise<void>;
  navigateToQuestion: (index: number) => Promise<void>;
  skipQuestion: (questionId: number) => Promise<void>;
  completeQuiz: (finalScore: number, totalQuestions: number, shouldClear?: boolean) => Promise<void>;
  clearProgress: () => Promise<void>;
  resetQuiz: () => Promise<void>;
  getProgressSummary: () => QuizProgressSummary | null;
  checkForExpiredProgress: () => Promise<boolean>;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const QUIZ_EXPIRATION_MS = 24 * 60 * 60 * 1000; // 24 hours

// ============================================================================
// HOOK
// ============================================================================

export function useQuizProgressPersistence(
  quizId: string,
  options?: {
    autoSaveInterval?: number; // milliseconds
    expirationMs?: number;
    onProgressRestored?: (state: QuizState) => void;
    onProgressExpired?: () => void;
  }
): UseQuizProgressPersistenceReturn {
  const {
    autoSaveInterval = 30000, // Auto-save every 30 seconds
    expirationMs = QUIZ_EXPIRATION_MS,
    onProgressRestored,
    onProgressExpired,
  } = options || {};

  const [quizState, setQuizState] = useState<QuizState | null>(null);
  const [hasSavedProgress, setHasSavedProgress] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ==========================================================================
  // EFFECTS
  // ==========================================================================

  // Load saved progress on mount
  useEffect(() => {
    loadSavedProgress();
  }, [quizId]);

  // Set up auto-save interval
  useEffect(() => {
    if (autoSaveInterval > 0 && quizState && !quizState.isCompleted) {
      autoSaveTimerRef.current = setInterval(() => {
        if (quizState) {
          saveProgressInternal(quizState);
        }
      }, autoSaveInterval);
    }

    return () => {
      if (autoSaveTimerRef.current) {
        clearInterval(autoSaveTimerRef.current);
      }
    };
  }, [quizState, autoSaveInterval]);

  // ==========================================================================
  // INTERNAL METHODS
  // ==========================================================================

  const loadSavedProgress = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const savedState = await QuizProgressStorage.getQuizProgress(quizId);

      if (savedState) {
        // Check if progress is expired
        if (QuizProgressStorage.isQuizExpired(savedState, expirationMs)) {
          await QuizProgressStorage.clearQuizProgress(quizId);
          setHasSavedProgress(false);
          onProgressExpired?.();
        } else {
          setQuizState(savedState);
          setHasSavedProgress(true);
          onProgressRestored?.(savedState);
        }
      } else {
        setHasSavedProgress(false);
      }
    } catch (err: any) {
      console.error('Failed to load saved progress:', err);
      setError(err.message || 'Failed to load progress');
      setHasSavedProgress(false);
    } finally {
      setIsLoading(false);
    }
  }, [quizId, expirationMs, onProgressRestored, onProgressExpired]);

  const saveProgressInternal = useCallback(async (state: QuizState) => {
    try {
      await QuizProgressStorage.saveQuizProgress(state);
      setError(null);
    } catch (err: any) {
      console.error('Failed to save progress:', err);
      setError(err.message || 'Failed to save progress');
    }
  }, []);

  // ==========================================================================
  // PUBLIC METHODS
  // ==========================================================================

  const saveProgress = useCallback(async (state: QuizState) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await saveProgressInternal(state);
      setQuizState(state);
    } catch (err: any) {
      setError(err.message || 'Failed to save progress');
    }
  }, [saveProgressInternal]);

  const updateAnswer = useCallback(async (
    questionId: number,
    answer: number,
    isCorrect: boolean,
    points: number
  ) => {
    try {
      if (!quizState) {
        throw new Error('No active quiz state');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const updatedState: QuizState = {
        ...quizState,
        answers: {
          ...quizState.answers,
          [questionId]: answer,
        },
        score: quizState.score + points,
        streak: isCorrect ? quizState.streak + 1 : 0,
        maxStreak: Math.max(quizState.maxStreak, isCorrect ? quizState.streak + 1 : 0),
        lastUpdated: Date.now(),
      };

      await saveProgressInternal(updatedState);
      setQuizState(updatedState);
    } catch (err: any) {
      setError(err.message || 'Failed to update answer');
    }
  }, [quizState, saveProgressInternal]);

  const navigateToQuestion = useCallback(async (index: number) => {
    try {
      if (!quizState) {
        throw new Error('No active quiz state');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const updatedState: QuizState = {
        ...quizState,
        currentQuestionIndex: index,
        lastUpdated: Date.now(),
      };

      await saveProgressInternal(updatedState);
      setQuizState(updatedState);
    } catch (err: any) {
      setError(err.message || 'Failed to navigate to question');
    }
  }, [quizState, saveProgressInternal]);

  const skipQuestion = useCallback(async (questionId: number) => {
    try {
      if (!quizState) {
        throw new Error('No active quiz state');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const updatedSkipped = quizState.skipped.includes(questionId)
        ? quizState.skipped
        : [...quizState.skipped, questionId];

      const updatedState: QuizState = {
        ...quizState,
        skipped: updatedSkipped,
        currentQuestionIndex: quizState.currentQuestionIndex + 1,
        lastUpdated: Date.now(),
      };

      await saveProgressInternal(updatedState);
      setQuizState(updatedState);
    } catch (err: any) {
      setError(err.message || 'Failed to skip question');
    }
  }, [quizState, saveProgressInternal]);

  const completeQuiz = useCallback(async (
    finalScore: number,
    totalQuestions: number,
    shouldClear: boolean = true
  ) => {
    try {
      if (!quizState) {
        throw new Error('No active quiz state');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      const completedState: QuizState = {
        ...quizState,
        isCompleted: true,
        score: finalScore,
        lastUpdated: Date.now(),
      };

      await saveProgressInternal(completedState);
      setQuizState(completedState);

      if (shouldClear) {
        await QuizProgressStorage.clearQuizProgress(quizId);
        setHasSavedProgress(false);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to complete quiz');
    }
  }, [quizId, quizState, saveProgressInternal]);

  const clearProgress = useCallback(async () => {
    try {
      await QuizProgressStorage.clearQuizProgress(quizId);
      setQuizState(null);
      setHasSavedProgress(false);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to clear progress');
    }
  }, [quizId]);

  const resetQuiz = useCallback(async () => {
    try {
      if (!quizState) {
        throw new Error('No active quiz state');
      }

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const resetState: QuizState = {
        ...quizState,
        currentQuestionIndex: 0,
        answers: {},
        score: 0,
        streak: 0,
        skipped: [],
        startTime: Date.now(),
        lastUpdated: Date.now(),
      };

      await saveProgressInternal(resetState);
      setQuizState(resetState);
    } catch (err: any) {
      setError(err.message || 'Failed to reset quiz');
    }
  }, [quizState, saveProgressInternal]);

  const getProgressSummary = useCallback((): QuizProgressSummary | null => {
    if (!quizState) {
      return null;
    }

    const answeredQuestions = Object.keys(quizState.answers).length;
    const timeElapsed = Date.now() - quizState.startTime;
    const completionPercentage = quizState.metadata?.totalQuestions
      ? Math.round((answeredQuestions / quizState.metadata.totalQuestions) * 100)
      : 0;

    return {
      currentQuestion: quizState.currentQuestionIndex,
      answeredQuestions,
      score: quizState.score,
      timeElapsed,
      completionPercentage,
    };
  }, [quizState]);

  const checkForExpiredProgress = useCallback(async (): Promise<boolean> => {
    try {
      const savedState = await QuizProgressStorage.getQuizProgress(quizId);

      if (savedState && QuizProgressStorage.isQuizExpired(savedState, expirationMs)) {
        await QuizProgressStorage.clearQuizProgress(quizId);
        setHasSavedProgress(false);
        setQuizState(null);
        onProgressExpired?.();
        return true;
      }

      return false;
    } catch (err: any) {
      console.error('Failed to check for expired progress:', err);
      return false;
    }
  }, [quizId, expirationMs, onProgressExpired]);

  return {
    // State
    quizState,
    hasSavedProgress,
    isLoading,
    error,

    // Actions
    saveProgress,
    updateAnswer,
    navigateToQuestion,
    skipQuestion,
    completeQuiz,
    clearProgress,
    resetQuiz,
    getProgressSummary,
    checkForExpiredProgress,
  };
}

export default useQuizProgressPersistence;