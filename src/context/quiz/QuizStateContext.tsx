/**
 * Optimized Quiz State Context
 *
 * Splits quiz state into frequently-updated vs rarely-updated contexts to minimize
 * unnecessary re-renders. Uses React.memo, useMemo, and useCallback patterns.
 */

import React, { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { QuizQuestion } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

interface QuizAnswer {
  questionId: string | number;
  selectedAnswer: number;
  isCorrect: boolean;
  timeSpent: number;
}

interface QuizResults {
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  streak: number;
  maxStreak: number;
  answers: QuizAnswer[];
}

// Frequently updated state - changes every question interaction
interface QuizFrequentState {
  currentQuestionIndex: number;
  selectedAnswer: number | null;
  showFeedback: boolean;
  isCorrect: boolean;
  streak: number;
  score: number;
  questionStartTime: number;
  isSubmitting: boolean;
}

// Rarely updated state - changes on quiz lifecycle events
interface QuizRareState {
  questions: QuizQuestion[];
  quizId: string;
  startTime: number;
  completed: boolean;
  results: QuizResults | null;
  userAnswers: Record<number, number>;
  skipped: number[];
  isLoading: boolean;
  loadingMessage: string;
  loadingProgress: number;
  quizError: Error | null;
}

// Complete quiz state
interface QuizState {
  frequent: QuizFrequentState;
  rare: QuizRareState;
}

// ============================================================================
// FREQUENTLY UPDATED CONTEXT
// ============================================================================

interface QuizFrequentContextValue {
  state: QuizFrequentState;
  actions: {
    setCurrentQuestionIndex: (index: number) => void;
    setSelectedAnswer: (answer: number | null) => void;
    setShowFeedback: (show: boolean) => void;
    setIsCorrect: (correct: boolean) => void;
    setStreak: (streak: number) => void;
    setScore: (score: number) => void;
    setQuestionStartTime: (time: number) => void;
    setIsSubmitting: (submitting: boolean) => void;
    resetFrequentState: () => void;
  };
  selectors: {
    canSubmitAnswer: boolean;
    hasAnsweredCurrentQuestion: boolean;
    currentQuestionProgress: number;
  };
}

const QuizFrequentContext = createContext<QuizFrequentContextValue | undefined>(undefined);

// ============================================================================
// RARELY UPDATED CONTEXT
// ============================================================================

interface QuizRareContextValue {
  state: QuizRareState;
  actions: {
    setQuestions: (questions: QuizQuestion[]) => void;
    setQuizId: (id: string) => void;
    setStartTime: (time: number) => void;
    setCompleted: (completed: boolean) => void;
    setResults: (results: QuizResults | null) => void;
    setUserAnswers: (answers: Record<number, number>) => void;
    setSkipped: (skipped: number[]) => void;
    updateUserAnswer: (questionIndex: number, answer: number) => void;
    addToSkipped: (questionIndex: number) => void;
    setIsLoading: (loading: boolean) => void;
    setLoadingMessage: (message: string) => void;
    setLoadingProgress: (progress: number) => void;
    setQuizError: (error: Error | null) => void;
    resetRareState: () => void;
  };
  selectors: {
    quizProgress: number;
    totalScore: number;
    skippedCount: number;
    hasError: boolean;
  };
}

const QuizRareContext = createContext<QuizRareContextValue | undefined>(undefined);

// ============================================================================
// MEMOIZED SELECTORS
// ============================================================================

const createFrequentSelectors = (state: QuizFrequentState) => ({
  canSubmitAnswer: state.selectedAnswer !== null && !state.isSubmitting,
  hasAnsweredCurrentQuestion: state.selectedAnswer !== null,
  currentQuestionProgress: state.currentQuestionIndex,
});

const createRareSelectors = (state: QuizRareState) => ({
  quizProgress: state.questions.length > 0 ? (state.userAnswers?.length || 0) / state.questions.length : 0,
  totalScore: state.results?.score || 0,
  skippedCount: state.skipped?.length || 0,
  hasError: state.quizError !== null,
});

// ============================================================================
// INITIAL STATES
// ============================================================================

const initialFrequentState: QuizFrequentState = {
  currentQuestionIndex: 0,
  selectedAnswer: null,
  showFeedback: false,
  isCorrect: false,
  streak: 0,
  score: 0,
  questionStartTime: Date.now(),
  isSubmitting: false,
};

const initialRareState: QuizRareState = {
  questions: [],
  quizId: '',
  startTime: Date.now(),
  completed: false,
  results: null,
  userAnswers: {},
  skipped: [],
  isLoading: true,
  loadingMessage: 'Loading quiz...',
  loadingProgress: 0,
  quizError: null,
};

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

interface QuizStateProviderProps {
  children: React.ReactNode;
  initialState?: Partial<QuizState>;
}

export const QuizStateProvider: React.FC<QuizStateProviderProps> = ({
  children,
  initialState = {}
}) => {
  // ============================================================================
  // FREQUENT STATE MANAGEMENT
  // ============================================================================

  const [frequentState, setFrequentState] = useState<QuizFrequentState>({
    ...initialFrequentState,
    ...initialState.frequent
  });

  const frequentStateRef = useRef(frequentState);
  frequentStateRef.current = frequentState;

  // Memoized frequent actions
  const frequentActions = useMemo(() => ({
    setCurrentQuestionIndex: (index: number) => {
      setFrequentState(prev => ({ ...prev, currentQuestionIndex: index }));
    },

    setSelectedAnswer: (answer: number | null) => {
      setFrequentState(prev => ({ ...prev, selectedAnswer: answer }));
    },

    setShowFeedback: (show: boolean) => {
      setFrequentState(prev => ({ ...prev, showFeedback: show }));
    },

    setIsCorrect: (correct: boolean) => {
      setFrequentState(prev => ({ ...prev, isCorrect: correct }));
    },

    setStreak: (streak: number) => {
      setFrequentState(prev => ({ ...prev, streak }));
    },

    setScore: (score: number) => {
      setFrequentState(prev => ({ ...prev, score }));
    },

    setQuestionStartTime: (time: number) => {
      setFrequentState(prev => ({ ...prev, questionStartTime: time }));
    },

    setIsSubmitting: (submitting: boolean) => {
      setFrequentState(prev => ({ ...prev, isSubmitting: submitting }));
    },

    resetFrequentState: () => {
      setFrequentState(initialFrequentState);
    },
  }), []);

  // Memoized frequent selectors
  const frequentSelectors = useMemo(
    () => createFrequentSelectors(frequentState),
    [frequentState.currentQuestionIndex, frequentState.selectedAnswer, frequentState.isSubmitting]
  );

  // ============================================================================
  // RARE STATE MANAGEMENT
  // ============================================================================

  const [rareState, setRareState] = useState<QuizRareState>({
    ...initialRareState,
    ...initialState.rare
  });

  // Memoized rare actions
  const rareActions = useMemo(() => ({
    setQuestions: (questions: QuizQuestion[]) => {
      setRareState(prev => ({ ...prev, questions }));
    },

    setQuizId: (id: string) => {
      setRareState(prev => ({ ...prev, quizId: id }));
    },

    setStartTime: (time: number) => {
      setRareState(prev => ({ ...prev, startTime: time }));
    },

    setCompleted: (completed: boolean) => {
      setRareState(prev => ({ ...prev, completed }));
    },

    setResults: (results: QuizResults | null) => {
      setRareState(prev => ({ ...prev, results }));
    },

    setUserAnswers: (answers: Record<number, number>) => {
      setRareState(prev => ({ ...prev, userAnswers: answers }));
    },

    setSkipped: (skipped: number[]) => {
      setRareState(prev => ({ ...prev, skipped }));
    },

    updateUserAnswer: (questionIndex: number, answer: number) => {
      setRareState(prev => ({
        ...prev,
        userAnswers: { ...prev.userAnswers, [questionIndex]: answer }
      }));
    },

    addToSkipped: (questionIndex: number) => {
      setRareState(prev => ({
        ...prev,
        skipped: [...prev.skipped, questionIndex]
      }));
    },

    setIsLoading: (loading: boolean) => {
      setRareState(prev => ({ ...prev, isLoading: loading }));
    },

    setLoadingMessage: (message: string) => {
      setRareState(prev => ({ ...prev, loadingMessage: message }));
    },

    setLoadingProgress: (progress: number) => {
      setRareState(prev => ({ ...prev, loadingProgress: progress }));
    },

    setQuizError: (error: Error | null) => {
      setRareState(prev => ({ ...prev, quizError: error }));
    },

    resetRareState: () => {
      setRareState(initialRareState);
    },
  }), []);

  // Memoized rare selectors
  const rareSelectors = useMemo(
    () => createRareSelectors(rareState),
    [rareState.questions.length, rareState.userAnswers, rareState.skipped, rareState.quizError]
  );

  // ============================================================================
  // CONTEXT VALUES
  // ============================================================================

  const frequentContextValue = useMemo<QuizFrequentContextValue>(() => ({
    state: frequentState,
    actions: frequentActions,
    selectors: frequentSelectors,
  }), [frequentState, frequentActions, frequentSelectors]);

  const rareContextValue = useMemo<QuizRareContextValue>(() => ({
    state: rareState,
    actions: rareActions,
    selectors: rareSelectors,
  }), [rareState, rareActions, rareSelectors]);

  return (
    <QuizFrequentContext.Provider value={frequentContextValue}>
      <QuizRareContext.Provider value={rareContextValue}>
        {children}
      </QuizRareContext.Provider>
    </QuizFrequentContext.Provider>
  );
};

// ============================================================================
// CUSTOM HOOKS
// ============================================================================

export const useQuizFrequentState = () => {
  const context = useContext(QuizFrequentContext);
  if (!context) {
    throw new Error('useQuizFrequentState must be used within QuizStateProvider');
  }
  return context;
};

export const useQuizRareState = () => {
  const context = useContext(QuizRareContext);
  if (!context) {
    throw new Error('useQuizRareState must be used within QuizStateProvider');
  }
  return context;
};

export const useQuizState = () => {
  const frequent = useQuizFrequentState();
  const rare = useQuizRareState();

  return useMemo(() => ({
    frequent: frequent.state,
    rare: rare.state,
    actions: {
      ...frequent.actions,
      ...rare.actions,
    },
    selectors: {
      ...frequent.selectors,
      ...rare.selectors,
    },
  }), [frequent, rare]);
};

// ============================================================================
// OPTIMIZED HOOKS FOR SPECIFIC USE CASES
// ============================================================================

/**
 * Hook for components that only need current question data
 * Prevents re-renders when other quiz state changes
 */
export const useCurrentQuestion = () => {
  const { state: rareState } = useQuizRareState();
  const { state: frequentState } = useQuizFrequentState();

  return useMemo(() => {
    const currentQuestion = rareState.questions[frequentState.currentQuestionIndex];
    return {
      question: currentQuestion,
      index: frequentState.currentQuestionIndex,
      total: rareState.questions.length,
      hasNext: frequentState.currentQuestionIndex < rareState.questions.length - 1,
      hasPrevious: frequentState.currentQuestionIndex > 0,
    };
  }, [rareState.questions, frequentState.currentQuestionIndex]);
};

/**
 * Hook for components that only need answer submission state
 * Prevents re-renders when navigation or loading state changes
 */
export const useAnswerState = () => {
  const { state: frequentState, actions: frequentActions, selectors } = useQuizFrequentState();

  return useMemo(() => ({
    selectedAnswer: frequentState.selectedAnswer,
    showFeedback: frequentState.showFeedback,
    isCorrect: frequentState.isCorrect,
    isSubmitting: frequentState.isSubmitting,
    canSubmit: selectors.canSubmitAnswer,
    hasAnswered: selectors.hasAnsweredCurrentQuestion,
    setSelectedAnswer: frequentActions.setSelectedAnswer,
    setShowFeedback: frequentActions.setShowFeedback,
    setIsCorrect: frequentActions.setIsCorrect,
    setIsSubmitting: frequentActions.setIsSubmitting,
  }), [frequentState, frequentActions, selectors]);
};

/**
 * Hook for components that only need quiz progress data
 * Prevents re-renders during answer submission
 */
export const useQuizProgress = () => {
  const { state: rareState, selectors } = useQuizRareState();
  const { state: frequentState } = useQuizFrequentState();

  return useMemo(() => ({
    current: frequentState.currentQuestionIndex,
    total: rareState.questions.length,
    progress: selectors.quizProgress,
    score: frequentState.score,
    streak: frequentState.streak,
    completed: rareState.completed,
  }), [rareState, frequentState, selectors]);
};

/**
 * Hook for components that only need loading/error state
 * Prevents re-renders during quiz interaction
 */
export const useQuizLoading = () => {
  const { state: rareState, actions: rareActions } = useQuizRareState();

  return useMemo(() => ({
    isLoading: rareState.isLoading,
    loadingMessage: rareState.loadingMessage,
    loadingProgress: rareState.loadingProgress,
    error: rareState.quizError,
    hasError: rareState.quizError !== null,
    setIsLoading: rareActions.setIsLoading,
    setLoadingMessage: rareActions.setLoadingMessage,
    setLoadingProgress: rareActions.setLoadingProgress,
    setQuizError: rareActions.setQuizError,
  }), [rareState, rareActions]);
};

export default QuizStateProvider;