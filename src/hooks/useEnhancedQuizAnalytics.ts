/**
 * Enhanced Quiz Analytics Hook
 *
 * Integrates comprehensive tracking into quiz flow:
 * - Question-level performance tracking
 * - User behavior analytics
 * - Dropout point tracking
 * - Performance benchmarking
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  trackQuestionView,
  trackAnswerChange,
  trackHintRequest,
  trackBookmarkToggle,
  trackQuizSkip,
  trackQuizPause,
  trackQuizResume,
  trackQuizAbandonment,
  trackPerformanceBenchmark,
  initializeEnhancedTracking,
  completeEnhancedTracking,
  getComprehensiveAnalytics,
  type QuestionViewData,
  type BehaviorEvent,
} from '@/services/enhancedQuizAnalytics';
import { trackAnswerPattern } from '@/services/quizAnalyticsService';
import type { QuizQuestion } from '@/constants/quizData';

interface UseEnhancedQuizAnalyticsOptions {
  userId?: string;
  quizId?: string;
  enabled?: boolean;
}

interface QuestionTrackingState {
  viewTime: number;
  firstAnswerTime?: number;
  answerChanges: number;
  hintsUsed: number;
  wasSkipped: boolean;
  wasBookmarked: boolean;
  timeToFirstAnswer?: number;
}

export interface EnhancedAnalyticsData {
  sessionId: string | null;
  questionTracking: Record<number, QuestionTrackingState>;
  totalPausedTime: number;
  totalHintsUsed: number;
  totalAnswerChanges: number;
  isTracking: boolean;
}

export function useEnhancedQuizAnalytics({
  userId,
  quizId,
  enabled = true,
}: UseEnhancedQuizAnalyticsOptions) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [totalPausedTime, setTotalPausedTime] = useState(0);

  // Track individual question states
  const questionTrackingRef = useRef<Record<number, QuestionTrackingState>>({});
  const pauseStartTimeRef = useRef<number | null>(null);
  const questionViewTimeRef = useRef<Record<number, number>>({});

  // Initialize tracking
  useEffect(() => {
    if (enabled && userId && quizId) {
      initializeSession();
    }

    return () => {
      if (enabled && sessionId && userId && quizId) {
        cleanupSession();
      }
    };
  }, [enabled, userId, quizId]);

  const initializeSession = async () => {
    if (!userId || !quizId) return;

    try {
      const newSessionId = await initializeEnhancedTracking(userId, quizId);
      setSessionId(newSessionId);
      setIsTracking(true);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to initialize session:', error);
    }
  };

  const cleanupSession = async () => {
    if (!userId || !quizId || !sessionId) return;

    try {
      const sessionDuration = Date.now() - (questionViewTimeRef.current[0] || Date.now());
      await completeEnhancedTracking(userId, quizId, sessionDuration);
      setIsTracking(false);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to cleanup session:', error);
    }
  };

  // Track question view
  const trackQuestion = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    topic?: string,
    difficulty?: 'easy' | 'medium' | 'hard'
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const viewTime = Date.now();
      questionViewTimeRef.current[questionIndex] = viewTime;

      // Initialize tracking state for this question
      questionTrackingRef.current[questionIndex] = {
        viewTime,
        firstAnswerTime: undefined,
        answerChanges: 0,
        hintsUsed: 0,
        wasSkipped: false,
        wasBookmarked: false,
        timeToFirstAnswer: undefined,
      };

      await trackQuestionView(userId, quizId, {
        questionId: question.id || `q_${questionIndex}`,
        questionIndex,
        topic,
        difficulty,
        timeSpent: 0, // Will be updated on answer
        answerSelected: false,
        wasSkipped: false,
        wasBookmarked: false,
        hintsUsed: 0,
      });
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track question view:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track answer submission
  const trackAnswer = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    answerIndex: number,
    isCorrect: boolean,
    timeToAnswer: number,
    topic?: string,
    difficulty?: 'easy' | 'medium' | 'hard'
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const trackingState = questionTrackingRef.current[questionIndex];
      if (!trackingState) return;

      // Update tracking state
      if (trackingState.firstAnswerTime === undefined) {
        trackingState.firstAnswerTime = Date.now();
        trackingState.timeToFirstAnswer = timeToAnswer;
      } else {
        trackingState.answerChanges++;
      }

      // Track detailed answer pattern
      await trackAnswerPattern(userId, quizId, {
        questionId: question.id || `q_${questionIndex}`,
        question: question.question,
        topic,
        difficulty,
        answeredAt: new Date().toISOString(),
        timeTaken: timeToAnswer,
        isCorrect,
        selectedAnswer: question.options[answerIndex],
        correctAnswer: question.options[question.correctAnswer],
        confidenceLevel: trackingState.answerChanges === 0 ? 'high' : trackingState.answerChanges < 3 ? 'medium' : 'low',
        attempts: trackingState.answerChanges + 1,
        wasSkipped: false,
        wasChanged: trackingState.answerChanges > 0,
        timeToFirstAnswer: trackingState.timeToFirstAnswer,
        timeSpentOnReview: trackingState.answerChanges > 0 ? timeToAnswer - (trackingState.timeToFirstAnswer || 0) : 0,
      });

      // Update time spent on question
      const timeSpent = Date.now() - (questionViewTimeRef.current[questionIndex] || trackingState.viewTime);

      // Track question view with answer data
      await trackQuestionView(userId, quizId, {
        questionId: question.id || `q_${questionIndex}`,
        questionIndex,
        topic,
        difficulty,
        timeSpent,
        answerSelected: true,
        wasSkipped: false,
        wasBookmarked: trackingState.wasBookmarked,
        hintsUsed: trackingState.hintsUsed,
      });
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track answer:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track answer change
  const trackAnswerChangeBehavior = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    previousAnswer: number,
    newAnswer: number,
    timeToChange: number
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const trackingState = questionTrackingRef.current[questionIndex];
      if (trackingState) {
        trackingState.answerChanges++;
      }

      await trackAnswerChange(userId, quizId, questionIndex, question.id || `q_${questionIndex}`, previousAnswer, newAnswer, timeToChange);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track answer change:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track hint request
  const trackHint = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    hintLevel: number
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const trackingState = questionTrackingRef.current[questionIndex];
      if (trackingState) {
        trackingState.hintsUsed++;
      }

      const timeBeforeHint = Date.now() - (questionViewTimeRef.current[questionIndex] || Date.now());

      await trackHintRequest(userId, quizId, questionIndex, question.id || `q_${questionIndex}`, hintLevel, timeBeforeHint);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track hint:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track bookmark toggle
  const trackBookmark = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    isBookmarked: boolean
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const trackingState = questionTrackingRef.current[questionIndex];
      if (trackingState) {
        trackingState.wasBookmarked = isBookmarked;
      }

      await trackBookmarkToggle(userId, quizId, questionIndex, question.id || `q_${questionIndex}`, isBookmarked);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track bookmark:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track question skip
  const trackSkip = useCallback(async (
    questionIndex: number,
    question: QuizQuestion,
    skipReason: 'difficulty' | 'uncertain' | 'timeout' | 'manual',
    topic?: string,
    difficulty?: 'easy' | 'medium' | 'hard'
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const trackingState = questionTrackingRef.current[questionIndex];
      if (trackingState) {
        trackingState.wasSkipped = true;
      }

      const timeSpent = Date.now() - (questionViewTimeRef.current[questionIndex] || Date.now());

      await trackQuizSkip(userId, quizId, questionIndex, question.id || `q_${questionIndex}`, timeSpent, skipReason);

      // Track as answer pattern with skip
      await trackAnswerPattern(userId, quizId, {
        questionId: question.id || `q_${questionIndex}`,
        question: question.question,
        topic,
        difficulty,
        answeredAt: new Date().toISOString(),
        timeTaken: timeSpent,
        isCorrect: false,
        selectedAnswer: undefined,
        correctAnswer: question.options[question.correctAnswer],
        confidenceLevel: 'low',
        attempts: 0,
        wasSkipped: true,
        wasChanged: false,
        timeToFirstAnswer: timeSpent,
      });
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track skip:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track quiz pause
  const trackPause = useCallback(async (questionIndex: number) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      pauseStartTimeRef.current = Date.now();
      const sessionDuration = Date.now() - (questionViewTimeRef.current[0] || Date.now());

      await trackQuizPause(userId, quizId, questionIndex, sessionDuration);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track pause:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track quiz resume
  const trackResume = useCallback(async (questionIndex: number) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const pauseDuration = pauseStartTimeRef.current
        ? Date.now() - pauseStartTimeRef.current
        : 0;

      setTotalPausedTime(prev => prev + pauseDuration);
      pauseStartTimeRef.current = null;

      await trackQuizResume(userId, quizId, questionIndex, pauseDuration);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track resume:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track quiz abandonment
  const trackAbandonment = useCallback(async (
    dropoutPoint: number,
    dropoutReason: 'abandon' | 'timeout' | 'error' | 'manual_exit',
    completionPercentage: number,
    questionsAnswered: number,
    scoreAtDropout: number
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      const timeSpent = Date.now() - (questionViewTimeRef.current[0] || Date.now());

      await trackQuizAbandonment(userId, quizId, {
        dropoutPoint,
        dropoutReason,
        completionPercentage,
        timeSpent,
        questionsAnswered,
        scoreAtDropout,
      });
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track abandonment:', error);
    }
  }, [isTracking, userId, quizId]);

  // Track performance benchmark
  const trackBenchmark = useCallback(async (
    benchmarkType: 'personal_best' | 'average_performance' | 'peer_comparison' | 'difficulty_adjusted',
    currentValue: number,
    benchmarkValue: number,
    comparison: 'above' | 'below' | 'equal'
  ) => {
    if (!isTracking || !userId || !quizId) return;

    try {
      await trackPerformanceBenchmark(userId, quizId, {
        benchmarkType,
        currentValue,
        benchmarkValue,
        comparison,
      });
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to track benchmark:', error);
    }
  }, [isTracking, userId, quizId]);

  // Get comprehensive analytics
  const getAnalytics = useCallback(async () => {
    if (!userId || !quizId) return null;

    try {
      return await getComprehensiveAnalytics(userId, quizId);
    } catch (error) {
      console.error('[EnhancedQuizAnalytics] Failed to get analytics:', error);
      return null;
    }
  }, [userId, quizId]);

  // Calculate current tracking statistics
  const getTrackingStats = useCallback(() => {
    const stats = {
      sessionId,
      questionTracking: questionTrackingRef.current,
      totalPausedTime,
      totalHintsUsed: 0,
      totalAnswerChanges: 0,
      isTracking,
    };

    // Calculate totals from question tracking
    Object.values(questionTrackingRef.current).forEach(q => {
      stats.totalHintsUsed += q.hintsUsed;
      stats.totalAnswerChanges += q.answerChanges;
    });

    return stats;
  }, [sessionId, totalPausedTime, isTracking]);

  return {
    sessionId,
    isTracking,
    trackQuestion,
    trackAnswer,
    trackAnswerChangeBehavior,
    trackHint,
    trackBookmark,
    trackSkip,
    trackPause,
    trackResume,
    trackAbandonment,
    trackBenchmark,
    getAnalytics,
    getTrackingStats,
  };
}
