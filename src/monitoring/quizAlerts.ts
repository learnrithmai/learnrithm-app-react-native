/**
 * Quiz Alerts System
 *
 * Comprehensive alerting system for quiz-interleaved flow:
 * - Critical error alerts (quiz generation failures, API outages)
 * - Performance degradation warnings (slow response times, timeouts)
 * - User engagement notifications (drop-off alerts, completion patterns)
 * - System health checks (resource usage, storage limits)
 * - Threshold-based alerting with configurable rules
 * - Multi-channel alert delivery (console, Sentry, external services)
 */

import * as Sentry from '@sentry/react-native';
import { Platform, Alert as RNAlert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizMetricsCollector, type ErrorMetric, type PerformanceMetric } from './quizMetrics';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export type AlertSeverity = 'info' | 'warning' | 'error' | 'critical';
export type AlertCategory = 'performance' | 'error' | 'engagement' | 'system' | 'security';

export interface AlertRule {
  id: string;
  name: string;
  category: AlertCategory;
  severity: AlertSeverity;
  condition: (data: any) => boolean;
  message: string;
  enabled: boolean;
  throttlePeriod?: number; // Minimum time between alerts in milliseconds
  lastTriggered?: number;
}

export interface Alert {
  id: string;
  ruleId: string;
  severity: AlertSeverity;
  category: AlertCategory;
  message: string;
  timestamp: number;
  data: Record<string, any>;
  acknowledged: boolean;
  resolved: boolean;
}

export interface AlertDeliveryConfig {
  console: boolean;
  sentry: boolean;
  external: boolean;
  userNotification: boolean;
}

export interface SystemHealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: {
    apiConnectivity: { status: 'pass' | 'fail'; responseTime?: number };
    resourceUsage: { status: 'pass' | 'fail'; memoryUsage?: number; storageUsage?: number };
    errorRate: { status: 'pass' | 'fail'; rate?: number; threshold?: number };
    quizGeneration: { status: 'pass' | 'fail'; successRate?: number; avgTime?: number };
  };
  timestamp: number;
}

// ============================================================================
// ALERT CONFIGURATION
// ============================================================================

const ALERT_CONFIG = {
  // Storage keys
  STORAGE_KEYS: {
    ALERTS: 'quiz_alerts_history',
    ALERT_RULES: 'quiz_alert_rules',
    SYSTEM_HEALTH: 'quiz_system_health',
  },

  // Alert retention
  ALERT_RETENTION_PERIOD: 30 * 24 * 60 * 60 * 1000, // 30 days

  // Maximum alerts to store
  MAX_ALERTS: 1000,

  // Default throttle periods
  THROTTLE_PERIODS: {
    CRITICAL: 5 * 60 * 1000, // 5 minutes
    HIGH: 15 * 60 * 1000, // 15 minutes
    MEDIUM: 30 * 60 * 1000, // 30 minutes
    LOW: 60 * 60 * 1000, // 1 hour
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
    QUIZ_GENERATION_TIME: {
      WARNING: 45000, // 45 seconds
      CRITICAL: 90000, // 90 seconds
    },
    QUIZ_GENERATION_SUCCESS_RATE: {
      WARNING: 90, // 90%
      CRITICAL: 80, // 80%
    },
    USER_DROPOFF_RATE: {
      WARNING: 30, // 30%
      CRITICAL: 50, // 50%
    },
    RESOURCE_USAGE: {
      MEMORY_WARNING: 0.8, // 80%
      MEMORY_CRITICAL: 0.9, // 90%
      STORAGE_WARNING: 0.85, // 85%
      STORAGE_CRITICAL: 0.95, // 95%
    },
  },
};

// ============================================================================
// ALERT RULES DEFINITION
// ============================================================================

const DEFAULT_ALERT_RULES: AlertRule[] = [
  // Critical Error Alerts
  {
    id: 'quiz_generation_failure_critical',
    name: 'Quiz Generation Failure (Critical)',
    category: 'error',
    severity: 'critical',
    condition: (data: { successRate: number }) => data.successRate < ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_SUCCESS_RATE.CRITICAL,
    message: 'Critical: Quiz generation success rate has dropped below 80%',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'api_outage_detected',
    name: 'API Outage Detected',
    category: 'error',
    severity: 'critical',
    condition: (data: { errorRate: number }) => data.errorRate > 50,
    message: 'Critical: API error rate exceeds 50% - possible service outage',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },
  {
    id: 'quiz_data_corruption',
    name: 'Quiz Data Corruption Detected',
    category: 'error',
    severity: 'critical',
    condition: (data: { corruptionDetected: boolean }) => data.corruptionDetected,
    message: 'Critical: Quiz data corruption detected - immediate investigation required',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },

  // Performance Degradation Warnings
  {
    id: 'api_response_time_slow',
    name: 'API Response Time Degraded',
    category: 'performance',
    severity: 'warning',
    condition: (data: { avgResponseTime: number }) => data.avgResponseTime > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.WARNING,
    message: 'Warning: API response times are degraded (>3s average)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.HIGH,
  },
  {
    id: 'quiz_generation_slow',
    name: 'Quiz Generation Time Degraded',
    category: 'performance',
    severity: 'warning',
    condition: (data: { avgGenTime: number }) => data.avgGenTime > ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_TIME.WARNING,
    message: 'Warning: Quiz generation times are degraded (>45s average)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.HIGH,
  },
  {
    id: 'api_response_time_critical',
    name: 'API Response Time Critical',
    category: 'performance',
    severity: 'error',
    condition: (data: { avgResponseTime: number }) => data.avgResponseTime > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.CRITICAL,
    message: 'Error: API response times are critical (>10s average)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.CRITICAL,
  },

  // User Engagement Notifications
  {
    id: 'high_quiz_dropout_rate',
    name: 'High Quiz Dropout Rate',
    category: 'engagement',
    severity: 'warning',
    condition: (data: { dropoutRate: number }) => data.dropoutRate > ALERT_CONFIG.THRESHOLDS.USER_DROPOFF_RATE.WARNING,
    message: 'Warning: Quiz dropout rate is elevated (>30%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.MEDIUM,
  },
  {
    id: 'critical_quiz_dropout_rate',
    name: 'Critical Quiz Dropout Rate',
    category: 'engagement',
    severity: 'error',
    condition: (data: { dropoutRate: number }) => data.dropoutRate > ALERT_CONFIG.THRESHOLDS.USER_DROPOFF_RATE.CRITICAL,
    message: 'Error: Quiz dropout rate is critical (>50%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.HIGH,
  },
  {
    id: 'low_completion_rate_pattern',
    name: 'Low Completion Rate Pattern',
    category: 'engagement',
    severity: 'info',
    condition: (data: { completionRate: number; sampleSize: number }) =>
      data.completionRate < 60 && data.sampleSize > 10,
    message: 'Info: Low quiz completion rate pattern detected',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.LOW,
  },

  // System Health Checks
  {
    id: 'high_memory_usage',
    name: 'High Memory Usage',
    category: 'system',
    severity: 'warning',
    condition: (data: { memoryUsage: number }) => data.memoryUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.MEMORY_WARNING,
    message: 'Warning: Memory usage is elevated (>80%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.MEDIUM,
  },
  {
    id: 'critical_memory_usage',
    name: 'Critical Memory Usage',
    category: 'system',
    severity: 'error',
    condition: (data: { memoryUsage: number }) => data.memoryUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.MEMORY_CRITICAL,
    message: 'Error: Memory usage is critical (>90%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.HIGH,
  },
  {
    id: 'high_storage_usage',
    name: 'High Storage Usage',
    category: 'system',
    severity: 'warning',
    condition: (data: { storageUsage: number }) => data.storageUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.STORAGE_WARNING,
    message: 'Warning: Storage usage is elevated (>85%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.MEDIUM,
  },
  {
    id: 'critical_storage_usage',
    name: 'Critical Storage Usage',
    category: 'system',
    severity: 'error',
    condition: (data: { storageUsage: number }) => data.storageUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.STORAGE_CRITICAL,
    message: 'Error: Storage usage is critical (>95%)',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.HIGH,
  },

  // Security Alerts
  {
    id: 'unusual_api_error_pattern',
    name: 'Unusual API Error Pattern',
    category: 'security',
    severity: 'warning',
    condition: (data: { errorPattern: string; frequency: number }) =>
      data.errorPattern === 'authentication' && data.frequency > 5,
    message: 'Warning: Unusual authentication error pattern detected',
    enabled: true,
    throttlePeriod: ALERT_CONFIG.THROTTLE_PERIODS.MEDIUM,
  },
];

// ============================================================================
// ALERT MANAGER CLASS
// ============================================================================

export class QuizAlertManager {
  private static instance: QuizAlertManager;
  private alerts: Alert[] = [];
  private alertRules: AlertRule[] = [];
  private alertDeliveryConfig: AlertDeliveryConfig = {
    console: true,
    sentry: true,
    external: false,
    userNotification: false,
  };

  private healthCheckInterval?: NodeJS.Timeout;
  private metricsCheckInterval?: NodeJS.Timeout;

  private constructor() {
    this.initializeAlerts();
  }

  public static getInstance(): QuizAlertManager {
    if (!QuizAlertManager.instance) {
      QuizAlertManager.instance = new QuizAlertManager();
    }
    return QuizAlertManager.instance;
  }

  /**
   * Initialize alerts system
   */
  private async initializeAlerts(): Promise<void> {
    try {
      await this.loadPersistedAlerts();
      await this.loadPersistedRules();
      this.startHealthChecks();
      this.startMetricsMonitoring();
    } catch (error) {
      console.error('[QuizAlerts] Failed to initialize:', error);
    }
  }

  /**
   * Load persisted alerts from storage
   */
  private async loadPersistedAlerts(): Promise<void> {
    try {
      const alertsData = await AsyncStorage.getItem(ALERT_CONFIG.STORAGE_KEYS.ALERTS);
      if (alertsData) {
        this.alerts = JSON.parse(alertsData);
        // Clean old alerts
        this.cleanupOldAlerts();
      }
    } catch (error) {
      console.error('[QuizAlerts] Failed to load persisted alerts:', error);
    }
  }

  /**
   * Load persisted alert rules from storage
   */
  private async loadPersistedRules(): Promise<void> {
    try {
      const rulesData = await AsyncStorage.getItem(ALERT_CONFIG.STORAGE_KEYS.ALERT_RULES);
      if (rulesData) {
        this.alertRules = JSON.parse(rulesData);
      } else {
        // Use default rules if none persisted
        this.alertRules = DEFAULT_ALERT_RULES;
        await this.persistRules();
      }
    } catch (error) {
      console.error('[QuizAlerts] Failed to load persisted rules:', error);
      this.alertRules = DEFAULT_ALERT_RULES;
    }
  }

  /**
   * Clean up old alerts
   */
  private async cleanupOldAlerts(): Promise<void> {
    const now = Date.now();
    this.alerts = this.alerts.filter(
      alert => now - alert.timestamp < ALERT_CONFIG.ALERT_RETENTION_PERIOD
    );
    await this.persistAlerts();
  }

  /**
   * Start periodic health checks
   */
  private startHealthChecks(): void {
    // Run health checks every 5 minutes
    this.healthCheckInterval = setInterval(() => {
      this.runSystemHealthCheck();
    }, 5 * 60 * 1000);

    // Run initial health check
    this.runSystemHealthCheck();
  }

  /**
   * Start metrics monitoring
   */
  private startMetricsMonitoring(): void {
    // Check metrics every 2 minutes
    this.metricsCheckInterval = setInterval(() => {
      this.checkMetricsAndAlert();
    }, 2 * 60 * 1000);
  }

  /**
   * Run system health check
   */
  public async runSystemHealthCheck(): Promise<SystemHealthCheck> {
    const healthCheck: SystemHealthCheck = {
      status: 'healthy',
      checks: {
        apiConnectivity: { status: 'pass' },
        resourceUsage: { status: 'pass' },
        errorRate: { status: 'pass' },
        quizGeneration: { status: 'pass' },
      },
      timestamp: Date.now(),
    };

    try {
      // Check API connectivity
      const apiHealth = await this.checkAPIConnectivity();
      healthCheck.checks.apiConnectivity = apiHealth;

      // Check resource usage
      const resourceHealth = await this.checkResourceUsage();
      healthCheck.checks.resourceUsage = resourceHealth;

      // Check error rate
      const errorHealth = this.checkErrorRate();
      healthCheck.checks.errorRate = errorHealth;

      // Check quiz generation health
      const quizHealth = this.checkQuizGenerationHealth();
      healthCheck.checks.quizGeneration = quizHealth;

      // Determine overall status
      const allChecks = Object.values(healthCheck.checks);
      const hasFailures = allChecks.some(check => check.status === 'fail');
      const hasWarnings = allChecks.some(check => check.status === 'warning');

      if (hasFailures) {
        healthCheck.status = 'unhealthy';
      } else if (hasWarnings) {
        healthCheck.status = 'degraded';
      }

      // Persist health check
      await this.persistHealthCheck(healthCheck);

      // Trigger alerts based on health check
      this.triggerHealthCheckAlerts(healthCheck);

    } catch (error) {
      console.error('[QuizAlerts] Health check failed:', error);
      healthCheck.status = 'unhealthy';
    }

    return healthCheck;
  }

  /**
   * Check API connectivity
   */
  private async checkAPIConnectivity(): Promise<{ status: 'pass' | 'fail'; responseTime?: number }> {
    try {
      const startTime = Date.now();
      // This would make a simple API call to check connectivity
      // For now, we'll just check the metrics
      const apiMetrics = quizMetricsCollector.getAPIMetrics();
      const recentMetrics = apiMetrics.filter(m => Date.now() - m.timestamp < 5 * 60 * 1000);

      if (recentMetrics.length === 0) {
        return { status: 'fail' };
      }

      const avgResponseTime = recentMetrics.reduce((sum, m) => sum + m.duration, 0) / recentMetrics.length;
      const errorRate = recentMetrics.filter(m => !m.success).length / recentMetrics.length;

      if (errorRate > 0.5) {
        return { status: 'fail', responseTime: avgResponseTime };
      }

      return { status: 'pass', responseTime: avgResponseTime };
    } catch (error) {
      return { status: 'fail' };
    }
  }

  /**
   * Check resource usage
   */
  private async checkResourceUsage(): Promise<{
    status: 'pass' | 'fail' | 'warning';
    memoryUsage?: number;
    storageUsage?: number;
  }> {
    try {
      const resourceMetrics = quizMetricsCollector.getQuizCompletionMetrics(); // This would be resource metrics in real implementation

      // For now, we'll check AsyncStorage usage
      const keys = await AsyncStorage.getAllKeys();
      const storageUsage = keys.length / 1000; // Normalize to 0-1 range

      let status: 'pass' | 'fail' | 'warning' = 'pass';
      if (storageUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.STORAGE_CRITICAL) {
        status = 'fail';
      } else if (storageUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.STORAGE_WARNING) {
        status = 'warning';
      }

      return {
        status,
        storageUsage,
      };
    } catch (error) {
      return { status: 'fail' };
    }
  }

  /**
   * Check error rate
   */
  private checkErrorRate(): { status: 'pass' | 'fail'; rate?: number; threshold?: number } {
    const analytics = quizMetricsCollector.getPerformanceAnalytics();
    const rate = analytics.errorRate;

    let status: 'pass' | 'fail' = 'pass';
    if (rate > ALERT_CONFIG.THRESHOLDS.ERROR_RATE.CRITICAL) {
      status = 'fail';
    }

    return {
      status,
      rate,
      threshold: ALERT_CONFIG.THRESHOLDS.ERROR_RATE.CRITICAL,
    };
  }

  /**
   * Check quiz generation health
   */
  private checkQuizGenerationHealth(): {
    status: 'pass' | 'fail';
    successRate?: number;
    avgTime?: number;
  } {
    const perfMetrics = quizMetricsCollector.getPerformanceMetrics();
    const quizGenMetrics = perfMetrics.filter(m => m.name === 'quiz_generation');

    if (quizGenMetrics.length === 0) {
      return { status: 'pass' };
    }

    const avgTime = quizGenMetrics.reduce((sum, m) => sum + m.duration, 0) / quizGenMetrics.length;

    // Calculate success rate from metadata
    const successfulGens = quizGenMetrics.filter(m => m.metadata?.success).length;
    const successRate = (successfulGens / quizGenMetrics.length) * 100;

    let status: 'pass' | 'fail' = 'pass';
    if (successRate < ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_SUCCESS_RATE.CRITICAL ||
        avgTime > ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_TIME.CRITICAL) {
      status = 'fail';
    }

    return {
      status,
      successRate,
      avgTime,
    };
  }

  /**
   * Trigger alerts based on health check
   */
  private triggerHealthCheckAlerts(healthCheck: SystemHealthCheck): void {
    // API Connectivity alerts
    if (healthCheck.checks.apiConnectivity.status === 'fail') {
      this.triggerAlert('api_outage_detected', {
        responseTime: healthCheck.checks.apiConnectivity.responseTime,
      });
    }

    // Resource usage alerts
    if (healthCheck.checks.resourceUsage.status === 'fail') {
      if (healthCheck.checks.resourceUsage.memoryUsage &&
          healthCheck.checks.resourceUsage.memoryUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.MEMORY_CRITICAL) {
        this.triggerAlert('critical_memory_usage', healthCheck.checks.resourceUsage);
      }
      if (healthCheck.checks.resourceUsage.storageUsage &&
          healthCheck.checks.resourceUsage.storageUsage > ALERT_CONFIG.THRESHOLDS.RESOURCE_USAGE.STORAGE_CRITICAL) {
        this.triggerAlert('critical_storage_usage', healthCheck.checks.resourceUsage);
      }
    }

    // Error rate alerts
    if (healthCheck.checks.errorRate.status === 'fail') {
      this.triggerAlert('api_outage_detected', {
        errorRate: healthCheck.checks.errorRate.rate,
        threshold: healthCheck.checks.errorRate.threshold,
      });
    }

    // Quiz generation alerts
    if (healthCheck.checks.quizGeneration.status === 'fail') {
      if (healthCheck.checks.quizGeneration.successRate &&
          healthCheck.checks.quizGeneration.successRate < ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_SUCCESS_RATE.CRITICAL) {
        this.triggerAlert('quiz_generation_failure_critical', {
          successRate: healthCheck.checks.quizGeneration.successRate,
        });
      }
    }
  }

  /**
   * Check metrics and trigger alerts
   */
  private checkMetricsAndAlert(): void {
    try {
      const analytics = quizMetricsCollector.getPerformanceAnalytics();

      // Check API response times
      if (analytics.averageAPIResponseTime > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.CRITICAL) {
        this.triggerAlert('api_response_time_critical', {
          avgResponseTime: analytics.averageAPIResponseTime,
        });
      } else if (analytics.averageAPIResponseTime > ALERT_CONFIG.THRESHOLDS.API_RESPONSE_TIME.WARNING) {
        this.triggerAlert('api_response_time_slow', {
          avgResponseTime: analytics.averageAPIResponseTime,
        });
      }

      // Check quiz generation times
      if (analytics.averageQuizGenerationTime > ALERT_CONFIG.THRESHOLDS.QUIZ_GENERATION_TIME.CRITICAL) {
        this.triggerAlert('quiz_generation_slow', {
          avgGenTime: analytics.averageQuizGenerationTime,
        });
      }

      // Check error rates
      if (analytics.errorRate > ALERT_CONFIG.THRESHOLDS.ERROR_RATE.CRITICAL) {
        this.triggerAlert('api_outage_detected', {
          errorRate: analytics.errorRate,
        });
      }

    } catch (error) {
      console.error('[QuizAlerts] Metrics check failed:', error);
    }
  }

  /**
   * Trigger an alert based on rule
   */
  public triggerAlert(ruleId: string, data: Record<string, any>): void {
    const rule = this.alertRules.find(r => r.id === ruleId);
    if (!rule || !rule.enabled) {
      return;
    }

    // Check throttle period
    if (rule.lastTriggered && rule.throttlePeriod) {
      const timeSinceLastTrigger = Date.now() - rule.lastTriggered;
      if (timeSinceLastTrigger < rule.throttlePeriod) {
        console.log(`[QuizAlerts] Alert ${ruleId} is throttled`);
        return;
      }
    }

    // Check condition
    if (!rule.condition(data)) {
      return;
    }

    // Create alert
    const alert: Alert = {
      id: `alert_${Date.now()}_${ruleId}`,
      ruleId: rule.id,
      severity: rule.severity,
      category: rule.category,
      message: rule.message,
      timestamp: Date.now(),
      data,
      acknowledged: false,
      resolved: false,
    };

    // Add to alerts list
    this.alerts.push(alert);

    // Update rule last triggered
    rule.lastTriggered = Date.now();

    // Deliver alert
    this.deliverAlert(alert);

    // Persist alerts
    this.persistAlerts();

    // Clean old alerts if needed
    if (this.alerts.length > ALERT_CONFIG.MAX_ALERTS) {
      this.cleanupOldAlerts();
    }
  }

  /**
   * Deliver alert through configured channels
   */
  private deliverAlert(alert: Alert): void {
    const config = this.alertDeliveryConfig;

    if (config.console) {
      this.deliverToConsole(alert);
    }

    if (config.sentry) {
      this.deliverToSentry(alert);
    }

    if (config.external) {
      this.deliverToExternal(alert);
    }

    if (config.userNotification && alert.severity === 'critical') {
      this.deliverUserNotification(alert);
    }
  }

  /**
   * Deliver alert to console
   */
  private deliverToConsole(alert: Alert): void {
    const logMethod = alert.severity === 'critical' || alert.severity === 'error' ? 'error' :
                     alert.severity === 'warning' ? 'warn' : 'log';

    console[logMethod](`[QuizAlerts] ${alert.severity.toUpperCase()}: ${alert.message}`, {
      alertId: alert.id,
      ruleId: alert.ruleId,
      category: alert.category,
      timestamp: new Date(alert.timestamp).toISOString(),
      data: alert.data,
    });
  }

  /**
   * Deliver alert to Sentry
   */
  private deliverToSentry(alert: Alert): void {
    try {
      Sentry.captureMessage(alert.message, {
        level: alert.severity === 'critical' ? 'error' :
               alert.severity === 'error' ? 'error' :
               alert.severity === 'warning' ? 'warning' : 'info',
        tags: {
          alert_id: alert.id,
          rule_id: alert.ruleId,
          category: alert.category,
          severity: alert.severity,
        },
        extra: {
          alert_data: alert.data,
          timestamp: new Date(alert.timestamp).toISOString(),
        },
      });
    } catch (error) {
      console.error('[QuizAlerts] Failed to deliver alert to Sentry:', error);
    }
  }

  /**
   * Deliver alert to external service (placeholder)
   */
  private deliverToExternal(alert: Alert): void {
    // Placeholder for external alert delivery (e.g., Slack, PagerDuty, etc.)
    console.log('[QuizAlerts] External alert delivery not configured');
  }

  /**
   * Deliver user notification for critical alerts
   */
  private deliverUserNotification(alert: Alert): void {
    // Only show user-facing notifications for critical issues
    RNAlert.alert(
      'System Alert',
      'We\'re experiencing some technical difficulties. Please try again later.',
      [{ text: 'OK', style: 'default' }]
    );
  }

  /**
   * Persist alerts to storage
   */
  private async persistAlerts(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        ALERT_CONFIG.STORAGE_KEYS.ALERTS,
        JSON.stringify(this.alerts)
      );
    } catch (error) {
      console.error('[QuizAlerts] Failed to persist alerts:', error);
    }
  }

  /**
   * Persist rules to storage
   */
  private async persistRules(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        ALERT_CONFIG.STORAGE_KEYS.ALERT_RULES,
        JSON.stringify(this.alertRules)
      );
    } catch (error) {
      console.error('[QuizAlerts] Failed to persist rules:', error);
    }
  }

  /**
   * Persist health check to storage
   */
  private async persistHealthCheck(healthCheck: SystemHealthCheck): Promise<void> {
    try {
      await AsyncStorage.setItem(
        ALERT_CONFIG.STORAGE_KEYS.SYSTEM_HEALTH,
        JSON.stringify(healthCheck)
      );
    } catch (error) {
      console.error('[QuizAlerts] Failed to persist health check:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get all alerts
   */
  public getAlerts(): Alert[] {
    return [...this.alerts];
  }

  /**
   * Get alerts by category
   */
  public getAlertsByCategory(category: AlertCategory): Alert[] {
    return this.alerts.filter(alert => alert.category === category);
  }

  /**
   * Get alerts by severity
   */
  public getAlertsBySeverity(severity: AlertSeverity): Alert[] {
    return this.alerts.filter(alert => alert.severity === severity);
  }

  /**
   * Get active alerts (not resolved)
   */
  public getActiveAlerts(): Alert[] {
    return this.alerts.filter(alert => !alert.resolved);
  }

  /**
   * Get recent alerts (last 24 hours)
   */
  public getRecentAlerts(hours: number = 24): Alert[] {
    const cutoff = Date.now() - (hours * 60 * 60 * 1000);
    return this.alerts.filter(alert => alert.timestamp >= cutoff);
  }

  /**
   * Acknowledge an alert
   */
  public async acknowledgeAlert(alertId: string): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      await this.persistAlerts();
    }
  }

  /**
   * Resolve an alert
   */
  public async resolveAlert(alertId: string): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      await this.persistAlerts();
    }
  }

  /**
   * Get all alert rules
   */
  public getAlertRules(): AlertRule[] {
    return [...this.alertRules];
  }

  /**
   * Get alert rule by ID
   */
  public getAlertRule(ruleId: string): AlertRule | undefined {
    return this.alertRules.find(rule => rule.id === ruleId);
  }

  /**
   * Enable/disable alert rule
   */
  public async setAlertRuleEnabled(ruleId: string, enabled: boolean): Promise<void> {
    const rule = this.alertRules.find(r => r.id === ruleId);
    if (rule) {
      rule.enabled = enabled;
      await this.persistRules();
    }
  }

  /**
   * Update alert delivery configuration
   */
  public setAlertDeliveryConfig(config: Partial<AlertDeliveryConfig>): void {
    this.alertDeliveryConfig = {
      ...this.alertDeliveryConfig,
      ...config,
    };
  }

  /**
   * Get alert delivery configuration
   */
  public getAlertDeliveryConfig(): AlertDeliveryConfig {
    return { ...this.alertDeliveryConfig };
  }

  /**
   * Get latest health check
   */
  public async getLatestHealthCheck(): Promise<SystemHealthCheck | null> {
    try {
      const healthCheckData = await AsyncStorage.getItem(ALERT_CONFIG.STORAGE_KEYS.SYSTEM_HEALTH);
      return healthCheckData ? JSON.parse(healthCheckData) : null;
    } catch (error) {
      console.error('[QuizAlerts] Failed to get latest health check:', error);
      return null;
    }
  }

  /**
   * Clear all alerts
   */
  public async clearAlerts(): Promise<void> {
    this.alerts = [];
    await this.persistAlerts();
  }

  /**
   * Get alert statistics
   */
  public getAlertStats(): {
    total: number;
    bySeverity: Record<AlertSeverity, number>;
    byCategory: Record<AlertCategory, number>;
    active: number;
    acknowledged: number;
    resolved: number;
  } {
    const stats = {
      total: this.alerts.length,
      bySeverity: {} as Record<AlertSeverity, number>,
      byCategory: {} as Record<AlertCategory, number>,
      active: 0,
      acknowledged: 0,
      resolved: 0,
    };

    // Initialize counters
    (['info', 'warning', 'error', 'critical'] as AlertSeverity[]).forEach(severity => {
      stats.bySeverity[severity] = 0;
    });
    (['performance', 'error', 'engagement', 'system', 'security'] as AlertCategory[]).forEach(category => {
      stats.byCategory[category] = 0;
    });

    // Count alerts
    this.alerts.forEach(alert => {
      stats.bySeverity[alert.severity]++;
      stats.byCategory[alert.category]++;
      if (!alert.resolved) stats.active++;
      if (alert.acknowledged) stats.acknowledged++;
      if (alert.resolved) stats.resolved++;
    });

    return stats;
  }

  /**
   * Stop monitoring
   */
  public stopMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }
    if (this.metricsCheckInterval) {
      clearInterval(this.metricsCheckInterval);
      this.metricsCheckInterval = undefined;
    }
  }

  /**
   * Resume monitoring
   */
  public resumeMonitoring(): void {
    if (!this.healthCheckInterval) {
      this.startHealthChecks();
    }
    if (!this.metricsCheckInterval) {
      this.startMetricsMonitoring();
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const quizAlertManager = QuizAlertManager.getInstance();

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Trigger a quiz generation failure alert
 */
export function alertQuizGenerationFailure(topicId: string, reason: string, severity: 'warning' | 'error' | 'critical' = 'error'): void {
  const alertId = severity === 'critical' ? 'quiz_generation_failure_critical' : 'quiz_generation_slow';
  quizAlertManager.triggerAlert(alertId, {
    topicId,
    reason,
    timestamp: Date.now(),
  });
}

/**
 * Trigger an API error alert
 */
export function alertAPIError(endpoint: string, statusCode: number, errorMessage: string): void {
  if (statusCode >= 500) {
    quizAlertManager.triggerAlert('api_outage_detected', {
      endpoint,
      statusCode,
      errorMessage,
      timestamp: Date.now(),
    });
  } else if (statusCode >= 400) {
    quizAlertManager.triggerAlert('unusual_api_error_pattern', {
      endpoint,
      statusCode,
      errorMessage,
      errorPattern: statusCode === 401 || statusCode === 403 ? 'authentication' : 'other',
      frequency: 1,
    });
  }
}

/**
 * Trigger a performance degradation alert
 */
export function alertPerformanceDegradation(metricType: 'api' | 'quiz_generation', value: number, threshold: number): void {
  const alertId = metricType === 'api' ? 'api_response_time_slow' : 'quiz_generation_slow';
  quizAlertManager.triggerAlert(alertId, {
    metricType,
    value,
    threshold,
    timestamp: Date.now(),
  });
}

/**
 * Trigger a user engagement alert
 */
export function alertUserEngagementIssue(issueType: 'dropout' | 'low_completion', rate: number, metadata?: Record<string, any>): void {
  const alertId = issueType === 'dropout' ? 'high_quiz_dropout_rate' : 'low_completion_rate_pattern';
  quizAlertManager.triggerAlert(alertId, {
    rate,
    ...metadata,
    timestamp: Date.now(),
  });
}

/**
 * Get current system health
 */
export async function getSystemHealth(): Promise<SystemHealthCheck | null> {
  return quizAlertManager.getLatestHealthCheck();
}

/**
 * Run on-demand health check
 */
export async function runHealthCheck(): Promise<SystemHealthCheck> {
  return quizAlertManager.runSystemHealthCheck();
}

export default QuizAlertManager;