/**
 * Quiz Performance Optimization Utilities
 *
 * Comprehensive performance monitoring and optimization tools for quiz components.
 * Provides metrics tracking, rendering analysis, and optimization recommendations.
 */

import { PerformanceObserver, performance } from 'perf_hooks';

// Performance metric types
interface PerformanceMetric {
  name: string;
  duration: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

interface RenderMetrics {
  componentRenders: number;
  averageRenderTime: number;
  slowRenders: PerformanceMetric[];
  lastRenderTime: number;
}

interface MemoryMetrics {
  jsHeapSize: number;
  jsHeapSizeLimit: number;
  usedPercentage: number;
}

export class QuizPerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private renderMetrics: Map<string, RenderMetrics> = new Map();
  private isMonitoring = false;
  private slowRenderThreshold = 16.67; // 60 FPS threshold in ms

  /**
   * Start performance monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring) return;
    this.isMonitoring = true;
    this.metrics = [];
    this.renderMetrics.clear();
  }

  /**
   * Stop performance monitoring and return report
   */
  stopMonitoring(): PerformanceReport {
    this.isMonitoring = false;
    return this.generateReport();
  }

  /**
   * Measure component render performance
   */
  measureRender(componentName: string, renderFn: () => void): void {
    if (!this.isMonitoring) {
      renderFn();
      return;
    }

    const start = performance.now();
    renderFn();
    const duration = performance.now() - start;

    this.recordRenderMetric(componentName, duration);
  }

  /**
   * Record custom performance metric
   */
  recordMetric(name: string, duration: number, metadata?: Record<string, any>): void {
    this.metrics.push({
      name,
      duration,
      timestamp: Date.now(),
      metadata,
    });
  }

  /**
   * Get current render metrics for a component
   */
  getRenderMetrics(componentName: string): RenderMetrics | undefined {
    return this.renderMetrics.get(componentName);
  }

  /**
   * Get all performance metrics
   */
  getAllMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Record render performance metric
   */
  private recordRenderMetric(componentName: string, duration: number): void {
    let metrics = this.renderMetrics.get(componentName);

    if (!metrics) {
      metrics = {
        componentRenders: 0,
        averageRenderTime: 0,
        slowRenders: [],
        lastRenderTime: duration,
      };
      this.renderMetrics.set(componentName, metrics);
    }

    metrics.componentRenders++;
    metrics.lastRenderTime = duration;
    metrics.averageRenderTime =
      (metrics.averageRenderTime * (metrics.componentRenders - 1) + duration) /
      metrics.componentRenders;

    if (duration > this.slowRenderThreshold) {
      metrics.slowRenders.push({
        name: componentName,
        duration,
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Generate comprehensive performance report
   */
  private generateReport(): PerformanceReport {
    const totalMetrics = this.metrics.length;
    const averageMetricTime =
      totalMetrics > 0
        ? this.metrics.reduce((sum, m) => sum + m.duration, 0) / totalMetrics
        : 0;

    const slowMetrics = this.metrics.filter((m) => m.duration > this.slowRenderThreshold);
    const totalSlowRenders = Array.from(this.renderMetrics.values()).reduce(
      (sum, m) => sum + m.slowRenders.length,
      0
    );

    return {
      timestamp: Date.now(),
      totalMetrics,
      averageMetricTime,
      slowMetrics: slowMetrics.length,
      totalSlowRenders,
      componentMetrics: Array.from(this.renderMetrics.entries()).map(
        ([name, metrics]) => ({
          name,
          renders: metrics.componentRenders,
          averageRenderTime: metrics.averageRenderTime,
          slowRenders: metrics.slowRenders.length,
          lastRenderTime: metrics.lastRenderTime,
        })
      ),
      recommendations: this.generateRecommendations(),
    };
  }

  /**
   * Generate optimization recommendations based on metrics
   */
  private generateRecommendations(): OptimizationRecommendation[] {
    const recommendations: OptimizationRecommendation[] = [];

    // Check for components with high render counts
    for (const [name, metrics] of this.renderMetrics.entries()) {
      if (metrics.componentRenders > 100) {
        recommendations.push({
          type: 'render-optimization',
          component: name,
          priority: 'high',
          message: `Component ${name} rendered ${metrics.componentRenders} times. Consider React.memo or useCallback.`,
        });
      }

      if (metrics.averageRenderTime > this.slowRenderThreshold) {
        recommendations.push({
          type: 'render-time',
          component: name,
          priority: 'high',
          message: `Component ${name} has average render time of ${metrics.averageRenderTime.toFixed(2)}ms. Consider optimization.`,
        });
      }

      if (metrics.slowRenders.length > 10) {
        recommendations.push({
          type: 'slow-renders',
          component: name,
          priority: 'medium',
          message: `Component ${name} has ${metrics.slowRenders.length} slow renders. Investigate expensive operations.`,
        });
      }
    }

    return recommendations;
  }
}

// Performance report interfaces
interface PerformanceReport {
  timestamp: number;
  totalMetrics: number;
  averageMetricTime: number;
  slowMetrics: number;
  totalSlowRenders: number;
  componentMetrics: ComponentPerformanceMetric[];
  recommendations: OptimizationRecommendation[];
}

interface ComponentPerformanceMetric {
  name: string;
  renders: number;
  averageRenderTime: number;
  slowRenders: number;
  lastRenderTime: number;
}

interface OptimizationRecommendation {
  type: string;
  component: string;
  priority: 'low' | 'medium' | 'high';
  message: string;
}

// Global performance monitor instance
export const quizPerformanceMonitor = new QuizPerformanceMonitor();

/**
 * Hook to measure component render performance
 */
export const usePerformanceMeasurement = (componentName: string) => {
  const renderCount = useRef(0);
  const lastRenderTime = useRef(0);

  useEffect(() => {
    const startTime = performance.now();
    renderCount.current++;

    return () => {
      const endTime = performance.now();
      const renderTime = endTime - startTime;
      lastRenderTime.current = renderTime;

      quizPerformanceMonitor.recordRenderMetric(componentName, renderTime);

      if (renderTime > 16.67) {
        console.warn(`[Performance] Slow render in ${componentName}: ${renderTime.toFixed(2)}ms`);
      }
    };
  });

  return {
    renderCount: renderCount.current,
    lastRenderTime: lastRenderTime.current,
  };
};

/**
 * Memoization helper for expensive computations
 */
export const useMemoizedValue = <T>(
  computation: () => T,
  dependencies: any[],
  name?: string
): T => {
  const memoizedValue = useMemo(() => {
    const start = performance.now();
    const result = computation();
    const duration = performance.now() - start;

    if (name && duration > 5) {
      quizPerformanceMonitor.recordMetric(name, duration, {
        type: 'useMemo',
        dependencies: dependencies.length,
      });
    }

    return result;
  }, dependencies);

  return memoizedValue;
};

/**
 * Performance monitoring wrapper for async operations
 */
export const measureAsyncPerformance = async <T>(
  name: string,
  operation: () => Promise<T>
): Promise<T> => {
  const start = performance.now();
  try {
    const result = await operation();
    const duration = performance.now() - start;

    quizPerformanceMonitor.recordMetric(name, duration, {
      type: 'async-operation',
      success: true,
    });

    return result;
  } catch (error) {
    const duration = performance.now() - start;

    quizPerformanceMonitor.recordMetric(name, duration, {
      type: 'async-operation',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    throw error;
  }
};

/**
 * Memory usage monitoring
 */
export const getMemoryMetrics = (): MemoryMetrics => {
  if (typeof performance !== 'undefined' && 'memory' in performance) {
    const memory = (performance as any).memory;
    return {
      jsHeapSize: memory.usedJSHeapSize,
      jsHeapSizeLimit: memory.jsHeapSizeLimit,
      usedPercentage: (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100,
    };
  }

  return {
    jsHeapSize: 0,
    jsHeapSizeLimit: 0,
    usedPercentage: 0,
  };
};

/**
 * Performance optimization checklist
 */
export const PERFORMANCE_OPTIMIZATIONS = {
  // Component optimizations
  REACT_MEMO: 'Use React.memo for components that receive same props',
  USE_CALLBACK: 'Use useCallback for event handlers passed to children',
  USE_MEMO: 'Use useMemo for expensive computations',

  // List optimizations
  FLATLIST: 'Use FlatList instead of ScrollView.map for long lists',
  GET_ITEM_LAYOUT: 'Implement getItemLayout for better FlatList performance',
  REMOVE_CLIPPED_SUBVIEWS: 'Enable removeClippedSubviews for off-screen items',
  WINDOWING: 'Implement windowing for large datasets',

  // Image optimizations
  IMAGE_CACHING: 'Implement proper image caching strategies',
  LAZY_LOADING: 'Use lazy loading for images and videos',
  PLACEHOLDERS: 'Show placeholders during image loading',

  // Memory optimizations
  CLEANUP_EFFECTS: 'Ensure proper cleanup in useEffect hooks',
  CANCEL_REQUESTS: 'Cancel async operations on unmount',
  CLEAR_TIMERS: 'Clear intervals and timeouts in cleanup functions',

  // Animation optimizations
  NATIVE_DRIVER: 'Use useNativeDriver for animations',
  AVOID_LAYOUT_THRASHING: 'Avoid animating layout properties',
  INTERACTION_MANAGER: 'Use InteractionManager for heavy computations',

  // State optimizations
  BATCH_UPDATES: 'Batch multiple state updates',
  USE_REF: 'Use useRef for values that don\'t trigger re-renders',
  STATE_COLLOCATION: 'Keep state close to where it\'s used',
};

/**
 * Performance optimization implementation guide
 */
export const IMPLEMENTATION_GUIDE = {
  STEP_1: 'Profile components using quizPerformanceMonitor',
  STEP_2: 'Identify slow renders and frequent re-renders',
  STEP_3: 'Implement React.memo for pure components',
  STEP_4: 'Add useCallback for event handlers',
  STEP_5: 'Use useMemo for expensive computations',
  STEP_6: 'Optimize lists with FlatList',
  STEP_7: 'Implement image caching and lazy loading',
  STEP_8: 'Fix memory leaks in useEffect hooks',
  STEP_9: 'Monitor performance after each optimization',
  STEP_10: 'Verify 60 FPS target is met',
};

export default quizPerformanceMonitor;
