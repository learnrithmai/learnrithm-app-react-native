/**
 * Quiz Hint Management Hook
 *
 * Provides state management and utilities for hint system:
 * - Hint state initialization
 * - Hint usage tracking
 * - Score penalty calculation
 * - Hint availability checking
 */

import { useState, useCallback, useMemo } from 'react';
import {
  HintState,
  HintConfig,
  QuizHint,
  DEFAULT_HINT_CONFIG,
} from '@/types/quizHints';
import {
  calculateHintPenalty,
  canUseHint,
  trackHintUsage,
  getHintsForQuestion,
  getRemainingHints,
  shouldShowHintButton,
  getUsedHintIds,
  getQuestionPenalty,
  initializeHintState,
} from '@/utils/quizHints';

interface UseQuizHintsParams {
  allHints: QuizHint[];
  config?: HintConfig;
  onHintUsed?: (hint: QuizHint, penalty: number) => void;
}

interface UseQuizHintsReturn {
  hintState: HintState;
  useHint: (hint: QuizHint, currentScore: number) => { success: boolean; newScore?: number; error?: string };
  getAvailableHints: (questionId: string | number) => QuizHint[];
  getRemainingHintCount: () => number;
  canUseHintForQuestion: (questionId: string | number) => boolean;
  getQuestionHints: (questionId: string | number) => { available: QuizHint[]; used: QuizHint[] };
  getTotalPenalty: () => number;
  getQuestionPenalty: (questionId: string | number) => number;
  resetHints: () => void;
}

export const useQuizHints = ({
  allHints,
  config = DEFAULT_HINT_CONFIG,
  onHintUsed,
}: UseQuizHintsParams): UseQuizHintsReturn => {
  const [hintState, setHintState] = useState<HintState>(() => initializeHintState(config));

  const useHint = useCallback((hint: QuizHint, currentScore: number) => {
    // Check if hint can be used
    const canUse = canUseHint(hint, hintState, config);
    if (!canUse.allowed) {
      return { success: false, error: canUse.reason };
    }

    // Calculate penalty
    const penaltyResult = calculateHintPenalty(currentScore, undefined, hint);
    const newScore = penaltyResult.finalPoints;

    // Update hint state
    setHintState((prevState) => trackHintUsage(hint, prevState, penaltyResult.penalty));

    // Call callback if provided
    if (onHintUsed) {
      onHintUsed(hint, penaltyResult.penalty);
    }

    return { success: true, newScore };
  }, [hintState, config, onHintUsed]);

  const getAvailableHints = useCallback((questionId: string | number) => {
    const questionHints = getHintsForQuestion(questionId, allHints);
    const usedHintIds = getUsedHintIds(questionId, hintState);
    return questionHints.filter((hint) => !usedHintIds.includes(hint.id));
  }, [allHints, hintState]);

  const getRemainingHintCount = useCallback(() => {
    return getRemainingHints(hintState);
  }, [hintState]);

  const canUseHintForQuestion = useCallback((questionId: string | number) => {
    const availableHints = getAvailableHints(questionId);
    return availableHints.length > 0 && hintState.remainingHints > 0;
  }, [getAvailableHints, hintState.remainingHints]);

  const getQuestionHints = useCallback((questionId: string | number) => {
    const questionHints = getHintsForQuestion(questionId, allHints);
    const usedHintIds = getUsedHintIds(questionId, hintState);

    return {
      available: questionHints.filter((hint) => !usedHintIds.includes(hint.id)),
      used: questionHints.filter((hint) => usedHintIds.includes(hint.id)),
    };
  }, [allHints, hintState]);

  const getTotalPenalty = useCallback(() => {
    return hintState.totalPenalty;
  }, [hintState]);

  const resetHints = useCallback(() => {
    setHintState(initializeHintState(config));
  }, [config]);

  return {
    hintState,
    useHint,
    getAvailableHints,
    getRemainingHintCount,
    canUseHintForQuestion,
    getQuestionHints,
    getTotalPenalty,
    getQuestionPenalty: (questionId: string | number) => getQuestionPenalty(questionId, hintState),
    resetHints,
  };
};
