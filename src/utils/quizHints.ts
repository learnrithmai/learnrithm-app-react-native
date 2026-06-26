/**
 * Quiz Hint System Utilities
 *
 * Provides functions for:
 * - Hint availability checking
 * - Hint usage tracking
 * - Score penalty calculation
 * - Hint limit enforcement
 */

import {
  QuizHint,
  HintState,
  HintConfig,
  HintUsage,
  HintPenaltyResult,
  DEFAULT_HINT_CONFIG,
} from '@/types/quizHints';

/**
 * Calculate score penalty for using a hint
 * @param originalPoints - Original points for the question
 * @param penaltyPercentage - Percentage to deduct (default from config)
 * @param hint - Optional hint object with specific penalty
 * @returns Penalty calculation result
 */
export function calculateHintPenalty(
  originalPoints: number,
  penaltyPercentage?: number,
  hint?: QuizHint
): HintPenaltyResult {
  const penalty = hint?.penalty || penaltyPercentage || DEFAULT_HINT_CONFIG.defaultPenalty;
  const penaltyAmount = Math.round((originalPoints * penalty) / 100);
  const finalPoints = Math.max(0, originalPoints - penaltyAmount);

  return {
    originalPoints,
    penalty: penaltyAmount,
    finalPoints,
    penaltyPercentage: penalty,
  };
}

/**
 * Check if a hint can be used
 * @param hint - The hint to check
 * @param hintState - Current hint state
 * @param config - Hint configuration
 * @returns Object with allowed flag and optional reason
 */
export function canUseHint(
  hint: QuizHint,
  hintState: HintState,
  config: HintConfig = DEFAULT_HINT_CONFIG
): { allowed: boolean; reason?: string } {
  // Check global hint limit
  if (hintState.remainingHints <= 0) {
    return { allowed: false, reason: 'No hints remaining for this quiz' };
  }

  // Check if hint was already used
  const alreadyUsed = hintState.hintsUsed.some((used) => used.hintId === hint.id);
  if (alreadyUsed) {
    return { allowed: false, reason: 'You have already used this hint' };
  }

  // Check per-question limit
  const hintsUsedForQuestion = hintState.hintsUsed.filter(
    (used) => used.questionId === hint.questionId
  ).length;

  if (hintsUsedForQuestion >= config.maxHintsPerQuestion) {
    return {
      allowed: false,
      reason: `You have reached the hint limit (${config.maxHintsPerQuestion}) for this question`,
    };
  }

  return { allowed: true };
}

/**
 * Track hint usage and update state
 * @param hint - The hint being used
 * @param hintState - Current hint state
 * @param penaltyApplied - Penalty amount being applied
 * @returns Updated hint state
 */
export function trackHintUsage(
  hint: QuizHint,
  hintState: HintState,
  penaltyApplied: number
): HintState {
  const hintUsage: HintUsage = {
    questionId: hint.questionId,
    hintId: hint.id,
    usedAt: Date.now(),
    penaltyApplied,
  };

  const hintsUsedForQuestion = hintState.hintsUsed.filter(
    (used) => used.questionId === hint.questionId
  ).length;

  return {
    hintsUsed: [...hintState.hintsUsed, hintUsage],
    totalPenalty: hintState.totalPenalty + penaltyApplied,
    remainingHints: Math.max(0, hintState.remainingHints - 1),
    hintsPerQuestion: Math.max(0, hintState.hintsPerQuestion - 1),
  };
}

/**
 * Get hints for a specific question
 * @param questionId - The question ID
 * @param allHints - All available hints
 * @returns Array of hints for the question, sorted by order
 */
export function getHintsForQuestion(questionId: string | number, allHints: QuizHint[]): QuizHint[] {
  return allHints
    .filter((hint) => hint.questionId === questionId)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Get remaining hint count
 * @param hintState - Current hint state
 * @returns Number of remaining hints
 */
export function getRemainingHints(hintState: HintState): number {
  return Math.max(0, hintState.remainingHints);
}

/**
 * Check if hint button should be shown
 * @param questionId - The question ID
 * @param hints - Available hints for the question
 * @param hintState - Current hint state
 * @param config - Hint configuration
 * @returns Whether to show the hint button
 */
export function shouldShowHintButton(
  questionId: string | number,
  hints: QuizHint[],
  hintState: HintState,
  config: HintConfig = DEFAULT_HINT_CONFIG
): boolean {
  // No hints available for this question
  if (hints.length === 0) {
    return false;
  }

  // No global hints remaining
  if (hintState.remainingHints <= 0) {
    return false;
  }

  // All hints for this question have been used
  const unusedHints = hints.filter(
    (hint) => !hintState.hintsUsed.some((used) => used.hintId === hint.id)
  );

  return unusedHints.length > 0;
}

/**
 * Get used hint IDs for a question
 * @param questionId - The question ID
 * @param hintState - Current hint state
 * @returns Array of used hint IDs
 */
export function getUsedHintIds(questionId: string | number, hintState: HintState): string[] {
  return hintState.hintsUsed
    .filter((used) => used.questionId === questionId)
    .map((used) => used.hintId);
}

/**
 * Calculate total penalty for a question
 * @param questionId - The question ID
 * @param hintState - Current hint state
 * @returns Total penalty applied
 */
export function getQuestionPenalty(questionId: string | number, hintState: HintState): number {
  return hintState.hintsUsed
    .filter((used) => used.questionId === questionId)
    .reduce((total, used) => total + used.penaltyApplied, 0);
}

/**
 * Initialize hint state for a new quiz
 * @param config - Hint configuration
 * @returns Initial hint state
 */
export function initializeHintState(config: HintConfig = DEFAULT_HINT_CONFIG): HintState {
  return {
    hintsUsed: [],
    totalPenalty: 0,
    remainingHints: config.maxHintsPerQuiz,
    hintsPerQuestion: config.maxHintsPerQuestion,
  };
}

/**
 * Check if multiple hints are allowed
 * @param config - Hint configuration
 * @returns Whether multiple hints per question are allowed
 */
export function allowMultipleHints(config: HintConfig = DEFAULT_HINT_CONFIG): boolean {
  return config.allowMultipleHints;
}
