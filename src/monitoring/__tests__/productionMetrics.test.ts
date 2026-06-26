/**
 * Tests for Production Metrics System
 */

import { productionMetricsCollector, getMetricsSummary } from '../productionMetrics';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}));

// Mock Sentry
jest.mock('@sentry/react-native', () => ({
  addBreadcrumb: jest.fn(),
  captureMessage: jest.fn(),
  captureException: jest.fn(),
}));

describe('ProductionMetricsCollector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await productionMetricsCollector.cleanup();
  });

  describe('Session Management', () => {
    it('should generate unique session IDs', async () => {
      const session1 = productionMetricsCollector.getSessionInfo();
      await productionMetricsCollector.startNewSession();
      const session2 = productionMetricsCollector.getSessionInfo();

      expect(session1.sessionId).not.toBe(session2.sessionId);
    });

    it('should track session duration correctly', async () => {
      const startTime = Date.now();
      const session = productionMetricsCollector.getSessionInfo();

      expect(session.startTime).toBeGreaterThanOrEqual(startTime);
      expect(session.duration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Performance Metrics', () => {
    it('should record performance metrics', async () => {
      const metric = {
        name: 'test_operation',
        duration: 1000,
        timestamp: Date.now(),
        category: 'operation' as const,
      };

      await productionMetricsCollector.recordPerformanceMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('performance', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].name).toBe('test_operation');
    });

    it('should measure operation duration', async () => {
      const operation = async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return 'result';
      };

      const result = await productionMetricsCollector.measureOperation(
        'test_operation',
        operation,
        'operation'
      );

      expect(result).toBe('result');

      const metrics = await productionMetricsCollector.getMetrics('performance', 10);
      const testMetric = metrics.find(m => m.name === 'test_operation');

      expect(testMetric).toBeDefined();
      expect(testMetric?.duration).toBeGreaterThanOrEqual(100);
    });

    it('should handle operation errors', async () => {
      const operation = async () => {
        throw new Error('Test error');
      };

      await expect(
        productionMetricsCollector.measureOperation('failing_operation', operation, 'operation')
      ).rejects.toThrow('Test error');

      const metrics = await productionMetricsCollector.getMetrics('performance', 10);
      const failedMetric = metrics.find(m => m.name === 'failing_operation');

      expect(failedMetric).toBeDefined();
      expect(failedMetric?.metadata?.success).toBe(false);
    });

    it('should check performance thresholds', async () => {
      const metric = {
        name: 'slow_operation',
        duration: 15000, // 15 seconds - above critical threshold
        timestamp: Date.now(),
        category: 'api' as const,
        thresholds: {
          warning: 3000,
          critical: 10000,
        },
      };

      await productionMetricsCollector.recordPerformanceMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('performance', 10);
      expect(metrics.length).toBeGreaterThan(0);
    });
  });

  describe('User Behavior Metrics', () => {
    it('should record user behavior events', async () => {
      const metric = {
        eventType: 'screen_view',
        timestamp: Date.now(),
        screen: 'TestScreen',
      };

      await productionMetricsCollector.recordUserBehavior(metric);

      const metrics = await productionMetricsCollector.getMetrics('behavior', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].eventType).toBe('screen_view');
    });

    it('should track screen views', async () => {
      await productionMetricsCollector.trackScreenView('TestScreen', 'TestScreenClass');

      const metrics = await productionMetricsCollector.getMetrics('behavior', 10);
      const screenViewMetric = metrics.find(m => m.eventType === 'screen_view');

      expect(screenViewMetric).toBeDefined();
      expect(screenViewMetric?.screen).toBe('TestScreen');
    });

    it('should track feature usage', async () => {
      await productionMetricsCollector.trackFeatureUsage('quiz_hints', {
        hintCount: 3,
      });

      const metrics = await productionMetricsCollector.getMetrics('behavior', 10);
      const featureMetric = metrics.find(m => m.eventType === 'feature_usage');

      expect(featureMetric).toBeDefined();
      expect(featureMetric?.metadata?.featureName).toBe('quiz_hints');
    });
  });

  describe('Error Metrics', () => {
    it('should record error metrics', async () => {
      const metric = {
        errorType: 'TestError',
        errorMessage: 'Test error message',
        timestamp: Date.now(),
        stackTrace: 'Error: Test error message\n    at test.ts:10',
        severity: 'high' as const,
        userImpact: 'significant' as const,
      };

      await productionMetricsCollector.recordError(metric);

      const metrics = await productionMetricsCollector.getMetrics('errors', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].errorType).toBe('TestError');
    });

    it('should record different error severity levels', async () => {
      const severities: Array<'low' | 'medium' | 'high' | 'critical'> = ['low', 'medium', 'high', 'critical'];

      for (const severity of severities) {
        await productionMetricsCollector.recordError({
          errorType: 'TestError',
          errorMessage: `Test error with ${severity} severity`,
          timestamp: Date.now(),
          severity,
          userImpact: 'minor' as const,
        });
      }

      const metrics = await productionMetricsCollector.getMetrics('errors', 10);
      expect(metrics.length).toBe(4);
    });
  });

  describe('API Metrics', () => {
    it('should record API call metrics', async () => {
      const metric = {
        endpoint: '/api/v2/quiz',
        method: 'POST',
        statusCode: 200,
        duration: 500,
        timestamp: Date.now(),
        success: true,
      };

      await productionMetricsCollector.recordAPIMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('api', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].endpoint).toBe('/api/v2/quiz');
    });

    it('should record failed API calls', async () => {
      const metric = {
        endpoint: '/api/v2/quiz',
        method: 'POST',
        statusCode: 500,
        duration: 1000,
        timestamp: Date.now(),
        success: false,
        errorMessage: 'Internal server error',
      };

      await productionMetricsCollector.recordAPIMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('api', 10);
      const failedMetric = metrics.find(m => !m.success);

      expect(failedMetric).toBeDefined();
      expect(failedMetric?.statusCode).toBe(500);
    });
  });

  describe('Quiz Metrics', () => {
    it('should record quiz start events', async () => {
      const metric = {
        eventType: 'quiz_start' as const,
        timestamp: Date.now(),
        quizId: 'quiz_123',
        quizType: 'topic' as const,
        metadata: {
          difficulty: 'medium',
          totalQuestions: 10,
        },
      };

      await productionMetricsCollector.recordQuizMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('quiz', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].eventType).toBe('quiz_start');
    });

    it('should record quiz completion events', async () => {
      const metric = {
        eventType: 'quiz_complete' as const,
        timestamp: Date.now(),
        quizId: 'quiz_123',
        quizType: 'topic' as const,
        metadata: {
          score: 80,
          duration: 300000,
          totalQuestions: 10,
          correctAnswers: 8,
        },
      };

      await productionMetricsCollector.recordQuizMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('quiz', 10);
      const completionMetric = metrics.find(m => m.eventType === 'quiz_complete');

      expect(completionMetric).toBeDefined();
      expect(completionMetric?.metadata?.score).toBe(80);
    });

    it('should record question answer events', async () => {
      const metric = {
        eventType: 'question_answer' as const,
        timestamp: Date.now(),
        quizId: 'quiz_123',
        quizType: 'topic' as const,
        metadata: {
          questionNumber: 1,
          isCorrect: true,
          timeSpent: 15000,
        },
      };

      await productionMetricsCollector.recordQuizMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('quiz', 10);
      const answerMetric = metrics.find(m => m.eventType === 'question_answer');

      expect(answerMetric).toBeDefined();
      expect(answerMetric?.metadata?.isCorrect).toBe(true);
    });
  });

  describe('Business Metrics', () => {
    it('should record subscription events', async () => {
      const metric = {
        eventType: 'subscription_start' as const,
        timestamp: Date.now(),
        value: 9.99,
        currency: 'USD',
        metadata: {
          planType: 'pro',
        },
      };

      await productionMetricsCollector.recordBusinessMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('business', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].eventType).toBe('subscription_start');
    });
  });

  describe('Resource Metrics', () => {
    it('should record memory usage', async () => {
      const metric = {
        resourceType: 'memory' as const,
        value: 75,
        unit: '%',
        timestamp: Date.now(),
      };

      await productionMetricsCollector.recordResourceMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('resources', 10);
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].resourceType).toBe('memory');
    });

    it('should record storage usage', async () => {
      const metric = {
        resourceType: 'storage' as const,
        value: 50,
        unit: '%',
        timestamp: Date.now(),
      };

      await productionMetricsCollector.recordResourceMetric(metric);

      const metrics = await productionMetricsCollector.getMetrics('resources', 10);
      const storageMetric = metrics.find(m => m.resourceType === 'storage');

      expect(storageMetric).toBeDefined();
      expect(storageMetric?.value).toBe(50);
    });
  });

  describe('Metrics Flushing', () => {
    it('should flush metrics to storage', async () => {
      await productionMetricsCollector.recordPerformanceMetric({
        name: 'test_metric',
        duration: 100,
        timestamp: Date.now(),
        category: 'operation',
      });

      await productionMetricsCollector.flushAllMetrics();

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should periodically flush metrics', async () => {
      const flushSpy = jest.spyOn(productionMetricsCollector, 'flushAllMetrics');

      // Wait for periodic flush (30 seconds)
      await new Promise(resolve => setTimeout(resolve, 35000));

      expect(flushSpy).toHaveBeenCalled();

      flushSpy.mockRestore();
    });
  });

  describe('Metrics Summary', () => {
    it('should generate metrics summary', async () => {
      // Add some test metrics
      await productionMetricsCollector.recordPerformanceMetric({
        name: 'test_operation',
        duration: 1000,
        timestamp: Date.now(),
        category: 'operation',
      });

      await productionMetricsCollector.recordError({
        errorType: 'TestError',
        errorMessage: 'Test error',
        timestamp: Date.now(),
        severity: 'medium',
        userImpact: 'minor',
      });

      const summary = await getMetricsSummary();

      expect(summary).toBeDefined();
      expect(summary.performance).toBeDefined();
      expect(summary.errors).toBeDefined();
    });

    it('should calculate performance statistics', async () => {
      const durations = [100, 200, 300, 400, 500];

      for (const duration of durations) {
        await productionMetricsCollector.recordPerformanceMetric({
          name: 'test_operation',
          duration,
          timestamp: Date.now(),
          category: 'operation',
        });
      }

      const summary = await getMetricsSummary();
      const perfSummary = summary.performance;

      expect(perfSummary.count).toBeGreaterThanOrEqual(5);
      expect(perfSummary.avgDuration).toBe(300);
      expect(perfSummary.minDuration).toBe(100);
      expect(perfSummary.maxDuration).toBe(500);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup resources', async () => {
      await productionMetricsCollector.cleanup();

      const session = productionMetricsCollector.getSessionInfo();
      expect(session).toBeDefined();
    });
  });
});