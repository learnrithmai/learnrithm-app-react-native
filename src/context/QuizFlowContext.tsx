/**
 * Quiz Flow Context
 *
 * Manages quiz flow state across the app including:
 * - Current quiz session and progress tracking
 * - Quiz results and history
 * - Navigation between quiz and topics
 * - Quiz completion callbacks
 * - Progress tracking and analytics
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, ReactNode } from 'react';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { quizApi, QuizQuestion, QuizSubmitResult, CompletedQuestion } from '@/lib/api/client';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizAnswer {
  questionId: string | number;
  selectedAnswer: string | number;
  isCorrect?: boolean;
  timeSpent?: number;
}

export interface QuizSession {
  quizId: string;
  title: string;
  topic: string;
  sessionCode?: string;
  questions: QuizQuestion[];
  currentIndex: number;
  answers: QuizAnswer[];
  startTime: number;
  endTime?: number;
  timeLimit?: number;
  showAnswersAfter: boolean;
  isActive: boolean;
  isCompleted: boolean;
  metadata?: {
    difficulty: string;
    numberOfQuestions: number;
  };
}

export interface QuizResult {
  quizId: string;
  quizTitle: string;
  topic: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  completedAt: string;
  answers: QuizAnswer[];
  passed: boolean;
  metadata?: {
    difficulty: string;
    sessionId?: string;
  };
}

export interface QuizHistory {
  totalQuizzes: number;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  bestScore: number;
  recentResults: QuizResult[];
  topicsStudied: string[];
  currentStreak: number;
}

export interface QuizProgress {
  currentIndex: number;
  answeredQuestions: number;
  skippedQuestions: number;
  correctAnswers: number;
  timeElapsed: number;
}

export interface TopicProgress {
  topicId: string;
  topicName: string;
  courseId: string;
  completedLessons: number;
  totalLessons: number;
  completedQuizzes: number;
  totalQuizzes: number;
  averageScore: number;
  masteryLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  lastStudiedAt: string;
  timeSpent: number;
  prerequisites?: string[];
  isLocked?: boolean;
}

export interface CourseProgress {
  courseId: string;
  courseName: string;
  enrolledAt: string;
  lastAccessedAt: string;
  completionPercentage: number;
  topicsProgress: TopicProgress[];
  overallScore: number;
  certificatesEarned: number;
  currentStreak: number;
}

export interface QuizAttempt {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  topicId: string;
  courseId: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  attemptedAt: string;
  answers: QuizAnswer[];
  passed: boolean;
  difficulty: string;
}

interface QuizFlowContextType {
  // State
  currentQuiz: QuizSession | null;
  quizResults: QuizResult[];
  quizHistory: QuizHistory | null;
  topicProgress: TopicProgress[];
  courseProgress: CourseProgress[];
  quizAttempts: QuizAttempt[];
  isLoading: boolean;
  error: string | null;

  // Actions - Quiz Session Management
  startQuiz: (quizData: {
    quizId: string;
    title: string;
    topic: string;
    questions: QuizQuestion[];
    sessionCode?: string;
    timeLimit?: number;
    showAnswersAfter?: boolean;
    metadata?: any;
    topicId?: string;
    courseId?: string;
  }) => void;
  endQuiz: () => void;
  resetQuiz: () => void;

  // Actions - Question Navigation
  goToQuestion: (index: number) => void;
  nextQuestion: () => void;
  previousQuestion: () => void;
  skipQuestion: () => void;

  // Actions - Answer Management
  submitAnswer: (questionId: string | number, selectedAnswer: string | number, timeSpent?: number) => void;
  updateAnswer: (questionId: string | number, selectedAnswer: string | number) => void;
  getCurrentQuestion: () => QuizQuestion | null;

  // Actions - Quiz Completion
  completeQuiz: (results?: QuizSubmitResult) => Promise<void>;
  saveQuizResult: (result: QuizResult) => Promise<void>;
  retryQuiz: () => void;

  // Actions - Navigation & Flow
  navigateToResults: (quizId: string) => void;
  navigateToTopics: () => void;
  navigateToNextTopic: () => void;

  // Actions - History & Analytics
  loadQuizHistory: () => Promise<void>;
  clearHistory: () => void;
  getQuizProgress: () => QuizProgress;

  // Actions - Topic Progress Management
  updateTopicProgress: (topicId: string, progress: Partial<TopicProgress>) => void;
  getTopicProgress: (topicId: string) => TopicProgress | null;
  initializeTopicProgress: (topicData: {
    topicId: string;
    topicName: string;
    courseId: string;
    totalLessons: number;
    totalQuizzes: number;
    prerequisites?: string[];
  }) => void;
  completeTopicLesson: (topicId: string) => void;
  completeTopicQuiz: (topicId: string, score: number, totalQuestions: number) => void;

  // Actions - Course Progress Management
  updateCourseProgress: (courseId: string, progress: Partial<CourseProgress>) => void;
  getCourseProgress: (courseId: string) => CourseProgress | null;
  initializeCourseProgress: (courseData: {
    courseId: string;
    courseName: string;
  }) => void;
  enrollInCourse: (courseId: string, courseName: string) => void;

  // Actions - Quiz Attempts Management
  recordQuizAttempt: (attempt: QuizAttempt) => void;
  getQuizAttempts: (quizId?: string, topicId?: string, courseId?: string) => QuizAttempt[];
  getBestAttempt: (quizId: string) => QuizAttempt | null;

  // Actions - Learning Analytics
  getLearningAnalytics: () => {
    totalStudyTime: number;
    totalQuizzesCompleted: number;
    averageAccuracy: number;
    strongestTopics: string[];
    improvingTopics: string[];
    currentStreak: number;
  };

  // Actions - Completion Callbacks
  onQuizComplete?: (result: QuizResult) => void;
  onQuizProgress?: (progress: QuizProgress) => void;
  onTopicComplete?: (topicId: string) => void;
  onCourseComplete?: (courseId: string) => void;
  setQuizCompleteCallback: (callback: (result: QuizResult) => void) => void;
  setQuizProgressCallback: (callback: (progress: QuizProgress) => void) => void;
  setTopicCompleteCallback: (callback: (topicId: string) => void) => void;
  setCourseCompleteCallback: (callback: (courseId: string) => void) => void;
}

// ============================================================================
// CONTEXT SETUP
// ============================================================================

const QuizFlowContext = createContext<QuizFlowContextType | undefined>(undefined);

const QUIZ_HISTORY_KEY = 'quiz_history';
const CURRENT_QUIZ_KEY = 'current_quiz';
const TOPIC_PROGRESS_KEY = 'topic_progress';
const COURSE_PROGRESS_KEY = 'course_progress';
const QUIZ_ATTEMPTS_KEY = 'quiz_attempts';

const initialHistory: QuizHistory = {
  totalQuizzes: 0,
  totalQuestions: 0,
  correctAnswers: 0,
  averageScore: 0,
  bestScore: 0,
  recentResults: [],
  topicsStudied: [],
  currentStreak: 0,
};

// ============================================================================
// PROVIDER
// ============================================================================

export function QuizFlowProvider({ children }: { children: ReactNode }) {
  const [currentQuiz, setCurrentQuiz] = useState<QuizSession | null>(null);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [quizHistory, setQuizHistory] = useState<QuizHistory | null>(null);
  const [topicProgress, setTopicProgress] = useState<TopicProgress[]>([]);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizCompleteCallback, setQuizCompleteCallback] = useState<((result: QuizResult) => void) | undefined>();
  const [quizProgressCallback, setQuizProgressCallback] = useState<((progress: QuizProgress) => void) | undefined>();
  const [topicCompleteCallback, setTopicCompleteCallback] = useState<((topicId: string) => void) | undefined>();
  const [courseCompleteCallback, setCourseCompleteCallback] = useState<((courseId: string) => void) | undefined>();

  // Load all persisted state on mount
  useEffect(() => {
    loadPersistedState();
  }, []);

  // Save current quiz state when it changes (debounced)
  useEffect(() => {
    if (!currentQuiz) {
      AsyncStorage.removeItem(CURRENT_QUIZ_KEY);
      return;
    }

    const timeoutId = setTimeout(() => {
      AsyncStorage.setItem(CURRENT_QUIZ_KEY, JSON.stringify(currentQuiz));
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [currentQuiz]);

  // Save topic progress when it changes (debounced)
  useEffect(() => {
    if (topicProgress.length === 0) return;

    const timeoutId = setTimeout(() => {
      AsyncStorage.setItem(TOPIC_PROGRESS_KEY, JSON.stringify(topicProgress));
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [topicProgress]);

  // Save course progress when it changes (debounced)
  useEffect(() => {
    if (courseProgress.length === 0) return;

    const timeoutId = setTimeout(() => {
      AsyncStorage.setItem(COURSE_PROGRESS_KEY, JSON.stringify(courseProgress));
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [courseProgress]);

  // Save quiz attempts when they change (debounced)
  useEffect(() => {
    if (quizAttempts.length === 0) return;

    const timeoutId = setTimeout(() => {
      AsyncStorage.setItem(QUIZ_ATTEMPTS_KEY, JSON.stringify(quizAttempts));
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [quizAttempts]);

  // ============================================================================
  // QUIZ SESSION MANAGEMENT
  // ============================================================================

  const startQuiz = useCallback((quizData: {
    quizId: string;
    title: string;
    topic: string;
    questions: QuizQuestion[];
    sessionCode?: string;
    timeLimit?: number;
    showAnswersAfter?: boolean;
    metadata?: any;
    topicId?: string;
    courseId?: string;
  }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const newQuizSession: QuizSession = {
      quizId: quizData.quizId,
      title: quizData.title,
      topic: quizData.topic,
      sessionCode: quizData.sessionCode,
      questions: quizData.questions,
      currentIndex: 0,
      answers: [],
      startTime: Date.now(),
      timeLimit: quizData.timeLimit,
      showAnswersAfter: quizData.showAnswersAfter ?? true,
      isActive: true,
      isCompleted: false,
      metadata: {
        ...quizData.metadata,
        topicId: quizData.topicId,
        courseId: quizData.courseId,
      },
    };

    setCurrentQuiz(newQuizSession);
    setError(null);
  }, []);

  const endQuiz = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentQuiz) {
      const updatedQuiz: QuizSession = {
        ...currentQuiz,
        isActive: false,
        endTime: Date.now(),
      };
      setCurrentQuiz(updatedQuiz);
    }
  }, [currentQuiz]);

  const resetQuiz = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (currentQuiz) {
      const resetSession: QuizSession = {
        ...currentQuiz,
        currentIndex: 0,
        answers: [],
        startTime: Date.now(),
        endTime: undefined,
        isActive: true,
        isCompleted: false,
      };
      setCurrentQuiz(resetSession);
    }
  }, [currentQuiz]);

  // ============================================================================
  // QUESTION NAVIGATION
  // ============================================================================

  const goToQuestion = useCallback((index: number) => {
    if (!currentQuiz || index < 0 || index >= currentQuiz.questions.length) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentQuiz((prev) => prev ? { ...prev, currentIndex: index } : null);
  }, [currentQuiz?.questions.length]);

  const nextQuestion = useCallback(() => {
    if (!currentQuiz || currentQuiz.currentIndex >= currentQuiz.questions.length - 1) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentQuiz((prev) => prev ? { ...prev, currentIndex: prev.currentIndex + 1 } : null);
  }, [currentQuiz?.currentIndex, currentQuiz?.questions.length]);

  const previousQuestion = useCallback(() => {
    if (!currentQuiz || currentQuiz.currentIndex <= 0) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentQuiz((prev) => prev ? { ...prev, currentIndex: prev.currentIndex - 1 } : null);
  }, [currentQuiz?.currentIndex]);

  const skipQuestion = useCallback(() => {
    if (!currentQuiz) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const currentQuestion = currentQuiz.questions[currentQuiz.currentIndex];

    // Add skipped answer
    const skipAnswer: QuizAnswer = {
      questionId: currentQuestion.id,
      selectedAnswer: -1, // -1 indicates skipped
      isCorrect: false,
      timeSpent: 0,
    };

    setCurrentQuiz((prev) => prev ? {
      ...prev,
      answers: [...prev.answers, skipAnswer],
      currentIndex: Math.min(prev.currentIndex + 1, prev.questions.length - 1),
    } : null);
  }, [currentQuiz?.currentIndex, currentQuiz?.questions]);

  // ============================================================================
  // ANSWER MANAGEMENT
  // ============================================================================

  const submitAnswer = useCallback((questionId: string | number, selectedAnswer: string | number, timeSpent?: number) => {
    if (!currentQuiz) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const currentQuestion = currentQuiz.questions.find((q) => q.id === questionId);
    if (!currentQuestion) return;

    const isCorrect = String(selectedAnswer) === String(currentQuestion.correctAnswer);

    const answer: QuizAnswer = {
      questionId,
      selectedAnswer,
      isCorrect,
      timeSpent,
    };

    // Check if answer already exists for this question
    const existingAnswerIndex = currentQuiz.answers.findIndex((a) => a.questionId === questionId);

    let updatedAnswers: QuizAnswer[];
    if (existingAnswerIndex >= 0) {
      // Update existing answer
      updatedAnswers = [...currentQuiz.answers];
      updatedAnswers[existingAnswerIndex] = answer;
    } else {
      // Add new answer
      updatedAnswers = [...currentQuiz.answers, answer];
    }

    setCurrentQuiz((prev) => prev ? { ...prev, answers: updatedAnswers } : null);

    // Trigger progress callback
    if (quizProgressCallback) {
      const progress = getQuizProgressForQuiz(currentQuiz, updatedAnswers);
      quizProgressCallback(progress);
    }
  }, [currentQuiz?.answers, currentQuiz?.questions, quizProgressCallback]);

  const updateAnswer = useCallback((questionId: string | number, selectedAnswer: string | number) => {
    if (!currentQuiz) return;

    const currentQuestion = currentQuiz.questions.find((q) => q.id === questionId);
    if (!currentQuestion) return;

    const isCorrect = String(selectedAnswer) === String(currentQuestion.correctAnswer);

    const answer: QuizAnswer = {
      questionId,
      selectedAnswer,
      isCorrect,
    };

    setCurrentQuiz((prev) => {
      if (!prev) return null;

      const updatedAnswers = prev.answers.map((a) =>
        a.questionId === questionId ? answer : a
      );

      return { ...prev, answers: updatedAnswers };
    });
  }, [currentQuiz?.questions]);

  const getCurrentQuestion = useCallback((): QuizQuestion | null => {
    if (!currentQuiz || currentQuiz.currentIndex >= currentQuiz.questions.length) {
      return null;
    }
    return currentQuiz.questions[currentQuiz.currentIndex];
  }, [currentQuiz?.currentIndex, currentQuiz?.questions]);

  // ============================================================================
  // QUIZ COMPLETION
  // ============================================================================

  // Declared before completeQuiz, which lists it as a dependency: read any
  // earlier it throws "Cannot access 'saveQuizResult' before initialization".
  const saveQuizResult = useCallback(async (result: QuizResult) => {
    try {
      // Save to backend if it's a solo quiz
      if (!result.metadata?.sessionId) {
        await quizApi.saveResult({
          topic: result.topic,
          score: result.score,
          totalQuestions: result.totalQuestions,
          timeSpent: result.timeSpent,
          questions: result.answers.map((a) => ({
            questionId: a.questionId,
            selectedAnswer: a.selectedAnswer,
            isCorrect: a.isCorrect,
          })),
        });
      }

      // Update local history
      setQuizHistory((prev) => {
        if (!prev) return initialHistory;

        const newTotalQuizzes = prev.totalQuizzes + 1;
        const newTotalQuestions = prev.totalQuestions + result.totalQuestions;
        const newCorrectAnswers = prev.correctAnswers + Math.round((result.accuracy / 100) * result.totalQuestions);
        const newAverageScore = Math.round(((prev.averageScore * (prev.totalQuizzes || 1)) + result.score) / (prev.totalQuizzes + 1));
        const newBestScore = Math.max(prev.bestScore || 0, result.score);
        const newTopicsStudied = prev.topicsStudied.includes(result.topic)
          ? prev.topicsStudied
          : [...prev.topicsStudied, result.topic];

        return {
          totalQuizzes: newTotalQuizzes,
          totalQuestions: newTotalQuestions,
          correctAnswers: newCorrectAnswers,
          averageScore: newAverageScore,
          bestScore: newBestScore,
          recentResults: [result, ...prev.recentResults].slice(0, 10), // Keep last 10
          topicsStudied: newTopicsStudied,
          currentStreak: result.passed ? (prev.currentStreak + 1) : 0,
        };
      });

      // Persist to AsyncStorage
      await AsyncStorage.setItem(QUIZ_HISTORY_KEY, JSON.stringify(quizHistory));
    } catch (err) {
      console.error('Failed to save quiz result:', err);
    }
  }, [quizHistory]);

  const completeQuiz = useCallback(async (apiResult?: QuizSubmitResult) => {
    if (!currentQuiz) return;

    setIsLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      const endTime = Date.now();
      const timeSpent = Math.floor((endTime - currentQuiz.startTime) / 1000);

      const correctAnswers = currentQuiz.answers.filter((a) => a.isCorrect).length;
      const totalQuestions = currentQuiz.questions.length;
      const score = apiResult ? apiResult.score : Math.round((correctAnswers / totalQuestions) * 100);
      const accuracy = apiResult ? apiResult.accuracy : score;

      const result: QuizResult = {
        quizId: currentQuiz.quizId,
        quizTitle: currentQuiz.title,
        topic: currentQuiz.topic,
        score,
        totalQuestions,
        accuracy,
        timeSpent,
        completedAt: new Date().toISOString(),
        answers: currentQuiz.answers,
        passed: score >= 70, // Standard passing score
        metadata: {
          difficulty: currentQuiz.metadata?.difficulty || 'medium',
          sessionId: currentQuiz.sessionCode,
        },
      };

      // Update quiz session state
      setCurrentQuiz((prev) => prev ? {
        ...prev,
        isCompleted: true,
        isActive: false,
        endTime,
      } : null);

      // Save to history
      await saveQuizResult(result);

      // Update results list
      setQuizResults((prev) => [result, ...prev]);

      // Trigger completion callback
      if (quizCompleteCallback) {
        quizCompleteCallback(result);
      }

      // Navigate to results
      if (currentQuiz.sessionCode) {
        // For session-based quizzes, navigate to session results
        router.push(`/quiz-results/${currentQuiz.sessionCode}`);
      } else {
        // For solo quizzes, navigate to quiz results
        router.push(`/course/quiz-results/${currentQuiz.quizId}`);
      }

      return result;
    } catch (err: any) {
      setError(err.message || 'Failed to complete quiz');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [currentQuiz?.answers, currentQuiz?.questions, currentQuiz?.quizId, currentQuiz?.title, currentQuiz?.topic, currentQuiz?.startTime, currentQuiz?.metadata, currentQuiz?.sessionCode, quizCompleteCallback, saveQuizResult]);

  const retryQuiz = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resetQuiz();
  }, [resetQuiz]);

  // ============================================================================
  // NAVIGATION & FLOW
  // ============================================================================

  const navigateToResults = useCallback((quizId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/course/quiz-results/${quizId}`);
  }, []);

  const navigateToTopics = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  }, []);

  const navigateToNextTopic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // This would be customized based on app navigation structure
    router.back();
  }, []);

  // ============================================================================
  // HISTORY & ANALYTICS
  // ============================================================================

  const loadQuizHistory = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(QUIZ_HISTORY_KEY);
      if (stored) {
        setQuizHistory(JSON.parse(stored));
      } else {
        setQuizHistory(initialHistory);
      }
    } catch (err) {
      console.error('Failed to load quiz history:', err);
      setQuizHistory(initialHistory);
    }
  }, []);

  const loadPersistedState = useCallback(async () => {
    try {
      setIsLoading(true);
      const [history, topicData, courseData, attempts] = await Promise.all([
        AsyncStorage.getItem(QUIZ_HISTORY_KEY),
        AsyncStorage.getItem(TOPIC_PROGRESS_KEY),
        AsyncStorage.getItem(COURSE_PROGRESS_KEY),
        AsyncStorage.getItem(QUIZ_ATTEMPTS_KEY),
      ]);

      if (history) {
        setQuizHistory(JSON.parse(history));
      } else {
        setQuizHistory(initialHistory);
      }

      if (topicData) {
        setTopicProgress(JSON.parse(topicData));
      }

      if (courseData) {
        setCourseProgress(JSON.parse(courseData));
      }

      if (attempts) {
        setQuizAttempts(JSON.parse(attempts));
      }
    } catch (err) {
      console.error('Failed to load persisted state:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearHistory = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(QUIZ_HISTORY_KEY);
      setQuizHistory(initialHistory);
      setQuizResults([]);
    } catch (err) {
      console.error('Failed to clear quiz history:', err);
    }
  }, []);

  const getQuizProgress = useCallback((): QuizProgress => {
    if (!currentQuiz) {
      return {
        currentIndex: 0,
        answeredQuestions: 0,
        skippedQuestions: 0,
        correctAnswers: 0,
        timeElapsed: 0,
      };
    }

    return getQuizProgressForQuiz(currentQuiz, currentQuiz.answers);
  }, [currentQuiz?.answers, currentQuiz?.currentIndex, currentQuiz?.startTime]);

  // ============================================================================
  // CALLBACKS
  // ============================================================================

  const setQuizCompleteCallbackFunc = useCallback((callback: (result: QuizResult) => void) => {
    setQuizCompleteCallback(() => callback);
  }, []);

  const setQuizProgressCallbackFunc = useCallback((callback: (progress: QuizProgress) => void) => {
    setQuizProgressCallback(() => callback);
  }, []);

  // ============================================================================
  // TOPIC PROGRESS MANAGEMENT
  // ============================================================================

  const updateTopicProgress = useCallback((topicId: string, progress: Partial<TopicProgress>) => {
    setTopicProgress((prev) => {
      const existingIndex = prev.findIndex((t) => t.topicId === topicId);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          ...progress,
          lastStudiedAt: new Date().toISOString(),
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            topicId,
            topicName: progress.topicName || 'Unknown Topic',
            courseId: progress.courseId || '',
            completedLessons: progress.completedLessons || 0,
            totalLessons: progress.totalLessons || 0,
            completedQuizzes: progress.completedQuizzes || 0,
            totalQuizzes: progress.totalQuizzes || 0,
            averageScore: progress.averageScore || 0,
            masteryLevel: progress.masteryLevel || 'beginner',
            lastStudiedAt: new Date().toISOString(),
            timeSpent: progress.timeSpent || 0,
            prerequisites: progress.prerequisites,
            isLocked: progress.isLocked || false,
          },
        ];
      }
    });
  }, []);

  const getTopicProgress = useCallback((topicId: string): TopicProgress | null => {
    return topicProgress.find((t) => t.topicId === topicId) || null;
  }, [topicProgress]);

  const initializeTopicProgress = useCallback((topicData: {
    topicId: string;
    topicName: string;
    courseId: string;
    totalLessons: number;
    totalQuizzes: number;
    prerequisites?: string[];
  }) => {
    setTopicProgress((prev) => {
      if (prev.some((t) => t.topicId === topicData.topicId)) {
        return prev; // Already exists
      }

      return [
        ...prev,
        {
          ...topicData,
          completedLessons: 0,
          completedQuizzes: 0,
          averageScore: 0,
          masteryLevel: 'beginner',
          lastStudiedAt: new Date().toISOString(),
          timeSpent: 0,
          isLocked: topicData.prerequisites && topicData.prerequisites.length > 0,
        },
      ];
    });
  }, []);

  const completeTopicLesson = useCallback((topicId: string) => {
    setTopicProgress((prev) => {
      return prev.map((topic) => {
        if (topic.topicId === topicId) {
          const newCompletedLessons = topic.completedLessons + 1;
          const newMasteryLevel = calculateMasteryLevel(
            newCompletedLessons,
            topic.totalLessons,
            topic.averageScore
          );

          return {
            ...topic,
            completedLessons: newCompletedLessons,
            masteryLevel: newMasteryLevel,
            lastStudiedAt: new Date().toISOString(),
          };
        }
        return topic;
      });
    });
  }, []);

  const completeTopicQuiz = useCallback((topicId: string, score: number, totalQuestions: number) => {
    setTopicProgress((prev) => {
      return prev.map((topic) => {
        if (topic.topicId === topicId) {
          const newCompletedQuizzes = topic.completedQuizzes + 1;
          const newAverageScore = calculateNewAverage(topic.averageScore, topic.completedQuizzes, score);
          const newMasteryLevel = calculateMasteryLevel(
            topic.completedLessons,
            topic.totalLessons,
            newAverageScore
          );

          // Check if topic is complete
          const isTopicComplete = newCompletedQuizzes >= topic.totalQuizzes &&
                                 topic.completedLessons >= topic.totalLessons;

          if (isTopicComplete && topicCompleteCallback) {
            topicCompleteCallback(topicId);
          }

          return {
            ...topic,
            completedQuizzes: newCompletedQuizzes,
            averageScore: newAverageScore,
            masteryLevel: newMasteryLevel,
            lastStudiedAt: new Date().toISOString(),
          };
        }
        return topic;
      });
    });
  }, [topicCompleteCallback]);

  // ============================================================================
  // COURSE PROGRESS MANAGEMENT
  // ============================================================================

  const updateCourseProgress = useCallback((courseId: string, progress: Partial<CourseProgress>) => {
    setCourseProgress((prev) => {
      const existingIndex = prev.findIndex((c) => c.courseId === courseId);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          ...progress,
          lastAccessedAt: new Date().toISOString(),
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            courseId,
            courseName: progress.courseName || 'Unknown Course',
            enrolledAt: progress.enrolledAt || new Date().toISOString(),
            lastAccessedAt: new Date().toISOString(),
            completionPercentage: progress.completionPercentage || 0,
            topicsProgress: progress.topicsProgress || [],
            overallScore: progress.overallScore || 0,
            certificatesEarned: progress.certificatesEarned || 0,
            currentStreak: progress.currentStreak || 0,
          },
        ];
      }
    });
  }, []);

  const getCourseProgress = useCallback((courseId: string): CourseProgress | null => {
    return courseProgress.find((c) => c.courseId === courseId) || null;
  }, [courseProgress]);

  const initializeCourseProgress = useCallback((courseData: {
    courseId: string;
    courseName: string;
  }) => {
    setCourseProgress((prev) => {
      if (prev.some((c) => c.courseId === courseData.courseId)) {
        return prev; // Already exists
      }

      return [
        ...prev,
        {
          ...courseData,
          enrolledAt: new Date().toISOString(),
          lastAccessedAt: new Date().toISOString(),
          completionPercentage: 0,
          topicsProgress: [],
          overallScore: 0,
          certificatesEarned: 0,
          currentStreak: 0,
        },
      ];
    });
  }, []);

  const enrollInCourse = useCallback((courseId: string, courseName: string) => {
    initializeCourseProgress({ courseId, courseName });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [initializeCourseProgress]);

  // ============================================================================
  // QUIZ ATTEMPTS MANAGEMENT
  // ============================================================================

  const recordQuizAttempt = useCallback((attempt: QuizAttempt) => {
    setQuizAttempts((prev) => [attempt, ...prev]);

    // Update topic progress with this quiz result
    if (attempt.topicId) {
      completeTopicQuiz(attempt.topicId, attempt.score, attempt.totalQuestions);
    }
  }, [completeTopicQuiz]);

  const getQuizAttempts = useCallback((quizId?: string, topicId?: string, courseId?: string): QuizAttempt[] => {
    return quizAttempts.filter((attempt) => {
      if (quizId && attempt.quizId !== quizId) return false;
      if (topicId && attempt.topicId !== topicId) return false;
      if (courseId && attempt.courseId !== courseId) return false;
      return true;
    });
  }, [quizAttempts]);

  const getBestAttempt = useCallback((quizId: string): QuizAttempt | null => {
    const attempts = quizAttempts.filter((a) => a.quizId === quizId);
    if (attempts.length === 0) return null;

    return attempts.reduce((best, current) =>
      current.score > best.score ? current : best
    );
  }, [quizAttempts]);

  // ============================================================================
  // LEARNING ANALYTICS
  // ============================================================================

  const getLearningAnalytics = useCallback(() => {
    const totalStudyTime = topicProgress.reduce((sum, topic) => sum + topic.timeSpent, 0);
    const totalQuizzesCompleted = quizAttempts.length;
    const averageAccuracy = quizAttempts.length > 0
      ? quizAttempts.reduce((sum, attempt) => sum + attempt.accuracy, 0) / quizAttempts.length
      : 0;

    const topicScores = topicProgress.map((topic) => ({
      name: topic.topicName,
      score: topic.averageScore,
      id: topic.topicId,
    }));

    const strongestTopics = topicScores
      .filter((t) => t.score >= 80)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((t) => t.name);

    const improvingTopics = topicScores
      .filter((t) => t.score >= 60 && t.score < 80)
      .map((t) => t.name);

    const currentStreak = courseProgress.reduce((maxStreak, course) =>
      Math.max(maxStreak, course.currentStreak), 0
    );

    return {
      totalStudyTime,
      totalQuizzesCompleted,
      averageAccuracy,
      strongestTopics,
      improvingTopics,
      currentStreak,
    };
  }, [topicProgress, quizAttempts.length, courseProgress]);

  // ============================================================================
  // CALLBACKS
  // ============================================================================

  const setTopicCompleteCallbackFunc = useCallback((callback: (topicId: string) => void) => {
    setTopicCompleteCallback(() => callback);
  }, []);

  const setCourseCompleteCallbackFunc = useCallback((callback: (courseId: string) => void) => {
    setCourseCompleteCallback(() => callback);
  }, []);

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  function calculateMasteryLevel(
    completedLessons: number,
    totalLessons: number,
    averageScore: number
  ): 'beginner' | 'intermediate' | 'advanced' | 'expert' {
    const progressPercentage = (completedLessons / totalLessons) * 100;

    if (progressPercentage >= 90 && averageScore >= 90) return 'expert';
    if (progressPercentage >= 70 && averageScore >= 75) return 'advanced';
    if (progressPercentage >= 40 && averageScore >= 60) return 'intermediate';
    return 'beginner';
  }

  function calculateNewAverage(currentAverage: number, completedCount: number, newScore: number): number {
    if (completedCount === 0) return newScore;
    return Math.round(((currentAverage * completedCount) + newScore) / (completedCount + 1));
  }

  // ============================================================================
  // CONTEXT VALUE
  // ============================================================================

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo<QuizFlowContextType>(() => ({
    // State
    currentQuiz,
    quizResults,
    quizHistory,
    topicProgress,
    courseProgress,
    quizAttempts,
    isLoading,
    error,

    // Actions - Quiz Session Management
    startQuiz,
    endQuiz,
    resetQuiz,

    // Actions - Question Navigation
    goToQuestion,
    nextQuestion,
    previousQuestion,
    skipQuestion,

    // Actions - Answer Management
    submitAnswer,
    updateAnswer,
    getCurrentQuestion,

    // Actions - Quiz Completion
    completeQuiz,
    saveQuizResult,
    retryQuiz,

    // Actions - Navigation & Flow
    navigateToResults,
    navigateToTopics,
    navigateToNextTopic,

    // Actions - History & Analytics
    loadQuizHistory,
    clearHistory,
    getQuizProgress,

    // Actions - Topic Progress Management
    updateTopicProgress,
    getTopicProgress,
    initializeTopicProgress,
    completeTopicLesson,
    completeTopicQuiz,

    // Actions - Course Progress Management
    updateCourseProgress,
    getCourseProgress,
    initializeCourseProgress,
    enrollInCourse,

    // Actions - Quiz Attempts Management
    recordQuizAttempt,
    getQuizAttempts,
    getBestAttempt,

    // Actions - Learning Analytics
    getLearningAnalytics,

    // Actions - Completion Callbacks
    setQuizCompleteCallback: setQuizCompleteCallbackFunc,
    setQuizProgressCallback: setQuizProgressCallbackFunc,
    setTopicCompleteCallback: setTopicCompleteCallbackFunc,
    setCourseCompleteCallback: setCourseCompleteCallbackFunc,
  }), [
    currentQuiz,
    quizResults,
    quizHistory,
    topicProgress,
    courseProgress,
    quizAttempts,
    isLoading,
    error,
    startQuiz,
    endQuiz,
    resetQuiz,
    goToQuestion,
    nextQuestion,
    previousQuestion,
    skipQuestion,
    submitAnswer,
    updateAnswer,
    getCurrentQuestion,
    completeQuiz,
    saveQuizResult,
    retryQuiz,
    navigateToResults,
    navigateToTopics,
    navigateToNextTopic,
    loadQuizHistory,
    clearHistory,
    getQuizProgress,
    updateTopicProgress,
    getTopicProgress,
    initializeTopicProgress,
    completeTopicLesson,
    completeTopicQuiz,
    updateCourseProgress,
    getCourseProgress,
    initializeCourseProgress,
    enrollInCourse,
    recordQuizAttempt,
    getQuizAttempts,
    getBestAttempt,
    getLearningAnalytics,
    setQuizCompleteCallbackFunc,
    setQuizProgressCallbackFunc,
    setTopicCompleteCallbackFunc,
    setCourseCompleteCallbackFunc,
  ]);

  return (
    <QuizFlowContext.Provider value={value}>
      {children}
    </QuizFlowContext.Provider>
  );
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getQuizProgressForQuiz(quiz: QuizSession, answers: QuizAnswer[]): QuizProgress {
  const answeredQuestions = answers.filter((a) => a.selectedAnswer !== -1).length;
  const skippedQuestions = answers.filter((a) => a.selectedAnswer === -1).length;
  const correctAnswers = answers.filter((a) => a.isCorrect).length;
  const timeElapsed = Math.floor((Date.now() - quiz.startTime) / 1000);

  return {
    currentIndex: quiz.currentIndex,
    answeredQuestions,
    skippedQuestions,
    correctAnswers,
    timeElapsed,
  };
}

// ============================================================================
// CUSTOM HOOK
// ============================================================================

export function useQuizFlow(): QuizFlowContextType {
  const context = useContext(QuizFlowContext);
  if (context === undefined) {
    throw new Error('useQuizFlow must be used within a QuizFlowProvider');
  }
  return context;
}

export default QuizFlowContext;
