/**
 * Quiz Performance Analytics Hook
 *
 * Integrates comprehensive quiz performance analytics with the quiz flow.
 * Tracks completion rates, patterns, and calculates performance metrics in real-time.
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  trackQuizCompletion as trackQuizCompletionService,
  getCompletionMetrics,
  trackAnswerPattern,
  getAnswerPatternMetrics,
  getAdvancedPerformanceMetrics,
  createPerformanceSnapshot,
  QuizCompletionData,
  AnswerPatternData,
} from '@/services/quizAnalyticsService';
import {
  QuizResultForAnalytics,
  TimeRange,
  QuizPerformanceAnalytics,
} from '@/types/analytics.types';
import {
  updateQuizAnalytics as updateQuizAnalyticsStorage,
  getQuizAnalytics,
} from '@/utils/quizAnalyticsStorage';
import { generateQuizAnalytics } from '@/utils/analyticsCalculator';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';

interface UseQuizPerformanceAnalyticsParams {
  quizId: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  questionCount: number;
  autoTrack?: boolean;
}

interface QuizPerformanceState {
  isLoading: boolean;
  error: string | null;
  completionMetrics: any | null;
  answerPatterns: any | null;
  advancedMetrics: any | null;
  overallAnalytics: QuizPerformanceAnalytics | null;
}

interface QuizSessionTracking {
  sessionId: string;
  startTime: number;
  lastAnswerTime: number;
  answersTracked: number;
  completionTracked: boolean;
}

export function useQuizPerformanceAnalytics({
  quizId,
  topic,
  difficulty,
  questionCount,
  autoTrack = true,
}: UseQuizPerformanceAnalyticsParams) {
  const { user } = useAuth();
  const userId = user?.id;

  const [state, setState] = useState<QuizPerformanceState>({
    isLoading: false,
    error: null,
    completionMetrics: null,
    answerPatterns: null,
    advancedMetrics: null,
    overallAnalytics: null,
  });

  const [sessionTracking, setSessionTracking] = useState<QuizSessionTracking | null>(null);
  const quizResultsRef = useRef<QuizResultForAnalytics[]>([]);
  const currentQuizAnswersRef = useRef<Array<{
    questionId: string;
    question: string;
    topic?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    selectedAnswer?: string | number;
    correctAnswer?: string;
    isCorrect: boolean;
    timeTaken?: number;
  }>>([]);

  // ============================================================================
  // SESSION INITIALIZATION
  // ============================================================================

  const initializeQuizSession = useCallback(async () => {
    if (!userId || !autoTrack) return;

    try {
      const sessionId = `session_${quizId}_${Date.now()}`;

      setSessionTracking({
        sessionId,
        startTime: Date.now(),
        lastAnswerTime: Date.now(),
        answersTracked: 0,
        completionTracked: false,
      });

      // Track quiz start
      await trackQuizCompletionService(userId, quizId, {
        quizId,
        userId,
        startedAt: new Date().toISOString(),
        topic,
        difficulty,
        questionCount,
        answeredCount: 0,
        skippedCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        status: 'started',
        completionPercentage: 0,
      });

      // Log to analytics service
      await logQuizEvent('QUIZ_STARTED' as any, {
        [ANALYTICS_PARAMS.QUESTION_COUNT]: questionCount,
        quiz_id: quizId,
        topic: topic || 'unknown',
        difficulty: difficulty || 'medium',
      });

      setState(prev => ({ ...prev, error: null }));
    } catch (error) {
      console.error('Failed to initialize quiz session:', error);
      setState(prev => ({
        ...prev,
        error: 'Failed to initialize quiz session tracking',
      }));
    }
  }, [userId, quizId, topic, difficulty, questionCount, autoTrack]);

  // ============================================================================
  // ANSWER TRACKING
  // ============================================================================

  const trackAnswer = useCallback(async (
    questionId: string,
    question: string,
    selectedAnswer: string | number,
    correctAnswer: string,
    isCorrect: boolean,
    timeToAnswer: number,
    questionTopic?: string,
    questionDifficulty?: 'easy' | 'medium' | 'hard',
    additionalData?: {
      wasSkipped?: boolean;
      wasChanged?: boolean;
      confidenceLevel?: 'high' | 'medium' | 'low';
      attempts?: number;
    }
  ) => {
    if (!userId || !sessionTracking) return;

    try {
      const answerData: Omit<AnswerPatternData, 'userId' | 'quizId' | 'answeredAt'> = {
        questionId,
        question,
        topic: questionTopic || topic,
        difficulty: questionDifficulty || difficulty,
        timeTaken: timeToAnswer,
        isCorrect,
        selectedAnswer,
        correctAnswer,
        confidenceLevel: additionalData?.confidenceLevel,
        attempts: additionalData?.attempts || 1,
        wasSkipped: additionalData?.wasSkipped || false,
        wasChanged: additionalData?.wasChanged || false,
        timeToFirstAnswer: additionalData?.wasChanged ? timeToAnswer / 2 : timeToAnswer,
        timeSpentOnReview: additionalData?.wasChanged ? timeToAnswer / 2 : 0,
      };

      // Track answer pattern
      await trackAnswerPattern(userId, quizId, answerData);

      // Store in current quiz answers
      currentQuizAnswersRef.current.push({
        questionId,
        question,
        topic: questionTopic || topic,
        difficulty: questionDifficulty || difficulty,
        selectedAnswer,
        correctAnswer,
        isCorrect,
        timeTaken: timeToAnswer,
      });

      // Update session tracking
      setSessionTracking(prev => prev ? {
        ...prev,
        lastAnswerTime: Date.now(),
        answersTracked: prev.answersTracked + 1,
      } : null);

      // Log to analytics service
      await logQuizEvent('QUIZ_QUESTION_ANSWERED' as any, {
        [ANALYTICS_PARAMS.QUESTION_INDEX]: currentQuizAnswersRef.current.length,
        [ANALYTICS_PARAMS.IS_CORRECT]: isCorrect,
        question_id: questionId,
        topic: questionTopic || topic || 'unknown',
        difficulty: questionDifficulty || difficulty || 'medium',
        time_taken: timeToAnswer,
      });

      setState(prev => ({ ...prev, error: null }));
    } catch (error) {
      console.error('Failed to track answer:', error);
      setState(prev => ({
        ...prev,
        error: 'Failed to track answer',
      }));
    }
  }, [userId, sessionTracking, quizId, topic, difficulty]);

  // ============================================================================
  // QUIZ COMPLETION TRACKING
  // ============================================================================

  const trackQuizCompletion = useCallback(async (
    correctCount: number,
    incorrectCount: number,
    skippedCount: number,
    timeTaken: number,
    score?: number,
    percentage?: number
  ) => {
    if (!userId || !sessionTracking) return;

    try {
      const answeredCount = correctCount + incorrectCount;
      const completionData: QuizCompletionData = {
        quizId,
        userId,
        startedAt: new Date(sessionTracking.startTime).toISOString(),
        completedAt: new Date().toISOString(),
        timeTaken,
        questionCount,
        answeredCount,
        skippedCount,
        correctCount,
        incorrectCount,
        status: 'completed',
        topic,
        difficulty,
        completionPercentage: (answeredCount / questionCount) * 100,
      };

      // Track completion
      await trackQuizCompletionService(userId, quizId, completionData);

      // Create quiz result for analytics
      const quizResult: QuizResultForAnalytics = {
        quizId,
        score: score || correctCount,
        percentage: percentage || ((correctCount / questionCount) * 100),
        correctAnswers: correctCount,
        incorrectAnswers: incorrectCount,
        skippedAnswers: skippedCount,
        timeTaken,
        completedAt: new Date().toISOString(),
        answers: currentQuizAnswersRef.current.map(ans => ({
          questionId: ans.questionId,
          question: ans.question,
          topic: ans.topic,
          difficulty: ans.difficulty,
          selectedAnswer: ans.selectedAnswer,
          correctAnswer: ans.correctAnswer,
          isCorrect: ans.isCorrect,
          timeTaken: ans.timeTaken,
        })),
        topic,
        difficulty,
      };

      // Add to quiz results
      quizResultsRef.current.push(quizResult);

      // Update overall analytics
      const timeRange: TimeRange = {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString(),
        type: 'month',
      };

      const updatedAnalytics = await updateQuizAnalyticsStorage(
        userId,
        [quizResult, ...quizResultsRef.current],
        timeRange
      );

      // Create performance snapshot
      await createPerformanceSnapshot(userId, updatedAnalytics);

      // Update session tracking
      setSessionTracking(prev => prev ? {
        ...prev,
        completionTracked: true,
      } : null);

      // Log to analytics service
      await logQuizEvent('QUIZ_COMPLETED' as any, {
        [ANALYTICS_PARAMS.SCORE]: score || correctCount,
        [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: questionCount,
        [ANALYTICS_PARAMS.PASS_RATE]: percentage || ((correctCount / questionCount) * 100),
        quiz_id: quizId,
        topic: topic || 'unknown',
        difficulty: difficulty || 'medium',
        time_taken: timeTaken,
      });

      setState(prev => ({
        ...prev,
        overallAnalytics: updatedAnalytics,
        error: null,
      }));

      return updatedAnalytics;
    } catch (error) {
      console.error('Failed to track quiz completion:', error);
      setState(prev => ({
        ...prev,
        error: 'Failed to track quiz completion',
      }));
      return null;
    }
  }, [userId, sessionTracking, quizId, questionCount, topic, difficulty]);

  // ============================================================================
  // QUIZ ABANDONMENT TRACKING
  // ============================================================================

  const trackQuizAbandonment = useCallback(async () => {
    if (!userId || !sessionTracking || sessionTracking.completionTracked) return;

    try {
      const answeredCount = currentQuizAnswersRef.current.length;
      const correctCount = currentQuizAnswersRef.current.filter(a => a.isCorrect).length;
      const incorrectCount = answeredCount - correctCount;
      const timeTaken = Math.floor((Date.now() - sessionTracking.startTime) / 1000);

      const abandonmentData: QuizCompletionData = {
        quizId,
        userId,
        startedAt: new Date(sessionTracking.startTime).toISOString(),
        timeTaken,
        questionCount,
        answeredCount,
        skippedCount: questionCount - answeredCount,
        correctCount,
        incorrectCount,
        status: 'abandoned',
        topic,
        difficulty,
        completionPercentage: (answeredCount / questionCount) * 100,
      };

      await trackQuizCompletionService(userId, quizId, abandonmentData);

      setSessionTracking(prev => prev ? {
        ...prev,
        completionTracked: true,
      } : null);

      setState(prev => ({ ...prev, error: null }));
    } catch (error) {
      console.error('Failed to track quiz abandonment:', error);
      setState(prev => ({
        ...prev,
        error: 'Failed to track quiz abandonment',
      }));
    }
  }, [userId, sessionTracking, quizId, questionCount, topic, difficulty]);

  // ============================================================================
  // METRICS RETRIEVAL
  // ============================================================================

  const loadMetrics = useCallback(async (timeRange?: TimeRange) => {
    if (!userId) return;

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const defaultTimeRange: TimeRange = timeRange || {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString(),
        type: 'month',
      };

      const [completionMetrics, answerPatterns] = await Promise.all([
        getCompletionMetrics(userId, defaultTimeRange),
        getAnswerPatternMetrics(userId, defaultTimeRange),
      ]);

      // Get advanced metrics (requires quiz results)
      const advancedMetrics = await getAdvancedPerformanceMetrics(
        userId,
        quizResultsRef.current,
        defaultTimeRange
      );

      // Get overall analytics
      const overallAnalytics = await getQuizAnalytics(userId);

      setState({
        isLoading: false,
        error: null,
        completionMetrics,
        answerPatterns,
        advancedMetrics,
        overallAnalytics,
      });
    } catch (error) {
      console.error('Failed to load metrics:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Failed to load performance metrics',
      }));
    }
  }, [userId]);

  // ============================================================================
  // REAL-TIME ANALYTICS
  // ============================================================================

  const getCurrentSessionAnalytics = useCallback(() => {
    if (!sessionTracking || currentQuizAnswersRef.current.length === 0) {
      return null;
    }

    const answers = currentQuizAnswersRef.current;
    const correctAnswers = answers.filter(a => a.isCorrect).length;
    const totalAnswers = answers.length;
    const accuracy = totalAnswers > 0 ? (correctAnswers / totalAnswers) * 100 : 0;
    const totalTime = Date.now() - sessionTracking.startTime;
    const averageTimePerQuestion = totalAnswers > 0 ? totalTime / totalAnswers : 0;

    // Calculate topic breakdown
    const topicBreakdown: Record<string, { total: number; correct: number }> = {};
    answers.forEach(answer => {
      const topic = answer.topic || 'General';
      if (!topicBreakdown[topic]) {
        topicBreakdown[topic] = { total: 0, correct: 0 };
      }
      topicBreakdown[topic].total++;
      if (answer.isCorrect) {
        topicBreakdown[topic].correct++;
      }
    });

    return {
      totalQuestions: questionCount,
      questionsAnswered: totalAnswers,
      correctAnswers,
      incorrectAnswers: totalAnswers - correctAnswers,
      skippedAnswers: questionCount - totalAnswers,
      accuracy: Math.round(accuracy * 10) / 10,
      totalTime: Math.floor(totalTime / 1000), // in seconds
      averageTimePerQuestion: Math.round(averageTimePerQuestion / 1000), // in seconds
      topicBreakdown: Object.entries(topicBreakdown).map(([topic, data]) => ({
        topic,
        total: data.total,
        correct: data.correct,
        accuracy: Math.round((data.correct / data.total) * 1000) / 10,
      })),
      completionPercentage: Math.round((totalAnswers / questionCount) * 100),
    };
  }, [sessionTracking, questionCount]);

  // ============================================================================
  // EFFECTS
  // ============================================================================

  // Initialize session on mount
  useEffect(() => {
    if (autoTrack && userId && quizId) {
      initializeQuizSession();
    }

    // Cleanup on unmount
    return () => {
      if (sessionTracking && !sessionTracking.completionTracked) {
        trackQuizAbandonment();
      }
    };
  }, [autoTrack, userId, quizId]);

  // Load metrics on mount and when user changes
  useEffect(() => {
    if (userId) {
      loadMetrics();
    }
  }, [userId]);

  // ============================================================================
  // RETURN VALUE
  // ============================================================================

  return {
    // State
    isLoading: state.isLoading,
    error: state.error,
    completionMetrics: state.completionMetrics,
    answerPatterns: state.answerPatterns,
    advancedMetrics: state.advancedMetrics,
    overallAnalytics: state.overallAnalytics,

    // Session tracking
    sessionTracking,
    currentSessionAnalytics: getCurrentSessionAnalytics(),

    // Methods
    trackAnswer,
    trackQuizCompletion,
    trackQuizAbandonment,
    loadMetrics,
    getCurrentSessionAnalytics,

    // Computed values
    isSessionActive: !!sessionTracking && !sessionTracking.completionTracked,
    sessionProgress: sessionTracking ? {
      answersTracked: sessionTracking.answersTracked,
      totalQuestions: questionCount,
      progressPercentage: questionCount > 0
        ? (sessionTracking.answersTracked / questionCount) * 100
        : 0,
      sessionDuration: Math.floor((Date.now() - sessionTracking.startTime) / 1000),
    } : null,
  };
}