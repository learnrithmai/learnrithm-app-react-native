/**
 * Performance Validation Tests
 *
 * Comprehensive tests for performance monitoring system
 */

import {
  PerformanceValidator,
  performanceValidator,
  useScreenLoadPerformance,
  useAnimationPerformance,
} from '../performanceValidation';
import { quizMetricsCollector } from '../quizMetrics';

// Mock React Native
jest.mock('react-native', () => ({
  Platform: {
    OS: 'web',
  },
  PerformanceObserver: jest.fn(),
  performance: {
    mark: jest.fn(),
    measure: jest.fn(),
    now: jest.fn(() => Date.now()),
  },
}));

// mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    getAllKeys: jest.fn(),
  },
}));

// Mock quiz metrics collector
jest.mock('../quizMetrics', () => ({
  quizMetricsCollector: {
    recordPerformanceMetric: jest.fn(),
    recordErrorMetric: jest.fn(),
  },
}));

describe('PerformanceValidator', () => {
  let validator: PerformanceValidator;

  beforeEach(() => {
    validator = PerformanceValidator.getInstance();
    validator.clearMetrics();
    jest.clearAllMocks();
  });

  afterEach(() => {
    validator.clearMetrics();
  });

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = PerformanceValidator.getInstance();
      const instance2 = PerformanceValidator.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should export the singleton instance', () => {
      expect(performanceValidator).toBeInstanceOf(PerformanceValidator);
    });
  });

  describe('Screen Load Monitoring', () => {
    it('should track screen load times', () => {
      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad({ componentCount: 25 });

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(1);
      expect(report.screenLoadTimes[0].screenName).toBe('QuizScreen');
      expect(report.screenLoadTimes[0].loadTime).toBeGreaterThan(0);
    });

    it('should record performance metrics for slow screen loads', async () => {
      validator.startScreenLoad('SlowScreen');

      // Simulate slow load
      await new Promise(resolve => setTimeout(resolve, 100));

      validator.endScreenLoad({ componentCount: 50 });

      expect(quizMetricsCollector.recordPerformanceMetric).toHaveBeenCalled();
    });

    it('should handle multiple screen loads', () => {
      const screens = ['QuizScreen', 'ResultsScreen', 'LeaderboardScreen'];

      screens.forEach(screen => {
        validator.startScreenLoad(screen);
        validator.endScreenLoad();
      });

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(3);
    });

    it('should track metadata with screen loads', () => {
      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad({
        componentCount: 30,
        networkRequests: 5,
      });

      const report = validator.generatePerformanceReport();
      const metrics = report.screenLoadTimes[0];

      expect(metrics.metadata?.componentCount).toBe(30);
      expect(metrics.metadata?.networkRequests).toBe(5);
    });
  });

  describe('Animation Performance Monitoring', () => {
    it('should track animation performance', () => {
      validator.monitorAnimation('Confetti', 'celebration', 1000, 2);

      const report = validator.generatePerformanceReport();
      expect(report.animationPerformance).toHaveLength(1);

      const animation = report.animationPerformance[0];
      expect(animation.componentName).toBe('Confetti');
      expect(animation.animationType).toBe('celebration');
      expect(animation.targetFPS).toBe(60);
    });

    it('should calculate FPS correctly', () => {
      validator.monitorAnimation('ProgressBar', 'progress', 2000, 10);

      const report = validator.generatePerformanceReport();
      const animation = report.animationPerformance[0];

      expect(animation.actualFPS).toBeGreaterThan(30);
      expect(animation.actualFPS).toBeLessThanOrEqual(60);
    });

    it('should record performance metrics for animations with excessive frame drops', () => {
      validator.monitorAnimation('ComplexAnimation', 'rotation', 1000, 15);

      expect(quizMetricsCollector.recordPerformanceMetric).toHaveBeenCalledWith(
        'animation_rotation',
        expect.any(Number),
        expect.objectContaining({
          frameDrops: 15,
        }),
        expect.any(Object)
      );
    });

    it('should handle multiple animations', () => {
      const animations = [
        ['Confetti', 'celebration'],
        ['ProgressBar', 'progress'],
        ['ShakeAnimation', 'error'],
      ];

      animations.forEach(([component, type]) => {
        validator.monitorAnimation(component, type, 500, 0);
      });

      const report = validator.generatePerformanceReport();
      expect(report.animationPerformance).toHaveLength(3);
    });
  });

  describe('Memory Usage Monitoring', () => {
    it('should capture memory snapshots', () => {
      validator.captureMemorySnapshot('QuizScreen', 'screen_load_start');

      const report = validator.generatePerformanceReport();
      expect(report.memoryUsage).toHaveLength(1);

      const snapshot = report.memoryUsage[0];
      expect(snapshot.screenName).toBe('QuizScreen');
      expect(snapshot.heapUsed).toBeGreaterThan(0);
    });

    it('should record error for critical memory usage', () => {
      // Mock high memory usage
      const validator = PerformanceValidator.getInstance();
      validator['getCurrentMemoryUsage'] = jest.fn(() => 200 * 1024 * 1024); // 200MB

      validator.captureMemorySnapshot('MemoryIntensiveScreen', 'render');

      expect(quizMetricsCollector.recordErrorMetric).toHaveBeenCalledWith(
        'MEMORY_CRITICAL',
        expect.any(String),
        'critical',
        expect.any(Object)
      );
    });

    it('should record performance metric for warning memory usage', () => {
      // Mock warning memory usage
      validator['getCurrentMemoryUsage'] = jest.fn(() => 120 * 1024 * 1024); // 120MB

      validator.captureMemorySnapshot('ModerateMemoryScreen', 'render');

      expect(quizMetricsCollector.recordPerformanceMetric).toHaveBeenCalledWith(
        'memory_warning',
        expect.any(Number),
        expect.any(Object),
        expect.any(Object)
      );
    });
  });

  describe('API Performance Monitoring', () => {
    it('should track API performance', () => {
      validator.monitorAPIPerformance(
        '/api/v2/quiz/generate',
        'POST',
        1500,
        true,
        200,
        1024,
        2048
      );

      const report = validator.generatePerformanceReport();
      expect(report.apiPerformance).toHaveLength(1);

      const api = report.apiPerformance[0];
      expect(api.endpoint).toBe('/api/v2/quiz/generate');
      expect(api.method).toBe('POST');
      expect(api.duration).toBe(1500);
      expect(api.success).toBe(true);
    });

    it('should track failed API calls', () => {
      validator.monitorAPIPerformance(
        '/api/v2/quiz/submit',
        'POST',
        5000,
        false,
        500
      );

      const report = validator.generatePerformanceReport();
      const api = report.apiPerformance[0];

      expect(api.success).toBe(false);
      expect(api.statusCode).toBe(500);
    });

    it('should track network usage from API calls', () => {
      validator.monitorAPIPerformance(
        '/api/v2/quiz/results',
        'GET',
        800,
        true,
        200,
        512,
        10240
      );

      const report = validator.generatePerformanceReport();
      expect(report.networkUsage).toHaveLength(1);

      const network = report.networkUsage[0];
      expect(network.operation).toBe('api_call');
      expect(network.bytesTransferred).toBe(512 + 10240);
    });
  });

  describe('Battery Impact Monitoring', () => {
    it('should track battery impact', () => {
      validator.monitorBatteryImpact('quiz_generation', 60000); // 1 minute

      const report = validator.generatePerformanceReport();
      expect(report.batteryImpact).toHaveLength(1);

      const battery = report.batteryImpact[0];
      expect(battery.operation).toBe('quiz_generation');
      expect(battery.duration).toBe(60000);
      expect(battery.estimatedDrain).toBeGreaterThan(0);
    });

    it('should estimate higher battery drain for intensive operations', () => {
      validator.monitorBatteryImpact('video_playback', 120000); // 2 minutes
      validator.monitorBatteryImpact('api_call', 120000); // 2 minutes

      const report = validator.generatePerformanceReport();
      const videoBattery = report.batteryImpact[0];
      const apiBattery = report.batteryImpact[1];

      expect(videoBattery.estimatedDrain).toBeGreaterThan(apiBattery.estimatedDrain);
    });

    it('should record performance metric for high battery impact', () => {
      validator.monitorBatteryImpact('intensive_operation', 300000); // 5 minutes

      expect(quizMetricsCollector.recordPerformanceMetric).toHaveBeenCalledWith(
        'battery_high_impact',
        expect.any(Number),
        expect.objectContaining({
          operation: 'intensive_operation',
        }),
        expect.any(Object)
      );
    });
  });

  describe('Network Usage Monitoring', () => {
    it('should track network usage', () => {
      validator.monitorNetworkUsage('image_upload', 1024 * 1024, 5000); // 1MB

      const report = validator.generatePerformanceReport();
      expect(report.networkUsage).toHaveLength(1);

      const network = report.networkUsage[0];
      expect(network.operation).toBe('image_upload');
      expect(network.bytesTransferred).toBe(1024 * 1024);
      expect(network.duration).toBe(5000);
    });

    it('should record performance metric for large transfers', () => {
      validator.monitorNetworkUsage('video_download', 2 * 1024 * 1024, 10000); // 2MB

      expect(quizMetricsCollector.recordPerformanceMetric).toHaveBeenCalledWith(
        'network_large_transfer',
        expect.any(Number),
        expect.any(Object),
        expect.any(Object)
      );
    });

    it('should aggregate multiple network operations', () => {
      const operations = [
        ['api_call', 1024, 500],
        ['image_upload', 1024 * 512, 2000],
        ['video_stream', 1024 * 1024 * 5, 10000],
      ];

      operations.forEach(([operation, bytes, duration]) => {
        validator.monitorNetworkUsage(operation, bytes, duration);
      });

      const report = validator.generatePerformanceReport();
      expect(report.networkUsage).toHaveLength(3);

      const totalUsage = report.networkUsage.reduce(
        (sum, net) => sum + net.bytesTransferred,
        0
      );
      expect(totalUsage).toBeGreaterThan(0);
    });
  });

  describe('Performance Report Generation', () => {
    beforeEach(() => {
      // Populate with sample data
      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad({ componentCount: 25 });

      validator.monitorAnimation('Confetti', 'celebration', 1000, 2);
      validator.monitorAPIPerformance('/api/quiz', 'POST', 1500, true, 200);
      validator.monitorBatteryImpact('quiz_generation', 60000);
      validator.monitorNetworkUsage('data_sync', 1024 * 100, 2000);
    });

    it('should generate comprehensive performance report', () => {
      const report = validator.generatePerformanceReport();

      expect(report).toHaveProperty('generatedAt');
      expect(report).toHaveProperty('platform');
      expect(report).toHaveProperty('summary');
      expect(report).toHaveProperty('screenLoadTimes');
      expect(report).toHaveProperty('animationPerformance');
      expect(report).toHaveProperty('memoryUsage');
      expect(report).toHaveProperty('apiPerformance');
      expect(report).toHaveProperty('batteryImpact');
      expect(report).toHaveProperty('networkUsage');
      expect(report).toHaveProperty('recommendations');
    });

    it('should generate accurate summary', () => {
      const report = validator.generatePerformanceReport();
      const summary = report.summary;

      expect(summary.totalScreensLoaded).toBe(1);
      expect(summary.averageScreenLoadTime).toBeGreaterThan(0);
      expect(summary.totalAnimations).toBe(1);
      expect(summary.averageFPS).toBeGreaterThan(0);
      expect(summary.averageAPIResponseTime).toBe(1500);
      expect(summary.totalNetworkUsage).toBe(1024 * 100);
    });

    it('should generate optimization recommendations', () => {
      const report = validator.generatePerformanceReport();

      expect(Array.isArray(report.recommendations)).toBe(true);

      if (report.recommendations.length > 0) {
        const recommendation = report.recommendations[0];
        expect(recommendation).toHaveProperty('category');
        expect(recommendation).toHaveProperty('area');
        expect(recommendation).toHaveProperty('issue');
        expect(recommendation).toHaveProperty('impact');
        expect(recommendation).toHaveProperty('recommendation');
        expect(recommendation).toHaveProperty('priority');
      }
    });

    it('should format report with valid JSON structure', () => {
      const report = validator.generatePerformanceReport();
      const jsonString = JSON.stringify(report);
      const parsed = JSON.parse(jsonString);

      expect(parsed).toEqual(report);
    });
  });

  describe('Utility Methods', () => {
    it('should clear all metrics', () => {
      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad();

      validator.clearMetrics();

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(0);
      expect(report.animationPerformance).toHaveLength(0);
      expect(report.memoryUsage).toHaveLength(0);
    });

    it('should enable/disable validation', () => {
      validator.setValidationEnabled(false);

      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad();

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(0);

      validator.setValidationEnabled(true);
    });

    it('should export performance data as JSON', () => {
      validator.startScreenLoad('QuizScreen');
      validator.endScreenLoad();

      const exportedData = validator.exportPerformanceData();

      expect(typeof exportedData).toBe('string');
      const parsed = JSON.parse(exportedData);
      expect(parsed).toHaveProperty('generatedAt');
      expect(parsed).toHaveProperty('platform');
    });
  });

  describe('Performance Thresholds', () => {
    it('should use correct screen load thresholds', () => {
      const { PERFORMANCE_THRESHOLDS } = require('../performanceValidation');

      expect(PERFORMANCE_THRESHOLDS.SCREEN_LOAD.EXCELLENT).toBe(500);
      expect(PERFORMANCE_THRESHOLDS.SCREEN_LOAD.GOOD).toBe(1000);
      expect(PERFORMANCE_THRESHOLDS.SCREEN_LOAD.ACCEPTABLE).toBe(2000);
      expect(PERFORMANCE_THRESHOLDS.SCREEN_LOAD.POOR).toBe(3000);
    });

    it('should use correct animation thresholds', () => {
      const { PERFORMANCE_THRESHOLDS } = require('../performanceValidation');

      expect(PERFORMANCE_THRESHOLDS.ANIMATION.TARGET_FPS).toBe(60);
      expect(PERFORMANCE_THRESHOLDS.ANIMATION.MINIMUM_FPS).toBe(30);
      expect(PERFORMANCE_THRESHOLDS.ANIMATION.MAX_FRAME_DROPS).toBe(5);
    });

    it('should use correct memory thresholds', () => {
      const { PERFORMANCE_THRESHOLDS } = require('../performanceValidation');

      expect(PERFORMANCE_THRESHOLDS.MEMORY.WARNING_THRESHOLD).toBe(100 * 1024 * 1024);
      expect(PERFORMANCE_THRESHOLDS.MEMORY.CRITICAL_THRESHOLD).toBe(150 * 1024 * 1024);
    });
  });

  describe('Edge Cases', () => {
    it('should handle endScreenLoad without startScreenLoad', () => {
      validator.endScreenLoad({ componentCount: 10 });

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(0);
    });

    it('should handle monitoring when validation is disabled', () => {
      validator.setValidationEnabled(false);

      validator.startScreenLoad('QuizScreen');
      validator.monitorAnimation('Confetti', 'celebration', 1000, 0);
      validator.captureMemorySnapshot('QuizScreen', 'test');

      const report = validator.generatePerformanceReport();
      expect(report.screenLoadTimes).toHaveLength(0);
      expect(report.animationPerformance).toHaveLength(0);
      expect(report.memoryUsage).toHaveLength(0);

      validator.setValidationEnabled(true);
    });

    it('should handle empty metrics in report generation', () => {
      const report = validator.generatePerformanceReport();

      expect(report.summary.totalScreensLoaded).toBe(0);
      expect(report.summary.averageScreenLoadTime).toBe(0);
      expect(report.summary.slowestScreen).toBe('N/A');
    });
  });
});

describe('Performance Validation Integration', () => {
  describe('Screen Load Performance Flow', () => {
    it('should track complete quiz flow performance', () => {
      const validator = PerformanceValidator.getInstance();
      validator.clearMetrics();

      // Simulate complete quiz flow
      const screens = [
        'QuizIndex',
        'QuizTaking',
        'QuizResults',
        'Leaderboard',
      ];

      screens.forEach(screen => {
        validator.startScreenLoad(screen);
        // Simulate varying load times
        setTimeout(() => {
          validator.endScreenLoad({ componentCount: Math.floor(Math.random() * 50) + 10 });
        }, Math.random() * 100);
      });

      // Wait for all async operations
      return new Promise(resolve => {
        setTimeout(() => {
          const report = validator.generatePerformanceReport();
          expect(report.screenLoadTimes).toHaveLength(4);
          resolve(null);
        }, 200);
      });
    });
  });

  describe('Performance Benchmarks', () => {
    it('should identify performance bottlenecks', () => {
      const validator = PerformanceValidator.getInstance();
      validator.clearMetrics();

      // Add some performance data with bottlenecks
      validator.startScreenLoad('SlowScreen');
      setTimeout(() => {
        validator.endScreenLoad({ componentCount: 100 });
      }, 100);

      validator.startScreenLoad('FastScreen');
      validator.endScreenLoad({ componentCount: 10 });

      return new Promise(resolve => {
        setTimeout(() => {
          const report = validator.generatePerformanceReport();
          const slowScreen = report.screenLoadTimes.find(
            screen => screen.screenName === 'SlowScreen'
          );

          expect(slowScreen?.loadTime).toBeGreaterThan(report.screenLoadTimes[1].loadTime);
          resolve(null);
        }, 200);
      });
    });
  });
});
