/**
 * Enhanced Quiz Analytics Service
 *
 * Comprehensive tracking for quiz behavior including:
 * - Question-level performance tracking
 * - User behavior analytics (time spent, hesitation patterns)
 * - Dropout point tracking
 * - Performance benchmarking
 * - Answer pattern analysis
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { logQuizEvent, ANALYTICS_PARAMS, ANALYTICS_EVENTS } from './analytics';
import {
  trackQuizCompletion,
  trackAnswerPattern,
  type QuizCompletionData,
  type AnswerPatternData,
} from './quizAnalyticsService';

// ============================================================================
// TYPES
// ============================================================================

export interface QuestionViewData {
  questionId: string;
  questionIndex: number;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  viewedAt: string;
  timeSpent: number;
  answerSelected?: boolean;
  wasSkipped: boolean;
  wasBookmarked: boolean;
  hintsUsed: number;
}

export interface QuizBehaviorData {
  userId: string;
  quizId: string;
  sessionId: string;
  startedAt: string;
  behaviors: BehaviorEvent[];
  completedAt?: string;
  totalDuration: number;
}

export interface BehaviorEvent {
  type: 'view' | 'answer' | 'change' | 'skip' | 'hint' | 'bookmark' | 'pause' | 'resume' | 'abandon';
  timestamp: string;
  questionIndex?: number;
  questionId?: string;
  data?: Record<string, any>;
}

export interface DropoutData {
  userId: string;
  quizId: string;
  sessionId: string;
  dropoutPoint: number; // question index where user dropped out
  dropoutReason: 'abandon' | 'timeout' | 'error' | 'manual_exit';
  completionPercentage: number;
  timeSpent: number;
  questionsAnswered: number;
  scoreAtDropout: number;
  timestamp: string;
}

export interface BenchmarkData {
  userId: string;
  quizId: string;
  benchmarkType: 'personal_best' | 'average_performance' | 'peer_comparison' | 'difficulty_adjusted';
  currentValue: number;
  benchmarkValue: number;
  comparison: 'above' | 'below' | 'equal';
  timestamp: string;
}

// ============================================================================
// ENHANCED TRACKING
// ============================================================================

/**
 * Track when a question is viewed
 */
export async function trackQuestionView(
  userId: string,
  quizId: string,
  questionData: Omit<QuestionViewData, 'viewedAt'>
): Promise<void> {
  try {
    const viewData: QuestionViewData = {
      ...questionData,
      viewedAt: new Date().toISOString(),
    };

    // Log analytics event
    await logQuizEvent('QUIZ_QUESTION_VIEWED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: viewData.questionIndex + 1,
      [ANALYTICS_PARAMS.QUESTION_ID]: viewData.questionId,
      [ANALYTICS_PARAMS.TIME_SPENT]: viewData.timeSpent,
      [ANALYTICS_PARAMS.DIFFICULTY_LEVEL]: viewData.difficulty || 'medium',
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'view',
      timestamp: viewData.viewedAt,
      questionIndex: viewData.questionIndex,
      questionId: viewData.questionId,
      data: {
        timeSpent: viewData.timeSpent,
        difficulty: viewData.difficulty,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track question view:', error);
  }
}

/**
 * Track answer change behavior
 */
export async function trackAnswerChange(
  userId: string,
  quizId: string,
  questionIndex: number,
  questionId: string,
  previousAnswer: number,
  newAnswer: number,
  timeToChange: number
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_ANSWER_CHANGED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.QUESTION_ID]: questionId,
      [ANALYTICS_PARAMS.PREVIOUS_ANSWER]: previousAnswer,
      [ANALYTICS_PARAMS.ATTEMPT_NUMBER]: 2, // Changed answer = 2nd attempt
      [ANALYTICS_PARAMS.TIME_TO_ANSWER]: timeToChange,
      [ANALYTICS_PARAMS.HESITATION_TIME]: timeToChange,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'change',
      timestamp: new Date().toISOString(),
      questionIndex,
      questionId,
      data: {
        previousAnswer,
        newAnswer,
        timeToChange,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track answer change:', error);
  }
}

/**
 * Track hint request behavior
 */
export async function trackHintRequest(
  userId: string,
  quizId: string,
  questionIndex: number,
  questionId: string,
  hintLevel: number,
  timeBeforeHint: number
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_HINT_REQUESTED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.QUESTION_ID]: questionId,
      [ANALYTICS_PARAMS.ATTEMPT_NUMBER]: hintLevel,
      [ANALYTICS_PARAMS.TIME_TO_ANSWER]: timeBeforeHint,
      [ANALYTICS_PARAMS.HESITATION_TIME]: timeBeforeHint,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'hint',
      timestamp: new Date().toISOString(),
      questionIndex,
      questionId,
      data: {
        hintLevel,
        timeBeforeHint,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track hint request:', error);
  }
}

/**
 * Track bookmark toggle behavior
 */
export async function trackBookmarkToggle(
  userId: string,
  quizId: string,
  questionIndex: number,
  questionId: string,
  isBookmarked: boolean
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_BOOKMARK_TOGGLED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.QUESTION_ID]: questionId,
      'is_bookmarked': isBookmarked,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'bookmark',
      timestamp: new Date().toISOString(),
      questionIndex,
      questionId,
      data: {
        isBookmarked,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track bookmark toggle:', error);
  }
}

/**
 * Track quiz skip behavior
 */
export async function trackQuizSkip(
  userId: string,
  quizId: string,
  questionIndex: number,
  questionId: string,
  timeSpent: number,
  skipReason: 'difficulty' | 'uncertain' | 'timeout' | 'manual'
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_SKIPPED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.QUESTION_ID]: questionId,
      [ANALYTICS_PARAMS.TIME_SPENT]: timeSpent,
      'skip_reason': skipReason,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'skip',
      timestamp: new Date().toISOString(),
      questionIndex,
      questionId,
      data: {
        timeSpent,
        skipReason,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track quiz skip:', error);
  }
}

/**
 * Track quiz pause behavior
 */
export async function trackQuizPause(
  userId: string,
  quizId: string,
  questionIndex: number,
  sessionDuration: number
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_PAUSED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.SESSION_DURATION]: sessionDuration,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'pause',
      timestamp: new Date().toISOString(),
      questionIndex,
      data: {
        sessionDuration,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track quiz pause:', error);
  }
}

/**
 * Track quiz resume behavior
 */
export async function trackQuizResume(
  userId: string,
  quizId: string,
  questionIndex: number,
  pauseDuration: number
): Promise<void> {
  try {
    await logQuizEvent('QUIZ_RESUMED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex + 1,
      [ANALYTICS_PARAMS.TIME_SPENT]: pauseDuration,
    });

    // Track in behavior analytics
    await trackBehavior(userId, quizId, getSessionId(userId, quizId), {
      type: 'resume',
      timestamp: new Date().toISOString(),
      questionIndex,
      data: {
        pauseDuration,
      },
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track quiz resume:', error);
  }
}

/**
 * Track quiz abandonment behavior
 */
export async function trackQuizAbandonment(
  userId: string,
  quizId: string,
  dropoutData: Omit<DropoutData, 'timestamp'>
): Promise<void> {
  try {
    const data: DropoutData = {
      ...dropoutData,
      timestamp: new Date().toISOString(),
    };

    await logQuizEvent('QUIZ_ABANDONED', {
      [ANALYTICS_PARAMS.DROPOUT_POINT]: data.dropoutPoint + 1,
      [ANALYTICS_PARAMS.DROPOUT_REASON]: data.dropoutReason,
      [ANALYTICS_PARAMS.COMPLETION_PERCENTAGE]: data.completionPercentage,
      [ANALYTICS_PARAMS.TIME_SPENT]: data.timeSpent,
      [ANALYTICS_PARAMS.QUESTIONS_USED]: data.questionsAnswered,
      [ANALYTICS_PARAMS.SCORE]: data.scoreAtDropout,
    });

    await logQuizEvent('QUIZ_DROPPOINT_REACHED', {
      [ANALYTICS_PARAMS.DROPOUT_POINT]: data.dropoutPoint + 1,
      [ANALYTICS_PARAMS.DROPOUT_REASON]: data.dropoutReason,
      [ANALYTICS_PARAMS.COMPLETION_PERCENTAGE]: data.completionPercentage,
    });

    // Update completion tracking
    await trackQuizCompletion(userId, quizId, {
      status: 'abandoned',
      completedAt: data.timestamp,
      timeTaken: data.timeSpent,
      answeredCount: data.questionsAnswered,
      completionPercentage: data.completionPercentage,
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track quiz abandonment:', error);
  }
}

/**
 * Track performance benchmark
 */
export async function trackPerformanceBenchmark(
  userId: string,
  quizId: string,
  benchmarkData: Omit<BenchmarkData, 'timestamp'>
): Promise<void> {
  try {
    const data: BenchmarkData = {
      ...benchmarkData,
      timestamp: new Date().toISOString(),
    };

    await logQuizEvent('QUIZ_PERFORMANCE_BENCHMARK', {
      [ANALYTICS_PARAMS.BENCHMARK_TYPE]: data.benchmarkType,
      [ANALYTICS_PARAMS.BENCHMARK_VALUE]: data.benchmarkValue,
      [ANALYTICS_PARAMS.BENCHMARK_COMPARISON]: data.comparison,
      [ANALYTICS_PARAMS.SCORE]: data.currentValue,
    });
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track performance benchmark:', error);
  }
}

// ============================================================================
// BEHAVIOR TRACKING
// ============================================================================

const BEHAVIOR_STORAGE_KEY = 'quiz_behavior_data_';

/**
 * Track user behavior during quiz
 */
async function trackBehavior(
  userId: string,
  quizId: string,
  sessionId: string,
  event: BehaviorEvent
): Promise<void> {
  try {
    const key = `${BEHAVIOR_STORAGE_KEY}${userId}_${quizId}_${sessionId}`;
    const existing = await AsyncStorage.getItem(key);

    let behaviorData: QuizBehaviorData;
    if (existing) {
      behaviorData = JSON.parse(existing);
      behaviorData.behaviors.push(event);
    } else {
      behaviorData = {
        userId,
        quizId,
        sessionId,
        startedAt: new Date().toISOString(),
        behaviors: [event],
        totalDuration: 0,
      };
    }

    await AsyncStorage.setItem(key, JSON.stringify(behaviorData));
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to track behavior:', error);
  }
}

/**
 * Get behavior data for analysis
 */
export async function getBehaviorData(
  userId: string,
  quizId: string,
  sessionId: string
): Promise<QuizBehaviorData | null> {
  try {
    const key = `${BEHAVIOR_STORAGE_KEY}${userId}_${quizId}_${sessionId}`;
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to get behavior data:', error);
    return null;
  }
}

/**
 * Complete behavior tracking for a quiz session
 */
export async function completeBehaviorTracking(
  userId: string,
  quizId: string,
  sessionId: string,
  totalDuration: number
): Promise<void> {
  try {
    const key = `${BEHAVIOR_STORAGE_KEY}${userId}_${quizId}_${sessionId}`;
    const data = await AsyncStorage.getItem(key);

    if (data) {
      const behaviorData: QuizBehaviorData = JSON.parse(data);
      behaviorData.completedAt = new Date().toISOString();
      behaviorData.totalDuration = totalDuration;
      await AsyncStorage.setItem(key, JSON.stringify(behaviorData));
    }
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to complete behavior tracking:', error);
  }
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

/**
 * Generate session ID for tracking
 */
function getSessionId(userId: string, quizId: string): string {
  return `${userId}_${quizId}_${Date.now()}`;
}

/**
 * Store active session ID
 */
const SESSION_STORAGE_KEY = 'active_quiz_session_';

export async function storeActiveSession(
  userId: string,
  quizId: string,
  sessionId: string
): Promise<void> {
  try {
    const key = `${SESSION_STORAGE_KEY}${userId}_${quizId}`;
    await AsyncStorage.setItem(key, sessionId);
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to store active session:', error);
  }
}

/**
 * Get active session ID
 */
export async function getActiveSession(
  userId: string,
  quizId: string
): Promise<string | null> {
  try {
    const key = `${SESSION_STORAGE_KEY}${userId}_${quizId}`;
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to get active session:', error);
    return null;
  }
}

/**
 * Clear active session
 */
export async function clearActiveSession(
  userId: string,
  quizId: string
): Promise<void> {
  try {
    const key = `${SESSION_STORAGE_KEY}${userId}_${quizId}`;
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.error('[EnhancedQuizAnalytics] Failed to clear active session:', error);
  }
}

// ============================================================================
// COMPREHENSIVE ANALYTICS
// ============================================================================

/**
 * Initialize enhanced tracking for a quiz session
 */
export async function initializeEnhancedTracking(
  userId: string,
  quizId: string
): Promise<string> {
  const sessionId = getSessionId(userId, quizId);
  await storeActiveSession(userId, quizId, sessionId);
  return sessionId;
}

/**
 * Complete enhanced tracking for a quiz session
 */
export async function completeEnhancedTracking(
  userId: string,
  quizId: string,
  sessionDuration: number
): Promise<void> {
  const sessionId = await getActiveSession(userId, quizId);
  if (sessionId) {
    await completeBehaviorTracking(userId, quizId, sessionId, sessionDuration);
    await clearActiveSession(userId, quizId);
  }
}

/**
 * Get comprehensive analytics for a quiz session
 */
export async function getComprehensiveAnalytics(
  userId: string,
  quizId: string
): Promise<{
  behaviorData: QuizBehaviorData | null;
  sessionId: string | null;
}> {
  const sessionId = await getActiveSession(userId, quizId);
  let behaviorData: QuizBehaviorData | null = null;

  if (sessionId) {
    behaviorData = await getBehaviorData(userId, quizId, sessionId);
  }

  return {
    behaviorData,
    sessionId,
  };
}
