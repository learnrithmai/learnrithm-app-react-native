/**
 * Production Metrics Collection System
 *
 * Comprehensive metrics collection for production monitoring:
 * - Performance metrics (API response times, app load times, screen transitions)
 * - User behavior tracking (engagement, retention, feature usage)
 * - Error rate monitoring (crashes, API errors, exceptions)
 * - Resource usage (memory, storage, network)
 * - Business metrics (conversion, subscription rates)
 * - Custom quiz-specific metrics
 */

import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: number;
  category: 'api' | 'screen' | 'operation' | 'custom';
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
  screen?: string;
  metadata?: Record<string, any>;
}

export interface ErrorMetric {
  errorType: string;
  errorMessage: string;
  timestamp: number;
  stackTrace?: string;
  context?: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userImpact: 'none' | 'minor' | 'significant' | 'blocking';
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

export interface BusinessMetric {
  eventType: 'subscription_start' | 'subscription_cancel' | 'conversion' | 'retention';
  timestamp: number;
  value?: number;
  currency?: string;
  metadata?: Record<string, any>;
}

export interface ResourceMetric {
  resourceType: 'memory' | 'storage' | 'network' | 'cpu';
  value: number;
  unit: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface QuizMetric {
  eventType: 'quiz_start' | 'quiz_complete' | 'quiz_abandon' | 'question_answer' | 'hint_use' | 'skip';
  timestamp: number;
  quizId: string;
  quizType: 'topic' | 'comprehensive' | 'solo' | 'document';
  userId?: string;
  metadata?: {
    score?: number;
    duration?: number;
    difficulty?: string;
    totalQuestions?: number;
    correctAnswers?: number;
    topic?: string;
    courseId?: string;
    questionNumber?: number;
    isCorrect?: boolean;
    timeSpent?: number;
  };
}

export interface HealthCheckMetric {
  service: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  responseTime?: number;
  metadata?: Record<string, any>;
}

// ============================================================================
// METRICS COLLECTION CONFIGURATION
// ============================================================================

const METRICS_CONFIG = {
  // Storage keys
  STORAGE_KEYS: {
    PERFORMANCE: 'prod_metrics_performance',
    USER_BEHAVIOR: 'prod_metrics_behavior',
    ERRORS: 'prod_metrics_errors',
    API: 'prod_metrics_api',
    BUSINESS: 'prod_metrics_business',
    RESOURCES: 'prod_metrics_resources',
    QUIZ: 'prod_metrics_quiz',
    HEALTH: 'prod_metrics_health',
  },

  // Retention periods
  RETENTION_PERIODS: {
    PERFORMANCE: 7 * 24 * 60 * 60 * 1000, // 7 days
    USER_BEHAVIOR: 30 * 24 * 60 * 60 * 1000, // 30 days
    ERRORS: 90 * 24 * 60 * 60 * 1000, // 90 days
    API: 30 * 24 * 60 * 60 * 1000, // 30 days
    BUSINESS: 90 * 24 * 60 * 60 * 1000, // 90 days
    RESOURCES: 7 * 24 * 60 * 60 * 1000, // 7 days
    QUIZ: 30 * 24 * 60 * 60 * 1000, // 30 days
    HEALTH: 1 * 24 * 60 * 60 * 1000, // 1 day
  },

  // Maximum records to store
  MAX_RECORDS: {
    PERFORMANCE: 1000,
    USER_BEHAVIOR: 5000,
    ERRORS: 1000,
    API: 2000,
    BUSINESS: 1000,
    RESOURCES: 1000,
    QUIZ: 3000,
    HEALTH: 500,
  },

  // Performance thresholds (in milliseconds)
  PERFORMANCE_THRESHOLDS: {
    API_RESPONSE: {
      WARNING: 3000, // 3 seconds
      CRITICAL: 10000, // 10 seconds
    },
    SCREEN_TRANSITION: {
      WARNING: 500, // 500ms
      CRITICAL: 2000, // 2 seconds
    },
    QUIZ_GENERATION: {
      WARNING: 30000, // 30 seconds
      CRITICAL: 60000, // 60 seconds
    },
    OPERATION: {
      WARNING: 1000, // 1 second
      CRITICAL: 5000, // 5 seconds
    },
  },

  // Error rate thresholds (percentage)
  ERROR_THRESHOLDS: {
    WARNING: 5, // 5%
    CRITICAL: 10, // 10%
  },

  // Resource usage thresholds
  RESOURCE_THRESHOLDS: {
    MEMORY_USAGE: {
      WARNING: 0.7, // 70%
      CRITICAL: 0.9, // 90%
    },
    STORAGE_USAGE: {
      WARNING: 0.8, // 80%
      CRITICAL: 0.95, // 95%
    },
  },
};

// ============================================================================
// METRICS COLLECTOR CLASS
// ============================================================================

class ProductionMetricsCollector {
  private sessionId: string;
  private sessionStartTime: number;
  private metricsBuffer: Map<string, any[]>;
  private flushInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.sessionStartTime = Date.now();
    this.metricsBuffer = new Map();
    this.initializeBuffers();
    this.startPeriodicFlush();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private initializeBuffers(): void {
    this.metricsBuffer.set('performance', []);
    this.metricsBuffer.set('behavior', []);
    this.metricsBuffer.set('errors', []);
    this.metricsBuffer.set('api', []);
    this.metricsBuffer.set('business', []);
    this.metricsBuffer.set('resources', []);
    this.metricsBuffer.set('quiz', []);
    this.metricsBuffer.set('health', []);
  }

  private startPeriodicFlush(): void {
    // Flush metrics every 30 seconds
    this.flushInterval = setInterval(() => {
      this.flushAllMetrics();
    }, 30000);
  }

  // ============================================================================
  // PERFORMANCE METRICS
  // ============================================================================

  /**
   * Record a performance metric
   */
  async recordPerformanceMetric(metric: PerformanceMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      // Store in buffer
      const buffer = this.metricsBuffer.get('performance') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('performance', buffer);

      // Check thresholds and send alerts if needed
      this.checkPerformanceThresholds(enrichedMetric);

      // Send to Sentry
      Sentry.addBreadcrumb({
        category: 'performance',
        message: `${metric.name}: ${metric.duration}ms`,
        level: metric.duration > (metric.thresholds?.critical || 10000) ? 'error' : 'info',
        data: metric,
      });

    } catch (error) {
      console.error('[Metrics] Failed to record performance metric:', error);
    }
  }

  /**
   * Measure and record an operation's duration
   */
  async measureOperation<T>(
    name: string,
    operation: () => Promise<T>,
    category: PerformanceMetric['category'] = 'operation',
    metadata?: Record<string, any>
  ): Promise<T> {
    const startTime = Date.now();
    try {
      const result = await operation();
      const duration = Date.now() - startTime;

      await this.recordPerformanceMetric({
        name,
        duration,
        timestamp: startTime,
        category,
        metadata: {
          ...metadata,
          success: true,
        },
      });

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      await this.recordPerformanceMetric({
        name,
        duration,
        timestamp: startTime,
        category,
        metadata: {
          ...metadata,
          success: false,
          error: String(error),
        },
      });

      throw error;
    }
  }

  private checkPerformanceThresholds(metric: PerformanceMetric): void {
    const thresholds = metric.thresholds || this.getDefaultThresholds(metric.category);

    if (metric.duration > thresholds.critical) {
      Sentry.captureMessage(
        `Critical performance issue: ${metric.name} took ${metric.duration}ms`,
        'error'
      );
    } else if (metric.duration > thresholds.warning) {
      Sentry.captureMessage(
        `Performance warning: ${metric.name} took ${metric.duration}ms`,
        'warning'
      );
    }
  }

  private getDefaultThresholds(category: PerformanceMetric['category']): { warning: number; critical: number } {
    switch (category) {
      case 'api':
        return METRICS_CONFIG.PERFORMANCE_THRESHOLDS.API_RESPONSE;
      case 'screen':
        return METRICS_CONFIG.PERFORMANCE_THRESHOLDS.SCREEN_TRANSITION;
      case 'operation':
        return METRICS_CONFIG.PERFORMANCE_THRESHOLDS.OPERATION;
      default:
        return { warning: 1000, critical: 5000 };
    }
  }

  // ============================================================================
  // USER BEHAVIOR METRICS
  // ============================================================================

  /**
   * Record a user behavior event
   */
  async recordUserBehavior(metric: UserBehaviorMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('behavior') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('behavior', buffer);

      // Send to analytics
      Sentry.addBreadcrumb({
        category: 'user_behavior',
        message: metric.eventType,
        level: 'info',
        data: metric,
      });

    } catch (error) {
      console.error('[Metrics] Failed to record user behavior:', error);
    }
  }

  /**
   * Track screen view
   */
  async trackScreenView(screenName: string, screenClass?: string): Promise<void> {
    await this.recordUserBehavior({
      eventType: 'screen_view',
      timestamp: Date.now(),
      screen: screenName,
      metadata: {
        screenClass,
        sessionDuration: Date.now() - this.sessionStartTime,
      },
    });
  }

  /**
   * Track feature usage
   */
  async trackFeatureUsage(featureName: string, metadata?: Record<string, any>): Promise<void> {
    await this.recordUserBehavior({
      eventType: 'feature_usage',
      timestamp: Date.now(),
      metadata: {
        featureName,
        ...metadata,
      },
    });
  }

  // ============================================================================
  // ERROR METRICS
  // ============================================================================

  /**
   * Record an error metric
   */
  async recordError(metric: ErrorMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
        appVersion: '1.0.0', // Get from app config
      };

      const buffer = this.metricsBuffer.get('errors') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('errors', buffer);

      // Send to Sentry based on severity
      if (metric.severity === 'critical' || metric.severity === 'high') {
        Sentry.captureException(new Error(metric.errorMessage), {
          tags: {
            errorType: metric.errorType,
            userImpact: metric.userImpact,
          },
          extra: metric.context,
        });
      }

    } catch (error) {
      console.error('[Metrics] Failed to record error:', error);
    }
  }

  // ============================================================================
  // API METRICS
  // ============================================================================

  /**
   * Record an API call metric
   */
  async recordAPIMetric(metric: APIMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('api') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('api', buffer);

      // Track in Sentry
      Sentry.addBreadcrumb({
        category: 'api',
        message: `${metric.method} ${metric.endpoint} - ${metric.statusCode}`,
        level: metric.success ? 'info' : 'error',
        data: metric,
      });

      // Alert on failures
      if (!metric.success) {
        Sentry.captureMessage(
          `API Error: ${metric.method} ${metric.endpoint} failed with ${metric.statusCode}`,
          'error'
        );
      }

    } catch (error) {
      console.error('[Metrics] Failed to record API metric:', error);
    }
  }

  // ============================================================================
  // BUSINESS METRICS
  // ============================================================================

  /**
   * Record a business metric
   */
  async recordBusinessMetric(metric: BusinessMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('business') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('business', buffer);

      // Send to analytics
      Sentry.addBreadcrumb({
        category: 'business',
        message: metric.eventType,
        level: 'info',
        data: metric,
      });

    } catch (error) {
      console.error('[Metrics] Failed to record business metric:', error);
    }
  }

  // ============================================================================
  // QUIZ METRICS
  // ============================================================================

  /**
   * Record a quiz-specific metric
   */
  async recordQuizMetric(metric: QuizMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('quiz') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('quiz', buffer);

      // Send to analytics
      Sentry.addBreadcrumb({
        category: 'quiz',
        message: metric.eventType,
        level: 'info',
        data: metric,
      });

    } catch (error) {
      console.error('[Metrics] Failed to record quiz metric:', error);
    }
  }

  // ============================================================================
  // RESOURCE METRICS
  // ============================================================================

  /**
   * Record a resource usage metric
   */
  async recordResourceMetric(metric: ResourceMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('resources') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('resources', buffer);

      // Alert on high resource usage
      if (metric.resourceType === 'memory' || metric.resourceType === 'storage') {
        this.checkResourceThresholds(enrichedMetric);
      }

    } catch (error) {
      console.error('[Metrics] Failed to record resource metric:', error);
    }
  }

  private checkResourceThresholds(metric: ResourceMetric): void {
    const thresholds = METRICS_CONFIG.RESOURCE_THRESHOLDS;

    if (metric.resourceType === 'memory') {
      if (metric.value > thresholds.MEMORY_USAGE.CRITICAL) {
        Sentry.captureMessage(
          `Critical memory usage: ${metric.value}${metric.unit}`,
          'error'
        );
      } else if (metric.value > thresholds.MEMORY_USAGE.WARNING) {
        Sentry.captureMessage(
          `High memory usage: ${metric.value}${metric.unit}`,
          'warning'
        );
      }
    } else if (metric.resourceType === 'storage') {
      if (metric.value > thresholds.STORAGE_USAGE.CRITICAL) {
        Sentry.captureMessage(
          `Critical storage usage: ${metric.value}${metric.unit}`,
          'error'
        );
      } else if (metric.value > thresholds.STORAGE_USAGE.WARNING) {
        Sentry.captureMessage(
          `High storage usage: ${metric.value}${metric.unit}`,
          'warning'
        );
      }
    }
  }

  // ============================================================================
  // HEALTH CHECK METRICS
  // ============================================================================

  /**
   * Record a health check result
   */
  async recordHealthCheck(metric: HealthCheckMetric): Promise<void> {
    try {
      const enrichedMetric = {
        ...metric,
        sessionId: this.sessionId,
        platform: Platform.OS,
      };

      const buffer = this.metricsBuffer.get('health') || [];
      buffer.push(enrichedMetric);
      this.metricsBuffer.set('health', buffer);

      // Alert on unhealthy services
      if (metric.status === 'unhealthy') {
        Sentry.captureMessage(
          `Service unhealthy: ${metric.service}`,
          'error'
        );
      } else if (metric.status === 'degraded') {
        Sentry.captureMessage(
          `Service degraded: ${metric.service}`,
          'warning'
        );
      }

    } catch (error) {
      console.error('[Metrics] Failed to record health check:', error);
    }
  }

  // ============================================================================
  // METRICS FLUSHING AND STORAGE
  // ============================================================================

  /**
   * Flush all metrics to persistent storage
   */
  async flushAllMetrics(): Promise<void> {
    try {
      for (const [key, buffer] of this.metricsBuffer.entries()) {
        if (buffer.length > 0) {
          await this.persistMetrics(key, buffer);
          this.metricsBuffer.set(key, []);
        }
      }
    } catch (error) {
      console.error('[Metrics] Failed to flush metrics:', error);
    }
  }

  /**
   * Persist metrics to AsyncStorage
   */
  private async persistMetrics(type: string, metrics: any[]): Promise<void> {
    try {
      const storageKey = `prod_metrics_${type}`;
      const existingData = await AsyncStorage.getItem(storageKey);
      const existingMetrics = existingData ? JSON.parse(existingData) : [];

      // Combine with existing metrics
      const allMetrics = [...existingMetrics, ...metrics];

      // Trim to max records
      const maxRecords = METRICS_CONFIG.MAX_RECORDS[type.toUpperCase() as keyof typeof METRICS_CONFIG.MAX_RECORDS] || 1000;
      const trimmedMetrics = allMetrics.slice(-maxRecords);

      // Save to storage
      await AsyncStorage.setItem(storageKey, JSON.stringify(trimmedMetrics));

    } catch (error) {
      console.error(`[Metrics] Failed to persist ${type} metrics:`, error);
    }
  }

  /**
   * Get metrics from storage
   */
  async getMetrics(type: string, limit?: number): Promise<any[]> {
    try {
      const storageKey = `prod_metrics_${type}`;
      const data = await AsyncStorage.getItem(storageKey);

      if (!data) return [];

      let metrics = JSON.parse(data);

      if (limit) {
        metrics = metrics.slice(-limit);
      }

      return metrics;
    } catch (error) {
      console.error(`[Metrics] Failed to get ${type} metrics:`, error);
      return [];
    }
  }

  /**
   * Clear old metrics based on retention period
   */
  async clearOldMetrics(): Promise<void> {
    try {
      const now = Date.now();

      for (const [type, retentionPeriod] of Object.entries(METRICS_CONFIG.RETENTION_PERIODS)) {
        const metrics = await this.getMetrics(type);
        const validMetrics = metrics.filter((metric: any) => {
          return (now - metric.timestamp) < retentionPeriod;
        });

        const storageKey = `prod_metrics_${type}`;
        await AsyncStorage.setItem(storageKey, JSON.stringify(validMetrics));
      }

    } catch (error) {
      console.error('[Metrics] Failed to clear old metrics:', error);
    }
  }

  // ============================================================================
  // SESSION MANAGEMENT
  // ============================================================================

  /**
   * Get current session info
   */
  getSessionInfo(): { sessionId: string; startTime: number; duration: number } {
    return {
      sessionId: this.sessionId,
      startTime: this.sessionStartTime,
      duration: Date.now() - this.sessionStartTime,
    };
  }

  /**
   * End current session and start a new one
   */
  async startNewSession(): Promise<void> {
    await this.flushAllMetrics();

    this.sessionId = this.generateSessionId();
    this.sessionStartTime = Date.now();
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }

    await this.flushAllMetrics();
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const productionMetricsCollector = new ProductionMetricsCollector();

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get metrics summary for dashboard
 */
export async function getMetricsSummary(): Promise<{
  performance: any;
  errors: any;
  api: any;
  quiz: any;
  resources: any;
}> {
  try {
    const [performance, errors, api, quiz, resources] = await Promise.all([
      productionMetricsCollector.getMetrics('performance', 100),
      productionMetricsCollector.getMetrics('errors', 100),
      productionMetricsCollector.getMetrics('api', 100),
      productionMetricsCollector.getMetrics('quiz', 100),
      productionMetricsCollector.getMetrics('resources', 100),
    ]);

    return {
      performance: summarizePerformanceMetrics(performance),
      errors: summarizeErrorMetrics(errors),
      api: summarizeAPIMetrics(api),
      quiz: summarizeQuizMetrics(quiz),
      resources: summarizeResourceMetrics(resources),
    };
  } catch (error) {
    console.error('[Metrics] Failed to get metrics summary:', error);
    return {
      performance: {},
      errors: {},
      api: {},
      quiz: {},
      resources: {},
    };
  }
}

function summarizePerformanceMetrics(metrics: PerformanceMetric[]): any {
  if (metrics.length === 0) return {};

  const avgDuration = metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length;
  const maxDuration = Math.max(...metrics.map(m => m.duration));
  const minDuration = Math.min(...metrics.map(m => m.duration));

  return {
    count: metrics.length,
    avgDuration: Math.round(avgDuration),
    maxDuration: Math.round(maxDuration),
    minDuration: Math.round(minDuration),
    byCategory: groupBy(metrics, 'category'),
  };
}

function summarizeErrorMetrics(metrics: ErrorMetric[]): any {
  if (metrics.length === 0) return {};

  const bySeverity = groupBy(metrics, 'severity');
  const byType = groupBy(metrics, 'errorType');

  return {
    count: metrics.length,
    bySeverity,
    byType,
    recent: metrics.slice(-10),
  };
}

function summarizeAPIMetrics(metrics: APIMetric[]): any {
  if (metrics.length === 0) return {};

  const successRate = (metrics.filter(m => m.success).length / metrics.length) * 100;
  const avgDuration = metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length;

  return {
    count: metrics.length,
    successRate: Math.round(successRate),
    avgDuration: Math.round(avgDuration),
    byEndpoint: groupBy(metrics, 'endpoint'),
    byStatus: groupBy(metrics, 'statusCode'),
  };
}

function summarizeQuizMetrics(metrics: QuizMetric[]): any {
  if (metrics.length === 0) return {};

  const byEventType = groupBy(metrics, 'eventType');
  const byType = groupBy(metrics, 'quizType');

  return {
    count: metrics.length,
    byEventType,
    byType,
    recent: metrics.slice(-10),
  };
}

function summarizeResourceMetrics(metrics: ResourceMetric[]): any {
  if (metrics.length === 0) return {};

  const byType = groupBy(metrics, 'resourceType');

  return {
    count: metrics.length,
    byType,
    latest: metrics.slice(-1)[0],
  };
}

function groupBy(array: any[], key: string): Record<string, number> {
  return array.reduce((result, item) => {
    const groupKey = item[key];
    result[groupKey] = (result[groupKey] || 0) + 1;
    return result;
  }, {} as Record<string, number>);
}