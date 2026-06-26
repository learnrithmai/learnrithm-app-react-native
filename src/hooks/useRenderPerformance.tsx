/**
 * useRenderPerformance Hook
 *
 * Automatically tracks component render times for performance monitoring.
 * Helps identify slow-rendering components and performance bottlenecks.
 */

import { useEffect, useRef } from 'react';
import { performanceMonitoringService } from '../services/performanceMonitoring';

interface RenderPerformanceOptions {
  componentName?: string;
  enabled?: boolean;
  threshold?: number; // Warn if render takes longer than this (ms)
  onSlowRender?: (duration: number) => void;
}

/**
 * Hook to track component render performance
 */
export const useRenderPerformance = (options: RenderPerformanceOptions = {}): void => {
  const {
    componentName = 'Component',
    enabled = true,
    threshold = 16, // 60fps threshold
    onSlowRender,
  } = options;

  const renderStartTime = useRef<number>();
  const renderCount = useRef<number>(0);
  const isMounted = useRef<boolean>(false);

  // Track render start
  if (enabled && isMounted.current) {
    renderStartTime.current = Date.now();
  }

  useEffect(() => {
    isMounted.current = true;
    renderCount.current++;

    // Measure render time if we started tracking
    if (enabled && renderStartTime.current) {
      const renderEndTime = Date.now();
      const renderDuration = renderEndTime - renderStartTime.current;

      // Only track if this isn't the initial mount (first render is always slower)
      if (renderCount.current > 1) {
        // Track in performance monitoring service
        performanceMonitoringService.startPerformanceMetric(
          `${componentName}_render`,
          'render',
          {
            renderNumber: renderCount.current,
          }
        );

        const metric = performanceMonitoringService.endPerformanceMetric(
          `${componentName}_render_${renderEndTime}`,
          {
            renderNumber: renderCount.current,
            renderDuration,
          }
        );

        // Check if render was slow
        if (renderDuration > threshold) {
          console.warn(
            `[Render Performance] ${componentName} rendered slowly: ${renderDuration}ms`
          );

          // Call callback if provided
          if (onSlowRender) {
            onSlowRender(renderDuration);
          }
        }
      }

      renderStartTime.current = undefined;
    }

    // Cleanup
    return () => {
      isMounted.current = false;
    };
  });
};

/**
 * Hook to track component mount time
 */
export const useMountPerformance = (
  componentName: string,
  enabled: boolean = true
): void => {
  const mountStartTime = useRef<number>(Date.now());

  useEffect(() => {
    if (!enabled) return;

    const mountDuration = Date.now() - mountStartTime.current;

    performanceMonitoringService.startPerformanceMetric(
      `${componentName}_mount`,
      'render',
      { type: 'mount' }
    );

    performanceMonitoringService.endPerformanceMetric(
      `${componentName}_mount_${Date.now()}`,
      {
        type: 'mount',
        mountDuration,
      }
    );

    console.log(
      `[Mount Performance] ${componentName} mounted in ${mountDuration}ms`
    );
  }, [componentName, enabled]);
};

/**
 * Hook to track component update performance
 */
export const useUpdatePerformance = (
  componentName: string,
  dependencies: any[] = [],
  enabled: boolean = true
): void => {
  const updateCount = useRef<number>(0);
  const updateStartTime = useRef<number>();

  useEffect(() => {
    if (!enabled) return;

    updateCount.current++;
    updateStartTime.current = Date.now();

    return () => {
      if (updateStartTime.current) {
        const updateDuration = Date.now() - updateStartTime.current;

        performanceMonitoringService.startPerformanceMetric(
          `${componentName}_update`,
          'render',
          {
            updateNumber: updateCount.current,
            type: 'update',
          }
        );

        performanceMonitoringService.endPerformanceMetric(
          `${componentName}_update_${Date.now()}`,
          {
            updateNumber: updateCount.current,
            updateDuration,
            type: 'update',
          }
        );

        console.log(
          `[Update Performance] ${componentName} update #${updateCount.current} took ${updateDuration}ms`
        );
      }
    };
  }, dependencies);
};

/**
 * Higher-order component for automatic performance tracking
 */
export const withRenderPerformance = <P extends object>(
  WrappedComponent: React.ComponentType<P>,
  componentName?: string
): React.ComponentType<P> => {
  const displayName = componentName || WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const ComponentWithPerformance = (props: P) => {
    useRenderPerformance({
      componentName: displayName,
      enabled: true,
      threshold: 16,
    });

    return <WrappedComponent {...props} />;
  };

  ComponentWithPerformance.displayName = `WithRenderPerformance(${displayName})`;

  return ComponentWithPerformance;
};

export default useRenderPerformance;
