/**
 * Production Performance Monitoring
 * Advanced performance tracking and APM integration
 */

import { PerformanceObserver, performance } from 'perf_hooks';

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

interface PerformanceThresholds {
  appStart: number; // Time to first screen (ms)
  apiResponse: number; // API response time (ms)
  screenTransition: number; // Screen transition time (ms)
  quizGeneration: number; // Quiz generation time (ms)
  memoryUsage: number; // Memory usage (MB)
  cpuUsage: number; // CPU usage (%)
}

const PRODUCTION_THRESHOLDS: PerformanceThresholds = {
  appStart: 3000, // 3 seconds
  apiResponse: 2000, // 2 seconds
  screenTransition: 500, // 0.5 seconds
  quizGeneration: 5000, // 5 seconds
  memoryUsage: 150, // 150 MB
  cpuUsage: 80, // 80%
};

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private isEnabled: boolean = true;
  private observers: PerformanceObserver[] = [];

  /**
   * Enable performance monitoring
   */
  enable() {
    this.isEnabled = true;
  }

  /**
   * Disable performance monitoring
   */
  disable() {
    this.isEnabled = false;
  }

  /**
   * Record a custom performance metric
   */
  recordMetric(name: string, value: number, metadata?: Record<string, any>) {
    if (!this.isEnabled) return;

    const metric: PerformanceMetric = {
      name,
      value,
      timestamp: Date.now(),
      metadata,
    };

    this.metrics.push(metric);

    // Check thresholds and log warnings
    this.checkThresholds(metric);
  }

  /**
   * Check if metric exceeds thresholds
   */
  private checkThresholds(metric: PerformanceMetric) {
    const thresholds: Record<string, number> = {
      app_start: PRODUCTION_THRESHOLDS.appStart,
      api_response: PRODUCTION_THRESHOLDS.apiResponse,
      screen_transition: PRODUCTION_THRESHOLDS.screenTransition,
      quiz_generation: PRODUCTION_THRESHOLDS.quizGeneration,
    };

    const threshold = thresholds[metric.name];
    if (threshold && metric.value > threshold) {
      console.warn(`[Performance] ⚠️ Metric '${metric.name}' exceeded threshold:`, {
        value: metric.value,
        threshold,
        metadata: metric.metadata,
      });

      // Send to Sentry for tracking
      this.sendToSentry(metric, threshold);
    }
  }

  /**
   * Send performance issue to Sentry
   */
  private sendToSentry(metric: PerformanceMetric, threshold: number) {
    try {
      const Sentry = require('@sentry/react-native').default;
      Sentry.captureMessage(`Performance threshold exceeded: ${metric.name}`, {
        level: 'warning',
        extra: {
          metric,
          threshold,
          percentageOver: ((metric.value - threshold) / threshold) * 100,
        },
      });
    } catch (error) {
      console.error('[Performance] Failed to send to Sentry:', error);
    }
  }

  /**
   * Get average metric value
   */
  getAverageMetric(name: string): number {
    const filtered = this.metrics.filter(m => m.name === name);
    if (filtered.length === 0) return 0;

    const sum = filtered.reduce((acc, m) => acc + m.value, 0);
    return sum / filtered.length;
  }

  /**
   * Get percentile metric value
   */
  getPercentileMetric(name: string, percentile: number = 95): number {
    const filtered = this.metrics
      .filter(m => m.name === name)
      .map(m => m.value)
      .sort((a, b) => a - b);

    if (filtered.length === 0) return 0;

    const index = Math.ceil((percentile / 100) * filtered.length) - 1;
    return filtered[index];
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Clear all metrics
   */
  clearMetrics() {
    this.metrics = [];
  }

  /**
   * Get metrics summary
   */
  getSummary(): Record<string, any> {
    const summary: Record<string, any> = {};

    const uniqueNames = [...new Set(this.metrics.map(m => m.name))];
    uniqueNames.forEach(name => {
      summary[name] = {
        average: this.getAverageMetric(name),
        p95: this.getPercentileMetric(name, 95),
        p99: this.getPercentileMetric(name, 99),
        count: this.metrics.filter(m => m.name === name).length,
      };
    });

    return summary;
  }
}

// Singleton instance
const performanceMonitor = new PerformanceMonitor();

/**
 * Measure app startup time
 */
export const measureAppStart = async () => {
  const startTime = performance.now();

  // Wait for app to be fully loaded
  await new Promise(resolve => setTimeout(resolve, 100));

  const endTime = performance.now();
  const duration = endTime - startTime;

  performanceMonitor.recordMetric('app_start', duration, {
    timestamp: new Date().toISOString(),
  });

  return duration;
};

/**
 * Measure API response time
 */
export const measureApiCall = async <T>(
  apiName: string,
  apiCall: () => Promise<T>
): Promise<T> => {
  const startTime = performance.now();

  try {
    const result = await apiCall();
    const endTime = performance.now();
    const duration = endTime - startTime;

    performanceMonitor.recordMetric('api_response', duration, {
      api_name: apiName,
      success: true,
    });

    return result;
  } catch (error) {
    const endTime = performance.now();
    const duration = endTime - startTime;

    performanceMonitor.recordMetric('api_response', duration, {
      api_name: apiName,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    throw error;
  }
};

/**
 * Measure screen transition time
 */
export const measureScreenTransition = (screenName: string) => {
  const startTime = performance.now();

  return () => {
    const endTime = performance.now();
    const duration = endTime - startTime;

    performanceMonitor.recordMetric('screen_transition', duration, {
      screen: screenName,
    });
  };
};

/**
 * Measure quiz generation time
 */
export const measureQuizGeneration = async (
  quizParams: Record<string, any>,
  generator: () => Promise<any>
) => {
  const startTime = performance.now();

  try {
    const result = await generator();
    const endTime = performance.now();
    const duration = endTime - startTime;

    performanceMonitor.recordMetric('quiz_generation', duration, {
      question_count: result.questions?.length || 0,
      difficulty: quizParams.difficulty,
      subject: quizParams.subject,
    });

    return result;
  } catch (error) {
    const endTime = performance.now();
    const duration = endTime - startTime;

    performanceMonitor.recordMetric('quiz_generation', duration, {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    throw error;
  }
};

/**
 * Monitor memory usage
 */
export const monitorMemoryUsage = () => {
  try {
    // React Native doesn't have built-in memory monitoring
    // This would require native modules or third-party libraries
    // Placeholder for implementation
    if (global.performance && global.performance.memory) {
      const memoryUsage = global.performance.memory.usedJSHeapSize / (1024 * 1024);

      performanceMonitor.recordMetric('memory_usage', memoryUsage, {
        unit: 'MB',
      });

      if (memoryUsage > PRODUCTION_THRESHOLDS.memoryUsage) {
        console.warn(`[Performance] High memory usage: ${memoryUsage.toFixed(2)} MB`);
      }
    }
  } catch (error) {
    // Silently fail
  }
};

/**
 * Get performance report
 */
export const getPerformanceReport = () => {
  return {
    summary: performanceMonitor.getSummary(),
    thresholds: PRODUCTION_THRESHOLDS,
    timestamp: new Date().toISOString(),
  };
};

/**
 * Send performance report to monitoring service
 */
export const sendPerformanceReport = async () => {
  const report = getPerformanceReport();

  try {
    // Send to Sentry
    const Sentry = require('@sentry/react-native').default;
    Sentry.captureMessage('Performance Report', {
      level: 'info',
      extra: report,
    });
  } catch (error) {
    console.error('[Performance] Failed to send report:', error);
  }

  return report;
};

export default performanceMonitor;
