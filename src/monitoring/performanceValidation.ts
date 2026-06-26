/**
 * Performance Validation System for Quiz Features
 *
 * Comprehensive performance monitoring and validation for:
 * - Load times for all quiz screens
 * - Animation smoothness (60 FPS target)
 * - Memory usage during quiz flow
 * - API response times
 * - Battery impact estimation
 * - Network usage analysis
 */

import { Platform, PerformanceObserver, performance } from 'react-native';
import { quizMetricsCollector } from './quizMetrics';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface ScreenLoadMetrics {
  screenName: string;
  loadTime: number;
  renderTime: number;
  totalTime: number;
  timestamp: number;
  metadata?: {
    componentCount?: number;
    memoryUsage?: number;
    networkRequests?: number;
  };
}

export interface AnimationMetrics {
  componentName: string;
  animationType: string;
  targetFPS: number;
  actualFPS: number;
  frameDrops: number;
  duration: number;
  timestamp: number;
}

export interface MemorySnapshot {
  timestamp: number;
  heapUsed: number;
  heapTotal: number;
  heapLimit: number;
  nativeHeap: number;
  componentCount: number;
  screenName: string;
}

export interface APIPerformanceSnapshot {
  endpoint: string;
  method: string;
  duration: number;
  timestamp: number;
  success: boolean;
  statusCode?: number;
  requestSize?: number;
  responseSize?: number;
}

export interface BatteryImpactMetrics {
  timestamp: number;
  batteryLevel?: number;
  batteryState?: 'charging' | 'discharging' | 'full';
  estimatedDrain?: number;
  operation: string;
  duration: number;
}

export interface NetworkMetrics {
  timestamp: number;
  operation: string;
  bytesTransferred: number;
  duration: number;
  endpoint?: string;
  method?: string;
}

export interface PerformanceReport {
  generatedAt: string;
  platform: string;
  summary: {
    totalScreensLoaded: number;
    averageScreenLoadTime: number;
    slowestScreen: string;
    totalAnimations: number;
    averageFPS: number;
    frameDropRate: number;
    peakMemoryUsage: number;
    averageAPIResponseTime: number;
    totalNetworkUsage: number;
    estimatedBatteryImpact: string;
  };
  screenLoadTimes: ScreenLoadMetrics[];
  animationPerformance: AnimationMetrics[];
  memoryUsage: MemorySnapshot[];
  apiPerformance: APIPerformanceSnapshot[];
  batteryImpact: BatteryImpactMetrics[];
  networkUsage: NetworkMetrics[];
  recommendations: OptimizationRecommendation[];
}

export interface OptimizationRecommendation {
  category: 'critical' | 'warning' | 'info';
  area: string;
  issue: string;
  impact: string;
  recommendation: string;
  priority: number;
  estimatedImprovement?: string;
}

// ============================================================================
// PERFORMANCE THRESHOLDS
// ============================================================================

const PERFORMANCE_THRESHOLDS = {
  // Screen load times (milliseconds)
  SCREEN_LOAD: {
    EXCELLENT: 500,
    GOOD: 1000,
    ACCEPTABLE: 2000,
    POOR: 3000,
  },

  // Animation performance
  ANIMATION: {
    TARGET_FPS: 60,
    MINIMUM_FPS: 30,
    MAX_FRAME_DROPS: 5,
  },

  // Memory usage (bytes)
  MEMORY: {
    WARNING_THRESHOLD: 100 * 1024 * 1024, // 100MB
    CRITICAL_THRESHOLD: 150 * 1024 * 1024, // 150MB
  },

  // API response times (milliseconds)
  API_RESPONSE: {
    FAST: 500,
    NORMAL: 1500,
    SLOW: 3000,
    CRITICAL: 5000,
  },

  // Battery impact
  BATTERY: {
    LOW_IMPACT: 0.1, // % per minute
    MEDIUM_IMPACT: 0.3,
    HIGH_IMPACT: 0.5,
  },

  // Network usage (bytes)
  NETWORK: {
    SMALL_REQUEST: 10 * 1024, // 10KB
    MEDIUM_REQUEST: 100 * 1024, // 100KB
    LARGE_REQUEST: 1024 * 1024, // 1MB
  },
};

// ============================================================================
// PERFORMANCE VALIDATOR CLASS
// ============================================================================

export class PerformanceValidator {
  private static instance: PerformanceValidator;
  private screenLoadMetrics: ScreenLoadMetrics[] = [];
  private animationMetrics: AnimationMetrics[] = [];
  private memorySnapshots: MemorySnapshot[] = [];
  private apiSnapshots: APIPerformanceSnapshot[] = [];
  private batteryMetrics: BatteryImpactMetrics[] = [];
  private networkMetrics: NetworkMetrics[] = [];

  private validationEnabled: boolean = true;
  private currentScreen: string = '';
  private screenStartTime: number = 0;
  private performanceObserver: any = null;

  private constructor() {
    this.initializePerformanceMonitoring();
  }

  public static getInstance(): PerformanceValidator {
    if (!PerformanceValidator.instance) {
      PerformanceValidator.instance = new PerformanceValidator();
    }
    return PerformanceValidator.instance;
  }

  /**
   * Initialize performance monitoring
   */
  private initializePerformanceMonitoring(): void {
    if (typeof performance !== 'undefined' && PerformanceObserver) {
      try {
        this.performanceObserver = new PerformanceObserver((list: any) => {
          for (const entry of list.getEntries()) {
            this.processPerformanceEntry(entry);
          }
        });

        if (this.performanceObserver) {
          this.performanceObserver.observe({ entryTypes: ['measure', 'navigation'] });
        }
      } catch (error) {
        console.warn('[PerformanceValidator] PerformanceObserver not available:', error);
      }
    }
  }

  /**
   * Process performance entries
   */
  private processPerformanceEntry(entry: any): void {
    // Process performance entries based on type
    if (entry.entryType === 'measure') {
      // Process custom performance measures
      console.log('[PerformanceValidator] Measure:', entry.name, entry.duration);
    }
  }

  // ============================================================================
  // SCREEN LOAD TIME MONITORING
  // ============================================================================

  /**
   * Start monitoring screen load
   */
  public startScreenLoad(screenName: string): void {
    if (!this.validationEnabled) return;

    this.currentScreen = screenName;
    this.screenStartTime = Date.now();

    // Mark start for Performance API
    if (typeof performance !== 'undefined') {
      performance.mark(`${screenName}-start`);
    }

    // Capture initial memory snapshot
    this.captureMemorySnapshot(screenName, 'screen_load_start');
  }

  /**
   * End monitoring screen load
   */
  public endScreenLoad(metadata?: {
    componentCount?: number;
    networkRequests?: number;
  }): void {
    if (!this.validationEnabled || !this.currentScreen) return;

    const endTime = Date.now();
    const loadTime = endTime - this.screenStartTime;
    const renderTime = this.screenStartTime ? endTime - this.screenStartTime : 0;

    const metrics: ScreenLoadMetrics = {
      screenName: this.currentScreen,
      loadTime,
      renderTime,
      totalTime: loadTime,
      timestamp: endTime,
      metadata: {
        ...metadata,
        memoryUsage: this.getCurrentMemoryUsage(),
      },
    };

    this.screenLoadMetrics.push(metrics);

    // Record in quiz metrics collector
    quizMetricsCollector.recordPerformanceMetric(
      `screen_load_${this.currentScreen}`,
      loadTime,
      {
        renderTime,
        componentCount: metadata?.componentCount,
        networkRequests: metadata?.networkRequests,
      },
      {
        warning: PERFORMANCE_THRESHOLDS.SCREEN_LOAD.ACCEPTABLE,
        critical: PERFORMANCE_THRESHOLDS.SCREEN_LOAD.POOR,
      }
    );

    // Mark end for Performance API
    if (typeof performance !== 'undefined') {
      performance.mark(`${this.currentScreen}-end`);
      performance.measure(
        `${this.currentScreen}-load`,
        `${this.currentScreen}-start`,
        `${this.currentScreen}-end`
      );
    }

    this.currentScreen = '';
    this.screenStartTime = 0;
  }

  // ============================================================================
  // ANIMATION PERFORMANCE MONITORING
  // ============================================================================

  /**
   * Monitor animation performance
   */
  public monitorAnimation(
    componentName: string,
    animationType: string,
    duration: number,
    frameDrops: number = 0
  ): void {
    if (!this.validationEnabled) return;

    const targetFPS = PERFORMANCE_THRESHOLDS.ANIMATION.TARGET_FPS;
    const actualFPS = Math.max(
      targetFPS - Math.floor((frameDrops / duration) * 1000),
      PERFORMANCE_THRESHOLDS.ANIMATION.MINIMUM_FPS
    );

    const metrics: AnimationMetrics = {
      componentName,
      animationType,
      targetFPS,
      actualFPS,
      frameDrops,
      duration,
      timestamp: Date.now(),
    };

    this.animationMetrics.push(metrics);

    // Record performance metric if frame drops are excessive
    if (frameDrops > PERFORMANCE_THRESHOLDS.ANIMATION.MAX_FRAME_DROPS) {
      quizMetricsCollector.recordPerformanceMetric(
        `animation_${animationType}`,
        duration,
        {
          componentName,
          frameDrops,
          actualFPS,
        },
        {
          warning: duration * 1.2, // 20% slower than target
          critical: duration * 1.5, // 50% slower than target
        }
      );
    }
  }

  // ============================================================================
  // MEMORY USAGE MONITORING
  // ============================================================================

  /**
   * Capture memory snapshot
   */
  public captureMemorySnapshot(screenName: string, operation: string): void {
    if (!this.validationEnabled) return;

    const memoryUsage = this.getCurrentMemoryUsage();

    const snapshot: MemorySnapshot = {
      timestamp: Date.now(),
      heapUsed: memoryUsage,
      heapTotal: memoryUsage * 1.2, // Estimate
      heapLimit: PERFORMANCE_THRESHOLDS.MEMORY.CRITICAL_THRESHOLD,
      nativeHeap: memoryUsage * 0.8, // Estimate
      componentCount: this.estimateComponentCount(),
      screenName,
    };

    this.memorySnapshots.push(snapshot);

    // Check for memory warnings
    if (memoryUsage > PERFORMANCE_THRESHOLDS.MEMORY.CRITICAL_THRESHOLD) {
      quizMetricsCollector.recordErrorMetric(
        'MEMORY_CRITICAL',
        `Critical memory usage detected: ${this.formatBytes(memoryUsage)}`,
        'critical',
        {
          screenName,
          operation,
          memoryUsage,
        }
      );
    } else if (memoryUsage > PERFORMANCE_THRESHOLDS.MEMORY.WARNING_THRESHOLD) {
      quizMetricsCollector.recordPerformanceMetric(
        'memory_warning',
        memoryUsage,
        {
          screenName,
          operation,
        },
        {
          warning: PERFORMANCE_THRESHOLDS.MEMORY.WARNING_THRESHOLD,
          critical: PERFORMANCE_THRESHOLDS.MEMORY.CRITICAL_THRESHOLD,
        }
      );
    }
  }

  /**
   * Get current memory usage
   */
  private getCurrentMemoryUsage(): number {
    // Platform-specific memory detection
    if (Platform.OS === 'web' && typeof performance !== 'undefined') {
      const memory = (performance as any).memory;
      if (memory) {
        return memory.usedJSHeapSize || 0;
      }
    }

    // For native platforms, return estimated value
    // In production, this would use native modules
    return 50 * 1024 * 1024; // 50MB estimate
  }

  /**
   * Estimate component count
   */
  private estimateComponentCount(): number {
    // Rough estimate based on current screen complexity
    return 50; // Placeholder
  }

  // ============================================================================
  // API PERFORMANCE MONITORING
  // ============================================================================

  /**
   * Monitor API performance
   */
  public monitorAPIPerformance(
    endpoint: string,
    method: string,
    duration: number,
    success: boolean,
    statusCode?: number,
    requestSize?: number,
    responseSize?: number
  ): void {
    if (!this.validationEnabled) return;

    const snapshot: APIPerformanceSnapshot = {
      endpoint,
      method,
      duration,
      timestamp: Date.now(),
      success,
      statusCode,
      requestSize,
      responseSize,
    };

    this.apiSnapshots.push(snapshot);

    // Track network usage
    if (requestSize || responseSize) {
      this.monitorNetworkUsage(
        'api_call',
        (requestSize || 0) + (responseSize || 0),
        duration,
        endpoint,
        method
      );
    }
  }

  // ============================================================================
  // BATTERY IMPACT MONITORING
  // ============================================================================

  /**
   * Monitor battery impact
   */
  public monitorBatteryImpact(
    operation: string,
    duration: number
  ): void {
    if (!this.validationEnabled) return;

    const metrics: BatteryImpactMetrics = {
      timestamp: Date.now(),
      operation,
      duration,
      estimatedDrain: this.estimateBatteryDrain(operation, duration),
    };

    this.batteryMetrics.push(metrics);

    // Warn about high battery impact operations
    if (metrics.estimatedDrain > PERFORMANCE_THRESHOLDS.BATTERY.HIGH_IMPACT) {
      quizMetricsCollector.recordPerformanceMetric(
        'battery_high_impact',
        duration,
        {
          operation,
          estimatedDrain: metrics.estimatedDrain,
        },
        {
          warning: duration * 0.3, // 30% longer than expected
          critical: duration * 0.5, // 50% longer than expected
        }
      );
    }
  }

  /**
   * Estimate battery drain for operation
   */
  private estimateBatteryDrain(operation: string, duration: number): number {
    // Estimate battery drain based on operation type and duration
    const baseDrainRate = {
      screen_load: 0.1,
      animation: 0.15,
      api_call: 0.05,
      quiz_generation: 0.2,
      video_playback: 0.3,
      default: 0.1,
    };

    const drainRate = baseDrainRate[operation as keyof typeof baseDrainRate] || baseDrainRate.default;
    return (drainRate * duration) / 60000; // Convert to % per minute
  }

  // ============================================================================
  // NETWORK USAGE MONITORING
  // ============================================================================

  /**
   * Monitor network usage
   */
  public monitorNetworkUsage(
    operation: string,
    bytesTransferred: number,
    duration: number,
    endpoint?: string,
    method?: string
  ): void {
    if (!this.validationEnabled) return;

    const metrics: NetworkMetrics = {
      timestamp: Date.now(),
      operation,
      bytesTransferred,
      duration,
      endpoint,
      method,
    };

    this.networkMetrics.push(metrics);

    // Warn about large transfers
    if (bytesTransferred > PERFORMANCE_THRESHOLDS.NETWORK.LARGE_REQUEST) {
      quizMetricsCollector.recordPerformanceMetric(
        'network_large_transfer',
        duration,
        {
          operation,
          bytesTransferred,
          endpoint,
          method,
        },
        {
          warning: duration * 1.5,
          critical: duration * 2,
        }
      );
    }
  }

  // ============================================================================
  // PERFORMANCE REPORT GENERATION
  // ============================================================================

  /**
   * Generate comprehensive performance report
   */
  public generatePerformanceReport(): PerformanceReport {
    const summary = this.generateSummary();
    const recommendations = this.generateRecommendations();

    return {
      generatedAt: new Date().toISOString(),
      platform: Platform.OS,
      summary,
      screenLoadTimes: this.screenLoadMetrics,
      animationPerformance: this.animationMetrics,
      memoryUsage: this.memorySnapshots,
      apiPerformance: this.apiSnapshots,
      batteryImpact: this.batteryMetrics,
      networkUsage: this.networkMetrics,
      recommendations,
    };
  }

  /**
   * Generate performance summary
   */
  private generateSummary(): PerformanceReport['summary'] {
    const screenLoadTimes = this.screenLoadMetrics.map(m => m.loadTime);
    const averageScreenLoadTime = screenLoadTimes.length > 0
      ? screenLoadTimes.reduce((a, b) => a + b, 0) / screenLoadTimes.length
      : 0;

    const slowestScreen = this.screenLoadMetrics.length > 0
      ? this.screenLoadMetrics.reduce((slowest, current) =>
          current.loadTime > slowest.loadTime ? current : slowest
        ).screenName
      : 'N/A';

    const animationFPS = this.animationMetrics.map(m => m.actualFPS);
    const averageFPS = animationFPS.length > 0
      ? animationFPS.reduce((a, b) => a + b, 0) / animationFPS.length
      : 0;

    const totalFrameDrops = this.animationMetrics.reduce((sum, m) => sum + m.frameDrops, 0);
    const frameDropRate = animationFPS.length > 0
      ? (totalFrameDrops / animationFPS.length) * 100
      : 0;

    const memoryUsage = this.memorySnapshots.map(m => m.heapUsed);
    const peakMemoryUsage = memoryUsage.length > 0
      ? Math.max(...memoryUsage)
      : 0;

    const apiDurations = this.apiSnapshots.map(m => m.duration);
    const averageAPIResponseTime = apiDurations.length > 0
      ? apiDurations.reduce((a, b) => a + b, 0) / apiDurations.length
      : 0;

    const totalNetworkUsage = this.networkMetrics.reduce((sum, m) => sum + m.bytesTransferred, 0);

    const totalBatteryDrain = this.batteryMetrics.reduce((sum, m) => sum + (m.estimatedDrain || 0), 0);
    const estimatedBatteryImpact = totalBatteryDrain > 0.5 ? 'High' : totalBatteryDrain > 0.2 ? 'Medium' : 'Low';

    return {
      totalScreensLoaded: this.screenLoadMetrics.length,
      averageScreenLoadTime,
      slowestScreen,
      totalAnimations: this.animationMetrics.length,
      averageFPS,
      frameDropRate,
      peakMemoryUsage,
      averageAPIResponseTime,
      totalNetworkUsage,
      estimatedBatteryImpact,
    };
  }

  /**
   * Generate optimization recommendations
   */
  private generateRecommendations(): OptimizationRecommendation[] {
    const recommendations: OptimizationRecommendation[] = [];
    const summary = this.generateSummary();

    // Screen load time recommendations
    if (summary.averageScreenLoadTime > PERFORMANCE_THRESHOLDS.SCREEN_LOAD.ACCEPTABLE) {
      recommendations.push({
        category: 'warning',
        area: 'Screen Performance',
        issue: `Average screen load time is ${summary.averageScreenLoadTime}ms, exceeding acceptable threshold of ${PERFORMANCE_THRESHOLDS.SCREEN_LOAD.ACCEPTABLE}ms`,
        impact: 'Users may experience noticeable delays when navigating between screens',
        recommendation: 'Implement code splitting, lazy loading, and optimize component rendering',
        priority: 2,
        estimatedImprovement: '30-40% reduction in load times',
      });
    }

    // Animation performance recommendations
    if (summary.averageFPS < PERFORMANCE_THRESHOLDS.ANIMATION.TARGET_FPS * 0.9) {
      recommendations.push({
        category: 'critical',
        area: 'Animation Performance',
        issue: `Average FPS is ${summary.averageFPS}, below target of ${PERFORMANCE_THRESHOLDS.ANIMATION.TARGET_FPS}FPS`,
        impact: 'Animations may appear choppy, affecting user experience',
        recommendation: 'Optimize animations, use native driver, reduce concurrent animations',
        priority: 1,
        estimatedImprovement: '20-30% improvement in smoothness',
      });
    }

    // Memory usage recommendations
    if (summary.peakMemoryUsage > PERFORMANCE_THRESHOLDS.MEMORY.WARNING_THRESHOLD) {
      recommendations.push({
        category: 'warning',
        area: 'Memory Management',
        issue: `Peak memory usage is ${this.formatBytes(summary.peakMemoryUsage)}, exceeding warning threshold`,
        impact: 'App may experience performance degradation or crashes on memory-constrained devices',
        recommendation: 'Implement memory cleanup, optimize image caching, use memoization',
        priority: 2,
        estimatedImprovement: '40-50% reduction in memory usage',
      });
    }

    // API performance recommendations
    if (summary.averageAPIResponseTime > PERFORMANCE_THRESHOLDS.API_RESPONSE.SLOW) {
      recommendations.push({
        category: 'critical',
        area: 'API Performance',
        issue: `Average API response time is ${summary.averageAPIResponseTime}ms, exceeding slow threshold`,
        impact: 'Users may experience delays during quiz operations and data loading',
        recommendation: 'Implement caching, optimize API calls, use pagination, consider offline mode',
        priority: 1,
        estimatedImprovement: '50-60% reduction in response times',
      });
    }

    // Network usage recommendations
    if (summary.totalNetworkUsage > PERFORMANCE_THRESHOLDS.NETWORK.LARGE_REQUEST * 10) {
      recommendations.push({
        category: 'info',
        area: 'Network Optimization',
        issue: `Total network usage is ${this.formatBytes(summary.totalNetworkUsage)}`,
        impact: 'High data usage may affect users on limited data plans',
        recommendation: 'Implement data compression, optimize image sizes, use delta updates',
        priority: 3,
        estimatedImprovement: '30-40% reduction in data usage',
      });
    }

    return recommendations;
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Format bytes to human readable format
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  }

  /**
   * Clear all performance data
   */
  public clearMetrics(): void {
    this.screenLoadMetrics = [];
    this.animationMetrics = [];
    this.memorySnapshots = [];
    this.apiSnapshots = [];
    this.batteryMetrics = [];
    this.networkMetrics = [];
  }

  /**
   * Enable/disable performance validation
   */
  public setValidationEnabled(enabled: boolean): void {
    this.validationEnabled = enabled;
  }

  /**
   * Export performance data
   */
  public exportPerformanceData(): string {
    return JSON.stringify(this.generatePerformanceReport(), null, 2);
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const performanceValidator = PerformanceValidator.getInstance();

// ============================================================================
// CONVENIENCE HOOKS
// ============================================================================

/**
 * Hook to monitor screen load performance
 */
export function useScreenLoadPerformance(screenName: string) {
  const validator = PerformanceValidator.getInstance();

  React.useEffect(() => {
    validator.startScreenLoad(screenName);
    return () => {
      validator.endScreenLoad();
    };
  }, [screenName, validator]);
}

/**
 * Hook to monitor animation performance
 */
export function useAnimationPerformance(componentName: string, animationType: string) {
  const validator = PerformanceValidator.getInstance();

  const monitorAnimation = React.useCallback((duration: number, frameDrops: number = 0) => {
    validator.monitorAnimation(componentName, animationType, duration, frameDrops);
  }, [componentName, animationType, validator]);

  return monitorAnimation;
}

export default PerformanceValidator;
