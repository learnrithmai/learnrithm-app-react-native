/**
 * useQuizShuffle Hook
 *
 * Custom hook for managing quiz shuffling:
 * - Handles question and option shuffling
 * - Maintains shuffle consistency across re-renders
 * - Provides deshuffling for answer validation
 * - Integrates with quiz session management
 * - Handles retry attempts with new shuffles
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { QuizQuestion } from '@/constants/quizData';
import {
  quizShuffleService,
  type QuizShuffleOptions,
  type ShuffledQuestion,
} from '@/services/quizShuffleService';
import type { ShuffleResult } from '@/utils/quizShuffle';

// ============================================================================
// TYPES
// ============================================================================

export interface UseQuizShuffleResult {
  shuffledQuestions: ShuffledQuestion[];
  isLoading: boolean;
  error: Error | null;
  shuffleInfo: {
    isShuffled: boolean;
    questionsShuffled: boolean;
    optionsShuffled: boolean;
    seed: number;
  } | null;
  deshuffleAnswers: (userAnswers: Record<string, number>) => Record<string, number>;
  getOriginalQuestion: (questionId: string) => QuizQuestion | null;
  reshuffle: (options?: Partial<QuizShuffleOptions>) => Promise<void>;
  clearShuffle: () => Promise<void>;
}

// ============================================================================
// HOOK
// ============================================================================

export function useQuizShuffle(
  questions: QuizQuestion[],
  quizId: string,
  options: QuizShuffleOptions = {}
): UseQuizShuffleResult {
  const {
    userId = 'anonymous',
    attemptNumber = 1,
    shuffleQuestions = true,
    shuffleOptions = true,
    forceNewShuffle = false,
  } = options;

  const [shuffledQuestions, setShuffledQuestions] = useState<ShuffledQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [shuffleResult, setShuffleResult] = useState<ShuffleResult | null>(null);

  const isMounted = useRef(true);
  const shuffleOptionsRef = useRef(options);

  // Update ref when options change
  useEffect(() => {
    shuffleOptionsRef.current = options;
  }, [options]);

  /**
   * Load or create shuffle configuration
   */
  const loadShuffle = useCallback(async () => {
    if (!isMounted.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await quizShuffleService.getShuffleConfiguration(
        questions,
        quizId,
        shuffleOptionsRef.current
      );

      if (!isMounted.current) return;

      setShuffledQuestions(result.questions);
      setShuffleResult(result);
    } catch (err) {
      if (!isMounted.current) return;

      console.error('[useQuizShuffle] Failed to load shuffle:', err);
      setError(err instanceof Error ? err : new Error('Failed to shuffle questions'));

      // Fallback to unshuffled questions
      const fallbackQuestions = questions.map((q, index) => ({
        ...q,
        options: [...q.options],
        originalCorrectAnswer: q.correctAnswer,
        shuffledCorrectAnswer: q.correctAnswer,
        deshuffleMap: Array.from({ length: q.options.length }, (_, i) => i),
      }));

      setShuffledQuestions(fallbackQuestions);
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [questions, quizId]);

  /**
   * Initial load
   */
  useEffect(() => {
    loadShuffle();

    return () => {
      isMounted.current = false;
    };
  }, [loadShuffle]);

  /**
   * Deshuffle user answers for validation
   */
  const deshuffleAnswers = useCallback(
    (userAnswers: Record<string, number>): Record<string, number> => {
      if (!shuffleResult) {
        return userAnswers;
      }

      return quizShuffleService.deshuffleUserAnswers(
        userAnswers,
        quizId,
        userId,
        attemptNumber
      );
    },
    [shuffleResult, quizId, userId, attemptNumber]
  );

  /**
   * Get original question data
   */
  const getOriginalQuestion = useCallback(
    (questionId: string): QuizQuestion | null => {
      if (!shuffleResult) {
        return null;
      }

      return quizShuffleService.getOriginalQuestion(
        questionId,
        quizId,
        userId,
        attemptNumber
      );
    },
    [shuffleResult, quizId, userId, attemptNumber]
  );

  /**
   * Reshuffle with new options
   */
  const reshuffle = useCallback(
    async (newOptions?: Partial<QuizShuffleOptions>) => {
      const combinedOptions: QuizShuffleOptions = {
        ...shuffleOptionsRef.current,
        ...newOptions,
        forceNewShuffle: true,
      };

      setIsLoading(true);
      setError(null);

      try {
        const result = await quizShuffleService.getShuffleConfiguration(
          questions,
          quizId,
          combinedOptions
        );

        if (!isMounted.current) return;

        setShuffledQuestions(result.questions);
        setShuffleResult(result);
      } catch (err) {
        if (!isMounted.current) return;

        console.error('[useQuizShuffle] Failed to reshuffle:', err);
        setError(err instanceof Error ? err : new Error('Failed to reshuffle questions'));
      } finally {
        if (isMounted.current) {
          setIsLoading(false);
        }
      }
    },
    [questions, quizId]
  );

  /**
   * Clear shuffle state
   */
  const clearShuffle = useCallback(async () => {
    try {
      await quizShuffleService.clearShuffleState(quizId, userId, attemptNumber);
      setShuffledQuestions([]);
      setShuffleResult(null);
    } catch (err) {
      console.error('[useQuizShuffle] Failed to clear shuffle:', err);
      setError(err instanceof Error ? err : new Error('Failed to clear shuffle'));
    }
  }, [quizId, userId, attemptNumber]);

  /**
   * Get shuffle info
   */
  const shuffleInfo = shuffleResult
    ? {
        isShuffled:
          shuffleResult.questions.length > 0 &&
          (questions.length !== shuffleResult.questions.length ||
            shuffleResult.questions.some(
              (q, i) => q.question !== questions[i]?.question
            )),
        questionsShuffled: shuffleResult.questions.some(
          (q, i) => q.question !== questions[i]?.question
        ),
        optionsShuffled: shuffleResult.questions.some(
          q => q.deshuffleMap.some((val, idx) => val !== idx)
        ),
        seed: shuffleResult.seed,
      }
    : null;

  return {
    shuffledQuestions,
    isLoading,
    error,
    shuffleInfo,
    deshuffleAnswers,
    getOriginalQuestion,
    reshuffle,
    clearShuffle,
  };
}

// ============================================================================
// CONVENIENCE HOOKS
// ============================================================================

/**
 * Hook for shuffling questions only (not options)
 */
export function useQuestionShuffle(
  questions: QuizQuestion[],
  quizId: string,
  options?: Omit<QuizShuffleOptions, 'shuffleQuestions'>
) {
  return useQuizShuffle(questions, quizId, {
    ...options,
    shuffleQuestions: true,
    shuffleOptions: false,
  });
}

/**
 * Hook for shuffling options only (not questions)
 */
export function useOptionShuffle(
  questions: QuizQuestion[],
  quizId: string,
  options?: Omit<QuizShuffleOptions, 'shuffleOptions'>
) {
  return useQuizShuffle(questions, quizId, {
    ...options,
    shuffleQuestions: false,
    shuffleOptions: true,
  });
}

/**
 * Hook for retry attempt with new shuffle
 */
export function useQuizRetryShuffle(
  questions: QuizQuestion[],
  quizId: string,
  userId: string,
  attemptNumber: number
) {
  return useQuizShuffle(questions, quizId, {
    userId,
    attemptNumber,
    shuffleQuestions: true,
    shuffleOptions: true,
    forceNewShuffle: true,
  });
}

export default useQuizShuffle;
