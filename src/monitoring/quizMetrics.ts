/**
 * Quiz Metrics Collection System
 *
 * Comprehensive performance metrics collection for quiz-interleaved flow:
 * - Performance metrics (API response times, quiz generation times)
 * - User behavior tracking (engagement, drop-off rates)
 * - Error rate monitoring (quiz generation failures, API errors)
 * - API response time tracking (endpoint performance)
 * - Resource usage monitoring (memory, storage)
 * - Quiz completion analytics (time distribution, score patterns)
 */

import * as Sentry from '@react-native-firebase/analytics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface MetricData {
  timestamp: number;
  value: number | string | boolean;
  metadata?: Record<string, any>;
}

export interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: number;
  metadata?: Record<string, any>;
  thresholds?: {
    warning: number;
    critical: number;
  };
}

export interface UserBehaviorMetric {
  eventType: string;
  timestamp: number;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
}

export interface ErrorMetric {
  errorType: string;
  errorMessage: string;
  timestamp: number;
  stackTrace?: string;
  context?: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface APIMetric {
  endpoint: string;
  method: string;
  statusCode: number;
  duration: number;
  timestamp: number;
  success: boolean;
  errorMessage?: string;
  metadata?: Record<string, any>;
}

export interface QuizCompletionMetric {
  quizId: string;
  topicId?: string;
  courseId?: string;
  startTime: number;
  endTime: number;
  duration: number;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  quizType: 'topic' | 'comprehensive' | 'solo';
  completionRate: number;
  timestamp: number;
}

export interface ResourceMetric {
  resourceType: 'memory' | 'storage' | 'network';
  value: number;
  unit: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

// ============================================================================
// METRIC COLLECTION CONFIGURATION
// ============================================================================

const METRICS_CONFIG = {
  // Storage keys
  STORAGE_KEYS: {
    PERFORMANCE_METRICS: 'quiz_metrics_performance',
    USER_BEHAVIOR: 'quiz_metrics_behavior',
    ERRORS: 'quiz_metrics_errors',
    API_METRICS: 'quiz_metrics_api',
    QUIZ_COMPLETIONS: 'quiz_metrics_completions',
    RESOURCE_USAGE: 'quiz_metrics_resources',
  },

  // Retention policies (in milliseconds)
  RETENTION_PERIODS: {
    PERFORMANCE_METRICS: 7 * 24 * 60 * 60 * 1000, // 7 days
    USER_BEHAVIOR: 30 * 24 * 60 * 60 * 1000, // 30 days
    ERRORS: 30 * 24 * 60 * 60 * 1000, // 30 days
    API_METRICS: 7 * 24 * 60 * 60 * 1000, // 7 days
    QUIZ_COMPLETIONS: 90 * 24 * 60 * 60 * 1000, // 90 days
    RESOURCE_USAGE: 1 * 24 * 60 * 60 * 1000, // 1 day
  },

  // Batch sizes for metrics collection
  BATCH_SIZES: {
    PERFORMANCE_METRICS: 100,
    USER_BEHAVIOR: 500,
    ERRORS: 50,
    API_METRICS: 200,
    QUIZ_COMPLETIONS: 1000,
    RESOURCE_USAGE: 1440, // 1 day worth of minute-level data
  },

  // Performance thresholds (in milliseconds)
  THRESHOLDS: {
    QUIZ_GENERATION: {
      WARNING: 30000, // 30 seconds
      CRITICAL: 60000, // 60 seconds
    },
    API_RESPONSE: {
      WARNING: 2000, // 2 seconds
      CRITICAL: 5000, // 5 seconds
    },
    QUIZ_COMPLETION: {
      FAST: 300000, // 5 minutes
      NORMAL: 1800000, // 30 minutes
      LONG: 3600000, // 1 hour
    },
  },
};

// ============================================================================
// METRICS COLLECTOR CLASS
// ============================================================================

export class QuizMetricsCollector {
  private static instance: QuizMetricsCollector;
  private performanceMetrics: PerformanceMetric[] = [];
  private userBehaviorMetrics: UserBehaviorMetric[] = [];
  private errorMetrics: ErrorMetric[] = [];
  private apiMetrics: APIMetric[] = [];
  private quizCompletionMetrics: QuizCompletionMetric[] = [];
  private resourceMetrics: ResourceMetric[] = [];

  private metricCollectionEnabled: boolean = true;
  private userId?: string;
  private sessionId?: string;

  private constructor() {
    this.initializeMetricsCollection();
  }

  public static getInstance(): QuizMetricsCollector {
    if (!QuizMetricsCollector.instance) {
      QuizMetricsCollector.instance = new QuizMetricsCollector();
    }
    return QuizMetricsCollector.instance;
  }

  /**
   * Initialize metrics collection by loading persisted metrics
   */
  private async initializeMetricsCollection(): Promise<void> {
    try {
      await this.loadPersistedMetrics();
      this.startPeriodicCleanup();
    } catch (error) {
      console.error('[QuizMetrics] Failed to initialize:', error);
    }
  }

  /**
   * Load persisted metrics from AsyncStorage
   */
  private async loadPersistedMetrics(): Promise<void> {
    try {
      const [
        performanceData,
        behaviorData,
        errorData,
        apiData,
        completionData,
        resourceData,
      ] = await Promise.all([
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.PERFORMANCE_METRICS),
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.USER_BEHAVIOR),
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.ERRORS),
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.API_METRICS),
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.QUIZ_COMPLETIONS),
        AsyncStorage.getItem(METRICS_CONFIG.STORAGE_KEYS.RESOURCE_USAGE),
      ]);

      this.performanceMetrics = performanceData ? JSON.parse(performanceData) : [];
      this.userBehaviorMetrics = behaviorData ? JSON.parse(behaviorData) : [];
      this.errorMetrics = errorData ? JSON.parse(errorData) : [];
      this.apiMetrics = apiData ? JSON.parse(apiData) : [];
      this.quizCompletionMetrics = completionData ? JSON.parse(completionData) : [];
      this.resourceMetrics = resourceData ? JSON.parse(resourceData) : [];

      console.log('[QuizMetrics] Loaded persisted metrics');
    } catch (error) {
      console.error('[QuizMetrics] Failed to load persisted metrics:', error);
    }
  }

  /**
   * Start periodic cleanup of old metrics
   */
  private startPeriodicCleanup(): void {
    // Run cleanup every hour
    setInterval(() => {
      this.cleanupOldMetrics();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up metrics older than retention period
   */
  private async cleanupOldMetrics(): Promise<void> {
    try {
      const now = Date.now();

      this.performanceMetrics = this.performanceMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.PERFORMANCE_METRICS
      );

      this.userBehaviorMetrics = this.userBehaviorMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.USER_BEHAVIOR
      );

      this.errorMetrics = this.errorMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.ERRORS
      );

      this.apiMetrics = this.apiMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.API_METRICS
      );

      this.quizCompletionMetrics = this.quizCompletionMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.QUIZ_COMPLETIONS
      );

      this.resourceMetrics = this.resourceMetrics.filter(
        metric => now - metric.timestamp < METRICS_CONFIG.RETENTION_PERIODS.RESOURCE_USAGE
      );

      await this.persistMetrics();
      console.log('[QuizMetrics] Cleaned up old metrics');
    } catch (error) {
      console.error('[QuizMetrics] Failed to cleanup old metrics:', error);
    }
  }

  // ============================================================================
  // USER IDENTIFICATION
  // ============================================================================

  /**
   * Set current user ID for metrics association
   */
  public setUserId(userId: string): void {
    this.userId = userId;
  }

  /**
   * Set current session ID
   */
  public setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  /**
   * Clear user identification
   */
  public clearUserId(): void {
    this.userId = undefined;
    this.sessionId = undefined;
  }

  // ============================================================================
  // PERFORMANCE METRICS
  // ============================================================================

  /**
   * Record a performance metric
   */
  public recordPerformanceMetric(
    name: string,
    duration: number,
    metadata?: Record<string, any>,
    thresholds?: { warning: number; critical: number }
  ): void {
    if (!this.metricCollectionEnabled) return;

    const metric: PerformanceMetric = {
      name,
      duration,
      timestamp: Date.now(),
      metadata: {
        ...metadata,
        userId: this.userId,
        sessionId: this.sessionId,
        platform: Platform.OS,
      },
      thresholds,
    };

    this.performanceMetrics.push(metric);

    // Check thresholds and log warnings
    if (thresholds) {
      if (duration > thresholds.critical) {
        console.warn(`[QuizMetrics] Critical performance threshold exceeded: ${name} (${duration}ms)`);
        this.recordErrorMetric(
          'PERFORMANCE_CRITICAL',
          `Performance threshold exceeded: ${name}`,
          'high',
          { duration, threshold: thresholds.critical }
        );
      } else if (duration > thresholds.warning) {
        console.warn(`[QuizMetrics] Warning performance threshold exceeded: ${name} (${duration}ms)`);
      }
    }

    // Persist if batch size reached
    if (this.performanceMetrics.length >= METRICS_CONFIG.BATCH_SIZES.PERFORMANCE_METRICS) {
      this.persistMetrics();
    }
  }

  /**
   * Record quiz generation time
   */
  public recordQuizGenerationTime(
    topicId: string,
    duration: number,
    questionCount: number,
    success: boolean
  ): void {
    this.recordPerformanceMetric(
      'quiz_generation',
      duration,
      {
        topicId,
        questionCount,
        success,
      },
      METRICS_CONFIG.THRESHOLDS.QUIZ_GENERATION
    );
  }

  /**
   * Record API response time
   */
  public recordAPIResponseTime(
    endpoint: string,
    method: string,
    duration: number,
    statusCode: number,
    success: boolean,
    metadata?: Record<string, any>
  ): void {
    const apiMetric: APIMetric = {
      endpoint,
      method,
      statusCode,
      duration,
      timestamp: Date.now(),
      success,
      metadata: {
        ...metadata,
        userId: this.userId,
        sessionId: this.sessionId,
        platform: Platform.OS,
      },
    };

    this.apiMetrics.push(apiMetric);

    // Also record as performance metric
    this.recordPerformanceMetric(
      `api_${endpoint.replace(/\//g, '_')}`,
      duration,
      {
        endpoint,
        method,
        statusCode,
        ...metadata,
      },
      METRICS_CONFIG.THRESHOLDS.API_RESPONSE
    );
  }

  // ============================================================================
  // USER BEHAVIOR METRICS
  // ============================================================================

  /**
   * Record user behavior event
   */
  public recordUserBehavior(
    eventType: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.metricCollectionEnabled) return;

    const metric: UserBehaviorMetric = {
      eventType,
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId,
      metadata: {
        ...metadata,
        platform: Platform.OS,
      },
    };

    this.userBehaviorMetrics.push(metric);

    // Persist if batch size reached
    if (this.userBehaviorMetrics.length >= METRICS_CONFIG.BATCH_SIZES.USER_BEHAVIOR) {
      this.persistMetrics();
    }
  }

  /**
   * Record quiz started event
   */
  public recordQuizStarted(
    quizId: string,
    quizType: 'topic' | 'comprehensive' | 'solo',
    topicId?: string,
    courseId?: string,
    questionCount?: number
  ): void {
    this.recordUserBehavior('quiz_started', {
      quizId,
      quizType,
      topicId,
      courseId,
      questionCount,
    });
  }

  /**
   * Record quiz question answered event
   */
  public recordQuizQuestionAnswered(
    quizId: string,
    questionIndex: number,
    isCorrect: boolean,
    timeSpent: number,
    skipped: boolean = false
  ): void {
    this.recordUserBehavior('quiz_question_answered', {
      quizId,
      questionIndex,
      isCorrect,
      timeSpent,
      skipped,
    });
  }

  /**
   * Record quiz completed event
   */
  public recordQuizCompleted(
    quizId: string,
    quizType: 'topic' | 'comprehensive' | 'solo',
    score: number,
    totalQuestions: number,
    duration: number,
    topicId?: string,
    courseId?: string
  ): void {
    this.recordUserBehavior('quiz_completed', {
      quizId,
      quizType,
      score,
      totalQuestions,
      duration,
      accuracy: score / totalQuestions,
      topicId,
      courseId,
    });
  }

  /**
   * Record quiz abandoned event
   */
  public recordQuizAbandoned(
    quizId: string,
    questionIndex: number,
    totalQuestions: number,
    timeSpent: number
  ): void {
    this.recordUserBehavior('quiz_abandoned', {
      quizId,
      questionIndex,
      totalQuestions,
      timeSpent,
      abandonmentRate: questionIndex / totalQuestions,
    });
  }

  /**
   * Record hint usage event
   */
  public recordHintUsed(quizId: string, questionIndex: number): void {
    this.recordUserBehavior('hint_used', {
      quizId,
      questionIndex,
    });
  }

  /**
   * Record quiz retry event
   */
  public recordQuizRetry(
    quizId: string,
    previousScore: number,
    retryCount: number
  ): void {
    this.recordUserBehavior('quiz_retry', {
      quizId,
      previousScore,
      retryCount,
    });
  }

  // ============================================================================
  // ERROR METRICS
  // ============================================================================

  /**
   * Record error metric
   */
  public recordErrorMetric(
    errorType: string,
    errorMessage: string,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium',
    context?: Record<string, any>,
    stackTrace?: string
  ): void {
    if (!this.metricCollectionEnabled) return;

    const metric: ErrorMetric = {
      errorType,
      errorMessage,
      timestamp: Date.now(),
      stackTrace,
      context: {
        ...context,
        userId: this.userId,
        sessionId: this.sessionId,
        platform: Platform.OS,
      },
      severity,
    };

    this.errorMetrics.push(metric);

    // Log critical errors to console
    if (severity === 'critical') {
      console.error(`[QuizMetrics] Critical error recorded: ${errorType}`, errorMessage);
    }

    // Persist if batch size reached
    if (this.errorMetrics.length >= METRICS_CONFIG.BATCH_SIZES.ERRORS) {
      this.persistMetrics();
    }
  }

  /**
   * Record API error
   */
  public recordAPIError(
    endpoint: string,
    method: string,
    statusCode: number,
    errorMessage: string,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'
  ): void {
    this.recordErrorMetric(
      'API_ERROR',
      errorMessage,
      severity,
      {
        endpoint,
        method,
        statusCode,
      }
    );
  }

  /**
   * Record quiz generation failure
   */
  public recordQuizGenerationFailure(
    topicId: string,
    reason: string,
    severity: 'high' | 'critical' = 'high'
  ): void {
    this.recordErrorMetric(
      'QUIZ_GENERATION_FAILED',
      reason,
      severity,
      {
        topicId,
      }
    );
  }

  // ============================================================================
  // QUIZ COMPLETION METRICS
  // ============================================================================

  /**
   * Record detailed quiz completion metric
   */
  public recordQuizCompletion(
    completionMetric: QuizCompletionMetric
  ): void {
    if (!this.metricCollectionEnabled) return;

    this.quizCompletionMetrics.push({
      ...completionMetric,
      timestamp: Date.now(),
      userId: this.userId,
      sessionId: this.sessionId,
      platform: Platform.OS,
    } as QuizCompletionMetric);

    // Analyze completion patterns
    this.analyzeCompletionPattern(completionMetric);

    // Persist if batch size reached
    if (this.quizCompletionMetrics.length >= METRICS_CONFIG.BATCH_SIZES.QUIZ_COMPLETIONS) {
      this.persistMetrics();
    }
  }

  /**
   * Analyze quiz completion patterns
   */
  private analyzeCompletionPattern(metric: QuizCompletionMetric): void {
    const { duration, score, totalQuestions, completionRate } = metric;

    // Analyze time patterns
    if (duration < METRICS_CONFIG.THRESHOLDS.QUIZ_COMPLETION.FAST) {
      this.recordUserBehavior('quiz_completion_fast', {
        quizId: metric.quizId,
        duration,
        score,
        completionRate,
      });
    } else if (duration > METRICS_CONFIG.THRESHOLDS.QUIZ_COMPLETION.LONG) {
      this.recordUserBehavior('quiz_completion_long', {
        quizId: metric.quizId,
        duration,
        score,
        completionRate,
      });
    }

    // Analyze score patterns
    const accuracy = score / totalQuestions;
    if (accuracy >= 0.9) {
      this.recordUserBehavior('quiz_completion_high_accuracy', {
        quizId: metric.quizId,
        accuracy,
      });
    } else if (accuracy < 0.5) {
      this.recordUserBehavior('quiz_completion_low_accuracy', {
        quizId: metric.quizId,
        accuracy,
      });
    }

    // Analyze completion rate
    if (completionRate < 0.5) {
      this.recordUserBehavior('quiz_low_completion_rate', {
        quizId: metric.quizId,
        completionRate,
      });
    }
  }

  // ============================================================================
  // RESOURCE METRICS
  // ============================================================================

  /**
   * Record resource usage metric
   */
  public recordResourceMetric(
    resourceType: 'memory' | 'storage' | 'network',
    value: number,
    unit: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.metricCollectionEnabled) return;

    const metric: ResourceMetric = {
      resourceType,
      value,
      unit,
      timestamp: Date.now(),
      metadata: {
        ...metadata,
        userId: this.userId,
        sessionId: this.sessionId,
        platform: Platform.OS,
      },
    };

    this.resourceMetrics.push(metric);

    // Persist if batch size reached
    if (this.resourceMetrics.length >= METRICS_CONFIG.BATCH_SIZES.RESOURCE_USAGE) {
      this.persistMetrics();
    }
  }

  /**
   * Record memory usage
   */
  public async recordMemoryUsage(): Promise<void> {
    // This would need to be implemented with platform-specific code
    // For now, we'll just record a placeholder
    if (Platform.OS === 'web') {
      if ('memory' in performance) {
        const memInfo = (performance as any).memory;
        this.recordResourceMetric(
          'memory',
          memInfo.usedJSHeapSize,
          'bytes',
          {
            total: memInfo.totalJSHeapSize,
            limit: memInfo.jsHeapSizeLimit,
          }
        );
      }
    }
  }

  /**
   * Record storage usage
   */
  public async recordStorageUsage(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const storageUsage = keys.length;

      this.recordResourceMetric(
        'storage',
        storageUsage,
        'keys',
        {
          totalKeys: storageUsage,
        }
      );
    } catch (error) {
      console.error('[QuizMetrics] Failed to record storage usage:', error);
    }
  }

  // ============================================================================
  // METRICS RETRIEVAL
  // ============================================================================

  /**
   * Get all performance metrics
   */
  public getPerformanceMetrics(): PerformanceMetric[] {
    return [...this.performanceMetrics];
  }

  /**
   * Get all user behavior metrics
   */
  public getUserBehaviorMetrics(): UserBehaviorMetric[] {
    return [...this.userBehaviorMetrics];
  }

  /**
   * Get all error metrics
   */
  public getErrorMetrics(): ErrorMetric[] {
    return [...this.errorMetrics];
  }

  /**
   * Get all API metrics
   */
  public getAPIMetrics(): APIMetric[] {
    return [...this.apiMetrics];
  }

  /**
   * Get all quiz completion metrics
   */
  public getQuizCompletionMetrics(): QuizCompletionMetric[] {
    return [...this.quizCompletionMetrics];
  }

  /**
   * Get metrics summary
   */
  public getMetricsSummary(): {
    totalPerformanceMetrics: number;
    totalUserBehaviorMetrics: number;
    totalErrorMetrics: number;
    totalAPIMetrics: number;
    totalQuizCompletionMetrics: number;
    totalResourceMetrics: number;
  } {
    return {
      totalPerformanceMetrics: this.performanceMetrics.length,
      totalUserBehaviorMetrics: this.userBehaviorMetrics.length,
      totalErrorMetrics: this.errorMetrics.length,
      totalAPIMetrics: this.apiMetrics.length,
      totalQuizCompletionMetrics: this.quizCompletionMetrics.length,
      totalResourceMetrics: this.resourceMetrics.length,
    };
  }

  /**
   * Get performance analytics
   */
  public getPerformanceAnalytics(): {
    averageQuizGenerationTime: number;
    averageAPIResponseTime: number;
    slowestQuizGeneration: { duration: number; timestamp: number; metadata?: any };
    slowestAPIResponse: { duration: number; timestamp: number; endpoint: string };
    errorRate: number;
  } {
    const quizGenMetrics = this.performanceMetrics.filter(m => m.name === 'quiz_generation');
    const apiMetrics = this.performanceMetrics.filter(m => m.name.startsWith('api_'));

    const averageQuizGenerationTime = quizGenMetrics.length > 0
      ? quizGenMetrics.reduce((sum, m) => sum + m.duration, 0) / quizGenMetrics.length
      : 0;

    const averageAPIResponseTime = apiMetrics.length > 0
      ? apiMetrics.reduce((sum, m) => sum + m.duration, 0) / apiMetrics.length
      : 0;

    const slowestQuizGeneration = quizGenMetrics.length > 0
      ? quizGenMetrics.reduce((slowest, m) => m.duration > slowest.duration ? m : slowest, quizGenMetrics[0])
      : { duration: 0, timestamp: 0 };

    const slowestAPIResponse = this.apiMetrics.length > 0
      ? this.apiMetrics.reduce((slowest, m) => m.duration > slowest.duration ? m : slowest, this.apiMetrics[0])
      : { duration: 0, timestamp: 0, endpoint: '' };

    const totalAPICalls = this.apiMetrics.length;
    const failedAPICalls = this.apiMetrics.filter(m => !m.success).length;
    const errorRate = totalAPICalls > 0 ? (failedAPICalls / totalAPICalls) * 100 : 0;

    return {
      averageQuizGenerationTime,
      averageAPIResponseTime,
      slowestQuizGeneration,
      slowestAPIResponse,
      errorRate,
    };
  }

  // ============================================================================
  // METRICS PERSISTENCE
  // ============================================================================

  /**
   * Persist all metrics to AsyncStorage
   */
  public async persistMetrics(): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.PERFORMANCE_METRICS,
          JSON.stringify(this.performanceMetrics)
        ),
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.USER_BEHAVIOR,
          JSON.stringify(this.userBehaviorMetrics)
        ),
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.ERRORS,
          JSON.stringify(this.errorMetrics)
        ),
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.API_METRICS,
          JSON.stringify(this.apiMetrics)
        ),
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.QUIZ_COMPLETIONS,
          JSON.stringify(this.quizCompletionMetrics)
        ),
        AsyncStorage.setItem(
          METRICS_CONFIG.STORAGE_KEYS.RESOURCE_USAGE,
          JSON.stringify(this.resourceMetrics)
        ),
      ]);

      console.log('[QuizMetrics] Metrics persisted successfully');
    } catch (error) {
      console.error('[QuizMetrics] Failed to persist metrics:', error);
    }
  }

  /**
   * Clear all metrics
   */
  public async clearMetrics(): Promise<void> {
    try {
      this.performanceMetrics = [];
      this.userBehaviorMetrics = [];
      this.errorMetrics = [];
      this.apiMetrics = [];
      this.quizCompletionMetrics = [];
      this.resourceMetrics = [];

      await Promise.all([
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.PERFORMANCE_METRICS),
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.USER_BEHAVIOR),
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.ERRORS),
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.API_METRICS),
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.QUIZ_COMPLETIONS),
        AsyncStorage.removeItem(METRICS_CONFIG.STORAGE_KEYS.RESOURCE_USAGE),
      ]);

      console.log('[QuizMetrics] All metrics cleared');
    } catch (error) {
      console.error('[QuizMetrics] Failed to clear metrics:', error);
    }
  }

  // ============================================================================
  // METRICS EXPORT
  // ============================================================================

  /**
   * Export all metrics as JSON
   */
  public exportMetricsAsJSON(): string {
    return JSON.stringify({
      performanceMetrics: this.performanceMetrics,
      userBehaviorMetrics: this.userBehaviorMetrics,
      errorMetrics: this.errorMetrics,
      apiMetrics: this.apiMetrics,
      quizCompletionMetrics: this.quizCompletionMetrics,
      resourceMetrics: this.resourceMetrics,
      exportedAt: new Date().toISOString(),
      summary: this.getMetricsSummary(),
      analytics: this.getPerformanceAnalytics(),
    }, null, 2);
  }

  /**
   * Enable/disable metrics collection
   */
  public setMetricsCollectionEnabled(enabled: boolean): void {
    this.metricCollectionEnabled = enabled;
    console.log(`[QuizMetrics] Metrics collection ${enabled ? 'enabled' : 'disabled'}`);
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const quizMetricsCollector = QuizMetricsCollector.getInstance();

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Record quiz API call with automatic timing
 */
export async function recordQuizAPICall<T>(
  endpoint: string,
  method: string,
  apiCall: () => Promise<T>,
  metadata?: Record<string, any>
): Promise<T> {
  const startTime = Date.now();
  let success = false;
  let statusCode = 200;
  let errorMessage: string | undefined;

  try {
    const result = await apiCall();
    success = true;
    return result;
  } catch (error: any) {
    success = false;
    statusCode = error.response?.status || error.status || 0;
    errorMessage = error.message || 'Unknown error';

    quizMetricsCollector.recordAPIError(
      endpoint,
      method,
      statusCode,
      errorMessage,
      statusCode >= 500 ? 'critical' : statusCode >= 400 ? 'high' : 'medium'
    );

    throw error;
  } finally {
    const duration = Date.now() - startTime;
    quizMetricsCollector.recordAPIResponseTime(
      endpoint,
      method,
      duration,
      statusCode,
      success,
      metadata
    );
  }
}

/**
 * Record quiz generation with automatic timing
 */
export async function recordQuizGeneration(
  topicId: string,
  generateFn: () => Promise<{ questionCount?: number }>,
  metadata?: Record<string, any>
): Promise<any> {
  const startTime = Date.now();

  try {
    const result = await generateFn();
    const duration = Date.now() - startTime;

    quizMetricsCollector.recordQuizGenerationTime(
      topicId,
      duration,
      result.questionCount || 0,
      true
    );

    return result;
  } catch (error: any) {
    const duration = Date.now() - startTime;

    quizMetricsCollector.recordQuizGenerationTime(
      topicId,
      duration,
      0,
      false
    );

    quizMetricsCollector.recordQuizGenerationFailure(
      topicId,
      error.message || 'Unknown error',
      'high'
    );

    throw error;
  }
}

export default QuizMetricsCollector;