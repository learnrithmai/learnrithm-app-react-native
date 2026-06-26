/**
 * Practice Mode Hook
 *
 * Custom hook for managing practice mode functionality
 */

import { useState, useCallback, useMemo } from 'react';
import {
  practiceReducer,
  practiceActions,
  initialState,
  PracticeState,
} from '@/store/quizPracticeReducer';
import {
  createPracticeSession,
  createPracticeResult,
  generatePracticeFeedback,
  isPracticeSessionComplete,
  PracticeSession,
  PracticeFeedback,
  PracticeModeConfig,
  DEFAULT_PRACTICE_CONFIG,
} from '@/types/quizPractice';
import { QuizQuestion } from '@/constants/quizData';

export function usePracticeMode() {
  const [state, setState] = useState<PracticeState>(initialState);

  // Start a new practice session
  const startPractice = useCallback((config: {
    quizId: string;
    quizTitle: string;
    topic: string;
    questions: QuizQuestion[];
    practiceConfig?: Partial<PracticeModeConfig>;
    metadata?: any;
  }) => {
    const action = practiceActions.startPractice(config);
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // End current practice session
  const endPractice = useCallback(() => {
    const action = practiceActions.endPractice();
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Reset practice session
  const resetPractice = useCallback(() => {
    const action = practiceActions.resetPractice();
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Abandon practice session
  const abandonPractice = useCallback(() => {
    const action = practiceActions.abandonPractice();
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Navigation
  const goToQuestion = useCallback((index: number) => {
    const action = practiceActions.goToQuestion(index);
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  const nextQuestion = useCallback(() => {
    const action = practiceActions.nextQuestion();
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  const previousQuestion = useCallback(() => {
    const action = practiceActions.previousQuestion();
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Answer management
  const submitAnswer = useCallback((questionId: string | number, selectedAnswer: number, timeSpent: number) => {
    const action = practiceActions.submitPracticeAnswer({
      questionId,
      selectedAnswer,
      timeSpent,
    });
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Update practice configuration
  const updateConfig = useCallback((config: Partial<PracticeModeConfig>) => {
    const action = practiceActions.updateConfig(config);
    setState((prevState) => practiceReducer(prevState, action));
  }, []);

  // Get current question
  const getCurrentQuestion = useCallback((): QuizQuestion | null => {
    if (!state.session) return null;
    const question = state.session.questions[state.session.currentIndex];
    return question || null;
  }, [state.session]);

  // Check if session is complete
  const checkSessionComplete = useCallback((): boolean => {
    if (!state.session) return false;
    return isPracticeSessionComplete(state.session);
  }, [state.session]);

  // Generate feedback for the last answer
  const generateFeedback = useCallback((): PracticeFeedback | null => {
    if (!state.session || state.session.answers.length === 0) return null;

    const lastAnswer = state.session.answers[state.session.answers.length - 1];
    const question = state.session.questions.find(
      (q) => q.id === lastAnswer.questionId
    );

    if (!question) return null;

    return generatePracticeFeedback({
      question,
      userAnswer: lastAnswer.selectedAnswer,
      isCorrect: lastAnswer.isCorrect,
      showEncouragement: !lastAnswer.isCorrect,
    });
  }, [state.session]);

  // Get practice result
  const getPracticeResult = useCallback(() => {
    if (!state.session) return null;
    return createPracticeResult(state.session);
  }, [state.session]);

  // Computed values
  const isPracticeMode = useMemo(() => state.session?.status === 'active', [state.session]);
  const isComplete = useMemo(() => state.session?.status === 'completed', [state.session]);
  const currentIndex = useMemo(() => state.session?.currentIndex || 0, [state.session]);
  const totalQuestions = useMemo(() => state.session?.questions.length || 0, [state.session]);
  const progress = useMemo(() => {
    if (!state.session) return 0;
    return (state.session.answers.length / state.session.questions.length) * 100;
  }, [state.session]);
  const mistakes = useMemo(() => state.session?.mistakes || [], [state.session]);
  const masteredCount = useMemo(
    () => state.session?.questions.filter((q) => q.mastered).length || 0,
    [state.session]
  );

  return {
    // State
    session: state.session,
    isLoading: state.isLoading,
    error: state.error,
    isPracticeMode,
    isComplete,
    currentIndex,
    totalQuestions,
    progress,
    mistakes,
    masteredCount,

    // Actions
    startPractice,
    endPractice,
    resetPractice,
    abandonPractice,
    goToQuestion,
    nextQuestion,
    previousQuestion,
    submitAnswer,
    updateConfig,

    // Utilities
    getCurrentQuestion,
    checkSessionComplete,
    generateFeedback,
    getPracticeResult,
  };
}

export default usePracticeMode;
