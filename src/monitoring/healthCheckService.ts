/**
 * Health Check Service
 *
 * Comprehensive health monitoring system:
 * - API connectivity checks
 * - Service availability monitoring
 * - Resource usage monitoring
 * - Performance threshold checks
 * - Database health checks
 * - Third-party service health
 * - Custom health check endpoints
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { productionMetricsCollector } from './productionMetrics';
import { productionAlertManager } from './productionAlerts';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface HealthCheckConfig {
  enabled: boolean;
  interval: number; // milliseconds
  timeout: number; // milliseconds
  retryAttempts: number;
  retryDelay: number; // milliseconds
}

export interface HealthCheckResult {
  checkName: string;
  status: 'pass' | 'fail' | 'degraded';
  timestamp: number;
  duration: number;
  message?: string;
  details?: Record<string, any>;
  error?: string;
}

export interface SystemHealthReport {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  checks: HealthCheckResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    degraded: number;
  };
  uptime: number;
  version: string;
  platform: string;
}

export interface HealthCheckThreshold {
  warning: number;
  critical: number;
}

export interface ResourceHealthThresholds {
  memory: HealthCheckThreshold;
  storage: HealthCheckThreshold;
  cpu: HealthCheckThreshold;
  network: HealthCheckThreshold;
}

// ============================================================================
// HEALTH CHECK CONFIGURATION
// ============================================================================

const HEALTH_CHECK_CONFIG = {
  // Default configuration
  default: {
    enabled: true,
    interval: 5 * 60 * 1000, // 5 minutes
    timeout: 10000, // 10 seconds
    retryAttempts: 3,
    retryDelay: 1000, // 1 second
  },

  // Critical health checks (run more frequently)
  critical: {
    enabled: true,
    interval: 1 * 60 * 1000, // 1 minute
    timeout: 5000, // 5 seconds
    retryAttempts: 2,
    retryDelay: 500, // 500ms
  },

  // Storage keys
  STORAGE_KEYS: {
    HEALTH_HISTORY: 'health_check_history',
    LAST_HEALTH_CHECK: 'last_health_check',
    HEALTH_THRESHOLDS: 'health_thresholds',
  },

  // Retention
  HISTORY_RETENTION: 7 * 24 * 60 * 60 * 1000, // 7 days
  MAX_HISTORY_ENTRIES: 1000,

  // Thresholds
  THRESHOLDS: {
    MEMORY: { warning: 70, critical: 90 }, // percentage
    STORAGE: { warning: 80, critical: 95 }, // percentage
    CPU: { warning: 70, critical: 90 }, // percentage
    NETWORK_LATENCY: { warning: 1000, critical: 3000 }, // milliseconds
    API_RESPONSE_TIME: { warning: 3000, critical: 10000 }, // milliseconds
    ERROR_RATE: { warning: 5, critical: 10 }, // percentage
  },
};

// ============================================================================
// HEALTH CHECK SERVICE CLASS
// ============================================================================

class HealthCheckService {
  private config: HealthCheckConfig;
  private checkInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private thresholds: ResourceHealthThresholds;
  private startTime: number;

  constructor() {
    this.config = HEALTH_CHECK_CONFIG.default;
    this.thresholds = HEALTH_CHECK_CONFIG.THRESHOLDS;
    this.startTime = Date.now();
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.loadThresholds();
    await this.loadLastHealthCheck();
  }

  // ============================================================================
  // CONFIGURATION MANAGEMENT
  // ============================================================================

  /**
   * Update health check configuration
   */
  async updateConfig(config: Partial<HealthCheckConfig>): Promise<void> {
    this.config = { ...this.config, ...config };

    // Restart health checks if running
    if (this.isRunning) {
      await this.stop();
      await this.start();
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): HealthCheckConfig {
    return { ...this.config };
  }

  /**
   * Update health check thresholds
   */
  async updateThresholds(thresholds: Partial<ResourceHealthThresholds>): Promise<void> {
    this.thresholds = { ...this.thresholds, ...thresholds };
    await this.saveThresholds();
  }

  /**
   * Get current thresholds
   */
  getThresholds(): ResourceHealthThresholds {
    return { ...this.thresholds };
  }

  // ============================================================================
  // HEALTH CHECK EXECUTION
  // ============================================================================

  /**
   * Start health check service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('[HealthCheck] Service already running');
      return;
    }

    if (!this.config.enabled) {
      console.log('[HealthCheck] Service disabled');
      return;
    }

    this.isRunning = true;
    console.log('[HealthCheck] Starting service with interval:', this.config.interval);

    // Run initial health check
    await this.runHealthChecks();

    // Start periodic health checks
    this.checkInterval = setInterval(async () => {
      await this.runHealthChecks();
    }, this.config.interval);
  }

  /**
   * Stop health check service
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }

    console.log('[HealthCheck] Service stopped');
  }

  /**
   * Run all health checks
   */
  async runHealthChecks(): Promise<SystemHealthReport> {
    try {
      console.log('[HealthCheck] Running health checks...');

      const startTime = Date.now();

      // Run all health check functions
      const checks = await Promise.all([
        this.checkAPIConnectivity(),
        this.checkAPIServices(),
        this.checkResourceUsage(),
        this.checkStorageHealth(),
        this.checkNetworkHealth(),
        this.checkPerformanceMetrics(),
        this.checkErrorRates(),
      ]);

      // Filter out undefined checks
      const validChecks = checks.filter((check): check is HealthCheckResult => check !== undefined);

      // Calculate overall health
      const overall = this.calculateOverallHealth(validChecks);

      // Create health report
      const report: SystemHealthReport = {
        overall,
        timestamp: Date.now(),
        checks: validChecks,
        summary: this.calculateSummary(validChecks),
        uptime: Date.now() - this.startTime,
        version: '1.0.0', // Get from app config
        platform: Platform.OS,
      };

      // Save health check results
      await this.saveHealthReport(report);

      // Record metrics
      await this.recordHealthMetrics(report);

      // Trigger alerts if needed
      await this.triggerHealthAlerts(report);

      console.log(`[HealthCheck] Health checks completed. Status: ${overall} (${Date.now() - startTime}ms)`);

      return report;

    } catch (error) {
      console.error('[HealthCheck] Failed to run health checks:', error);

      // Return unhealthy report
      return {
        overall: 'unhealthy',
        timestamp: Date.now(),
        checks: [],
        summary: { total: 0, passed: 0, failed: 0, degraded: 0 },
        uptime: Date.now() - this.startTime,
        version: '1.0.0',
        platform: Platform.OS,
      };
    }
  }

  // ============================================================================
  // INDIVIDUAL HEALTH CHECKS
  // ============================================================================

  /**
   * Check API connectivity
   */
  private async checkAPIConnectivity(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'api_connectivity';

    try {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL;

      if (!apiUrl) {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration: Date.now() - startTime,
          message: 'API URL not configured',
        };
      }

      const response = await fetch(`${apiUrl}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(this.config.timeout),
      });

      const duration = Date.now() - startTime;

      if (response.ok) {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'API is reachable',
          details: {
            statusCode: response.status,
            responseTime: duration,
          },
        };
      } else {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: `API returned non-OK status: ${response.status}`,
          details: {
            statusCode: response.status,
          },
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'API connectivity check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check API services
   */
  private async checkAPIServices(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'api_services';

    try {
      // Check key API endpoints
      const endpoints = [
        '/health',
        '/api/v2/quiz/session', // Quiz API
        '/api/v2/user/usage', // User API
      ];

      const results = await Promise.all(
        endpoints.map(async (endpoint) => {
          try {
            const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}${endpoint}`, {
              method: 'GET',
              signal: AbortSignal.timeout(this.config.timeout),
            });

            return {
              endpoint,
              status: response.ok ? 'pass' : 'fail',
              statusCode: response.status,
            };
          } catch (error) {
            return {
              endpoint,
              status: 'fail',
              error: String(error),
            };
          }
        })
      );

      const duration = Date.now() - startTime;
      const failedCount = results.filter(r => r.status === 'fail').length;

      if (failedCount === 0) {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'All API services are healthy',
          details: { results },
        };
      } else if (failedCount < results.length) {
        return {
          checkName,
          status: 'degraded',
          timestamp: Date.now(),
          duration,
          message: `${failedCount}/${results.length} API services are failing`,
          details: { results },
        };
      } else {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: 'All API services are failing',
          details: { results },
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'API services check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check resource usage
   */
  private async checkResourceUsage(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'resource_usage';

    try {
      // Get recent resource metrics
      const resourceMetrics = await productionMetricsCollector.getMetrics('resources', 10);

      const latestMemory = resourceMetrics
        .filter(m => m.resourceType === 'memory')
        .slice(-1)[0];

      const latestStorage = resourceMetrics
        .filter(m => m.resourceType === 'storage')
        .slice(-1)[0];

      const duration = Date.now() - startTime;
      const issues: string[] = [];

      // Check memory usage
      if (latestMemory) {
        if (latestMemory.value > this.thresholds.memory.critical) {
          issues.push(`Critical memory usage: ${latestMemory.value}%`);
        } else if (latestMemory.value > this.thresholds.memory.warning) {
          issues.push(`High memory usage: ${latestMemory.value}%`);
        }
      }

      // Check storage usage
      if (latestStorage) {
        if (latestStorage.value > this.thresholds.storage.critical) {
          issues.push(`Critical storage usage: ${latestStorage.value}%`);
        } else if (latestStorage.value > this.thresholds.storage.warning) {
          issues.push(`High storage usage: ${latestStorage.value}%`);
        }
      }

      if (issues.length === 0) {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'Resource usage is healthy',
          details: {
            memory: latestMemory?.value || 0,
            storage: latestStorage?.value || 0,
          },
        };
      } else if (issues.some(i => i.includes('Critical'))) {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: issues.join('; '),
          details: {
            memory: latestMemory?.value || 0,
            storage: latestStorage?.value || 0,
          },
        };
      } else {
        return {
          checkName,
          status: 'degraded',
          timestamp: Date.now(),
          duration,
          message: issues.join('; '),
          details: {
            memory: latestMemory?.value || 0,
            storage: latestStorage?.value || 0,
          },
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'Resource usage check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check storage health
   */
  private async checkStorageHealth(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'storage_health';

    try {
      // Test AsyncStorage
      const testKey = 'health_check_test';
      const testValue = 'test_value';

      await AsyncStorage.setItem(testKey, testValue);
      const retrievedValue = await AsyncStorage.getItem(testKey);
      await AsyncStorage.removeItem(testKey);

      const duration = Date.now() - startTime;

      if (retrievedValue === testValue) {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'Storage is working correctly',
        };
      } else {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: 'Storage read/write test failed',
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'Storage health check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check network health
   */
  private async checkNetworkHealth(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'network_health';

    try {
      // Check network connectivity
      const response = await fetch('https://www.google.com', {
        method: 'HEAD',
        signal: AbortSignal.timeout(this.config.timeout),
      });

      const duration = Date.now() - startTime;

      if (response.ok || response.status === 404) { // 404 is still a response
        // Check latency
        if (duration > this.thresholds.network_latency.critical) {
          return {
            checkName,
            status: 'fail',
            timestamp: Date.now(),
            duration,
            message: `Network latency is too high: ${duration}ms`,
            details: { latency: duration },
          };
        } else if (duration > this.thresholds.network_latency.warning) {
          return {
            checkName,
            status: 'degraded',
            timestamp: Date.now(),
            duration,
            message: `Network latency is elevated: ${duration}ms`,
            details: { latency: duration },
          };
        } else {
          return {
            checkName,
            status: 'pass',
            timestamp: Date.now(),
            duration,
            message: 'Network is healthy',
            details: { latency: duration },
          };
        }
      } else {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: 'Network is unreachable',
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'Network health check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check performance metrics
   */
  private async checkPerformanceMetrics(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'performance_metrics';

    try {
      // Get recent performance metrics
      const performanceMetrics = await productionMetricsCollector.getMetrics('performance', 100);

      // Calculate average response time for API calls
      const apiMetrics = performanceMetrics.filter(m => m.category === 'api');
      const avgResponseTime = apiMetrics.length > 0
        ? apiMetrics.reduce((sum, m) => sum + m.duration, 0) / apiMetrics.length
        : 0;

      const duration = Date.now() - startTime;

      if (avgResponseTime > this.thresholds.api_response_time.critical) {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: `API response time is critical: ${Math.round(avgResponseTime)}ms`,
          details: { avgResponseTime: Math.round(avgResponseTime) },
        };
      } else if (avgResponseTime > this.thresholds.api_response_time.warning) {
        return {
          checkName,
          status: 'degraded',
          timestamp: Date.now(),
          duration,
          message: `API response time is elevated: ${Math.round(avgResponseTime)}ms`,
          details: { avgResponseTime: Math.round(avgResponseTime) },
        };
      } else {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'Performance metrics are healthy',
          details: { avgResponseTime: Math.round(avgResponseTime) },
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'Performance metrics check failed',
        error: String(error),
      };
    }
  }

  /**
   * Check error rates
   */
  private async checkErrorRates(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    const checkName = 'error_rates';

    try {
      // Get recent error and performance metrics
      const errorMetrics = await productionMetricsCollector.getMetrics('errors', 100);
      const performanceMetrics = await productionMetricsCollector.getMetrics('performance', 100);

      // Calculate error rate over last hour
      const oneHourAgo = Date.now() - (60 * 60 * 1000);
      const recentErrors = errorMetrics.filter(e => e.timestamp > oneHourAgo);
      const recentOperations = performanceMetrics.filter(p => p.timestamp > oneHourAgo);

      const errorRate = recentOperations.length > 0
        ? (recentErrors.length / recentOperations.length) * 100
        : 0;

      const duration = Date.now() - startTime;

      if (errorRate > this.thresholds.error_rate.critical) {
        return {
          checkName,
          status: 'fail',
          timestamp: Date.now(),
          duration,
          message: `Error rate is critical: ${Math.round(errorRate)}%`,
          details: { errorRate: Math.round(errorRate) },
        };
      } else if (errorRate > this.thresholds.error_rate.warning) {
        return {
          checkName,
          status: 'degraded',
          timestamp: Date.now(),
          duration,
          message: `Error rate is elevated: ${Math.round(errorRate)}%`,
          details: { errorRate: Math.round(errorRate) },
        };
      } else {
        return {
          checkName,
          status: 'pass',
          timestamp: Date.now(),
          duration,
          message: 'Error rate is healthy',
          details: { errorRate: Math.round(errorRate) },
        };
      }

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkName,
        status: 'fail',
        timestamp: Date.now(),
        duration,
        message: 'Error rate check failed',
        error: String(error),
      };
    }
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private calculateOverallHealth(checks: HealthCheckResult[]): 'healthy' | 'degraded' | 'unhealthy' {
    if (checks.length === 0) return 'unhealthy';

    const failedCount = checks.filter(c => c.status === 'fail').length;
    const degradedCount = checks.filter(c => c.status === 'degraded').length;
    const passCount = checks.filter(c => c.status === 'pass').length;

    if (failedCount > 0) {
      return 'unhealthy';
    } else if (degradedCount > 0) {
      return 'degraded';
    } else {
      return 'healthy';
    }
  }

  private calculateSummary(checks: HealthCheckResult[]) {
    return {
      total: checks.length,
      passed: checks.filter(c => c.status === 'pass').length,
      failed: checks.filter(c => c.status === 'fail').length,
      degraded: checks.filter(c => c.status === 'degraded').length,
    };
  }

  // ============================================================================
  // STORAGE OPERATIONS
  // ============================================================================

  private async saveHealthReport(report: SystemHealthReport): Promise<void> {
    try {
      // Save last health check
      await AsyncStorage.setItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.LAST_HEALTH_CHECK, JSON.stringify(report));

      // Save to history
      const historyData = await AsyncStorage.getItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.HEALTH_HISTORY);
      const history = historyData ? JSON.parse(historyData) : [];

      history.push(report);

      // Trim history
      if (history.length > HEALTH_CHECK_CONFIG.MAX_HISTORY_ENTRIES) {
        history.splice(0, history.length - HEALTH_CHECK_CONFIG.MAX_HISTORY_ENTRIES);
      }

      // Remove old entries
      const cutoffTime = Date.now() - HEALTH_CHECK_CONFIG.HISTORY_RETENTION;
      const validHistory = history.filter((h: SystemHealthReport) => h.timestamp > cutoffTime);

      await AsyncStorage.setItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.HEALTH_HISTORY, JSON.stringify(validHistory));

    } catch (error) {
      console.error('[HealthCheck] Failed to save health report:', error);
    }
  }

  private async loadLastHealthCheck(): Promise<void> {
    try {
      const lastCheckData = await AsyncStorage.getItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.LAST_HEALTH_CHECK);
      // You can use this for comparison/trend analysis
    } catch (error) {
      console.error('[HealthCheck] Failed to load last health check:', error);
    }
  }

  private async saveThresholds(): Promise<void> {
    try {
      await AsyncStorage.setItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.HEALTH_THRESHOLDS, JSON.stringify(this.thresholds));
    } catch (error) {
      console.error('[HealthCheck] Failed to save thresholds:', error);
    }
  }

  private async loadThresholds(): Promise<void> {
    try {
      const thresholdsData = await AsyncStorage.getItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.HEALTH_THRESHOLDS);

      if (thresholdsData) {
        this.thresholds = JSON.parse(thresholdsData);
      }
    } catch (error) {
      console.error('[HealthCheck] Failed to load thresholds:', error);
    }
  }

  // ============================================================================
  // METRICS AND ALERTS
  // ============================================================================

  private async recordHealthMetrics(report: SystemHealthReport): Promise<void> {
    try {
      // Record health check as a performance metric
      await productionMetricsCollector.recordPerformanceMetric({
        name: 'health_check',
        duration: 0, // Not applicable for health checks
        timestamp: Date.now(),
        category: 'operation',
        metadata: {
          status: report.overall,
          totalChecks: report.checks.length,
          passedChecks: report.summary.passed,
          failedChecks: report.summary.failed,
          degradedChecks: report.summary.degraded,
        },
      });

      // Record individual check results
      for (const check of report.checks) {
        await productionMetricsCollector.recordHealthCheck({
          service: check.checkName,
          status: check.status === 'pass' ? 'healthy' : check.status === 'degraded' ? 'degraded' : 'unhealthy',
          timestamp: check.timestamp,
          responseTime: check.duration,
          metadata: {
            message: check.message,
            details: check.details,
          },
        });
      }

    } catch (error) {
      console.error('[HealthCheck] Failed to record health metrics:', error);
    }
  }

  private async triggerHealthAlerts(report: SystemHealthReport): Promise<void> {
    try {
      // Trigger alert if system is unhealthy
      if (report.overall === 'unhealthy') {
        await productionAlertManager.triggerAlert({
          service: 'system_health',
          status: 'unhealthy',
          summary: report.summary,
          checks: report.checks.filter(c => c.status === 'fail'),
        });
      } else if (report.overall === 'degraded') {
        await productionAlertManager.triggerAlert({
          service: 'system_health',
          status: 'degraded',
          summary: report.summary,
          checks: report.checks.filter(c => c.status === 'degraded'),
        });
      }

    } catch (error) {
      console.error('[HealthCheck] Failed to trigger health alerts:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get health check history
   */
  async getHealthHistory(limit?: number): Promise<SystemHealthReport[]> {
    try {
      const historyData = await AsyncStorage.getItem(HEALTH_CHECK_CONFIG.STORAGE_KEYS.HEALTH_HISTORY);

      if (!historyData) return [];

      let history = JSON.parse(historyData);

      // Sort by timestamp descending
      history.sort((a: SystemHealthReport, b: SystemHealthReport) => b.timestamp - a.timestamp);

      // Apply limit
      if (limit) {
        history = history.slice(0, limit);
      }

      return history;

    } catch (error) {
      console.error('[HealthCheck] Failed to get health history:', error);
      return [];
    }
  }

  /**
   * Get current service status
   */
  async getServiceStatus(): Promise<'running' | 'stopped'> {
    return this.isRunning ? 'running' : 'stopped';
  }

  /**
   * Get health check statistics
   */
  async getHealthStats(): Promise<{
    totalChecks: number;
    uptime: number;
    avgResponseTime: number;
    successRate: number;
  }> {
    try {
      const history = await this.getHealthHistory();

      if (history.length === 0) {
        return {
          totalChecks: 0,
          uptime: 0,
          avgResponseTime: 0,
          successRate: 0,
        };
      }

      const totalChecks = history.length;
      const successfulChecks = history.filter(h => h.overall === 'healthy').length;
      const avgResponseTime = history.reduce((sum, h) => {
        const checkDuration = h.checks.reduce((checkSum, check) => checkSum + check.duration, 0);
        return sum + (checkDuration / h.checks.length);
      }, 0) / history.length;

      return {
        totalChecks,
        uptime: Date.now() - this.startTime,
        avgResponseTime: Math.round(avgResponseTime),
        successRate: Math.round((successfulChecks / totalChecks) * 100),
      };

    } catch (error) {
      console.error('[HealthCheck] Failed to get health stats:', error);
      return {
        totalChecks: 0,
        uptime: 0,
        avgResponseTime: 0,
        successRate: 0,
      };
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const healthCheckService = new HealthCheckService();