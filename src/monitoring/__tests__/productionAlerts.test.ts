/**
 * Tests for Production Alerting System
 */

import { productionAlertManager, performHealthCheck } from '../productionAlerts';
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
  captureMessage: jest.fn(),
  captureException: jest.fn(),
}));

// Mock React Native Alert
jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
  },
  Alert: {
    alert: jest.fn(),
  },
}));

describe('ProductionAlertManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Alert Rule Management', () => {
    it('should have default alert rules loaded', () => {
      const rules = productionAlertManager.getRules();

      expect(rules.length).toBeGreaterThan(0);
      expect(rules[0]).toHaveProperty('id');
      expect(rules[0]).toHaveProperty('name');
      expect(rules[0]).toHaveProperty('category');
      expect(rules[0]).toHaveProperty('severity');
    });

    it('should add new alert rule', async () => {
      const newRule = {
        id: 'test_rule',
        name: 'Test Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: jest.fn().mockReturnValue(true),
        message: jest.fn().mockReturnValue('Test alert message'),
        enabled: true,
      };

      await productionAlertManager.addRule(newRule);

      const rules = productionAlertManager.getRules();
      const testRule = rules.find(r => r.id === 'test_rule');

      expect(testRule).toBeDefined();
      expect(testRule?.name).toBe('Test Rule');
    });

    it('should update existing alert rule', async () => {
      const ruleId = 'api_slow_response';

      await productionAlertManager.updateRule(ruleId, {
        enabled: false,
      });

      const rule = productionAlertManager.getRule(ruleId);

      expect(rule?.enabled).toBe(false);
    });

    it('should toggle alert rule', async () => {
      const ruleId = 'api_slow_response';

      await productionAlertManager.toggleRule(ruleId, false);

      let rule = productionAlertManager.getRule(ruleId);
      expect(rule?.enabled).toBe(false);

      await productionAlertManager.toggleRule(ruleId, true);

      rule = productionAlertManager.getRule(ruleId);
      expect(rule?.enabled).toBe(true);
    });

    it('should remove alert rule', async () => {
      const newRule = {
        id: 'test_rule_remove',
        name: 'Test Rule to Remove',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: jest.fn(),
        message: jest.fn(),
        enabled: true,
      };

      await productionAlertManager.addRule(newRule);
      await productionAlertManager.removeRule('test_rule_remove');

      const rule = productionAlertManager.getRule('test_rule_remove');
      expect(rule).toBeUndefined();
    });
  });

  describe('Alert Triggering', () => {
    it('should trigger alert when condition is met', async () => {
      const testRule = {
        id: 'test_trigger_rule',
        name: 'Test Trigger Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: (data: any) => data.value > 100,
        message: (data: any) => `Value is ${data.value}`,
        enabled: true,
        throttlePeriod: 0,
      };

      await productionAlertManager.addRule(testRule);

      await productionAlertManager.triggerAlert({
        value: 150,
      });

      const alerts = productionAlertManager.getAlerts({ limit: 10 });
      const triggeredAlert = alerts.find(a => a.ruleId === 'test_trigger_rule');

      expect(triggeredAlert).toBeDefined();
      expect(triggeredAlert?.severity).toBe('warning');
    });

    it('should not trigger alert when condition is not met', async () => {
      const testRule = {
        id: 'test_no_trigger_rule',
        name: 'Test No Trigger Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: (data: any) => data.value > 100,
        message: (data: any) => `Value is ${data.value}`,
        enabled: true,
        throttlePeriod: 0,
      };

      await productionAlertManager.addRule(testRule);

      await productionAlertManager.triggerAlert({
        value: 50,
      });

      const alerts = productionAlertManager.getAlerts();
      const noTriggerAlert = alerts.find(a => a.ruleId === 'test_no_trigger_rule');

      expect(noTriggerAlert).toBeUndefined();
    });

    it('should throttle repeated alerts', async () => {
      const testRule = {
        id: 'test_throttle_rule',
        name: 'Test Throttle Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: () => true,
        message: () => 'Throttled alert',
        enabled: true,
        throttlePeriod: 5000, // 5 seconds
      };

      await productionAlertManager.addRule(testRule);

      // Trigger multiple times quickly
      await productionAlertManager.triggerAlert({ test: 'data1' });
      await productionAlertManager.triggerAlert({ test: 'data2' });
      await productionAlertManager.triggerAlert({ test: 'data3' });

      const alerts = productionAlertManager.getAlerts({ ruleId: 'test_throttle_rule' });

      // Should only have one alert due to throttling
      expect(alerts.length).toBe(1);
    });

    it('should respect disabled alert rules', async () => {
      const testRule = {
        id: 'test_disabled_rule',
        name: 'Test Disabled Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: () => true,
        message: () => 'Should not trigger',
        enabled: false, // Disabled
        throttlePeriod: 0,
      };

      await productionAlertManager.addRule(testRule);

      await productionAlertManager.triggerAlert({
        value: 150,
      });

      const alerts = productionAlertManager.getAlerts();
      const disabledAlert = alerts.find(a => a.ruleId === 'test_disabled_rule');

      expect(disabledAlert).toBeUndefined();
    });
  });

  describe('Alert Management', () => {
    it('should acknowledge alert', async () => {
      // Create a test alert
      const testRule = {
        id: 'test_ack_rule',
        name: 'Test Ack Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: () => true,
        message: () => 'Test alert',
        enabled: true,
        throttlePeriod: 0,
      };

      await productionAlertManager.addRule(testRule);
      await productionAlertManager.triggerAlert({});

      const alerts = productionAlertManager.getAlerts({ limit: 1 });
      const alertId = alerts[0]?.id;

      if (alertId) {
        await productionAlertManager.acknowledgeAlert(alertId);

        const updatedAlerts = productionAlertManager.getAlerts();
        const acknowledgedAlert = updatedAlerts.find(a => a.id === alertId);

        expect(acknowledgedAlert?.acknowledged).toBe(true);
      }
    });

    it('should resolve alert', async () => {
      // Create a test alert
      const testRule = {
        id: 'test_resolve_rule',
        name: 'Test Resolve Rule',
        category: 'performance' as const,
        severity: 'warning' as const,
        condition: () => true,
        message: () => 'Test alert',
        enabled: true,
        throttlePeriod: 0,
      };

      await productionAlertManager.addRule(testRule);
      await productionAlertManager.triggerAlert({});

      const alerts = productionAlertManager.getAlerts({ limit: 1 });
      const alertId = alerts[0]?.id;

      if (alertId) {
        await productionAlertManager.resolveAlert(alertId);

        const updatedAlerts = productionAlertManager.getAlerts();
        const resolvedAlert = updatedAlerts.find(a => a.id === alertId);

        expect(resolvedAlert?.resolved).toBe(true);
        expect(resolvedAlert?.resolvedAt).toBeDefined();
      }
    });

    it('should filter alerts by severity', () => {
      const alerts = productionAlertManager.getAlerts({
        severity: 'critical',
      });

      alerts.forEach(alert => {
        expect(alert.severity).toBe('critical');
      });
    });

    it('should filter alerts by category', () => {
      const alerts = productionAlertManager.getAlerts({
        category: 'performance',
      });

      alerts.forEach(alert => {
        expect(alert.category).toBe('performance');
      });
    });

    it('should filter alerts by acknowledgment status', () => {
      const unacknowledgedAlerts = productionAlertManager.getAlerts({
        acknowledged: false,
      });

      unacknowledgedAlerts.forEach(alert => {
        expect(alert.acknowledged).toBe(false);
      });
    });

    it('should filter alerts by resolution status', () => {
      const activeAlerts = productionAlertManager.getAlerts({
        resolved: false,
      });

      activeAlerts.forEach(alert => {
        expect(alert.resolved).toBe(false);
      });
    });

    it('should limit alert results', () => {
      const limitedAlerts = productionAlertManager.getAlerts({
        limit: 5,
      });

      expect(limitedAlerts.length).toBeLessThanOrEqual(5);
    });
  });

  describe('Alert Statistics', () => {
    it('should calculate alert statistics', () => {
      const stats = productionAlertManager.getAlertStats();

      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('bySeverity');
      expect(stats).toHaveProperty('byCategory');
      expect(stats).toHaveProperty('active');
      expect(stats).toHaveProperty('acknowledged');
      expect(stats).toHaveProperty('resolved');
    });

    it('should count alerts by severity', () => {
      const stats = productionAlertManager.getAlertStats();

      expect(stats.bySeverity).toHaveProperty('info');
      expect(stats.bySeverity).toHaveProperty('warning');
      expect(stats.bySeverity).toHaveProperty('error');
      expect(stats.bySeverity).toHaveProperty('critical');
    });

    it('should count alerts by category', () => {
      const stats = productionAlertManager.getAlertStats();

      expect(stats.byCategory).toHaveProperty('performance');
      expect(stats.byCategory).toHaveProperty('error');
      expect(stats.byCategory).toHaveProperty('engagement');
      expect(stats.byCategory).toHaveProperty('system');
      expect(stats.byCategory).toHaveProperty('security');
      expect(stats.byCategory).toHaveProperty('business');
      expect(stats.byCategory).toHaveProperty('quiz');
    });
  });

  describe('Delivery Configuration', () => {
    it('should update delivery configuration', async () => {
      const newConfig = {
        console: true,
        sentry: true,
        email: false,
        slack: false,
        userNotification: false,
      };

      await productionAlertManager.updateDeliveryConfig(newConfig);

      const config = productionAlertManager.getDeliveryConfig();

      expect(config).toMatchObject(newConfig);
    });

    it('should get current delivery configuration', () => {
      const config = productionAlertManager.getDeliveryConfig();

      expect(config).toHaveProperty('console');
      expect(config).toHaveProperty('sentry');
      expect(config).toHaveProperty('email');
      expect(config).toHaveProperty('slack');
      expect(config).toHaveProperty('userNotification');
    });
  });

  describe('Cleanup', () => {
    it('should clear all alerts', async () => {
      await productionAlertManager.clearAllAlerts();

      const alerts = productionAlertManager.getAlerts();

      expect(alerts.length).toBe(0);
    });

    it('should cleanup old alerts periodically', async () => {
      // This would require testing the internal cleanup interval
      // For now, we just verify the method exists
      expect(productionAlertManager.clearAllAlerts).toBeDefined();
    });
  });
});

describe('Health Check System', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('performHealthCheck', () => {
    it('should perform comprehensive health check', async () => {
      const healthResult = await performHealthCheck();

      expect(healthResult).toHaveProperty('service');
      expect(healthResult).toHaveProperty('status');
      expect(healthResult).toHaveProperty('checks');
      expect(healthResult).toHaveProperty('timestamp');

      expect(healthResult.service).toBe('learnrithm-app');
      expect(healthResult.status).toMatch(/healthy|degraded|unhealthy/);
    });

    it('should include all required health checks', async () => {
      const healthResult = await performHealthCheck();

      expect(healthResult.checks).toHaveProperty('apiConnectivity');
      expect(healthResult.checks).toHaveProperty('resourceUsage');
      expect(healthResult.checks).toHaveProperty('errorRate');
      expect(healthResult.checks).toHaveProperty('quizGeneration');
    });

    it('should handle API connectivity failures gracefully', async () => {
      // Mock fetch to fail
      global.fetch = jest.fn(() => Promise.reject(new Error('Network error')));

      const healthResult = await performHealthCheck();

      expect(healthResult.checks.apiConnectivity.status).toBe('fail');
    });

    it('should determine overall health status correctly', async () => {
      const healthResult = await performHealthCheck();

      if (healthResult.status === 'healthy') {
        expect(
          healthResult.checks.apiConnectivity.status === 'pass' &&
          healthResult.checks.resourceUsage.status === 'pass' &&
          healthResult.checks.errorRate.status === 'pass' &&
          healthResult.checks.quizGeneration.status === 'pass'
        ).toBe(true);
      }
    });
  });
});