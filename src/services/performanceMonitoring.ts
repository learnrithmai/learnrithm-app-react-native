/**
 * Performance Monitoring Service
 *
 * Comprehensive performance tracking for React Native app including:
 * - Render time tracking
 * - API response time monitoring
 * - Component lifecycle performance
 * - Memory usage tracking
 * - Custom performance metrics
 */

import { Performance } from 'react-native';
import * as Sentry from '@sentry/react-native';

// Performance metric types
export interface PerformanceMetric {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  metadata?: Record<string, any>;
  category: 'render' | 'api' | 'navigation' | 'custom' | 'memory';
}

// Performance statistics
export interface PerformanceStats {
  averageRenderTime: number;
  averageApiTime: number;
  slowRenderCount: number;
  slowApiCount: number;
  totalMetricsTracked: number;
  memoryUsage?: {
    jsHeapSize?: number;
    rss?: number;
  };
}

// Performance thresholds (in milliseconds)
const PERFORMANCE_THRESHOLDS = {
  SLOW_RENDER: 16, // > 16ms (60fps threshold)
  SLOW_API: 1000, // > 1 second
  CRITICAL_RENDER: 100, // > 100ms (noticeable lag)
  CRITICAL_API: 5000, // > 5 seconds
  WARNING_API: 3000, // > 3 seconds
};

// In-memory metrics storage (limited size)
const MAX_STORED_METRICS = 100;
const metrics: PerformanceMetric[] = [];

// Performance monitoring state
let isMonitoringEnabled = true;
let performanceObserverCallback: ((metrics: PerformanceMetric[]) => void) | null = null;

/**
 * Enable or disable performance monitoring
 */
export const setPerformanceMonitoringEnabled = (enabled: boolean): void => {
  isMonitoringEnabled = enabled;
};

/**
 * Set a callback to receive performance metrics
 */
export const setPerformanceObserver = (callback: (metrics: PerformanceMetric[]) => void): void => {
  performanceObserverCallback = callback;
};

/**
 * Start measuring a performance metric
 */
export const startPerformanceMetric = (
  name: string,
  category: PerformanceMetric['category'],
  metadata?: Record<string, any>
): string => {
  if (!isMonitoringEnabled) {
    return '';
  }

  const metricId = `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const metric: PerformanceMetric = {
    name,
    startTime: Date.now(),
    metadata: {
      ...metadata,
      metricId,
    },
    category,
  };

  metrics.push(metric);

  // Keep metrics array size under control
  if (metrics.length > MAX_STORED_METRICS) {
    metrics.shift();
  }

  return metricId;
};

/**
 * End measuring a performance metric
 */
export const endPerformanceMetric = (
  metricId: string,
  additionalMetadata?: Record<string, any>
): PerformanceMetric | null => {
  if (!isMonitoringEnabled) {
    return null;
  }

  const metricIndex = metrics.findIndex(m => m.metadata?.metricId === metricId);

  if (metricIndex === -1) {
    console.warn(`[Performance Monitoring] Metric not found: ${metricId}`);
    return null;
  }

  const metric = metrics[metricIndex];
  metric.endTime = Date.now();
  metric.duration = metric.endTime - metric.startTime;

  if (additionalMetadata) {
    metric.metadata = {
      ...metric.metadata,
      ...additionalMetadata,
    };
  }

  // Check for performance issues
  checkPerformanceThresholds(metric);

  // Notify observer if set
  if (performanceObserverCallback) {
    performanceObserverCallback([metric]);
  }

  return metric;
};

/**
 * Check if metric exceeds performance thresholds
 */
const checkPerformanceThresholds = (metric: PerformanceMetric): void => {
  const { duration, category, name } = metric;

  if (!duration) return;

  let threshold: number | null = null;
  let severity: 'warning' | 'critical' | null = null;

  if (category === 'render') {
    if (duration > PERFORMANCE_THRESHOLDS.CRITICAL_RENDER) {
      threshold = PERFORMANCE_THRESHOLDS.CRITICAL_RENDER;
      severity = 'critical';
    } else if (duration > PERFORMANCE_THRESHOLDS.SLOW_RENDER) {
      threshold = PERFORMANCE_THRESHOLDS.SLOW_RENDER;
      severity = 'warning';
    }
  } else if (category === 'api') {
    if (duration > PERFORMANCE_THRESHOLDS.CRITICAL_API) {
      threshold = PERFORMANCE_THRESHOLDS.CRITICAL_API;
      severity = 'critical';
    } else if (duration > PERFORMANCE_THRESHOLDS.WARNING_API) {
      threshold = PERFORMANCE_THRESHOLDS.WARNING_API;
      severity = 'warning';
    } else if (duration > PERFORMANCE_THRESHOLDS.SLOW_API) {
      threshold = PERFORMANCE_THRESHOLDS.SLOW_API;
      severity = 'warning';
    }
  }

  if (threshold && severity) {
    const message = `[Performance ${severity.toUpperCase()}] ${name} took ${duration}ms (threshold: ${threshold}ms)`;

    console.warn(message);

    // Send to Sentry for critical issues
    if (severity === 'critical') {
      Sentry.captureMessage(message, {
        level: 'warning',
        extra: {
          metricName: name,
          duration,
          threshold,
          category,
          metadata: metric.metadata,
        },
        tags: {
          performance_issue: severity,
          metric_category: category,
        },
      });
    }
  }
};

/**
 * Get all stored metrics
 */
export const getMetrics = (): PerformanceMetric[] => {
  return [...metrics];
};

/**
 * Get metrics by category
 */
export const getMetricsByCategory = (category: PerformanceMetric['category']): PerformanceMetric[] => {
  return metrics.filter(m => m.category === category);
};

/**
 * Calculate performance statistics
 */
export const getPerformanceStats = (): PerformanceStats => {
  const renderMetrics = metrics.filter(m => m.category === 'render' && m.duration);
  const apiMetrics = metrics.filter(m => m.category === 'api' && m.duration);

  const avgRenderTime = renderMetrics.length > 0
    ? renderMetrics.reduce((sum, m) => sum + (m.duration || 0), 0) / renderMetrics.length
    : 0;

  const avgApiTime = apiMetrics.length > 0
    ? apiMetrics.reduce((sum, m) => sum + (m.duration || 0), 0) / apiMetrics.length
    : 0;

  const slowRenderCount = renderMetrics.filter(
    m => (m.duration || 0) > PERFORMANCE_THRESHOLDS.SLOW_RENDER
  ).length;

  const slowApiCount = apiMetrics.filter(
    m => (m.duration || 0) > PERFORMANCE_THRESHOLDS.SLOW_API
  ).length;

  return {
    averageRenderTime: Math.round(avgRenderTime),
    averageApiTime: Math.round(avgApiTime),
    slowRenderCount,
    slowApiCount,
    totalMetricsTracked: metrics.length,
    memoryUsage: getMemoryUsage(),
  };
};

/**
 * Get current memory usage
 */
export const getMemoryUsage = (): {
  jsHeapSize?: number;
  rss?: number;
} => {
  const memoryUsage: {
    jsHeapSize?: number;
    rss?: number;
  } = {};

  try {
    // React Native Performance API
    if (Performance?.getEntries) {
      const entries = Performance.getEntries();
      // Extract memory-related metrics if available
      const memoryEntries = entries.filter(entry =>
        entry.entryType === 'memory' || entry.name.includes('memory')
      );

      memoryEntries.forEach(entry => {
        if (entry.duration) {
          memoryUsage.jsHeapSize = entry.duration;
        }
      });
    }
  } catch (error) {
    console.warn('[Performance Monitoring] Failed to get memory usage:', error);
  }

  return memoryUsage;
};

/**
 * Clear all stored metrics
 */
export const clearMetrics = (): void => {
  metrics.length = 0;
};

/**
 * Get metrics summary for analytics
 */
export const getMetricsSummary = (): {
  totalMetrics: number;
  renderMetrics: number;
  apiMetrics: number;
  navigationMetrics: number;
  customMetrics: number;
  averageRenderTime: number;
  averageApiTime: number;
  slowOperations: number;
} => {
  const stats = getPerformanceStats();

  return {
    totalMetrics: metrics.length,
    renderMetrics: metrics.filter(m => m.category === 'render').length,
    apiMetrics: metrics.filter(m => m.category === 'api').length,
    navigationMetrics: metrics.filter(m => m.category === 'navigation').length,
    customMetrics: metrics.filter(m => m.category === 'custom').length,
    averageRenderTime: stats.averageRenderTime,
    averageApiTime: stats.averageApiTime,
    slowOperations: stats.slowRenderCount + stats.slowApiCount,
  };
};

/**
 * Performance monitoring service object
 */
export const performanceMonitoringService = {
  startPerformanceMetric,
  endPerformanceMetric,
  getMetrics,
  getMetricsByCategory,
  getPerformanceStats,
  getMetricsSummary,
  clearMetrics,
  setPerformanceMonitoringEnabled,
  setPerformanceObserver,
  getMemoryUsage,
};

export default performanceMonitoringService;
