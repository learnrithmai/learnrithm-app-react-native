/**
 * Bundle Optimization Utilities
 *
 * This module provides utilities for optimizing bundle size through
 * dynamic imports, lazy loading, and code splitting.
 */

import { lazy, Suspense, ComponentType } from 'react';

/**
 * Lazy load quiz components with loading fallback
 * @param componentPath - Path to component module
 * @returns Lazy loaded component with suspense wrapper
 */
export function createLazyQuizComponent<T extends ComponentType<any>>(
  componentPath: string
): ComponentType<T> {
  return lazy(() => import(componentPath).then(module => ({ default: module.default })));
}

/**
 * Quiz component lazy loaders
 * These should be used instead of static imports for heavy components
 */
export const LazyQuizComponents = {
  // Heavy statistics components
  QuizStatisticsDashboard: lazy(() =>
    import('@/components/QuizStatisticsDashboard').then(m => ({ default: m.QuizStatisticsDashboard }))
  ),

  QuizAnalytics: lazy(() =>
    import('@/components/QuizAnalytics').then(m => ({ default: m.QuizAnalytics }))
  ),

  // Modal components
  QuizModal: lazy(() =>
    import('@/components/QuizModal').then(m => ({ default: m.QuizModal }))
  ),

  QuestionExplanationModal: lazy(() =>
    import('@/components/QuestionExplanationModal').then(m => ({ default: m.QuestionExplanationModal }))
  ),

  // Gamification components
  QuizGamificationPanel: lazy(() =>
    import('@/components/QuizGamificationPanel').then(m => ({ default: m.QuizGamificationPanel }))
  ),

  QuizLeaderboard: lazy(() =>
    import('@/components/QuizLeaderboard').then(m => ({ default: m.QuizLeaderboard }))
  ),

  // Result components
  QuizResultDisplay: lazy(() =>
    import('@/components/QuizResultDisplay').then(m => ({ default: m.QuizResultDisplay }))
  ),

  // Settings components
  QuizMultiLanguageExample: lazy(() =>
    import('@/components/QuizMultiLanguageExample').then(m => ({ default: m.QuizMultiLanguageExample }))
  ),
};

/**
 * Suspense wrapper for lazy components
 * Provides loading fallback while component loads
 */
export function withLazyLoading<P extends object>(
  Component: ComponentType<P>,
  fallback: React.ReactNode = null
): ComponentType<P> {
  return (props: P) => (
    <Suspense fallback={fallback}>
      <Component {...props} />
    </Suspense>
  );
}

/**
 * Quiz-specific loading states
 * Factory functions that return React Native loading components
 */
export const QuizLoadingStates = {
  createSpinner: () => {
    const ActivityIndicator = require('react-native').ActivityIndicator;
    const View = require('react-native').View;
    const StyleSheet = require('react-native').StyleSheet;

    return () => (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4A90E2" />
      </View>
    );
  },

  createSkeleton: () => {
    const View = require('react-native').View;
    const StyleSheet = require('react-native').StyleSheet;
    const Animated = require('react-native').Animated;

    return () => (
      <View>
        <Animated.View style={styles.skeletonLine} />
        <Animated.View style={styles.skeletonLineShort} />
      </View>
    );
  },

  createText: (message = 'Loading...') => {
    const Text = require('react-native').Text;
    const View = require('react-native').View;
    const StyleSheet = require('react-native').StyleSheet;

    return () => (
      <View style={styles.textContainer}>
        <Text style={styles.loadingText}>{message}</Text>
      </View>
    );
  },
};

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  skeletonLine: {
    height: 16,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    width: '75%',
    marginBottom: 8,
  },
  skeletonLineShort: {
    height: 16,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    width: '50%',
  },
  textContainer: {
    alignItems: 'center',
    padding: 16,
  },
  loadingText: {
    color: '#6B7280',
    textAlign: 'center',
  },
});

/**
 * Dynamic import helper for quiz-specific features
 * @param importFn - Import function
 * @param fallback - Optional fallback component
 */
export async function dynamicQuizImport<T>(
  importFn: () => Promise<T>,
  fallback?: React.ReactNode
): Promise<T> {
  try {
    const module = await importFn();
    return module;
  } catch (error) {
    console.error('Failed to dynamically import quiz module:', error);
    throw error;
  }
}

/**
 * Preload quiz components for better UX
 * Use this to preload components before they're needed
 */
export function preloadQuizComponent(componentPath: string): void {
  // Trigger the import but don't wait for it
  import(componentPath).catch(error => {
    console.warn(`Failed to preload ${componentPath}:`, error);
  });
}

/**
 * Preload strategy for quiz flow
 */
export const QuizPreloadStrategy = {
  // Preload when user enters quiz section
  onQuizEnter: () => {
    preloadQuizComponent('@/components/QuizTimer');
    preloadQuizComponent('@/components/QuizSoundControls');
  },

  // Preload when quiz starts
  onQuizStart: () => {
    preloadQuizComponent('@/components/QuizResultDisplay');
    preloadQuizComponent('@/components/QuestionExplanationModal');
  },

  // Preload when quiz completes
  onQuizComplete: () => {
    preloadQuizComponent('@/components/QuizStatisticsDashboard');
    preloadQuizComponent('@/components/QuizAnalytics');
  },
};

/**
 * Bundle size monitoring utilities
 */
export const BundleMonitor = {
  /**
   * Log component load time
   */
  logLoadTime: (componentName: string, startTime: number) => {
    const loadTime = performance.now() - startTime;
    console.log(`[Bundle Monitor] ${componentName} loaded in ${loadTime.toFixed(2)}ms`);

    // Send to analytics in production
    if (process.env.NODE_ENV === 'production') {
      // Analytics integration here
    }
  },

  /**
   * Measure and log bundle size
   */
  measureBundle: async () => {
    if (typeof window !== 'undefined' && 'performance' in window) {
      const memory = (performance as any).memory;
      if (memory) {
        console.log(`[Bundle Monitor] Memory usage:`, {
          used: `${(memory.usedJSHeapSize / 1048576).toFixed(2)} MB`,
          total: `${(memory.totalJSHeapSize / 1048576).toFixed(2)} MB`,
          limit: `${(memory.jsHeapSizeLimit / 1048576).toFixed(2)} MB`,
        });
      }
    }
  },
};

/**
 * Tree shaking helpers
 * These utilities help ensure unused code is eliminated
 */
export const TreeShakingHelpers = {
  /**
   * Mark module for tree shaking
   * Add this to modules that should be conditionally imported
   */
  treeshake: <T,>(fn: () => T): T => fn(),

  /**
   * Conditional import for side-effect free modules
   */
  conditionalImport: <T,>(condition: boolean, importFn: () => T): T | null => {
    if (condition) {
      return importFn();
    }
    return null;
  },
};

/**
 * Export lazy component wrapper
 */
export function LazyQuizWrapper({
  children,
  fallback
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback || <QuizLoadingStates.Spinner />}>
      {children}
    </Suspense>
  );
}