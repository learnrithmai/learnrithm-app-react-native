/**
 * Performance Optimization Utilities
 *
 * Tools for monitoring, testing, and optimizing React Native app performance
 * with focus on state management and render optimization.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';

// ============================================================================
// PERFORMANCE MONITORING TYPES
// ============================================================================

export interface PerformanceMetrics {
  renderCount: number;
  lastRenderTime: number;
  averageRenderTime: number;
  maxRenderTime: number;
  minRenderTime: number;
  stateUpdateCount: number;
  contextUpdateCount: number;
}

export interface PerformanceReport {
  componentName: string;
  metrics: PerformanceMetrics;
  timestamp: number;
  memory?: {
    used: number;
    total: number;
  };
  recommendations: string[];
}

// ============================================================================
// PERFORMANCE MONITORING HOOK
// ============================================================================

/**
 * Hook to monitor component performance metrics
 * Tracks render times, state updates, and provides optimization recommendations
 */
export function usePerformanceMonitor(componentName: string, enabled: boolean = true) {
  const renderCountRef = useRef(0);
  const renderTimesRef = useRef<number[]>([]);
  const stateUpdateCountRef = useRef(0);
  const lastRenderTimeRef = useRef<number>(0);

  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    renderCount: 0,
    lastRenderTime: 0,
    averageRenderTime: 0,
    maxRenderTime: 0,
    minRenderTime: 0,
    stateUpdateCount: 0,
    contextUpdateCount: 0,
  });

  // Track render times
  useEffect(() => {
    if (!enabled) return;

    const renderStart = performance.now();

    return () => {
      const renderEnd = performance.now();
      const renderTime = renderEnd - renderStart;

      renderCountRef.current += 1;
      renderTimesRef.current.push(renderTime);
      lastRenderTimeRef.current = renderTime;

      // Keep only last 100 render times to avoid memory issues
      if (renderTimesRef.current.length > 100) {
        renderTimesRef.current.shift();
      }

      // Calculate metrics
      const times = renderTimesRef.current;
      const averageRenderTime = times.reduce((sum, time) => sum + time, 0) / times.length;
      const maxRenderTime = Math.max(...times);
      const minRenderTime = Math.min(...times);

      setMetrics({
        renderCount: renderCountRef.current,
        lastRenderTime: renderTime,
        averageRenderTime,
        maxRenderTime,
        minRenderTime,
        stateUpdateCount: stateUpdateCountRef.current,
        contextUpdateCount: 0, // Tracked separately
      });
    };
  });

  // Track state updates
  const trackStateUpdate = useCallback(() => {
    if (enabled) {
      stateUpdateCountRef.current += 1;
      setMetrics(prev => ({
        ...prev,
        stateUpdateCount: prev.stateUpdateCount + 1,
      }));
    }
  }, [enabled]);

  // Generate performance report
  const generateReport = useCallback((): PerformanceReport => {
    const recommendations: string[] = [];

    // Analyze performance and generate recommendations
    if (metrics.averageRenderTime > 16) {
      recommendations.push('High average render time detected (>16ms). Consider component optimization.');
    }

    if (metrics.renderCount > 100) {
      recommendations.push('Excessive renders detected. Review component memoization and state updates.');
    }

    if (metrics.stateUpdateCount > 50) {
      recommendations.push('High state update frequency. Consider debouncing or batching updates.');
    }

    if (metrics.maxRenderTime > 100) {
      recommendations.push('Very slow render detected (>100ms). Check for expensive computations or large lists.');
    }

    return {
      componentName,
      metrics,
      timestamp: Date.now(),
      recommendations,
    };
  }, [componentName, metrics]);

  return {
    metrics,
    trackStateUpdate,
    generateReport,
  };
}

// ============================================================================
// RENDER OPTIMIZATION HOOK
// ============================================================================

/**
 * Hook to optimize renders by debouncing state updates
 * Prevents excessive re-renders from rapid state changes
 */
export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Hook to batch multiple state updates into a single render
 * Reduces re-renders when multiple state changes occur in quick succession
 */
export function useBatchUpdate<T>(
  initialState: T,
  batchDelay: number = 50
): [T, (updates: Partial<T>) => void] {
  const [state, setState] = useState<T>(initialState);
  const pendingUpdatesRef = useRef<Partial<T>>({});
  const timeoutRef = useRef<NodeJS.Timeout>();

  const batchUpdate = useCallback((updates: Partial<T>) => {
    // Accumulate updates
    pendingUpdatesRef.current = { ...pendingUpdatesRef.current, ...updates };

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout for batched update
    timeoutRef.current = setTimeout(() => {
      setState(prevState => ({
        ...prevState,
        ...pendingUpdatesRef.current,
      }));
      pendingUpdatesRef.current = {};
    }, batchDelay);
  }, [batchDelay]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return [state, batchUpdate];
}

// ============================================================================
// PERFORMANCE TESTING UTILITIES
// ============================================================================

/**
 * Run performance tests on a component or function
 * Measures execution time and memory usage
 */
export async function runPerformanceTest<T>(
  fn: () => T | Promise<T>,
  iterations: number = 100
): Promise<{
  averageTime: number;
  minTime: number;
  maxTime: number;
  totalTime: number;
  results: T[];
}> {
  const results: T[] = [];
  const times: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();

    results.push(result);
    times.push(end - start);
  }

  const totalTime = times.reduce((sum, time) => sum + time, 0);
  const averageTime = totalTime / iterations;
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);

  return {
    averageTime,
    minTime,
    maxTime,
    totalTime,
    results,
  };
}

/**
 * Test context performance by measuring re-render behavior
 * Simulates multiple consumers and measures update propagation
 */
export async function testContextPerformance(
  contextUpdates: number = 100,
  consumerCount: number = 10
): Promise<{
  averageUpdateTime: number;
  maxUpdateTime: number;
  totalUpdateTime: number;
  reRenderCount: number;
}> {
  const updateTimes: number[] = [];
  let reRenderCount = 0;

  // Simulate context updates
  for (let i = 0; i < contextUpdates; i++) {
    const start = performance.now();

    // Simulate state update and propagation to consumers
    const updatePromise = new Promise<void>((resolve) => {
      // Simulate async state update
      setTimeout(() => {
        // Simulate consumer re-renders
        reRenderCount += consumerCount;
        resolve();
      }, 0);
    });

    await updatePromise;

    const end = performance.now();
    updateTimes.push(end - start);
  }

  const totalUpdateTime = updateTimes.reduce((sum, time) => sum + time, 0);
  const averageUpdateTime = totalUpdateTime / contextUpdates;
  const maxUpdateTime = Math.max(...updateTimes);

  return {
    averageUpdateTime,
    maxUpdateTime,
    totalUpdateTime,
    reRenderCount,
  };
}

// ============================================================================
// INTERACTION OPTIMIZATION
// ============================================================================

/**
 * Defers expensive operations to avoid blocking interactions
 * Uses InteractionManager to run tasks after animations/interactions complete
 */
export function useDeferredOperation<T>(
  operation: () => T | Promise<T>,
  deps: any[] = []
): [T | null, boolean, Error | null] {
  const [result, setResult] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;

    const executeOperation = () => {
      InteractionManager.runAfterInteractions(async () => {
        if (!isMounted) return;

        try {
          setLoading(true);
          const operationResult = await operation();
          if (isMounted) {
            setResult(operationResult);
            setError(null);
          }
        } catch (err) {
          if (isMounted) {
            setError(err as Error);
          }
        } finally {
          if (isMounted) {
            setLoading(false);
          }
        }
      });
    };

    executeOperation();

    return () => {
      isMounted = false;
    };
  }, deps);

  return [result, loading, error];
}

/**
 * Optimizes list rendering by implementing virtual windowing
 * Only renders items visible in viewport + buffer
 */
export function useVirtualList<T>(
  items: T[],
  itemHeight: number,
  viewportHeight: number,
  buffer: number = 5
): {
  visibleItems: T[];
  startIndex: number;
  endIndex: number;
  totalHeight: number;
} {
  const [scrollTop, setScrollTop] = useState(0);

  // Calculate visible range
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - buffer);
  const visibleCount = Math.ceil(viewportHeight / itemHeight) + 2 * buffer;
  const endIndex = Math.min(items.length, startIndex + visibleCount);

  const visibleItems = items.slice(startIndex, endIndex);
  const totalHeight = items.length * itemHeight;

  return {
    visibleItems,
    startIndex,
    endIndex,
    totalHeight,
  };
}

// ============================================================================
// MEMORY OPTIMIZATION
// ============================================================================

/**
 * Cleans up resources and prevents memory leaks
 * Automatically clears timeouts, intervals, and event listeners
 */
export function useCleanup(): {
  addCleanup: (cleanup: () => void) => void;
  runCleanups: () => void;
} {
  const cleanupsRef = useRef<(() => void)[]>([]);

  const addCleanup = useCallback((cleanup: () => void) => {
    cleanupsRef.current.push(cleanup);
  }, []);

  const runCleanups = useCallback(() => {
    cleanupsRef.current.forEach(cleanup => cleanup());
    cleanupsRef.current = [];
  }, []);

  // Run cleanups on unmount
  useEffect(() => {
    return runCleanups;
  }, [runCleanups]);

  return { addCleanup, runCleanups };
}

/**
 * Monitors memory usage and alerts on potential leaks
 */
export function useMemoryMonitor(threshold: number = 100 * 1024 * 1024): boolean {
  const [isMemoryHigh, setIsMemoryHigh] = useState(false);

  useEffect(() => {
    const checkMemory = () => {
      // Check if high memory usage is detected
      if (typeof performance !== 'undefined' && 'memory' in performance) {
        const memory = (performance as any).memory;
        const usedJSHeapSize = memory?.usedJSHeapSize || 0;

        setIsMemoryHigh(usedJSHeapSize > threshold);
      }
    };

    const interval = setInterval(checkMemory, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, [threshold]);

  return isMemoryHigh;
}

// ============================================================================
// PERFORMANCE REPORTING
// ============================================================================

/**
 * Generates a comprehensive performance report for the app
 * Analyzes all monitored components and provides optimization insights
 */
export function generatePerformanceReport(reports: PerformanceReport[]): {
  overallScore: number;
  criticalIssues: string[];
  warnings: string[];
  optimizations: string[];
  componentScores: { [key: string]: number };
} {
  const criticalIssues: string[] = [];
  const warnings: string[] = [];
  const optimizations: string[] = [];
  const componentScores: { [key: string]: number } = {};

  reports.forEach(report => {
    const { metrics, componentName, recommendations } = report;

    // Calculate component score (0-100)
    let score = 100;

    // Deduct points for performance issues
    if (metrics.averageRenderTime > 16) score -= 10;
    if (metrics.averageRenderTime > 50) score -= 20;
    if (metrics.maxRenderTime > 100) score -= 15;
    if (metrics.renderCount > 100) score -= 10;
    if (metrics.stateUpdateCount > 50) score -= 5;

    componentScores[componentName] = Math.max(0, score);

    // Categorize recommendations
    recommendations.forEach(rec => {
      if (rec.includes('Very slow') || rec.includes('Excessive')) {
        criticalIssues.push(`${componentName}: ${rec}`);
      } else if (rec.includes('High') || rec.includes('detected')) {
        warnings.push(`${componentName}: ${rec}`);
      } else {
        optimizations.push(`${componentName}: ${rec}`);
      }
    });
  });

  // Calculate overall score
  const componentScoreValues = Object.values(componentScores);
  const overallScore = componentScoreValues.length > 0
    ? componentScoreValues.reduce((sum, score) => sum + score, 0) / componentScoreValues.length
    : 100;

  return {
    overallScore: Math.round(overallScore),
    criticalIssues,
    warnings,
    optimizations,
    componentScores,
  };
}