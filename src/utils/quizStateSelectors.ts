/**
 * Optimized Quiz State Selectors
 *
 * Memoized selector functions for efficient state access.
 * These selectors prevent unnecessary re-renders by only recalculating when
 * their specific dependencies change.
 */

import { createSelector, MemoizedSelector } from '@reduxjs/toolkit';
import { QuizQuestion } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

interface QuizState {
  frequent: {
    currentQuestionIndex: number;
    selectedAnswer: number | null;
    showFeedback: boolean;
    isCorrect: boolean;
    streak: number;
    score: number;
    questionStartTime: number;
    isSubmitting: boolean;
  };
  rare: {
    questions: QuizQuestion[];
    quizId: string;
    startTime: number;
    completed: boolean;
    results: any;
    userAnswers: Record<number, number>;
    skipped: number[];
    isLoading: boolean;
    loadingMessage: string;
    loadingProgress: number;
    quizError: Error | null;
  };
}

// ============================================================================
// INPUT SELECTORS
// ============================================================================

const selectFrequentState = (state: QuizState) => state.frequent;
const selectRareState = (state: QuizState) => state.rare;

const selectCurrentQuestionIndex = (state: QuizState) => state.frequent.currentQuestionIndex;
const selectSelectedAnswer = (state: QuizState) => state.frequent.selectedAnswer;
const selectShowFeedback = (state: QuizState) => state.frequent.showFeedback;
const selectIsCorrect = (state: QuizState) => state.frequent.isCorrect;
const selectStreak = (state: QuizState) => state.frequent.streak;
const selectScore = (state: QuizState) => state.frequent.score;
const selectIsSubmitting = (state: QuizState) => state.frequent.isSubmitting;

const selectQuestions = (state: QuizState) => state.rare.questions;
const selectQuizId = (state: QuizState) => state.rare.quizId;
const selectStartTime = (state: QuizState) => state.rare.startTime;
const selectCompleted = (state: QuizState) => state.rare.completed;
const selectResults = (state: QuizState) => state.rare.results;
const selectUserAnswers = (state: QuizState) => state.rare.userAnswers;
const selectSkipped = (state: QuizState) => state.rare.skipped;
const selectIsLoading = (state: QuizState) => state.rare.isLoading;
const selectLoadingMessage = (state: QuizState) => state.rare.loadingMessage;
const selectLoadingProgress = (state: QuizState) => state.rare.loadingProgress;
const selectQuizError = (state: QuizState) => state.rare.quizError;

// ============================================================================
// COMPOSED SELECTORS - Question Related
// ============================================================================

/**
 * Get current question object
 * Only recalculates when currentQuestionIndex or questions array changes
 */
export const selectCurrentQuestion = createSelector(
  [selectCurrentQuestionIndex, selectQuestions],
  (currentIndex, questions) => {
    if (questions.length === 0) return null;
    return questions[currentIndex] || null;
  }
);

/**
 * Get current question number (1-indexed)
 */
export const selectCurrentQuestionNumber = createSelector(
  [selectCurrentQuestionIndex],
  (currentIndex) => currentIndex + 1
);

/**
 * Get total number of questions
 */
export const selectTotalQuestions = createSelector(
  [selectQuestions],
  (questions) => questions.length
);

/**
 * Check if there's a next question
 */
export const selectHasNextQuestion = createSelector(
  [selectCurrentQuestionIndex, selectTotalQuestions],
  (currentIndex, total) => currentIndex < total - 1
);

/**
 * Check if there's a previous question
 */
export const selectHasPreviousQuestion = createSelector(
  [selectCurrentQuestionIndex],
  (currentIndex) => currentIndex > 0
);

// ============================================================================
// COMPOSED SELECTORS - Answer Related
// ============================================================================

/**
 * Check if user has selected an answer for current question
 */
export const selectHasSelectedAnswer = createSelector(
  [selectSelectedAnswer],
  (selectedAnswer) => selectedAnswer !== null
);

/**
 * Check if answer can be submitted
 */
export const selectCanSubmitAnswer = createSelector(
  [selectSelectedAnswer, selectIsSubmitting],
  (selectedAnswer, isSubmitting) => selectedAnswer !== null && !isSubmitting
);

/**
 * Get total number of answered questions
 */
export const selectAnsweredCount = createSelector(
  [selectUserAnswers],
  (userAnswers) => Object.keys(userAnswers).length
);

/**
 * Get all answered question indices
 */
export const selectAnsweredIndices = createSelector(
  [selectUserAnswers],
  (userAnswers) => Object.keys(userAnswers).map(Number)
);

// ============================================================================
// COMPOSED SELECTORS - Progress Related
// ============================================================================

/**
 * Calculate quiz progress percentage
 */
export const selectProgressPercentage = createSelector(
  [selectAnsweredCount, selectTotalQuestions],
  (answered, total) => {
    if (total === 0) return 0;
    return Math.round((answered / total) * 100);
  }
);

/**
 * Get progress fraction (e.g., "3/10")
 */
export const selectProgressFraction = createSelector(
  [selectCurrentQuestionNumber, selectTotalQuestions],
  (current, total) => `${current}/${total}`
);

/**
 * Calculate accuracy percentage
 */
export const selectAccuracyPercentage = createSelector(
  [selectResults],
  (results) => {
    if (!results) return 0;
    const { correctAnswers = 0, totalQuestions = 1 } = results;
    return Math.round((correctAnswers / totalQuestions) * 100);
  }
);

// ============================================================================
// COMPOSED SELECTORS - Score Related
// ============================================================================

/**
 * Get current score with streak bonus
 */
export const selectCurrentScoreWithStreak = createSelector(
  [selectScore, selectStreak],
  (score, streak) => {
    // Streak bonus: every 3 correct answers in a row adds bonus points
    const streakBonus = Math.floor(streak / 3) * 5;
    return score + streakBonus;
  }
);

/**
 * Get maximum possible score
 */
export const selectMaxPossibleScore = createSelector(
  [selectTotalQuestions],
  (total) => total * 10 // Assuming 10 points per question
);

/**
 * Get score percentage
 */
export const selectScorePercentage = createSelector(
  [selectScore, selectMaxPossibleScore],
  (score, max) => {
    if (max === 0) return 0;
    return Math.round((score / max) * 100);
  }
);

// ============================================================================
// COMPOSED SELECTORS - Streak Related
// ============================================================================

/**
 * Get streak level for gamification
 */
export const selectStreakLevel = createSelector(
  [selectStreak],
  (streak) => {
    if (streak >= 10) return 'legendary';
    if (streak >= 7) return 'epic';
    if (streak >= 5) return 'great';
    if (streak >= 3) return 'good';
    return 'building';
  }
);

/**
 * Check if streak is at milestone (for special effects)
 */
export const selectIsStreakMilestone = createSelector(
  [selectStreak],
  (streak) => {
    const milestones = [3, 5, 7, 10, 15, 20, 25, 30];
    return milestones.includes(streak);
  }
);

// ============================================================================
// COMPOSED SELECTORS - Skipped Questions
// ============================================================================

/**
 * Get count of skipped questions
 */
export const selectSkippedCount = createSelector(
  [selectSkipped],
  (skipped) => skipped.length
);

/**
 * Check if there are skipped questions
 */
export const selectHasSkippedQuestions = createSelector(
  [selectSkippedCount],
  (count) => count > 0
);

/**
 * Get skipped question indices sorted
 */
export const selectSkippedIndices = createSelector(
  [selectSkipped],
  (skipped) => [...skipped].sort((a, b) => a - b)
);

// ============================================================================
// COMPOSED SELECTORS - Time Related
// ============================================================================

/**
 * Calculate time spent on current question
 */
export const selectCurrentQuestionTimeSpent = createSelector(
  [selectQuestionStartTime],
  (startTime) => Date.now() - startTime
);

/**
 * Calculate total quiz time
 */
export const selectTotalQuizTime = createSelector(
  [selectStartTime],
  (quizStartTime) => Date.now() - quizStartTime
);

/**
 * Format total time as readable string
 */
export const selectFormattedTotalTime = createSelector(
  [selectTotalQuizTime],
  (totalTime) => {
    const minutes = Math.floor(totalTime / 60000);
    const seconds = Math.floor((totalTime % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
);

// ============================================================================
// COMPOSED SELECTORS - Completion Related
// ============================================================================

/**
 * Check if quiz is complete
 */
export const selectIsQuizComplete = createSelector(
  [selectCompleted, selectAnsweredCount, selectTotalQuestions],
  (completed, answered, total) => {
    return completed || answered >= total;
  }
);

/**
 * Check if all questions are answered
 */
export const selectAllQuestionsAnswered = createSelector(
  [selectAnsweredCount, selectTotalQuestions],
  (answered, total) => answered >= total
);

/**
 * Get quiz status
 */
export const selectQuizStatus = createSelector(
  [selectIsLoading, selectCompleted, selectIsQuizComplete],
  (isLoading, completed, isComplete) => {
    if (isLoading) return 'loading';
    if (completed || isComplete) return 'completed';
    return 'in_progress';
  }
);

// ============================================================================
// COMPOSED SELECTORS - Error/Loading Related
// ============================================================================

/**
 * Check if there's an error
 */
export const selectHasError = createSelector(
  [selectQuizError],
  (error) => error !== null
);

/**
 * Get error message
 */
export const selectErrorMessage = createSelector(
  [selectQuizError],
  (error) => error?.message || 'An error occurred'
);

/**
 * Check if loading with progress
 */
export const selectIsLoadingWithProgress = createSelector(
  [selectIsLoading, selectLoadingProgress],
  (isLoading, progress) => isLoading && progress > 0
);

// ============================================================================
// UTILITY SELECTORS
// ============================================================================

/**
 * Get complete current question data with metadata
 */
export const selectCurrentQuestionWithMetadata = createSelector(
  [selectCurrentQuestion, selectCurrentQuestionNumber, selectTotalQuestions, selectHasNextQuestion, selectHasPreviousQuestion],
  (question, number, total, hasNext, hasPrevious) => ({
    question,
    number,
    total,
    hasNext,
    hasPrevious,
  })
);

/**
 * Get current answer state
 */
export const selectCurrentAnswerState = createSelector(
  [selectSelectedAnswer, selectShowFeedback, selectIsCorrect, selectHasSelectedAnswer, selectCanSubmitAnswer],
  (selectedAnswer, showFeedback, isCorrect, hasSelected, canSubmit) => ({
    selectedAnswer,
    showFeedback,
    isCorrect,
    hasSelected,
    canSubmit,
    isShowingFeedback: showFeedback,
  })
);

/**
 * Get complete quiz progress state
 */
export const selectQuizProgressState = createSelector(
  [selectProgressPercentage, selectProgressFraction, selectScore, selectStreak, selectAnsweredCount, selectTotalQuestions, selectSkippedCount],
  (percentage, fraction, score, streak, answered, total, skipped) => ({
    percentage,
    fraction,
    score,
    streak,
    answered,
    total,
    skipped,
    remaining: total - answered,
  })
);

/**
 * Get complete quiz results
 */
export const selectQuizResults = createSelector(
  [selectResults, selectAccuracyPercentage, selectTotalQuizTime, selectScorePercentage],
  (results, accuracy, totalTime, scorePercentage) => ({
    ...results,
    accuracy,
    totalTime,
    scorePercentage,
  })
);

// ============================================================================
// EXPORT ALL SELECTORS
// ============================================================================

export const quizSelectors = {
  // Input selectors
  selectFrequentState,
  selectRareState,
  selectCurrentQuestionIndex,
  selectSelectedAnswer,
  selectShowFeedback,
  selectIsCorrect,
  selectStreak,
  selectScore,
  selectIsSubmitting,
  selectQuestions,
  selectQuizId,
  selectStartTime,
  selectCompleted,
  selectResults,
  selectUserAnswers,
  selectSkipped,
  selectIsLoading,
  selectLoadingMessage,
  selectLoadingProgress,
  selectQuizError,

  // Question selectors
  selectCurrentQuestion,
  selectCurrentQuestionNumber,
  selectTotalQuestions,
  selectHasNextQuestion,
  selectHasPreviousQuestion,

  // Answer selectors
  selectHasSelectedAnswer,
  selectCanSubmitAnswer,
  selectAnsweredCount,
  selectAnsweredIndices,

  // Progress selectors
  selectProgressPercentage,
  selectProgressFraction,
  selectAccuracyPercentage,

  // Score selectors
  selectCurrentScoreWithStreak,
  selectMaxPossibleScore,
  selectScorePercentage,

  // Streak selectors
  selectStreakLevel,
  selectIsStreakMilestone,

  // Skipped selectors
  selectSkippedCount,
  selectHasSkippedQuestions,
  selectSkippedIndices,

  // Time selectors
  selectCurrentQuestionTimeSpent,
  selectTotalQuizTime,
  selectFormattedTotalTime,

  // Completion selectors
  selectIsQuizComplete,
  selectAllQuestionsAnswered,
  selectQuizStatus,

  // Error/Loading selectors
  selectHasError,
  selectErrorMessage,
  selectIsLoadingWithProgress,

  // Utility selectors
  selectCurrentQuestionWithMetadata,
  selectCurrentAnswerState,
  selectQuizProgressState,
  selectQuizResults,
};