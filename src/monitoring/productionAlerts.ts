/**
 * Production Alerting System
 *
 * Comprehensive alerting for production monitoring:
 * - Critical error alerts (service outages, data corruption)
 * - Performance degradation warnings (slow APIs, timeouts)
 * - User engagement alerts (drop-offs, unusual patterns)
 * - System health alerts (resource limits, storage issues)
 * - Business alerts (subscription issues, revenue impact)
 * - Security alerts (suspicious activity, authentication failures)
 * - Custom quiz-specific alerts
 *
 * Supports multiple alert channels:
 * - Console logging
 * - Sentry integration
 * - Email notifications (future)
 * - Slack/webhook notifications (future)
 * - In-app notifications (critical only)
 */

import * as Sentry from '@sentry/react-native';
import { Alert as RNAlert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { productionMetricsCollector, type ErrorMetric, type PerformanceMetric } from './productionMetrics';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';
export type AlertCategory = 'performance' | 'error' | 'engagement' | 'system' | 'security' | 'business' | 'quiz';

export interface AlertRule {
  id: string;
  name: string;
  category: AlertCategory;
  severity: AlertSeverity;
  condition: (data: any) => boolean;
  message: (data: any) => string;
  enabled: boolean;
  throttlePeriod?: number; // Minimum time between alerts in milliseconds
  lastTriggered?: number;
  metadata?: Record<string, any>;
}

export interface Alert {
  id: string;
  ruleId: string;
  severity: AlertSeverity;
  category: AlertCategory;
  title: string;
  message: string;
  timestamp: number;
  data: Record<string, any>;
  acknowledged: boolean;
  resolved: boolean;
  resolvedAt?: number;
}

export interface AlertDeliveryConfig {
  console: boolean;
  sentry: boolean;
  email: boolean;
  slack: boolean;
  userNotification: boolean;
  webhookUrl?: string;
}

export interface AlertStats {
  total: number;
  bySeverity: Record<AlertSeverity, number>;
  byCategory: Record<AlertCategory, number>;
  active: number;
  acknowledged: number;
  resolved: number;
}

// ============================================================================
// ALERT CONFIGURATION
// ============================================================================

const ALERT_CONFIG = {
  // Storage keys
  STORAGE_KEYS: {
    ALERTS: 'prod_alerts_history',
    ALERT_RULES: 'prod_alert_rules',
    ALERT_STATS: 'prod_alert_stats',
  },

  // Alert retention
  ALERT_RETENTION_PERIOD: 90 * 24 * 60 * 60 * 1000, // 90 days

  // Maximum alerts to store
  MAX_ALERTS: 5000,

  // Default throttle periods
  THROTTLE_PERIODS: {
    CRITICAL: 5 * 60 * 1000, // 5 minutes
    ERROR: 15 * 60 * 1000, // 15 minutes
    WARNING: 30 * 60 * 1000, // 30 minutes
    INFO: 60 * 60 * 1000, // 1 hour
  },

  // Thresholds for alerting
  THRESHOLDS: {
    ERROR_RATE: {
      WARNING: 5, // 5%
      CRITICAL: 10, // 10%
    },
    API_RESPONSE_TIME: {
      WARNING: 3000, // 3 seconds
      CRITICAL: 10000, // 10 seconds
    },
    API_ERROR_RATE: {
      WARNING: 10, // 10%
      CRITICAL: 25, // 25%
    },
    MEMORY_USAGE: {
      WARNING: 0.7, // 70%
      CRITICAL: 0.9, // 90%
    },
    STORAGE_USAGE: {
      WARNING: 0.8, // 80%
      CRITICAL: 0.95, // 95%
    },
    QUIZ_COMPLETION_RATE: {
      WARNING: 50, // 50%
      CRITICAL: 30, // 30%
    },
  },
};

// ============================================================================
// DEFAULT ALERT RULES
// ============================================================================

const DEFAULT_ALERT_RULES: AlertRule[] = [
  // Performance Alerts
  {
    id: 'api_slow_response',
    name: 'Slow API Response Time',
    category: 'performance',
    severity: 'warning',
    condition: (data) => data.duration > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.WARNING,
    message: (data) => `API endpoint ${data.endpoint} took ${data.duration}ms to respond`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },
  {
    id: 'api_critical_response',
    name: 'Critical API Response Time',
    category: 'performance',
    severity: 'critical',
    condition: (data) => data.duration > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.CRITICAL,
    message: (data) => `API endpoint ${data.endpoint} took ${data.duration}ms to respond`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'quiz_generation_slow',
    name: 'Slow Quiz Generation',
    category: 'performance',
    severity: 'warning',
    condition: (data) => data.name === 'quiz_generation' && data.duration > 30000,
    message: (data) => `Quiz generation took ${data.duration}ms`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },

  // Error Alerts
  {
    id: 'high_error_rate',
    name: 'High Error Rate',
    category: 'error',
    severity: 'warning',
    condition: (data) => data.errorRate > ALERT_CONFIG.THRESHOLDS.ERROR_RATE.WARNING,
    message: (data) => `Error rate is ${data.errorRate}% over the last period`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },
  {
    id: 'critical_error_rate',
    name: 'Critical Error Rate',
    category: 'error',
    severity: 'critical',
    condition: (data) => data.errorRate > ALERT_CONFIG.THRESHOLDS.ERROR_RATE.CRITICAL,
    message: (data) => `Error rate is ${data.errorRate}% over the last period`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'api_failure',
    name: 'API Failure',
    category: 'error',
    severity: 'error',
    condition: (data) => !data.success,
    message: (data) => `API endpoint ${data.endpoint} failed with status ${data.statusCode}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.ERROR,
  },

  // System Alerts
  {
    id: 'high_memory_usage',
    name: 'High Memory Usage',
    category: 'system',
    severity: 'warning',
    condition: (data) => data.resourceType === 'memory' && data.value > ALERT_CONFIG.THRESHOLDS.MEMORY_USAGE.WARNING,
    message: (data) => `Memory usage is at ${data.value}${data.unit}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },
  {
    id: 'critical_memory_usage',
    name: 'Critical Memory Usage',
    category: 'system',
    severity: 'critical',
    condition: (data) => data.resourceType === 'memory' && data.value > ALERT_CONFIG.THRESHOLDS.MEMORY_USAGE.CRITICAL,
    message: (data) => `Memory usage is at ${data.value}${data.unit}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'high_storage_usage',
    name: 'High Storage Usage',
    category: 'system',
    severity: 'warning',
    condition: (data) => data.resourceType === 'storage' && data.value > ALERT_CONFIG.THRESHOLDS.STORAGE_USAGE.WARNING,
    message: (data) => `Storage usage is at ${data.value}${data.unit}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },
  {
    id: 'critical_storage_usage',
    name: 'Critical Storage Usage',
    category: 'system',
    severity: 'critical',
    condition: (data) => data.resourceType === 'storage' && data.value > ALERT_CONFIG.THRESHOLDS.STORAGE_USAGE.CRITICAL,
    message: (data) => `Storage usage is at ${data.value}${data.unit}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },

  // Quiz-specific Alerts
  {
    id: 'low_quiz_completion',
    name: 'Low Quiz Completion Rate',
    category: 'quiz',
    severity: 'warning',
    condition: (data) => data.completionRate < ALERT_CONFIG.THRESHOLDS.QUIZ_COMPLETION_RATE.WARNING,
    message: (data) => `Quiz completion rate is ${data.completionRate}%`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },
  {
    id: 'critical_quiz_completion',
    name: 'Critical Quiz Completion Rate',
    category: 'quiz',
    severity: 'critical',
    condition: (data) => data.completionRate < ALERT_CONFIG.THRESHOLDS.QUIZ_COMPLETION_RATE.CRITICAL,
    message: (data) => `Quiz completion rate is ${data.completionRate}%`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'quiz_abnormal_pattern',
    name: 'Abnormal Quiz Pattern Detected',
    category: 'quiz',
    severity: 'warning',
    condition: (data) => data.abnormalPattern === true,
    message: (data) => `Abnormal quiz pattern detected: ${data.patternType}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.WARNING,
  },

  // Security Alerts
  {
    id: 'auth_failure',
    name: 'Authentication Failure',
    category: 'security',
    severity: 'warning',
    condition: (data) => data.eventType === 'auth_failure',
    message: (data) => `Authentication failure for user ${data.userId || 'unknown'}`,
    enabled: true,
    throttlePeriod: 5 * 60 * 1000, // 5 minutes
  },
  {
    id: 'suspicious_activity',
    name: 'Suspicious Activity Detected',
    category: 'security',
    severity: 'critical',
    condition: (data) => data.suspicious === true,
    message: (data) => `Suspicious activity detected: ${data.activityType}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },

  // Business Alerts
  {
    id: 'subscription_issue',
    name: 'Subscription Issue',
    category: 'business',
    severity: 'error',
    condition: (data) => data.eventType === 'subscription_failure',
    message: (data) => `Subscription issue: ${data.reason}`,
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.ERROR,
  },
];

// ============================================================================
// ALERT MANAGER CLASS
// ============================================================================

class ProductionAlertManager {
  private rules: Map<string, AlertRule>;
  private alerts: Alert[] = [];
  private deliveryConfig: AlertDeliveryConfig;

  constructor() {
    this.rules = new Map();
    this.deliveryConfig = {
      console: true,
      sentry: true,
      email: false,
      slack: false,
      userNotification: false,
    };
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.loadRules();
    await this.loadAlerts();
    this.startCleanupInterval();
  }

  // ============================================================================
  // ALERT RULE MANAGEMENT
  // ============================================================================

  /**
   * Load alert rules from storage
   */
  private async loadRules(): Promise<void> {
    try {
      const storedRules = await AsyncStorage.getItem(ALERT_CONFIG.STORAGE_KEYS.ALERT_RULES);

      if (storedRules) {
        const rules = JSON.parse(storedRules);
        rules.forEach((rule: AlertRule) => {
          this.rules.set(rule.id, rule);
        });
      } else {
        // Load default rules
        DEFAULT_ALERT_RULES.forEach((rule) => {
          this.rules.set(rule.id, rule);
        });
        await this.saveRules();
      }

    } catch (error) {
      console.error('[Alerts] Failed to load rules:', error);
      // Load default rules on error
      DEFAULT_ALERT_RULES.forEach((rule) => {
        this.rules.set(rule.id, rule);
      });
    }
  }

  /**
   * Save alert rules to storage
   */
  private async saveRules(): Promise<void> {
    try {
      const rules = Array.from(this.rules.values());
      await AsyncStorage.setItem(ALERT_CONFIG.STORAGE_KEYS.ALERT_RULES, JSON.stringify(rules));
    } catch (error) {
      console.error('[Alerts] Failed to save rules:', error);
    }
  }

  /**
   * Add a new alert rule
   */
  async addRule(rule: AlertRule): Promise<void> {
    this.rules.set(rule.id, rule);
    await this.saveRules();
  }

  /**
   * Update an existing alert rule
   */
  async updateRule(ruleId: string, updates: Partial<AlertRule>): Promise<void> {
    const existingRule = this.rules.get(ruleId);
    if (existingRule) {
      const updatedRule = { ...existingRule, ...updates };
      this.rules.set(ruleId, updatedRule);
      await this.saveRules();
    }
  }

  /**
   * Enable or disable an alert rule
   */
  async toggleRule(ruleId: string, enabled: boolean): Promise<void> {
    await this.updateRule(ruleId, { enabled });
  }

  /**
   * Remove an alert rule
   */
  async removeRule(ruleId: string): Promise<void> {
    this.rules.delete(ruleId);
    await this.saveRules();
  }

  /**
   * Get all alert rules
   */
  getRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Get a specific alert rule
   */
  getRule(ruleId: string): AlertRule | undefined {
    return this.rules.get(ruleId);
  }

  // ============================================================================
  // ALERT MANAGEMENT
  // ============================================================================

  /**
   * Load alerts from storage
   */
  private async loadAlerts(): Promise<void> {
    try {
      const storedAlerts = await AsyncStorage.getItem(ALERT_CONFIG.STORAGE_KEYS.ALERTS);

      if (storedAlerts) {
        this.alerts = JSON.parse(storedAlerts);
      }

    } catch (error) {
      console.error('[Alerts] Failed to load alerts:', error);
      this.alerts = [];
    }
  }

  /**
   * Save alerts to storage
   */
  private async saveAlerts(): Promise<void> {
    try {
      // Trim to max alerts
      if (this.alerts.length > ALERT_CONFIG.MAX_ALERTS) {
        this.alerts = this.alerts.slice(-ALERT_CONFIG.MAX_ALERTS);
      }

      await AsyncStorage.setItem(ALERT_CONFIG.STORAGE_KEYS.ALERTS, JSON.stringify(this.alerts));
    } catch (error) {
      console.error('[Alerts] Failed to save alerts:', error);
    }
  }

  /**
   * Trigger an alert based on rules
   */
  async triggerAlert(data: any): Promise<void> {
    try {
      for (const rule of this.rules.values()) {
        if (!rule.enabled) continue;

        // Check throttle period
        if (rule.lastTriggered && rule.throttlePeriod) {
          const timeSinceLastTrigger = Date.now() - rule.lastTriggered;
          if (timeSinceLastTrigger < rule.throttlePeriod) {
            continue;
          }
        }

        // Check condition
        if (rule.condition(data)) {
          await this.createAlert(rule, data);

          // Update last triggered time
          rule.lastTriggered = Date.now();
          await this.saveRules();
        }
      }
    } catch (error) {
      console.error('[Alerts] Failed to trigger alert:', error);
    }
  }

  /**
   * Create a new alert
   */
  private async createAlert(rule: AlertRule, data: any): Promise<void> {
    try {
      const alert: Alert = {
        id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ruleId: rule.id,
        severity: rule.severity,
        category: rule.category,
        title: rule.name,
        message: rule.message(data),
        timestamp: Date.now(),
        data,
        acknowledged: false,
        resolved: false,
      };

      this.alerts.push(alert);
      await this.saveAlerts();

      // Deliver alert
      await this.deliverAlert(alert);

    } catch (error) {
      console.error('[Alerts] Failed to create alert:', error);
    }
  }

  /**
   * Deliver alert through configured channels
   */
  private async deliverAlert(alert: Alert): Promise<void> {
    try {
      // Console
      if (this.deliveryConfig.console) {
        this.deliverToConsole(alert);
      }

      // Sentry
      if (this.deliveryConfig.sentry) {
        await this.deliverToSentry(alert);
      }

      // User notification (for critical alerts only)
      if (this.deliveryConfig.userNotification && alert.severity === 'critical') {
        await this.deliverToUser(alert);
      }

      // Email (future)
      // Slack (future)
      // Webhook (future)

    } catch (error) {
      console.error('[Alerts] Failed to deliver alert:', error);
    }
  }

  /**
   * Deliver alert to console
   */
  private deliverToConsole(alert: Alert): void {
    const logMethod = alert.severity === 'critical' || alert.severity === 'error' ? 'error' :
                      alert.severity === 'warning' ? 'warn' : 'log';

    console[logMethod](`[ALERT][${alert.severity.toUpperCase()}] ${alert.title}`);
    console[logMethod](`  Message: ${alert.message}`);
    console[logMethod](`  Category: ${alert.category}`);
    console[logMethod](`  Timestamp: ${new Date(alert.timestamp).toISOString()}`);
    console[logMethod](`  Data:`, alert.data);
  }

  /**
   * Deliver alert to Sentry
   */
  private async deliverToSentry(alert: Alert): Promise<void> {
    try {
      const level = alert.severity === 'critical' ? 'fatal' :
                    alert.severity === 'error' ? 'error' :
                    alert.severity === 'warning' ? 'warning' : 'info';

      Sentry.captureMessage(alert.message, level, {
        tags: {
          alert_id: alert.id,
          alert_category: alert.category,
          alert_severity: alert.severity,
          alert_rule: alert.ruleId,
        },
        extra: {
          alert_title: alert.title,
          alert_data: alert.data,
        },
      });

    } catch (error) {
      console.error('[Alerts] Failed to deliver to Sentry:', error);
    }
  }

  /**
   * Deliver alert to user (in-app notification)
   */
  private async deliverToUser(alert: Alert): Promise<void> {
    try {
      RNAlert.alert(
        alert.title,
        alert.message,
        [
          { text: 'OK', onPress: () => this.acknowledgeAlert(alert.id) }
        ]
      );
    } catch (error) {
      console.error('[Alerts] Failed to deliver to user:', error);
    }
  }

  /**
   * Acknowledge an alert
   */
  async acknowledgeAlert(alertId: string): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.acknowledged) {
      alert.acknowledged = true;
      await this.saveAlerts();
    }
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = Date.now();
      await this.saveAlerts();
    }
  }

  /**
   * Get all alerts
   */
  getAlerts(filters?: {
    severity?: AlertSeverity;
    category?: AlertCategory;
    acknowledged?: boolean;
    resolved?: boolean;
    limit?: number;
  }): Alert[] {
    let filteredAlerts = [...this.alerts];

    if (filters) {
      if (filters.severity) {
        filteredAlerts = filteredAlerts.filter(a => a.severity === filters.severity);
      }
      if (filters.category) {
        filteredAlerts = filteredAlerts.filter(a => a.category === filters.category);
      }
      if (filters.acknowledged !== undefined) {
        filteredAlerts = filteredAlerts.filter(a => a.acknowledged === filters.acknowledged);
      }
      if (filters.resolved !== undefined) {
        filteredAlerts = filteredAlerts.filter(a => a.resolved === filters.resolved);
      }
    }

    // Sort by timestamp descending
    filteredAlerts.sort((a, b) => b.timestamp - a.timestamp);

    // Apply limit
    if (filters?.limit) {
      filteredAlerts = filteredAlerts.slice(0, filters.limit);
    }

    return filteredAlerts;
  }

  /**
   * Get alert statistics
   */
  getAlertStats(): AlertStats {
    const bySeverity: Record<AlertSeverity, number> = {
      info: 0,
      warning: 0,
      error: 0,
      critical: 0,
    };

    const byCategory: Record<AlertCategory, number> = {
      performance: 0,
      error: 0,
      engagement: 0,
      system: 0,
      security: 0,
      business: 0,
      quiz: 0,
    };

    for (const alert of this.alerts) {
      bySeverity[alert.severity]++;
      byCategory[alert.category]++;
    }

    return {
      total: this.alerts.length,
      bySeverity,
      byCategory,
      active: this.alerts.filter(a => !a.resolved).length,
      acknowledged: this.alerts.filter(a => a.acknowledged && !a.resolved).length,
      resolved: this.alerts.filter(a => a.resolved).length,
    };
  }

  // ============================================================================
  // DELIVERY CONFIGURATION
  // ============================================================================

  /**
   * Update delivery configuration
   */
  async updateDeliveryConfig(config: Partial<AlertDeliveryConfig>): Promise<void> {
    this.deliveryConfig = { ...this.deliveryConfig, ...config };
  }

  /**
   * Get current delivery configuration
   */
  getDeliveryConfig(): AlertDeliveryConfig {
    return { ...this.deliveryConfig };
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    // Clean up old alerts every hour
    setInterval(() => {
      this.cleanupOldAlerts();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up old alerts based on retention period
   */
  private async cleanupOldAlerts(): Promise<void> {
    try {
      const cutoffTime = Date.now() - ALERT_CONFIG.ALERT_RETENTION_PERIOD;
      const originalCount = this.alerts.length;

      this.alerts = this.alerts.filter(alert => alert.timestamp > cutoffTime);

      if (this.alerts.length !== originalCount) {
        await this.saveAlerts();
        console.log(`[Alerts] Cleaned up ${originalCount - this.alerts.length} old alerts`);
      }

    } catch (error) {
      console.error('[Alerts] Failed to cleanup old alerts:', error);
    }
  }

  /**
   * Clear all alerts (useful for testing/debugging)
   */
  async clearAllAlerts(): Promise<void> {
    this.alerts = [];
    await this.saveAlerts();
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const productionAlertManager = new ProductionAlertManager();

// ============================================================================
// HEALTH CHECK SYSTEM
// ============================================================================

export interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: {
    apiConnectivity: { status: 'pass' | 'fail'; responseTime?: number; errorMessage?: string };
    resourceUsage: { status: 'pass' | 'fail'; memoryUsage?: number; storageUsage?: number };
    errorRate: { status: 'pass' | 'fail'; rate?: number; threshold?: number };
    quizGeneration: { status: 'pass' | 'fail'; successRate?: number; avgTime?: number };
  };
  timestamp: number;
}

/**
 * Perform comprehensive health check
 */
export async function performHealthCheck(): Promise<HealthCheckResult> {
  try {
    const checks = {
      apiConnectivity: await checkAPIConnectivity(),
      resourceUsage: await checkResourceUsage(),
      errorRate: await checkErrorRate(),
      quizGeneration: await checkQuizGeneration(),
    };

    // Determine overall status
    const allPass = Object.values(checks).every(check => check.status === 'pass');
    const someFail = Object.values(checks).some(check => check.status === 'fail');

    const status = allPass ? 'healthy' : someFail ? 'unhealthy' : 'degraded';

    const result: HealthCheckResult = {
      service: 'learnrithm-app',
      status,
      checks,
      timestamp: Date.now(),
    };

    // Record health check metric
    await productionMetricsCollector.recordHealthCheck({
      service: 'learnrithm-app',
      status,
      timestamp: Date.now(),
      metadata: checks,
    });

    return result;

  } catch (error) {
    console.error('[HealthCheck] Failed to perform health check:', error);

    return {
      service: 'learnrithm-app',
      status: 'unhealthy',
      checks: {
        apiConnectivity: { status: 'fail', errorMessage: String(error) },
        resourceUsage: { status: 'fail' },
        errorRate: { status: 'fail' },
        quizGeneration: { status: 'fail' },
      },
      timestamp: Date.now(),
    };
  }
}

async function checkAPIConnectivity(): Promise<{ status: 'pass' | 'fail'; responseTime?: number; errorMessage?: string }> {
  try {
    const startTime = Date.now();

    // Simple health check - try to fetch from API
    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/health`, {
      method: 'GET',
      timeout: 5000,
    });

    const responseTime = Date.now() - startTime;

    if (response.ok) {
      return { status: 'pass', responseTime };
    } else {
      return { status: 'fail', responseTime, errorMessage: `HTTP ${response.status}` };
    }

  } catch (error) {
    return { status: 'fail', errorMessage: String(error) };
  }
}

async function checkResourceUsage(): Promise<{ status: 'pass' | 'fail'; memoryUsage?: number; storageUsage?: number }> {
  try {
    // Get resource metrics
    const resourceMetrics = await productionMetricsCollector.getMetrics('resources', 10);

    // Check latest memory usage
    const latestMemory = resourceMetrics
      .filter(m => m.resourceType === 'memory')
      .slice(-1)[0];

    // Check latest storage usage
    const latestStorage = resourceMetrics
      .filter(m => m.resourceType === 'storage')
      .slice(-1)[0];

    const memoryStatus = !latestMemory || latestMemory.value < ALERT_CONFIG.THRESHOLDS.MEMORY_USAGE.WARNING ? 'pass' : 'fail';
    const storageStatus = !latestStorage || latestStorage.value < ALERT_CONFIG.THRESHOLDS.STORAGE_USAGE.WARNING ? 'pass' : 'fail';

    return {
      status: memoryStatus === 'pass' && storageStatus === 'pass' ? 'pass' : 'fail',
      memoryUsage: latestMemory?.value,
      storageUsage: latestStorage?.value,
    };

  } catch (error) {
    return { status: 'fail' };
  }
}

async function checkErrorRate(): Promise<{ status: 'pass' | 'fail'; rate?: number; threshold?: number }> {
  try {
    // Get recent error metrics
    const errorMetrics = await productionMetricsCollector.getMetrics('errors', 100);

    // Calculate error rate over the last hour
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    const recentErrors = errorMetrics.filter((e: any) => e.timestamp > oneHourAgo);

    // Get total operations from performance metrics
    const performanceMetrics = await productionMetricsCollector.getMetrics('performance', 100);
    const recentOperations = performanceMetrics.filter((p: any) => p.timestamp > oneHourAgo);

    const errorRate = recentOperations.length > 0
      ? (recentErrors.length / recentOperations.length) * 100
      : 0;

    const threshold = ALERT_CONFIG.THRESHOLDS.ERROR_RATE.WARNING;
    const status = errorRate < threshold ? 'pass' : 'fail';

    return { status, rate: Math.round(errorRate), threshold };

  } catch (error) {
    return { status: 'fail' };
  }
}

async function checkQuizGeneration(): Promise<{ status: 'pass' | 'fail'; successRate?: number; avgTime?: number }> {
  try {
    // Get recent quiz metrics
    const quizMetrics = await productionMetricsCollector.getMetrics('quiz', 50);

    // Filter quiz generation events
    const quizGenerationEvents = quizMetrics.filter((m: any) => m.eventType === 'quiz_start');

    if (quizGenerationEvents.length === 0) {
      return { status: 'pass' }; // No recent quiz activity, assume healthy
    }

    // Calculate success rate (quiz completion)
    const completedQuizzes = quizMetrics.filter((m: any) => m.eventType === 'quiz_complete');
    const successRate = (completedQuizzes.length / quizGenerationEvents.length) * 100;

    // Get average generation time
    const performanceMetrics = await productionMetricsCollector.getMetrics('performance', 50);
    const quizGenerationMetrics = performanceMetrics.filter((p: any) => p.name === 'quiz_generation');

    const avgTime = quizGenerationMetrics.length > 0
      ? quizGenerationMetrics.reduce((sum: number, m: any) => sum + m.duration, 0) / quizGenerationMetrics.length
      : 0;

    const status = successRate > ALERT_CONFIG.THRESHOLDS.QUIZ_COMPLETION_RATE.WARNING ? 'pass' : 'fail';

    return {
      status,
      successRate: Math.round(successRate),
      avgTime: Math.round(avgTime),
    };

  } catch (error) {
    return { status: 'fail' };
  }
}