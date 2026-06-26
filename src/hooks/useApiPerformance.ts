/**
 * useApiPerformance Hook
 *
 * Tracks API call performance including response times, success rates, and error tracking.
 * Integrates with the performance monitoring service for comprehensive API metrics.
 */

import { useCallback, useRef } from 'react';
import { performanceMonitoringService } from '../services/performanceMonitoring';

interface ApiPerformanceOptions {
  enabled?: boolean;
  logSlowRequests?: boolean;
  slowRequestThreshold?: number; // ms
  trackSuccessRate?: boolean;
  onError?: (error: any, duration: number) => void;
  onSlowResponse?: (duration: number, endpoint: string) => void;
}

interface ApiCallResult<T> {
  data: T | null;
  error: any | null;
  duration: number;
  isSuccess: boolean;
  endpoint: string;
}

interface ApiPerformanceMetrics {
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  averageResponseTime: number;
  slowCalls: number;
  successRate: number;
}

// Store metrics per endpoint
const endpointMetrics = new Map<string, {
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  totalTime: number;
  slowCalls: number;
}>();

/**
 * Hook to track API performance
 */
export const useApiPerformance = (options: ApiPerformanceOptions = {}) => {
  const {
    enabled = true,
    logSlowRequests = true,
    slowRequestThreshold = 1000, // 1 second
    trackSuccessRate = true,
    onError,
    onSlowResponse,
  } = options;

  const callCount = useRef<number>(0);

  /**
   * Track an API call from start to finish
   */
  const trackApiCall = useCallback(
    async <T,>(
      endpoint: string,
      apiCall: () => Promise<T>
    ): Promise<ApiCallResult<T>> => {
      if (!enabled) {
        try {
          const data = await apiCall();
          return {
            data,
            error: null,
            duration: 0,
            isSuccess: true,
            endpoint,
          };
        } catch (error) {
          return {
            data: null,
            error,
            duration: 0,
            isSuccess: false,
            endpoint,
          };
        }
      }

      callCount.current++;
      const callId = `${endpoint}_${Date.now()}_${callCount.current}`;

      // Start performance tracking
      performanceMonitoringService.startPerformanceMetric(
        callId,
        'api',
        {
          endpoint,
          callNumber: callCount.current,
        }
      );

      const startTime = Date.now();

      try {
        const data = await apiCall();
        const duration = Date.now() - startTime;

        // End performance tracking
        performanceMonitoringService.endPerformanceMetric(callId, {
          endpoint,
          success: true,
          duration,
        });

        // Update metrics
        if (trackSuccessRate) {
          updateEndpointMetrics(endpoint, true, duration);
        }

        // Check for slow response
        if (logSlowRequests && duration > slowRequestThreshold) {
          const message = `[API Performance] Slow response from ${endpoint}: ${duration}ms`;
          console.warn(message);

          if (onSlowResponse) {
            onSlowResponse(duration, endpoint);
          }
        }

        return {
          data,
          error: null,
          duration,
          isSuccess: true,
          endpoint,
        };
      } catch (error) {
        const duration = Date.now() - startTime;

        // End performance tracking with error
        performanceMonitoringService.endPerformanceMetric(callId, {
          endpoint,
          success: false,
          duration,
          error: error instanceof Error ? error.message : String(error),
        });

        // Update metrics
        if (trackSuccessRate) {
          updateEndpointMetrics(endpoint, false, duration);
        }

        // Handle error callback
        if (onError) {
          onError(error, duration);
        }

        return {
          data: null,
          error,
          duration,
          isSuccess: false,
          endpoint,
        };
      }
    },
    [enabled, logSlowRequests, slowRequestThreshold, trackSuccessRate, onError, onSlowResponse]
  );

  /**
   * Get performance metrics for a specific endpoint
   */
  const getEndpointMetrics = useCallback(
    (endpoint: string): ApiPerformanceMetrics => {
      const metrics = endpointMetrics.get(endpoint);

      if (!metrics) {
        return {
          totalCalls: 0,
          successfulCalls: 0,
          failedCalls: 0,
          averageResponseTime: 0,
          slowCalls: 0,
          successRate: 0,
        };
      }

      const successRate = metrics.totalCalls > 0
        ? (metrics.successfulCalls / metrics.totalCalls) * 100
        : 0;

      const averageResponseTime = metrics.totalCalls > 0
        ? metrics.totalTime / metrics.totalCalls
        : 0;

      return {
        totalCalls: metrics.totalCalls,
        successfulCalls: metrics.successfulCalls,
        failedCalls: metrics.failedCalls,
        averageResponseTime: Math.round(averageResponseTime),
        slowCalls: metrics.slowCalls,
        successRate: Math.round(successRate),
      };
    },
    []
  );

  /**
   * Get all endpoint metrics
   */
  const getAllEndpointMetrics = useCallback((): Map<string, ApiPerformanceMetrics> => {
    const allMetrics = new Map<string, ApiPerformanceMetrics>();

    endpointMetrics.forEach((metrics, endpoint) => {
      const successRate = metrics.totalCalls > 0
        ? (metrics.successfulCalls / metrics.totalCalls) * 100
        : 0;

      const averageResponseTime = metrics.totalCalls > 0
        ? metrics.totalTime / metrics.totalCalls
        : 0;

      allMetrics.set(endpoint, {
        totalCalls: metrics.totalCalls,
        successfulCalls: metrics.successfulCalls,
        failedCalls: metrics.failedCalls,
        averageResponseTime: Math.round(averageResponseTime),
        slowCalls: metrics.slowCalls,
        successRate: Math.round(successRate),
      });
    });

    return allMetrics;
  }, []);

  /**
   * Clear endpoint metrics
   */
  const clearEndpointMetrics = useCallback((endpoint?: string): void => {
    if (endpoint) {
      endpointMetrics.delete(endpoint);
    } else {
      endpointMetrics.clear();
    }
  }, []);

  return {
    trackApiCall,
    getEndpointMetrics,
    getAllEndpointMetrics,
    clearEndpointMetrics,
  };
};

/**
 * Update metrics for a specific endpoint
 */
const updateEndpointMetrics = (
  endpoint: string,
  success: boolean,
  duration: number
): void => {
  const metrics = endpointMetrics.get(endpoint) || {
    totalCalls: 0,
    successfulCalls: 0,
    failedCalls: 0,
    totalTime: 0,
    slowCalls: 0,
  };

  metrics.totalCalls++;
  metrics.totalTime += duration;

  if (success) {
    metrics.successfulCalls++;
  } else {
    metrics.failedCalls++;
  }

  if (duration > 1000) {
    // Consider > 1s as slow
    metrics.slowCalls++;
  }

  endpointMetrics.set(endpoint, metrics);
};

/**
 * Higher-order function to wrap API calls with performance tracking
 */
export const withApiPerformanceTracking = <T extends any[], R>(
  apiFunction: (...args: T) => Promise<R>,
  endpoint: string,
  options?: ApiPerformanceOptions
): ((...args: T) => Promise<ApiCallResult<R>>) => {
  return async (...args: T): Promise<ApiCallResult<R>> => {
    const { trackApiCall } = useApiPerformance(options);

    return trackApiCall(endpoint, () => apiFunction(...args));
  };
};

export default useApiPerformance;
