/**
 * Monitoring System Exports
 *
 * Central export point for all monitoring functionality
 */

// Production metrics
export {
  productionMetricsCollector,
  getMetricsSummary,
  type PerformanceMetric,
  type UserBehaviorMetric,
  type ErrorMetric,
  type APIMetric,
  type BusinessMetric,
  type ResourceMetric,
  type QuizMetric,
  type HealthCheckMetric,
} from './productionMetrics';

// Production alerts
export {
  productionAlertManager,
  performHealthCheck,
  type AlertSeverity,
  type AlertCategory,
  type AlertRule,
  type Alert,
  type AlertDeliveryConfig,
  type AlertStats,
  type HealthCheckResult,
} from './productionAlerts';

// Dashboard
export {
  monitoringDashboardProvider,
  DASHBOARD_TEMPLATES,
  type DashboardData,
  type OverviewMetrics,
  type PerformanceDashboard,
  type ErrorDashboard,
  type EngagementDashboard,
  type SystemDashboard,
  type BusinessDashboard,
  type AlertsDashboard,
  type QuizDashboard,
} from './monitoringDashboard';

// Health check service
export {
  healthCheckService,
  type HealthCheckConfig,
  type SystemHealthReport,
  type ResourceHealthThresholds,
} from './healthCheckService';

// Integration
export {
  monitoringManager,
  initializeMonitoring,
  cleanupMonitoring,
  getMonitoringHealth,
  useMonitoringStatus,
  useMonitoringDashboard,
  useHealthChecks,
  useMetrics,
  usePerformanceMonitoring,
  useAlerts,
  type MonitoringConfig,
  type MonitoringStatus,
} from './monitoringIntegration';

// Legacy quiz metrics (for backward compatibility)
export {
  quizMetricsCollector,
  quizAlertManager,
  type QuizPerformanceMetric,
  type QuizErrorMetric,
  type QuizAlertSeverity,
  type QuizAlertCategory,
} from './quizMetrics';

export {
  type QuizAlertRule,
  type QuizAlert,
  triggerQuizAlert,
  acknowledgeQuizAlert,
  resolveQuizAlert,
  getQuizAlerts,
  getQuizAlertStats,
} from './quizAlerts';