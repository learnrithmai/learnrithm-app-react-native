/**
 * Optimized Quiz State Hooks
 *
 * Collection of optimized hooks that use the new state management system.
 * Each hook is designed to minimize re-renders by only subscribing to
 * the specific state slices it needs.
 */

import { useCallback, useMemo, useRef, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useQuizState,
  useCurrentQuestion,
  useAnswerState,
  useQuizProgress,
  useQuizLoading,
  useQuizFrequentState,
  useQuizRareState,
} from '@/context/quiz/QuizStateContext';
import { QuizQuestion } from '@/constants/quizData';
import { quizSelectors } from '@/utils/quizStateSelectors';

// ============================================================================
// STATE UPDATE OPTIMIZATION HOOKS
// ============================================================================

/**
 * Hook for optimized answer submission
 * Batches multiple state updates to prevent multiple re-renders
 */
export const useOptimizedAnswerSubmission = () => {
  const { actions } = useQuizState();
  const updatingRef = useRef(false);

  const submitAnswer = useCallback(async (
    selectedAnswer: number,
    isCorrect: boolean,
    onAfterSubmit?: () => void
  ) => {
    if (updatingRef.current) return;

    try {
      updatingRef.current = true;

      // Batch all updates together
      actions.setSelectedAnswer(selectedAnswer);
      actions.setIsCorrect(isCorrect);
      actions.setShowFeedback(true);
      actions.setIsSubmitting(false);

      // Update score based on correctness
      if (isCorrect) {
        actions.setStreak(prev => prev + 1);
        actions.setScore(prev => prev + 10); // Base score
      } else {
        actions.setStreak(0);
      }

      // Call callback after all updates
      if (onAfterSubmit) {
        onAfterSubmit();
      }
    } finally {
      updatingRef.current = false;
    }
  }, [actions]);

  return { submitAnswer };
};

/**
 * Hook for optimized question navigation
 * Prevents unnecessary state updates during navigation
 */
export const useOptimizedQuestionNavigation = () => {
  const { actions } = useQuizState();
  const { index, hasNext, hasPrevious } = useCurrentQuestion();
  const navigatingRef = useRef(false);

  const goToNextQuestion = useCallback(() => {
    if (navigatingRef.current || !hasNext) return;

    navigatingRef.current = true;
    actions.setCurrentQuestionIndex(index + 1);
    actions.setSelectedAnswer(null);
    actions.setShowFeedback(false);
    actions.setQuestionStartTime(Date.now());

    // Allow navigation again after a short delay
    setTimeout(() => {
      navigatingRef.current = false;
    }, 300);
  }, [actions, index, hasNext]);

  const goToPreviousQuestion = useCallback(() => {
    if (navigatingRef.current || !hasPrevious) return;

    navigatingRef.current = true;
    actions.setCurrentQuestionIndex(index - 1);
    actions.setSelectedAnswer(null);
    actions.setShowFeedback(false);
    actions.setQuestionStartTime(Date.now());

    // Allow navigation again after a short delay
    setTimeout(() => {
      navigatingRef.current = false;
    }, 300);
  }, [actions, index, hasPrevious]);

  const goToQuestion = useCallback((questionIndex: number) => {
    if (navigatingRef.current) return;

    navigatingRef.current = true;
    actions.setCurrentQuestionIndex(questionIndex);
    actions.setSelectedAnswer(null);
    actions.setShowFeedback(false);
    actions.setQuestionStartTime(Date.now());

    setTimeout(() => {
      navigatingRef.current = false;
    }, 300);
  }, [actions]);

  return { goToNextQuestion, goToPreviousQuestion, goToQuestion };
};

/**
 * Hook for optimized quiz completion
 * Batches all completion-related updates
 */
export const useOptimizedQuizCompletion = () => {
  const { actions } = useQuizState();
  const { rare } = useQuizRareState();
  const { frequent } = useQuizFrequentState();

  const completeQuiz = useCallback(() => {
    const results = {
      score: frequent.score,
      totalQuestions: rare.questions.length,
      accuracy: rare.userAnswers ? Object.keys(rare.userAnswers).length : 0,
      timeSpent: Date.now() - rare.startTime,
      streak: frequent.streak,
      answers: rare.userAnswers || {},
    };

    // Batch all completion updates
    actions.setCompleted(true);
    actions.setResults(results);
    actions.setIsSubmitting(false);
  }, [actions, frequent, rare]);

  return { completeQuiz };
};

// ============================================================================
// DERIVED STATE HOOKS
// ============================================================================

/**
 * Hook for getting current question with optimal performance
 * Only re-renders when the current question changes
 */
export const useOptimizedCurrentQuestion = () => {
  return useCurrentQuestion();
};

/**
 * Hook for getting answer state with optimal performance
 * Only re-renders when answer-related state changes
 */
export const useOptimizedAnswerState = () => {
  return useAnswerState();
};

/**
 * Hook for getting quiz progress with optimal performance
 * Only re-renders when progress-related state changes
 */
export const useOptimizedQuizProgress = () => {
  return useQuizProgress();
};

/**
 * Hook for getting loading state with optimal performance
 * Only re-renders when loading state changes
 */
export const useOptimizedLoadingState = () => {
  return useQuizLoading();
};

// ============================================================================
// MEMOIZED CALCULATION HOOKS
// ============================================================================

/**
 * Hook for calculating question time spent
 * Updates every second but doesn't cause re-renders of unrelated components
 */
export const useQuestionTimer = () => {
  const { state: frequentState } = useQuizFrequentState();
  const [timeSpent, setTimeSpent] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeSpent(Date.now() - frequentState.questionStartTime);
    }, 1000);

    return () => clearInterval(interval);
  }, [frequentState.questionStartTime]);

  // Only update when question changes
  useEffect(() => {
    setTimeSpent(0);
  }, [frequentState.currentQuestionIndex]);

  return {
    timeSpent,
    formattedTime: useMemo(() => {
      const seconds = Math.floor(timeSpent / 1000);
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }, [timeSpent]),
  };
};

/**
 * Hook for calculating streak effects
 * Only re-renders when streak changes
 */
export const useStreakEffects = () => {
  const { state: frequentState } = useQuizFrequentState();

  const streakInfo = useMemo(() => {
    const { streak } = frequentState;

    // Determine streak level
    let level = 'none';
    if (streak >= 10) level = 'legendary';
    else if (streak >= 7) level = 'epic';
    else if (streak >= 5) level = 'great';
    else if (streak >= 3) level = 'good';
    else if (streak >= 2) level = 'building';

    // Check if milestone
    const milestones = [3, 5, 7, 10, 15, 20];
    const isMilestone = milestones.includes(streak);

    return {
      streak,
      level,
      isMilestone,
      showCelebration: isMilestone,
      multiplier: Math.min(1 + (streak * 0.1), 2), // Max 2x multiplier
    };
  }, [frequentState.streak]);

  return streakInfo;
};

/**
 * Hook for calculating score with bonuses
 * Only re-renders when score or streak changes
 */
export const useScoreCalculation = () => {
  const { state: frequentState } = useQuizFrequentState();

  const scoreInfo = useMemo(() => {
    const { score, streak } = frequentState;

    // Calculate streak bonus
    const streakBonus = Math.floor(streak / 3) * 5;

    // Calculate total score
    const totalScore = score + streakBonus;

    return {
      baseScore: score,
      streakBonus,
      totalScore,
      bonusBreakdown: {
        streak: streakBonus,
        base: score,
      },
    };
  }, [frequentState.score, frequentState.streak]);

  return scoreInfo;
};

// ============================================================================
// STATE PERSISTENCE HOOKS
// ============================================================================

/**
 * Hook for debounced state persistence
 * Prevents excessive writes to storage
 */
export const useDebounceStatePersistence = (
  key: string,
  value: any,
  delay: number = 1000
) => {
  const timeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    // Clear previous timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout
    timeoutRef.current = setTimeout(() => {
      // Persist to storage (implementation depends on your storage solution)
      AsyncStorage.setItem(key, JSON.stringify(value));
    }, delay);

    // Cleanup
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [key, value, delay]);
};

/**
 * Hook for batched state updates
 * Accumulates updates and applies them together
 */
export const useBatchedStateUpdates = () => {
  const { actions } = useQuizState();
  const updateQueue = useRef<Array<() => void>>([]);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const queueUpdate = useCallback((updateFn: () => void) => {
    updateQueue.current.push(updateFn);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      // Apply all queued updates
      updateQueue.current.forEach(fn => fn());
      updateQueue.current = [];
    }, 16); // One frame
  }, []);

  const flushUpdates = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    updateQueue.current.forEach(fn => fn());
    updateQueue.current = [];
  }, []);

  return { queueUpdate, flushUpdates };
};

// ============================================================================
// PERFORMANCE MONITORING HOOKS
// ============================================================================

/**
 * Hook for monitoring render performance
 * Logs component render frequency in development
 */
export const useRenderPerformance = (componentName: string) => {
  const renderCount = useRef(0);
  const lastRenderTime = useRef(Date.now());

  useEffect(() => {
    renderCount.current += 1;
    const now = Date.now();
    const timeSinceLastRender = now - lastRenderTime.current;
    lastRenderTime.current = now;

    if (__DEV__) {
      console.log(`[Performance] ${componentName} rendered ${renderCount.current} times (${timeSinceLastRender}ms since last)`);
    }
  });
};

/**
 * Hook for detecting unnecessary re-renders
 * Throws warning in development if props haven't changed
 */
export const useDetectUnnecessaryRerenders = (
  componentName: string,
  props: Record<string, any>
) => {
  const prevPropsRef = useRef(props);

  useEffect(() => {
    const prevProps = prevPropsRef.current;
    const propsChanged = Object.keys(props).some(
      key => props[key] !== prevProps[key]
    );

    if (!propsChanged && __DEV__) {
      console.warn(
        `[Performance] ${componentName} re-rendered without props changing. ` +
        `Consider using React.memo or optimizing state dependencies.`
      );
    }

    prevPropsRef.current = props;
  });
};

// ============================================================================
// EXPORT ALL HOOKS
// ============================================================================

export const optimizedQuizHooks = {
  // State update hooks
  useOptimizedAnswerSubmission,
  useOptimizedQuestionNavigation,
  useOptimizedQuizCompletion,

  // Derived state hooks
  useOptimizedCurrentQuestion,
  useOptimizedAnswerState,
  useOptimizedQuizProgress,
  useOptimizedLoadingState,

  // Memoized calculation hooks
  useQuestionTimer,
  useStreakEffects,
  useScoreCalculation,

  // State persistence hooks
  useDebounceStatePersistence,
  useBatchedStateUpdates,

  // Performance monitoring hooks
  useRenderPerformance,
  useDetectUnnecessaryRerenders,
};