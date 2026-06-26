/**
 * Monitoring Integration Service
 *
 * Central integration point for all monitoring systems:
 * - Initializes all monitoring services
 * - Provides unified API for monitoring operations
 * - Integrates with existing app components
 * - Manages monitoring lifecycle
 * - Provides hooks for React components
 */

import { useEffect, useCallback, useRef } from 'react';
import { productionMetricsCollector } from './productionMetrics';
import { productionAlertManager } from './productionAlerts';
import { monitoringDashboardProvider } from './monitoringDashboard';
import { healthCheckService } from './healthCheckService';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface MonitoringConfig {
  enabled: boolean;
  environment: 'development' | 'staging' | 'production';
  samplingRate: number; // 0.0 to 1.0
  healthCheckInterval: number; // milliseconds
  metricsFlushInterval: number; // milliseconds
  alertDelivery: {
    console: boolean;
    sentry: boolean;
    userNotification: boolean;
  };
}

export interface MonitoringStatus {
  initialized: boolean;
  running: boolean;
  config: MonitoringConfig;
  stats: {
    metricsCollected: number;
    alertsTriggered: number;
    healthChecksPerformed: number;
    errorsLogged: number;
  };
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

const DEFAULT_CONFIG: MonitoringConfig = {
  enabled: true,
  environment: 'production',
  samplingRate: 1.0, // 100% sampling
  healthCheckInterval: 5 * 60 * 1000, // 5 minutes
  metricsFlushInterval: 30 * 1000, // 30 seconds
  alertDelivery: {
    console: true,
    sentry: true,
    userNotification: false, // Only for critical alerts
  },
};

// ============================================================================
// MONITORING MANAGER CLASS
// ============================================================================

class MonitoringManager {
  private config: MonitoringConfig;
  private initialized: boolean = false;
  private running: boolean = false;
  private stats: MonitoringStatus['stats'];

  constructor() {
    this.config = DEFAULT_CONFIG;
    this.stats = {
      metricsCollected: 0,
      alertsTriggered: 0,
      healthChecksPerformed: 0,
      errorsLogged: 0,
    };
  }

  /**
   * Initialize monitoring system
   */
  async initialize(config?: Partial<MonitoringConfig>): Promise<void> {
    try {
      if (this.initialized) {
        console.log('[Monitoring] Already initialized');
        return;
      }

      // Update configuration
      this.config = { ...this.config, ...config };

      // Configure alert delivery
      await productionAlertManager.updateDeliveryConfig(this.config.alertDelivery);

      // Initialize health check service
      if (this.config.enabled) {
        await healthCheckService.updateConfig({
          enabled: true,
          interval: this.config.healthCheckInterval,
        });

        // Start health checks
        await healthCheckService.start();
      }

      this.initialized = true;
      this.running = true;

      console.log('[Monitoring] System initialized successfully');

    } catch (error) {
      console.error('[Monitoring] Failed to initialize:', error);
      throw error;
    }
  }

  /**
   * Start monitoring
   */
  async start(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (this.running) {
      console.log('[Monitoring] Already running');
      return;
    }

    this.running = true;
    console.log('[Monitoring] Started');
  }

  /**
   * Stop monitoring
   */
  async stop(): Promise<void> {
    if (!this.running) {
      return;
    }

    // Stop health checks
    await healthCheckService.stop();

    // Flush all metrics
    await productionMetricsCollector.flushAllMetrics();

    this.running = false;
    console.log('[Monitoring] Stopped');
  }

  /**
   * Get monitoring status
   */
  getStatus(): MonitoringStatus {
    return {
      initialized: this.initialized,
      running: this.running,
      config: this.config,
      stats: { ...this.stats },
    };
  }

  /**
   * Update configuration
   */
  async updateConfig(config: Partial<MonitoringConfig>): Promise<void> {
    this.config = { ...this.config, ...config };

    // Update dependent services
    if (config.alertDelivery) {
      await productionAlertManager.updateDeliveryConfig(config.alertDelivery);
    }

    if (config.healthCheckInterval) {
      await healthCheckService.updateConfig({
        interval: config.healthCheckInterval,
      });
    }

    console.log('[Monitoring] Configuration updated');
  }

  /**
   * Get monitoring dashboard data
   */
  async getDashboardData(forceRefresh = false) {
    return await monitoringDashboardProvider.getDashboardData(forceRefresh);
  }

  /**
   * Record a custom metric
   */
  async recordMetric(type: 'performance' | 'behavior' | 'error' | 'api' | 'business' | 'quiz' | 'resource', data: any): Promise<void> {
    if (!this.config.enabled) return;

    try {
      switch (type) {
        case 'performance':
          await productionMetricsCollector.recordPerformanceMetric(data);
          this.stats.metricsCollected++;
          break;

        case 'behavior':
          await productionMetricsCollector.recordUserBehavior(data);
          this.stats.metricsCollected++;
          break;

        case 'error':
          await productionMetricsCollector.recordError(data);
          this.stats.metricsCollected++;
          this.stats.errorsLogged++;
          break;

        case 'api':
          await productionMetricsCollector.recordAPIMetric(data);
          this.stats.metricsCollected++;
          break;

        case 'business':
          await productionMetricsCollector.recordBusinessMetric(data);
          this.stats.metricsCollected++;
          break;

        case 'quiz':
          await productionMetricsCollector.recordQuizMetric(data);
          this.stats.metricsCollected++;
          break;

        case 'resource':
          await productionMetricsCollector.recordResourceMetric(data);
          this.stats.metricsCollected++;
          break;

        default:
          console.warn('[Monitoring] Unknown metric type:', type);
      }

      // Check if this metric should trigger an alert
      await productionAlertManager.triggerAlert(data);

    } catch (error) {
      console.error('[Monitoring] Failed to record metric:', error);
    }
  }

  /**
   * Run health check manually
   */
  async runHealthCheck() {
    return await healthCheckService.runHealthChecks();
  }

  /**
   * Get monitoring summary
   */
  async getSummary(): Promise<{
    health: any;
    metrics: any;
    alerts: any;
    dashboard: any;
  }> {
    try {
      const [health, metrics, alerts, dashboard] = await Promise.all([
        healthCheckService.getHealthStats(),
        productionMetricsCollector.getMetrics('performance', 10),
        productionAlertManager.getAlertStats(),
        monitoringDashboardProvider.getDashboardData(false),
      ]);

      return {
        health,
        metrics,
        alerts,
        dashboard,
      };

    } catch (error) {
      console.error('[Monitoring] Failed to get summary:', error);
      return {
        health: {},
        metrics: {},
        alerts: {},
        dashboard: {},
      };
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const monitoringManager = new MonitoringManager();

// ============================================================================
// REACT HOOKS
// ============================================================================

/**
 * Hook for monitoring status
 */
export function useMonitoringStatus() {
  const [status, setStatus] = React.useState<MonitoringStatus>({
    initialized: false,
    running: false,
    config: DEFAULT_CONFIG,
    stats: {
      metricsCollected: 0,
      alertsTriggered: 0,
      healthChecksPerformed: 0,
      errorsLogged: 0,
    },
  });

  const updateStatus = useCallback(() => {
    setStatus(monitoringManager.getStatus());
  }, []);

  useEffect(() => {
    updateStatus();

    // Update status every 30 seconds
    const interval = setInterval(updateStatus, 30000);

    return () => clearInterval(interval);
  }, [updateStatus]);

  return status;
}

/**
 * Hook for monitoring dashboard data
 */
export function useMonitoringDashboard(refreshInterval = 60000) {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  const fetchData = useCallback(async (forceRefresh = true) => {
    setLoading(true);
    setError(null);

    try {
      const dashboardData = await monitoringManager.getDashboardData(forceRefresh);
      setData(dashboardData);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(false);

    const interval = setInterval(() => {
      fetchData(true);
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [fetchData, refreshInterval]);

  return {
    data,
    loading,
    error,
    refresh: () => fetchData(true),
  };
}

/**
 * Hook for health checks
 */
export function useHealthChecks(autoRun = true, interval = 5 * 60 * 1000) {
  const [health, setHealth] = React.useState<any>(null);
  const [lastCheck, setLastCheck] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);

  const runHealthCheck = useCallback(async () => {
    setLoading(true);

    try {
      const healthReport = await monitoringManager.runHealthCheck();
      setHealth(healthReport);
      setLastCheck(Date.now());
      return healthReport;
    } catch (error) {
      console.error('[HealthCheck] Failed:', error);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!autoRun) return;

    runHealthCheck();

    const intervalMs = interval;
    const interval = setInterval(runHealthCheck, intervalMs);

    return () => clearInterval(interval);
  }, [autoRun, interval, runHealthCheck]);

  return {
    health,
    lastCheck,
    loading,
    runHealthCheck,
  };
}

/**
 * Hook for metrics recording
 */
export function useMetrics() {
  const recordMetric = useCallback(async (type: any, data: any) => {
    await monitoringManager.recordMetric(type, data);
  }, []);

  return {
    recordMetric,
  };
}

/**
 * Hook for performance monitoring
 */
export function usePerformanceMonitoring() {
  const recordPerformance = useCallback(async (name: string, operation: () => Promise<any>, metadata?: Record<string, any>) => {
    return await productionMetricsCollector.measureOperation(name, operation, 'operation', metadata);
  }, []);

  return {
    recordPerformance,
  };
}

/**
 * Hook for alert monitoring
 */
export function useAlerts() {
  const [alerts, setAlerts] = React.useState<any[]>([]);
  const [stats, setStats] = React.useState<any>(null);

  const fetchAlerts = useCallback(() => {
    const latestAlerts = productionAlertManager.getAlerts({ limit: 50 });
    const latestStats = productionAlertManager.getAlertStats();

    setAlerts(latestAlerts);
    setStats(latestStats);
  }, []);

  useEffect(() => {
    fetchAlerts();

    const interval = setInterval(fetchAlerts, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [fetchAlerts]);

  const acknowledgeAlert = useCallback(async (alertId: string) => {
    await productionAlertManager.acknowledgeAlert(alertId);
    fetchAlerts();
  }, [fetchAlerts]);

  const resolveAlert = useCallback(async (alertId: string) => {
    await productionAlertManager.resolveAlert(alertId);
    fetchAlerts();
  }, [fetchAlerts]);

  return {
    alerts,
    stats,
    acknowledgeAlert,
    resolveAlert,
    refresh: fetchAlerts,
  };
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Initialize monitoring on app start
 */
export async function initializeMonitoring(config?: Partial<MonitoringConfig>): Promise<void> {
  try {
    await monitoringManager.initialize(config);
    console.log('[Monitoring] Initialized successfully');
  } catch (error) {
    console.error('[Monitoring] Initialization failed:', error);
    throw error;
  }
}

/**
 * Cleanup monitoring on app shutdown
 */
export async function cleanupMonitoring(): Promise<void> {
  try {
    await monitoringManager.stop();
    console.log('[Monitoring] Cleaned up successfully');
  } catch (error) {
    console.error('[Monitoring] Cleanup failed:', error);
  }
}

/**
 * Get monitoring system health
 */
export async function getMonitoringHealth(): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  details: any;
}> {
  try {
    const status = monitoringManager.getStatus();

    if (!status.initialized) {
      return {
        status: 'unhealthy',
        details: { message: 'Monitoring not initialized' },
      };
    }

    if (!status.running) {
      return {
        status: 'degraded',
        details: { message: 'Monitoring not running' },
      };
    }

    const healthReport = await healthCheckService.runHealthChecks();

    return {
      status: healthReport.overall,
      details: healthReport,
    };

  } catch (error) {
    return {
      status: 'unhealthy',
      details: { error: String(error) },
    };
  }
}

// Fix for React import
import React from 'react';