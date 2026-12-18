/**
 * Quiz Navigation Context
 *
 * Manages navigation state and flow for quiz-based learning:
 * - Back navigation from quizzes to topics
 * - Navigation state between quiz and lesson screens
 * - Context for "canGoBack" and "backTopicId" from API
 * - Navigation history for the learning flow
 * - Special cases like final quiz to course completion
 */

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

// ============================================================================
// TYPES
// ============================================================================

export interface NavigationHistoryEntry {
  screen: string;
  params?: Record<string, any>;
  timestamp: number;
  courseId?: string;
  topicId?: string;
  lessonId?: string;
  quizId?: string;
  navigationType?: 'push' | 'replace' | 'back';
  context?: string;
}

export interface QuizNavigationState {
  canGoBack: boolean;
  backTopicId?: string;
  backLessonId?: string;
  backCourseId?: string;
  isFinalQuiz: boolean;
  navigationHistory: NavigationHistoryEntry[];
  currentScreen: string;
  previousScreen?: string;
  navigationContext: {
    currentTopic?: string;
    currentCourse?: string;
    currentLesson?: string;
    currentQuiz?: string;
    flowType?: 'learning' | 'assessment' | 'review' | 'exploration';
    entryPoint?: string;
  };
  quizFlowState: {
    isInQuiz: boolean;
    quizStartTime?: number;
    quizDuration?: number;
    questionsAnswered?: number;
    totalQuestions?: number;
    canSkipQuestions?: boolean;
    showImmediateFeedback?: boolean;
  };
}

interface QuizNavigationContextType {
  // State
  navigationState: QuizNavigationState;
  isLoading: boolean;
  error: string | null;

  // Actions - Navigation Management
  navigateToQuiz: (quizId: string, courseId?: string, topicId?: string, lessonId?: string) => void;
  navigateToLesson: (lessonId: string, courseId?: string, topicId?: string) => void;
  navigateToTopic: (topicId: string, courseId?: string) => void;
  navigateToCourse: (courseId: string) => void;
  navigateBack: () => void;
  navigateToResults: (quizId: string, courseId?: string) => void;
  navigateToCompletion: (courseId: string) => void;

  // Actions - State Management
  setCanGoBack: (canGoBack: boolean) => void;
  setBackTopicId: (topicId: string | undefined) => void;
  setBackLessonId: (lessonId: string | undefined) => void;
  setBackCourseId: (courseId: string | undefined) => void;
  setIsFinalQuiz: (isFinal: boolean) => void;

  // Actions - Navigation Context Management
  setNavigationContext: (context: {
    currentTopic?: string;
    currentCourse?: string;
    currentLesson?: string;
    currentQuiz?: string;
    flowType?: 'learning' | 'assessment' | 'review' | 'exploration';
    entryPoint?: string;
  }) => void;
  getNavigationContext: () => QuizNavigationState['navigationContext'];

  // Actions - Quiz Flow State Management
  setQuizFlowState: (state: Partial<QuizNavigationState['quizFlowState']>) => void;
  startQuizFlow: (quizId: string, totalQuestions: number, canSkip?: boolean, showFeedback?: boolean) => void;
  endQuizFlow: () => void;
  updateQuizProgress: (questionsAnswered: number) => void;

  // Actions - History Management
  addToHistory: (entry: NavigationHistoryEntry) => void;
  clearHistory: () => void;
  getPreviousScreen: () => NavigationHistoryEntry | null;
  getCurrentScreen: () => NavigationHistoryEntry | null;
  getNavigationHistory: () => NavigationHistoryEntry[];

  // Actions - Context Updates from API
  updateNavigationContext: (context: {
    canGoBack?: boolean;
    backTopicId?: string;
    backLessonId?: string;
    backCourseId?: string;
    isFinalQuiz?: boolean;
  }) => void;

  // Actions - Special Navigation Cases
  handleQuizCompletion: (quizId: string, courseId?: string, isFinal?: boolean) => void;
  handleCourseCompletion: (courseId: string) => void;
  handleBackToLearning: () => void;
  handleReviewMode: (quizId: string) => void;

  // Actions - Flow Analytics
  getNavigationAnalytics: () => {
    totalNavigations: number;
    screensVisited: string[];
    averageTimePerScreen: number;
    mostFrequentPath: string[];
  };
}

// ============================================================================
// CONTEXT SETUP
// ============================================================================

const QuizNavigationContext = createContext<QuizNavigationContextType | undefined>(undefined);

const NAVIGATION_HISTORY_KEY = 'quiz_navigation_history';
const NAVIGATION_STATE_KEY = 'quiz_navigation_state';

const initialNavigationState: QuizNavigationState = {
  canGoBack: true,
  backTopicId: undefined,
  backLessonId: undefined,
  backCourseId: undefined,
  isFinalQuiz: false,
  navigationHistory: [],
  currentScreen: '',
  previousScreen: undefined,
  navigationContext: {
    flowType: 'learning',
    entryPoint: 'dashboard',
  },
  quizFlowState: {
    isInQuiz: false,
    canSkipQuestions: true,
    showImmediateFeedback: true,
  },
};

// ============================================================================
// PROVIDER
// ============================================================================

export function QuizNavigationProvider({ children }: { children: ReactNode }) {
  const [navigationState, setNavigationState] = useState<QuizNavigationState>(initialNavigationState);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load navigation state and history on mount
  useEffect(() => {
    loadNavigationState();
  }, []);

  // Save navigation state when it changes
  useEffect(() => {
    if (navigationState) {
      AsyncStorage.setItem(NAVIGATION_STATE_KEY, JSON.stringify(navigationState));
    }
  }, [navigationState]);

  // Save navigation history when it changes
  useEffect(() => {
    if (navigationState.navigationHistory.length > 0) {
      AsyncStorage.setItem(NAVIGATION_HISTORY_KEY, JSON.stringify(navigationState.navigationHistory));
    }
  }, [navigationState.navigationHistory]);

  // ============================================================================
  // NAVIGATION MANAGEMENT
  // ============================================================================

  const navigateToQuiz = useCallback((
    quizId: string,
    courseId?: string,
    topicId?: string,
    lessonId?: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const entry: NavigationHistoryEntry = {
      screen: 'quiz',
      params: { quizId },
      timestamp: Date.now(),
      courseId,
      topicId,
      lessonId,
      quizId,
      navigationType: 'push',
      context: 'learning_flow',
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'quiz',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
      navigationContext: {
        ...prev.navigationContext,
        currentQuiz: quizId,
        currentTopic: topicId || prev.navigationContext.currentTopic,
        currentCourse: courseId || prev.navigationContext.currentCourse,
        currentLesson: lessonId || prev.navigationContext.currentLesson,
      },
    }));

    router.push(`/course/quiz/${quizId}`);
  }, []);

  const navigateToLesson = useCallback((
    lessonId: string,
    courseId?: string,
    topicId?: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const entry: NavigationHistoryEntry = {
      screen: 'lesson',
      params: { lessonId },
      timestamp: Date.now(),
      courseId,
      topicId,
      lessonId,
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'lesson',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
    }));

    // Store lesson data for the lesson screen
    if (courseId || topicId) {
      AsyncStorage.setItem('currentLessonData', JSON.stringify({
        id: lessonId,
        courseId,
        topicId,
      }));
    }

    router.push('/course/lesson');
  }, []);

  const navigateToTopic = useCallback((
    topicId: string,
    courseId?: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const entry: NavigationHistoryEntry = {
      screen: 'topic',
      params: { topicId },
      timestamp: Date.now(),
      courseId,
      topicId,
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'topic',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
      backTopicId: topicId,
      backCourseId: courseId,
    }));

    // Navigate back to course detail, which should show the topic
    if (courseId) {
      router.push(`/course/detail/${courseId}`);
    }
  }, []);

  const navigateToCourse = useCallback((courseId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const entry: NavigationHistoryEntry = {
      screen: 'course',
      params: { courseId },
      timestamp: Date.now(),
      courseId,
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'course',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
      backCourseId: courseId,
    }));

    router.push(`/course/detail/${courseId}`);
  }, []);

  const navigateBack = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Check if we can go back based on navigation state
    if (!navigationState.canGoBack) {
      // If can't go back, navigate to course
      if (navigationState.backCourseId) {
        navigateToCourse(navigationState.backCourseId);
      }
      return;
    }

    // Get previous screen from history
    const history = navigationState.navigationHistory;
    if (history.length > 1) {
      const previousEntry = history[history.length - 2];

      setNavigationState((prev) => ({
        ...prev,
        currentScreen: previousEntry.screen,
        previousScreen: prev.currentScreen,
        navigationHistory: history.slice(0, -1),
      }));

      // Navigate based on previous entry type
      switch (previousEntry.screen) {
        case 'lesson':
          if (previousEntry.lessonId) {
            navigateToLesson(previousEntry.lessonId, previousEntry.courseId, previousEntry.topicId);
          } else {
            router.back();
          }
          break;
        case 'topic':
          if (previousEntry.topicId) {
            navigateToTopic(previousEntry.topicId, previousEntry.courseId);
          } else {
            router.back();
          }
          break;
        case 'course':
          if (previousEntry.courseId) {
            navigateToCourse(previousEntry.courseId);
          } else {
            router.back();
          }
          break;
        default:
          router.back();
      }
    } else {
      // No history, use default back navigation
      router.back();
    }
  }, [navigationState, navigateToCourse, navigateToLesson, navigateToTopic]);

  const navigateToResults = useCallback((
    quizId: string,
    courseId?: string
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const entry: NavigationHistoryEntry = {
      screen: 'quiz-results',
      params: { quizId, courseId },
      timestamp: Date.now(),
      courseId,
      quizId,
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'quiz-results',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
    }));

    if (courseId) {
      router.push(`/course/quiz-results/${courseId}`);
    } else {
      router.push(`/quiz-result/${quizId}`);
    }
  }, []);

  const navigateToCompletion = useCallback((courseId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const entry: NavigationHistoryEntry = {
      screen: 'course-completion',
      params: { courseId },
      timestamp: Date.now(),
      courseId,
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'course-completion',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
      isFinalQuiz: true,
    }));

    router.push(`/course/detail/${courseId}`);
  }, []);

  // ============================================================================
  // STATE MANAGEMENT
  // ============================================================================

  const setCanGoBack = useCallback((canGoBack: boolean) => {
    setNavigationState((prev) => ({ ...prev, canGoBack }));
  }, []);

  const setBackTopicId = useCallback((topicId: string | undefined) => {
    setNavigationState((prev) => ({ ...prev, backTopicId: topicId }));
  }, []);

  const setBackLessonId = useCallback((lessonId: string | undefined) => {
    setNavigationState((prev) => ({ ...prev, backLessonId: lessonId }));
  }, []);

  const setBackCourseId = useCallback((courseId: string | undefined) => {
    setNavigationState((prev) => ({ ...prev, backCourseId: courseId }));
  }, []);

  const setIsFinalQuiz = useCallback((isFinal: boolean) => {
    setNavigationState((prev) => ({ ...prev, isFinalQuiz: isFinal }));
  }, []);

  // ============================================================================
  // HISTORY MANAGEMENT
  // ============================================================================

  const addToHistory = useCallback((entry: NavigationHistoryEntry) => {
    setNavigationState((prev) => ({
      ...prev,
      navigationHistory: [...prev.navigationHistory, entry],
    }));
  }, []);

  const clearHistory = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(NAVIGATION_HISTORY_KEY);
      setNavigationState((prev) => ({
        ...prev,
        navigationHistory: [],
        currentScreen: '',
        previousScreen: undefined,
      }));
    } catch (err) {
      console.error('Failed to clear navigation history:', err);
    }
  }, []);

  const getPreviousScreen = useCallback((): NavigationHistoryEntry | null => {
    const history = navigationState.navigationHistory;
    if (history.length > 1) {
      return history[history.length - 2];
    }
    return null;
  }, [navigationState.navigationHistory]);

  const getCurrentScreen = useCallback((): NavigationHistoryEntry | null => {
    const history = navigationState.navigationHistory;
    if (history.length > 0) {
      return history[history.length - 1];
    }
    return null;
  }, [navigationState.navigationHistory]);

  // ============================================================================
  // CONTEXT UPDATES FROM API
  // ============================================================================

  const updateNavigationContext = useCallback((context: {
    canGoBack?: boolean;
    backTopicId?: string;
    backLessonId?: string;
    backCourseId?: string;
    isFinalQuiz?: boolean;
  }) => {
    setNavigationState((prev) => ({
      ...prev,
      ...(context.canGoBack !== undefined && { canGoBack: context.canGoBack }),
      ...(context.backTopicId !== undefined && { backTopicId: context.backTopicId }),
      ...(context.backLessonId !== undefined && { backLessonId: context.backLessonId }),
      ...(context.backCourseId !== undefined && { backCourseId: context.backCourseId }),
      ...(context.isFinalQuiz !== undefined && { isFinalQuiz: context.isFinalQuiz }),
    }));
  }, []);

  // ============================================================================
  // SPECIAL NAVIGATION CASES
  // ============================================================================

  // Declared before handleQuizCompletion, which lists it as a dependency.
  const handleCourseCompletion = useCallback((courseId: string) => {
    // Mark as final quiz and navigate to completion screen
    setIsFinalQuiz(true);
    navigateToCompletion(courseId);
  }, [navigateToCompletion, setIsFinalQuiz]);

  const handleQuizCompletion = useCallback((
    quizId: string,
    courseId?: string,
    isFinal?: boolean
  ) => {
    if (isFinal && courseId) {
      // Final quiz completed - navigate to course completion
      handleCourseCompletion(courseId);
    } else {
      // Regular quiz completed - navigate to results
      navigateToResults(quizId, courseId);
    }
  }, [navigateToResults, handleCourseCompletion]);

  const handleBackToLearning = useCallback(() => {
    // Navigate back to the last learning content
    if (navigationState.backTopicId) {
      navigateToTopic(navigationState.backTopicId, navigationState.backCourseId);
    } else if (navigationState.backLessonId) {
      navigateToLesson(
        navigationState.backLessonId,
        navigationState.backCourseId,
        navigationState.backTopicId
      );
    } else if (navigationState.backCourseId) {
      navigateToCourse(navigationState.backCourseId);
    } else {
      // Fallback to default back navigation
      navigateBack();
    }
  }, [navigationState, navigateToTopic, navigateToLesson, navigateToCourse, navigateBack]);

  const handleReviewMode = useCallback((quizId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const entry: NavigationHistoryEntry = {
      screen: 'quiz-review',
      params: { quizId },
      timestamp: Date.now(),
      quizId,
      navigationType: 'push',
      context: 'review_mode',
    };

    setNavigationState((prev) => ({
      ...prev,
      currentScreen: 'quiz-review',
      previousScreen: prev.currentScreen,
      navigationHistory: [...prev.navigationHistory, entry],
      navigationContext: {
        ...prev.navigationContext,
        currentQuiz: quizId,
        flowType: 'review',
      },
    }));

    router.push(`/course/quiz/${quizId}?mode=review`);
  }, []);

  // ============================================================================
  // NAVIGATION CONTEXT MANAGEMENT
  // ============================================================================

  const setNavigationContext = useCallback((context: {
    currentTopic?: string;
    currentCourse?: string;
    currentLesson?: string;
    currentQuiz?: string;
    flowType?: 'learning' | 'assessment' | 'review' | 'exploration';
    entryPoint?: string;
  }) => {
    setNavigationState((prev) => ({
      ...prev,
      navigationContext: {
        ...prev.navigationContext,
        ...context,
      },
    }));
  }, []);

  const getNavigationContext = useCallback((): QuizNavigationState['navigationContext'] => {
    return navigationState.navigationContext;
  }, [navigationState.navigationContext]);

  // ============================================================================
  // QUIZ FLOW STATE MANAGEMENT
  // ============================================================================

  const setQuizFlowState = useCallback((state: Partial<QuizNavigationState['quizFlowState']>) => {
    setNavigationState((prev) => ({
      ...prev,
      quizFlowState: {
        ...prev.quizFlowState,
        ...state,
      },
    }));
  }, []);

  const startQuizFlow = useCallback((
    quizId: string,
    totalQuestions: number,
    canSkip: boolean = true,
    showFeedback: boolean = true
  ) => {
    setNavigationState((prev) => ({
      ...prev,
      quizFlowState: {
        isInQuiz: true,
        quizStartTime: Date.now(),
        totalQuestions,
        questionsAnswered: 0,
        canSkipQuestions: canSkip,
        showImmediateFeedback: showFeedback,
      },
      navigationContext: {
        ...prev.navigationContext,
        currentQuiz: quizId,
        flowType: 'assessment',
      },
    }));
  }, []);

  const endQuizFlow = useCallback(() => {
    setNavigationState((prev) => ({
      ...prev,
      quizFlowState: {
        ...prev.quizFlowState,
        isInQuiz: false,
        quizDuration: prev.quizFlowState.quizStartTime
          ? Date.now() - prev.quizFlowState.quizStartTime
          : undefined,
      },
    }));
  }, []);

  const updateQuizProgress = useCallback((questionsAnswered: number) => {
    setNavigationState((prev) => ({
      ...prev,
      quizFlowState: {
        ...prev.quizFlowState,
        questionsAnswered,
      },
    }));
  }, []);

  // ============================================================================
  // HISTORY MANAGEMENT
  // ============================================================================

  const getNavigationHistory = useCallback((): NavigationHistoryEntry[] => {
    return navigationState.navigationHistory;
  }, [navigationState.navigationHistory]);

  // ============================================================================
  // FLOW ANALYTICS
  // ============================================================================

  const getNavigationAnalytics = useCallback(() => {
    const history = navigationState.navigationHistory;
    const totalNavigations = history.length;

    const screensVisited = Array.from(new Set(history.map((entry) => entry.screen)));

    // Calculate average time per screen
    const screenTimes: Record<string, number[]> = {};
    for (let i = 1; i < history.length; i++) {
      const screen = history[i].screen;
      const timeSpent = history[i].timestamp - history[i - 1].timestamp;

      if (!screenTimes[screen]) {
        screenTimes[screen] = [];
      }
      screenTimes[screen].push(timeSpent);
    }

    const averageTimePerScreen = Object.values(screenTimes).map((times) =>
      times.reduce((sum, time) => sum + time, 0) / times.length
    ).reduce((sum, time) => sum + time, 0) / Object.keys(screenTimes).length || 0;

    // Find most frequent path (simplified - just consecutive pairs)
    const pathFrequency: Record<string, number> = {};
    for (let i = 1; i < history.length; i++) {
      const path = `${history[i - 1].screen} -> ${history[i].screen}`;
      pathFrequency[path] = (pathFrequency[path] || 0) + 1;
    }

    const mostFrequentPath = Object.entries(pathFrequency)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([path]) => path);

    return {
      totalNavigations,
      screensVisited,
      averageTimePerScreen,
      mostFrequentPath,
    };
  }, [navigationState.navigationHistory]);

  // ============================================================================
  // PERSISTED STATE LOADING
  // ============================================================================

  const loadNavigationState = useCallback(async () => {
    try {
      setIsLoading(true);

      const [storedState, storedHistory] = await Promise.all([
        AsyncStorage.getItem(NAVIGATION_STATE_KEY),
        AsyncStorage.getItem(NAVIGATION_HISTORY_KEY),
      ]);

      if (storedState) {
        const parsedState = JSON.parse(storedState);
        setNavigationState((prev) => ({
          ...prev,
          ...parsedState,
          navigationHistory: parsedState.navigationHistory || [],
        }));
      }

      if (storedHistory && !storedState) {
        // If only history exists, load it
        setNavigationState((prev) => ({
          ...prev,
          navigationHistory: JSON.parse(storedHistory),
        }));
      }
    } catch (err) {
      console.error('Failed to load navigation state:', err);
      setError('Failed to load navigation state');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ============================================================================
  // CONTEXT VALUE
  // ============================================================================

  const value: QuizNavigationContextType = {
    // State
    navigationState,
    isLoading,
    error,

    // Navigation Management
    navigateToQuiz,
    navigateToLesson,
    navigateToTopic,
    navigateToCourse,
    navigateBack,
    navigateToResults,
    navigateToCompletion,

    // State Management
    setCanGoBack,
    setBackTopicId,
    setBackLessonId,
    setBackCourseId,
    setIsFinalQuiz,

    // Navigation Context Management
    setNavigationContext,
    getNavigationContext,

    // Quiz Flow State Management
    setQuizFlowState,
    startQuizFlow,
    endQuizFlow,
    updateQuizProgress,

    // History Management
    addToHistory,
    clearHistory,
    getPreviousScreen,
    getCurrentScreen,
    getNavigationHistory,

    // Context Updates
    updateNavigationContext,

    // Special Cases
    handleQuizCompletion,
    handleCourseCompletion,
    handleBackToLearning,
    handleReviewMode,

    // Flow Analytics
    getNavigationAnalytics,
  };

  return (
    <QuizNavigationContext.Provider value={value}>
      {children}
    </QuizNavigationContext.Provider>
  );
}

// ============================================================================
// CUSTOM HOOK
// ============================================================================

export function useQuizNavigation(): QuizNavigationContextType {
  const context = useContext(QuizNavigationContext);
  if (context === undefined) {
    throw new Error('useQuizNavigation must be used within a QuizNavigationProvider');
  }
  return context;
}

export default QuizNavigationContext;
