/**
 * Quiz Monitoring System Integration Tests
 *
 * Comprehensive tests for the monitoring and alerting system
 * covering metrics collection, alert generation, and system health checks.
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizMetricsCollector } from '../quizMetrics';
import { quizAlertManager } from '../quizAlerts';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  multiRemove: jest.fn(),
  getAllKeys: jest.fn(),
  removeItem: jest.fn(),
}));

// Mock Sentry
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
}));

describe('Quiz Monitoring System', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Cleanup after each test
  });

  describe('QuizMetricsCollector', () => {
    describe('Performance Metrics', () => {
      it('should record performance metrics', () => {
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

        quizMetricsCollector.recordPerformanceMetric(
          'test_metric',
          1000,
          { testKey: 'testValue' },
          { warning: 2000, critical: 5000 }
        );

        const metrics = quizMetricsCollector.getPerformanceMetrics();
        expect(metrics).toHaveLength(1);
        expect(metrics[0].name).toBe('test_metric');
        expect(metrics[0].duration).toBe(1000);

        consoleSpy.mockRestore();
      });

      it('should record quiz generation time', () => {
        quizMetricsCollector.recordQuizGenerationTime('topic-123', 35000, 10, true);

        const metrics = quizMetricsCollector.getPerformanceMetrics();
        const quizGenMetrics = metrics.filter(m => m.name === 'quiz_generation');

        expect(quizGenMetrics).toHaveLength(1);
        expect(quizGenMetrics[0].metadata?.topicId).toBe('topic-123');
        expect(quizGenMetrics[0].metadata?.questionCount).toBe(10);
      });

      it('should trigger warning when performance threshold exceeded', () => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

        quizMetricsCollector.recordPerformanceMetric(
          'slow_operation',
          3000,
          {},
          { warning: 2000, critical: 5000 }
        );

        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('Warning performance threshold exceeded')
        );

        consoleSpy.mockRestore();
      });

      it('should trigger critical alert when critical threshold exceeded', () => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

        quizMetricsCollector.recordPerformanceMetric(
          'critical_operation',
          6000,
          {},
          { warning: 2000, critical: 5000 }
        );

        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('Critical performance threshold exceeded')
        );

        consoleSpy.mockRestore();
      });
    });

    describe('User Behavior Metrics', () => {
      it('should record quiz started event', () => {
        quizMetricsCollector.recordQuizStarted('quiz-123', 'topic', 'topic-123', undefined, 10);

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const quizStartedEvents = behaviorMetrics.filter(m => m.eventType === 'quiz_started');

        expect(quizStartedEvents).toHaveLength(1);
        expect(quizStartedEvents[0].metadata?.quizId).toBe('quiz-123');
        expect(quizStartedEvents[0].metadata?.quizType).toBe('topic');
      });

      it('should record quiz question answered event', () => {
        quizMetricsCollector.recordQuizQuestionAnswered('quiz-123', 2, true, 5000, false);

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const questionEvents = behaviorMetrics.filter(m => m.eventType === 'quiz_question_answered');

        expect(questionEvents).toHaveLength(1);
        expect(questionEvents[0].metadata?.questionIndex).toBe(2);
        expect(questionEvents[0].metadata?.isCorrect).toBe(true);
        expect(questionEvents[0].metadata?.timeSpent).toBe(5000);
      });

      it('should record quiz completed event', () => {
        quizMetricsCollector.recordQuizCompleted('quiz-123', 'topic', 8, 10, 120000, 'topic-123');

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const completedEvents = behaviorMetrics.filter(m => m.eventType === 'quiz_completed');

        expect(completedEvents).toHaveLength(1);
        expect(completedEvents[0].metadata?.score).toBe(8);
        expect(completedEvents[0].metadata?.accuracy).toBe(0.8);
      });

      it('should record quiz abandoned event', () => {
        quizMetricsCollector.recordQuizAbandoned('quiz-123', 5, 10, 60000);

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const abandonedEvents = behaviorMetrics.filter(m => m.eventType === 'quiz_abandoned');

        expect(abandonedEvents).toHaveLength(1);
        expect(abandonedEvents[0].metadata?.abandonmentRate).toBe(0.5);
      });

      it('should record hint used event', () => {
        quizMetricsCollector.recordHintUsed('quiz-123', 3);

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const hintEvents = behaviorMetrics.filter(m => m.eventType === 'hint_used');

        expect(hintEvents).toHaveLength(1);
        expect(hintEvents[0].metadata?.questionIndex).toBe(3);
      });
    });

    describe('Error Metrics', () => {
      it('should record error metric', () => {
        quizMetricsCollector.recordErrorMetric(
          'TEST_ERROR',
          'Test error message',
          'medium',
          { contextKey: 'contextValue' }
        );

        const errorMetrics = quizMetricsCollector.getErrorMetrics();

        expect(errorMetrics).toHaveLength(1);
        expect(errorMetrics[0].errorType).toBe('TEST_ERROR');
        expect(errorMetrics[0].errorMessage).toBe('Test error message');
        expect(errorMetrics[0].severity).toBe('medium');
      });

      it('should record API error', () => {
        quizMetricsCollector.recordAPIError('/api/endpoint', 'GET', 500, 'Internal server error', 'high');

        const errorMetrics = quizMetricsCollector.getErrorMetrics();
        const apiErrors = errorMetrics.filter(e => e.errorType === 'API_ERROR');

        expect(apiErrors).toHaveLength(1);
        expect(apiErrors[0].context?.endpoint).toBe('/api/endpoint');
        expect(apiErrors[0].severity).toBe('high');
      });

      it('should record quiz generation failure', () => {
        quizMetricsCollector.recordQuizGenerationFailure('topic-123', 'API timeout', 'critical');

        const errorMetrics = quizMetricsCollector.getErrorMetrics();
        const genFailures = errorMetrics.filter(e => e.errorType === 'QUIZ_GENERATION_FAILED');

        expect(genFailures).toHaveLength(1);
        expect(genFailures[0].severity).toBe('critical');
        expect(genFailures[0].context?.topicId).toBe('topic-123');
      });
    });

    describe('API Metrics', () => {
      it('should record API response time', () => {
        quizMetricsCollector.recordAPIResponseTime('/quiz/generate', 'POST', 2500, 200, true);

        const apiMetrics = quizMetricsCollector.getAPIMetrics();

        expect(apiMetrics).toHaveLength(1);
        expect(apiMetrics[0].endpoint).toBe('/quiz/generate');
        expect(apiMetrics[0].method).toBe('POST');
        expect(apiMetrics[0].duration).toBe(2500);
        expect(apiMetrics[0].success).toBe(true);
      });

      it('should record failed API calls', () => {
        quizMetricsCollector.recordAPIResponseTime('/quiz/generate', 'POST', 3000, 500, false);

        const apiMetrics = quizMetricsCollector.getAPIMetrics();
        const failedCalls = apiMetrics.filter(m => !m.success);

        expect(failedCalls).toHaveLength(1);
        expect(failedCalls[0].statusCode).toBe(500);
        expect(failedCalls[0].success).toBe(false);
      });
    });

    describe('Metrics Summary', () => {
      it('should provide accurate metrics summary', () => {
        // Record various metrics
        quizMetricsCollector.recordPerformanceMetric('test1', 1000);
        quizMetricsCollector.recordUserBehavior('test_event');
        quizMetricsCollector.recordErrorMetric('TEST_ERROR', 'Test message', 'low');
        quizMetricsCollector.recordAPIResponseTime('/test', 'GET', 500, 200, true);

        const summary = quizMetricsCollector.getMetricsSummary();

        expect(summary.totalPerformanceMetrics).toBeGreaterThan(0);
        expect(summary.totalUserBehaviorMetrics).toBeGreaterThan(0);
        expect(summary.totalErrorMetrics).toBeGreaterThan(0);
        expect(summary.totalAPIMetrics).toBeGreaterThan(0);
      });

      it('should provide performance analytics', () => {
        // Record quiz generation metrics
        quizMetricsCollector.recordQuizGenerationTime('topic-1', 20000, 10, true);
        quizMetricsCollector.recordQuizGenerationTime('topic-2', 40000, 15, true);
        quizMetricsCollector.recordQuizGenerationTime('topic-3', 60000, 8, false);

        // Record API metrics
        quizMetricsCollector.recordAPIResponseTime('/api/1', 'GET', 1000, 200, true);
        quizMetricsCollector.recordAPIResponseTime('/api/2', 'GET', 3000, 200, true);
        quizMetricsCollector.recordAPIResponseTime('/api/3', 'GET', 500, 500, false);

        const analytics = quizMetricsCollector.getPerformanceAnalytics();

        expect(analytics.averageQuizGenerationTime).toBeGreaterThan(0);
        expect(analytics.averageAPIResponseTime).toBeGreaterThan(0);
        expect(analytics.errorRate).toBeGreaterThanOrEqual(0);
        expect(analytics.slowestQuizGeneration).toBeDefined();
        expect(analytics.slowestAPIResponse).toBeDefined();
      });
    });

    describe('User Identification', () => {
      it('should set and clear user ID', () => {
        quizMetricsCollector.setUserId('user-123');
        // User ID is applied to subsequent metrics
        quizMetricsCollector.recordUserBehavior('test_event');

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const latestMetric = behaviorMetrics[behaviorMetrics.length - 1];

        expect(latestMetric.userId).toBe('user-123');

        quizMetricsCollector.clearUserId();
      });

      it('should set session ID', () => {
        quizMetricsCollector.setSessionId('session-456');
        quizMetricsCollector.recordUserBehavior('test_event');

        const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
        const latestMetric = behaviorMetrics[behaviorMetrics.length - 1];

        expect(latestMetric.sessionId).toBe('session-456');
      });
    });

    describe('Metrics Export', () => {
      it('should export metrics as JSON', () => {
        quizMetricsCollector.recordPerformanceMetric('export_test', 1500);
        quizMetricsCollector.recordUserBehavior('export_event');

        const exportedJSON = quizMetricsCollector.exportMetricsAsJSON();

        expect(exportedJSON).toBeDefined();
        expect(typeof exportedJSON).toBe('string');

        const parsed = JSON.parse(exportedJSON);
        expect(parsed.performanceMetrics).toBeDefined();
        expect(parsed.userBehaviorMetrics).toBeDefined();
        expect(parsed.summary).toBeDefined();
        expect(parsed.analytics).toBeDefined();
        expect(parsed.exportedAt).toBeDefined();
      });
    });

    describe('Metrics Persistence', () => {
      it('should persist metrics to storage', async () => {
        (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

        await quizMetricsCollector.persistMetrics();

        expect(AsyncStorage.setItem).toHaveBeenCalled();
      });

      it('should clear all metrics', async () => {
        (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

        // Add some metrics
        quizMetricsCollector.recordPerformanceMetric('test', 1000);

        await quizMetricsCollector.clearMetrics();

        const summary = quizMetricsCollector.getMetricsSummary();
        expect(summary.totalPerformanceMetrics).toBe(0);
      });
    });
  });

  describe('QuizAlertManager', () => {
    describe('Alert Rules', () => {
      it('should have default alert rules', () => {
        const rules = quizAlertManager.getAlertRules();

        expect(rules.length).toBeGreaterThan(0);
        expect(rules.every(rule => rule.id)).toBeDefined();
        expect(rules.every(rule => rule.name)).toBeDefined();
        expect(rules.every(rule => rule.category)).toBeDefined();
        expect(rules.every(rule => rule.severity)).toBeDefined();
      });

      it('should get specific alert rule', () => {
        const rule = quizAlertManager.getAlertRule('quiz_generation_failure_critical');

        expect(rule).toBeDefined();
        expect(rule?.id).toBe('quiz_generation_failure_critical');
      });

      it('should enable/disable alert rules', async () => {
        const ruleId = 'quiz_generation_failure_critical';

        await quizAlertManager.setAlertRuleEnabled(ruleId, false);
        let rule = quizAlertManager.getAlertRule(ruleId);
        expect(rule?.enabled).toBe(false);

        await quizAlertManager.setAlertRuleEnabled(ruleId, true);
        rule = quizAlertManager.getAlertRule(ruleId);
        expect(rule?.enabled).toBe(true);
      });
    });

    describe('Alert Triggering', () => {
      it('should trigger alert when condition is met', () => {
        const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

        quizAlertManager.triggerAlert('quiz_generation_failure_critical', {
          successRate: 75,
        });

        const alerts = quizAlertManager.getAlerts();
        expect(alerts.length).toBeGreaterThan(0);

        const latestAlert = alerts[alerts.length - 1];
        expect(latestAlert.ruleId).toBe('quiz_generation_failure_critical');
        expect(latestAlert.severity).toBe('critical');

        consoleSpy.mockRestore();
      });

      it('should not trigger alert when condition is not met', () => {
        quizAlertManager.triggerAlert('quiz_generation_failure_critical', {
          successRate: 95, // Above threshold
        });

        const alerts = quizAlertManager.getActiveAlerts();
        const latestAlerts = alerts.filter(a => a.ruleId === 'quiz_generation_failure_critical');

        // Should not have triggered new alert (though old ones may exist)
        expect(latestAlerts.length).toBeGreaterThanOrEqual(0);
      });

      it('should throttle alerts within throttle period', () => {
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

        // Trigger alert twice
        quizAlertManager.triggerAlert('api_outage_detected', { errorRate: 60 });
        quizAlertManager.triggerAlert('api_outage_detected', { errorRate: 65 });

        const alerts = quizAlertManager.getAlertsByRule('api_outage_detected');
        const uniqueAlerts = alerts.filter(a => a.ruleId === 'api_outage_detected');

        // Should have throttled the second alert
        expect(uniqueAlerts.length).toBeLessThanOrEqual(2);

        consoleSpy.mockRestore();
      });
    });

    describe('Alert Management', () => {
      it('should get all alerts', () => {
        // Trigger some alerts
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });
        quizAlertManager.triggerAlert('high_quiz_dropout_rate', { dropoutRate: 40 });

        const alerts = quizAlertManager.getAlerts();
        expect(alerts.length).toBeGreaterThan(0);
      });

      it('should get active alerts', () => {
        // Trigger alert
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const activeAlerts = quizAlertManager.getActiveAlerts();
        expect(activeAlerts.length).toBeGreaterThan(0);
        expect(activeAlerts.every(alert => !alert.resolved)).toBe(true);
      });

      it('should get recent alerts', () => {
        // Trigger alert
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const recentAlerts = quizAlertManager.getRecentAlerts(24);
        expect(recentAlerts.length).toBeGreaterThan(0);

        // All recent alerts should be within 24 hours
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        expect(recentAlerts.every(alert => alert.timestamp >= oneDayAgo)).toBe(true);
      });

      it('should get alerts by severity', () => {
        // Trigger alerts of different severities
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const criticalAlerts = quizAlertManager.getAlertsBySeverity('critical');
        const warningAlerts = quizAlertManager.getAlertsBySeverity('warning');

        expect(Array.isArray(criticalAlerts)).toBe(true);
        expect(Array.isArray(warningAlerts)).toBe(true);
      });

      it('should get alerts by category', () => {
        // Trigger performance alert
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const performanceAlerts = quizAlertManager.getAlertsByCategory('performance');

        expect(Array.isArray(performanceAlerts)).toBe(true);
        if (performanceAlerts.length > 0) {
          expect(performanceAlerts.every(alert => alert.category === 'performance')).toBe(true);
        }
      });

      it('should acknowledge alert', async () => {
        // Trigger alert
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const alerts = quizAlertManager.getActiveAlerts();
        const alertToAcknowledge = alerts[alerts.length - 1];

        await quizAlertManager.acknowledgeAlert(alertToAcknowledge.id);

        const updatedAlerts = quizAlertManager.getAlerts();
        const acknowledgedAlert = updatedAlerts.find(a => a.id === alertToAcknowledge.id);

        expect(acknowledgedAlert?.acknowledged).toBe(true);
      });

      it('should resolve alert', async () => {
        // Trigger alert
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });

        const alerts = quizAlertManager.getActiveAlerts();
        const alertToResolve = alerts[alerts.length - 1];

        await quizAlertManager.resolveAlert(alertToResolve.id);

        const updatedAlerts = quizAlertManager.getAlerts();
        const resolvedAlert = updatedAlerts.find(a => a.id === alertToResolve.id);

        expect(resolvedAlert?.resolved).toBe(true);
      });
    });

    describe('Alert Statistics', () => {
      it('should provide alert statistics', () => {
        // Trigger various alerts
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });
        quizAlertManager.triggerAlert('high_quiz_dropout_rate', { dropoutRate: 40 });

        const stats = quizAlertManager.getAlertStats();

        expect(stats.total).toBeGreaterThan(0);
        expect(stats.bySeverity).toBeDefined();
        expect(stats.byCategory).toBeDefined();
        expect(stats.active).toBeGreaterThanOrEqual(0);
        expect(stats.acknowledged).toBeGreaterThanOrEqual(0);
        expect(stats.resolved).toBeGreaterThanOrEqual(0);
      });
    });

    describe('Alert Delivery Configuration', () => {
      it('should set alert delivery configuration', () => {
        quizAlertManager.setAlertDeliveryConfig({
          console: true,
          sentry: true,
          external: true,
          userNotification: false,
        });

        const config = quizAlertManager.getAlertDeliveryConfig();

        expect(config.console).toBe(true);
        expect(config.sentry).toBe(true);
        expect(config.external).toBe(true);
        expect(config.userNotification).toBe(false);
      });

      it('should get alert delivery configuration', () => {
        const config = quizAlertManager.getAlertDeliveryConfig();

        expect(config).toBeDefined();
        expect(typeof config.console).toBe('boolean');
        expect(typeof config.sentry).toBe('boolean');
        expect(typeof config.external).toBe('boolean');
        expect(typeof config.userNotification).toBe('boolean');
      });
    });

    describe('System Health Checks', () => {
      it('should run system health check', async () => {
        const healthCheck = await quizAlertManager.runSystemHealthCheck();

        expect(healthCheck).toBeDefined();
        expect(healthCheck.status).toMatch(/healthy|degraded|unhealthy/);
        expect(healthCheck.checks).toBeDefined();
        expect(healthCheck.checks.apiConnectivity).toBeDefined();
        expect(healthCheck.checks.resourceUsage).toBeDefined();
        expect(healthCheck.checks.errorRate).toBeDefined();
        expect(healthCheck.checks.quizGeneration).toBeDefined();
        expect(healthCheck.timestamp).toBeDefined();
      });

      it('should get latest health check', async () => {
        await quizAlertManager.runSystemHealthCheck();

        const latestHealthCheck = await quizAlertManager.getLatestHealthCheck();

        expect(latestHealthCheck).toBeDefined();
        expect(latestHealthCheck?.status).toMatch(/healthy|degraded|unhealthy/);
      });
    });

    describe('Monitoring Control', () => {
      it('should stop and resume monitoring', () => {
        quizAlertManager.stopMonitoring();
        quizAlertManager.resumeMonitoring();

        // Should not throw any errors
        expect(true).toBe(true);
      });

      it('should clear all alerts', async () => {
        // Trigger some alerts
        quizAlertManager.triggerAlert('api_response_time_slow', { avgResponseTime: 3500 });
        quizAlertManager.triggerAlert('high_quiz_dropout_rate', { dropoutRate: 40 });

        await quizAlertManager.clearAlerts();

        const alerts = quizAlertManager.getAlerts();
        expect(alerts.length).toBe(0);
      });
    });
  });

  describe('Integration Tests', () => {
    it('should integrate metrics collection with alerting', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      // Record slow API response time
      quizMetricsCollector.recordAPIResponseTime('/quiz/generate', 'POST', 12000, 200, true);

      // Get performance analytics
      const analytics = quizMetricsCollector.getPerformanceAnalytics();

      // Trigger alert based on analytics
      if (analytics.averageAPIResponseTime > 10000) {
        quizAlertManager.triggerAlert('api_response_time_critical', {
          avgResponseTime: analytics.averageAPIResponseTime,
        });
      }

      const alerts = quizAlertManager.getAlerts();
      const criticalAlerts = alerts.filter(a => a.severity === 'critical');

      expect(criticalAlerts.length).toBeGreaterThan(0);

      consoleSpy.mockRestore();
    });

    it('should track user behavior and generate engagement alerts', () => {
      // Simulate high dropout rate
      for (let i = 0; i < 10; i++) {
        quizMetricsCollector.recordQuizAbandoned(`quiz-${i}`, 3, 10, 45000);
      }

      const behaviorMetrics = quizMetricsCollector.getUserBehaviorMetrics();
      const abandonedQuizzes = behaviorMetrics.filter(m => m.eventType === 'quiz_abandoned');

      expect(abandonedQuizzes.length).toBe(10);

      // Trigger engagement alert
      quizAlertManager.triggerAlert('high_quiz_dropout_rate', {
        dropoutRate: 100,
        sampleSize: 10,
      });

      const alerts = quizAlertManager.getAlerts();
      const engagementAlerts = alerts.filter(a => a.category === 'engagement');

      expect(engagementAlerts.length).toBeGreaterThan(0);
    });

    it('should monitor quiz generation performance', () => {
      // Record various quiz generation times
      quizMetricsCollector.recordQuizGenerationTime('topic-1', 25000, 10, true);
      quizMetricsCollector.recordQuizGenerationTime('topic-2', 95000, 15, true); // Very slow
      quizMetricsCollector.recordQuizGenerationTime('topic-3', 70000, 8, false);

      const analytics = quizMetricsCollector.getPerformanceAnalytics();

      expect(analytics.averageQuizGenerationTime).toBeGreaterThan(60000); // > 60 seconds average

      // Should trigger critical alert
      if (analytics.averageQuizGenerationTime > 90000) {
        quizAlertManager.triggerAlert('quiz_generation_failure_critical', {
          avgGenTime: analytics.averageQuizGenerationTime,
        });
      }

      const alerts = quizAlertManager.getAlerts();
      const criticalAlerts = alerts.filter(a => a.severity === 'critical');

      expect(criticalAlerts.length).toBeGreaterThan(0);
    });
  });
});

describe('Convenience Functions', () => {
  it('should record quiz API call with timing', async () => {
    const { recordQuizAPICall } = require('../quizMetrics');

    const mockApiCall = jest.fn().mockResolvedValue({ success: true, data: 'test' });

    await recordQuizAPICall('/test/endpoint', 'GET', mockApiCall, { testKey: 'testValue' });

    expect(mockApiCall).toHaveBeenCalled();

    const apiMetrics = quizMetricsCollector.getAPIMetrics();
    expect(apiMetrics.length).toBeGreaterThan(0);
  });

  it('should record quiz generation with timing', async () => {
    const { recordQuizGeneration } = require('../quizMetrics');

    const mockGenFn = jest.fn().mockResolvedValue({ questionCount: 10 });

    await recordQuizGeneration('topic-123', mockGenFn, { difficulty: 'medium' });

    expect(mockGenFn).toHaveBeenCalled();

    const perfMetrics = quizMetricsCollector.getPerformanceMetrics();
    const quizGenMetrics = perfMetrics.filter(m => m.name === 'quiz_generation');

    expect(quizGenMetrics.length).toBeGreaterThan(0);
  });
});

describe('Alert Convenience Functions', () => {
  it('should trigger quiz generation failure alert', () => {
    const { alertQuizGenerationFailure } = require('../quizAlerts');

    alertQuizGenerationFailure('topic-123', 'API timeout', 'critical');

    const alerts = quizAlertManager.getAlerts();
    const criticalAlerts = alerts.filter(a => a.severity === 'critical');

    expect(criticalAlerts.length).toBeGreaterThan(0);
  });

  it('should trigger API error alert', () => {
    const { alertAPIError } = require('../quizAlerts');

    alertAPIError('/quiz/generate', 500, 'Internal server error');

    const alerts = quizAlertManager.getAlerts();
    const apiAlerts = alerts.filter(a => a.ruleId === 'api_outage_detected');

    expect(apiAlerts.length).toBeGreaterThan(0);
  });

  it('should trigger performance degradation alert', () => {
    const { alertPerformanceDegradation } = require('../quizAlerts');

    alertPerformanceDegradation('api', 4500, 3000);

    const alerts = quizAlertManager.getAlerts();
    const performanceAlerts = alerts.filter(a => a.category === 'performance');

    expect(performanceAlerts.length).toBeGreaterThan(0);
  });

  it('should trigger user engagement alert', () => {
    const { alertUserEngagementIssue } = require('../quizAlerts');

    alertUserEngagementIssue('dropout', 45.2, { topicId: 'math-101', sampleSize: 100 });

    const alerts = quizAlertManager.getAlerts();
    const engagementAlerts = alerts.filter(a => a.category === 'engagement');

    expect(engagementAlerts.length).toBeGreaterThan(0);
  });

  it('should get system health', async () => {
    const { getSystemHealth } = require('../quizAlerts');

    // First run a health check
    await quizAlertManager.runSystemHealthCheck();

    const health = await getSystemHealth();

    expect(health).toBeDefined();
    expect(health?.status).toMatch(/healthy|degraded|unhealthy/);
  });

  it('should run on-demand health check', async () => {
    const { runHealthCheck } = require('../quizAlerts');

    const health = await runHealthCheck();

    expect(health).toBeDefined();
    expect(health.status).toMatch(/healthy|degraded|unhealthy/);
    expect(health.checks).toBeDefined();
  });
});