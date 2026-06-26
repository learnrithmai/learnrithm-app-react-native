/**
 * Monitoring Dashboard System
 *
 * Comprehensive dashboard data provider for production monitoring:
 * - Performance metrics visualization
 * - Error rate tracking
 * - User engagement metrics
 * - System health monitoring
 * - Business metrics dashboard
 * - Quiz-specific analytics
 * - Real-time alerts display
 * - Historical trend analysis
 */

import { Platform } from 'react-native';
import { productionMetricsCollector, getMetricsSummary } from './productionMetrics';
import { productionAlertManager, getAlertStats, type AlertStats } from './productionAlerts';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface DashboardData {
  overview: OverviewMetrics;
  performance: PerformanceDashboard;
  errors: ErrorDashboard;
  engagement: EngagementDashboard;
  system: SystemDashboard;
  business: BusinessDashboard;
  alerts: AlertsDashboard;
  quiz: QuizDashboard;
  timestamp: number;
}

export interface OverviewMetrics {
  totalUsers: number;
  activeUsers: number;
  totalQuizzes: number;
  completionRate: number;
  avgScore: number;
  systemHealth: 'healthy' | 'degraded' | 'unhealthy';
  errorRate: number;
  apiResponseTime: number;
  uptime: number;
}

export interface PerformanceDashboard {
  apiResponseTimes: TimeSeriesData;
  screenTransitionTimes: TimeSeriesData;
  operationTimes: TimeSeriesData;
  quizGenerationTimes: TimeSeriesData;
  slowestEndpoints: EndpointPerformance[];
  performanceTrends: TrendData;
}

export interface ErrorDashboard {
  errorRate: TimeSeriesData;
  errorsByType: CategoryData[];
  errorsBySeverity: CategoryData[];
  errorsByUserImpact: CategoryData[];
  recentErrors: ErrorInfo[];
  errorTrends: TrendData;
}

export interface EngagementDashboard {
  dailyActiveUsers: TimeSeriesData;
  sessionDuration: TimeSeriesData;
  screenViews: CategoryData[];
  featureUsage: CategoryData[];
  retentionRate: number;
  dropoffPoints: DropoffPoint[];
}

export interface SystemDashboard {
  resourceUsage: ResourceUsageData;
  apiHealth: APIHealthData;
  serviceStatus: ServiceStatusData;
  storageUsage: StorageUsageData;
  networkStatus: NetworkStatusData;
}

export interface BusinessDashboard {
  subscriptionRate: TimeSeriesData;
  conversionRate: number;
  revenue: TimeSeriesData;
  subscriptionBreakdown: CategoryData[];
  trialConversionRate: number;
  churnRate: number;
}

export interface AlertsDashboard {
  activeAlerts: number;
  recentAlerts: AlertInfo[];
  alertStats: AlertStats;
  alertsBySeverity: CategoryData[];
  alertsByCategory: CategoryData[];
  topAlertRules: AlertRuleStats[];
}

export interface QuizDashboard {
  quizCompletions: TimeSeriesData;
  quizStarts: TimeSeriesData;
  completionRate: TimeSeriesData;
  avgScores: TimeSeriesData;
  quizDifficulty: CategoryData[];
  quizTypeDistribution: CategoryData[];
  topicPerformance: TopicPerformanceData[];
  questionMetrics: QuestionMetrics;
}

// ============================================================================
// DATA STRUCTURES
// ============================================================================

export interface TimeSeriesData {
  labels: string[];
  values: number[];
  unit?: string;
  trend?: 'up' | 'down' | 'stable';
}

export interface CategoryData {
  category: string;
  value: number;
  percentage?: number;
  trend?: 'up' | 'down' | 'stable';
}

export interface EndpointPerformance {
  endpoint: string;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  callCount: number;
  errorRate: number;
}

export interface TrendData {
  period: 'hour' | 'day' | 'week' | 'month';
  change: number;
  changePercentage: number;
  direction: 'up' | 'down' | 'stable';
}

export interface ErrorInfo {
  id: string;
  type: string;
  message: string;
  severity: string;
  timestamp: number;
  count: number;
  userImpact: string;
}

export interface DropoffPoint {
  screen: string;
  dropoffCount: number;
  dropoffRate: number;
  avgTimeBeforeDropoff: number;
}

export interface ResourceUsageData {
  memory: ResourceMetric;
  storage: ResourceMetric;
  cpu?: ResourceMetric;
  network?: ResourceMetric;
}

export interface ResourceMetric {
  current: number;
  max: number;
  percentage: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  status: 'healthy' | 'warning' | 'critical';
}

export interface APIHealthData {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  endpoints: EndpointHealth[];
  lastCheck: number;
}

export interface EndpointHealth {
  endpoint: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  uptime: number;
  errorCount: number;
}

export interface ServiceStatusData {
  api: ServiceStatus;
  database: ServiceStatus;
  storage: ServiceStatus;
  notifications: ServiceStatus;
  analytics: ServiceStatus;
}

export interface ServiceStatus {
  status: 'operational' | 'degraded' | 'down';
  lastCheck: number;
  responseTime?: number;
}

export interface StorageUsageData {
  used: number;
  available: number;
  total: number;
  percentage: number;
  byType: StorageUsageByType[];
}

export interface StorageUsageByType {
  type: string;
  size: number;
  percentage: number;
}

export interface NetworkStatusData {
  status: 'online' | 'slow' | 'offline';
  latency: number;
  bandwidth?: number;
  requestCount: number;
  errorRate: number;
}

export interface AlertInfo {
  id: string;
  title: string;
  severity: string;
  category: string;
  message: string;
  timestamp: number;
  acknowledged: boolean;
  resolved: boolean;
}

export interface AlertRuleStats {
  ruleId: string;
  ruleName: string;
  triggerCount: number;
  lastTriggered: number;
  avgSeverity: string;
}

export interface TopicPerformanceData {
  topic: string;
  quizCount: number;
  avgScore: number;
  completionRate: number;
  avgDuration: number;
  difficulty: string;
}

export interface QuestionMetrics {
  totalAnswered: number;
  correctRate: number;
  avgTimePerQuestion: number;
  hintUsageRate: number;
  skipRate: number;
  difficulty: CategoryData[];
}

// ============================================================================
// DASHBOARD DATA PROVIDER
// ============================================================================

class MonitoringDashboardProvider {
  private cache: DashboardData | null = null;
  private cacheExpiry: number = 0;
  private readonly CACHE_DURATION = 60000; // 1 minute

  /**
   * Get comprehensive dashboard data
   */
  async getDashboardData(forceRefresh = false): Promise<DashboardData> {
    const now = Date.now();

    // Return cached data if still valid
    if (!forceRefresh && this.cache && now < this.cacheExpiry) {
      return this.cache;
    }

    try {
      // Gather all dashboard data
      const [
        overview,
        performance,
        errors,
        engagement,
        system,
        business,
        alerts,
        quiz,
      ] = await Promise.all([
        this.getOverviewMetrics(),
        this.getPerformanceDashboard(),
        this.getErrorDashboard(),
        this.getEngagementDashboard(),
        this.getSystemDashboard(),
        this.getBusinessDashboard(),
        this.getAlertsDashboard(),
        this.getQuizDashboard(),
      ]);

      const dashboardData: DashboardData = {
        overview,
        performance,
        errors,
        engagement,
        system,
        business,
        alerts,
        quiz,
        timestamp: now,
      };

      // Update cache
      this.cache = dashboardData;
      this.cacheExpiry = now + this.CACHE_DURATION;

      return dashboardData;

    } catch (error) {
      console.error('[Dashboard] Failed to get dashboard data:', error);

      // Return cached data if available, even if expired
      if (this.cache) {
        return this.cache;
      }

      // Return empty dashboard data
      return this.getEmptyDashboardData();
    }
  }

  // ============================================================================
  // OVERVIEW METRICS
  // ============================================================================

  private async getOverviewMetrics(): Promise<OverviewMetrics> {
    try {
      const metrics = await getMetricsSummary();

      return {
        totalUsers: 0, // Get from analytics
        activeUsers: 0, // Get from analytics
        totalQuizzes: metrics.quiz.count || 0,
        completionRate: this.calculateCompletionRate(metrics.quiz),
        avgScore: 0, // Get from quiz metrics
        systemHealth: 'healthy', // From health checks
        errorRate: this.calculateErrorRate(metrics.errors),
        apiResponseTime: this.calculateAvgResponseTime(metrics.performance),
        uptime: 99.9, // Calculate from uptime tracking
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get overview metrics:', error);
      return this.getEmptyOverviewMetrics();
    }
  }

  // ============================================================================
  // PERFORMANCE DASHBOARD
  // ============================================================================

  private async getPerformanceDashboard(): Promise<PerformanceDashboard> {
    try {
      const performanceMetrics = await productionMetricsCollector.getMetrics('performance', 200);

      return {
        apiResponseTimes: this.getTimeSeriesData(performanceMetrics.filter(m => m.category === 'api'), 'duration'),
        screenTransitionTimes: this.getTimeSeriesData(performanceMetrics.filter(m => m.category === 'screen'), 'duration'),
        operationTimes: this.getTimeSeriesData(performanceMetrics.filter(m => m.category === 'operation'), 'duration'),
        quizGenerationTimes: this.getTimeSeriesData(performanceMetrics.filter(m => m.name === 'quiz_generation'), 'duration'),
        slowestEndpoints: this.getSlowestEndpoints(performanceMetrics),
        performanceTrends: this.calculatePerformanceTrends(performanceMetrics),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get performance dashboard:', error);
      return this.getEmptyPerformanceDashboard();
    }
  }

  // ============================================================================
  // ERROR DASHBOARD
  // ============================================================================

  private async getErrorDashboard(): Promise<ErrorDashboard> {
    try {
      const errorMetrics = await productionMetricsCollector.getMetrics('errors', 100);

      return {
        errorRate: this.getErrorRateTimeSeries(errorMetrics),
        errorsByType: this.groupErrorsByType(errorMetrics),
        errorsBySeverity: this.groupErrorsBySeverity(errorMetrics),
        errorsByUserImpact: this.groupErrorsByUserImpact(errorMetrics),
        recentErrors: this.getRecentErrors(errorMetrics),
        errorTrends: this.calculateErrorTrends(errorMetrics),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get error dashboard:', error);
      return this.getEmptyErrorDashboard();
    }
  }

  // ============================================================================
  // ENGAGEMENT DASHBOARD
  // ============================================================================

  private async getEngagementDashboard(): Promise<EngagementDashboard> {
    try {
      const behaviorMetrics = await productionMetricsCollector.getMetrics('behavior', 200);

      return {
        dailyActiveUsers: await this.getDailyActiveUsers(),
        sessionDuration: this.getSessionDurationData(behaviorMetrics),
        screenViews: this.getScreenViewsData(behaviorMetrics),
        featureUsage: this.getFeatureUsageData(behaviorMetrics),
        retentionRate: await this.calculateRetentionRate(),
        dropoffPoints: await this.identifyDropoffPoints(behaviorMetrics),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get engagement dashboard:', error);
      return this.getEmptyEngagementDashboard();
    }
  }

  // ============================================================================
  // SYSTEM DASHBOARD
  // ============================================================================

  private async getSystemDashboard(): Promise<SystemDashboard> {
    try {
      const resourceMetrics = await productionMetricsCollector.getMetrics('resources', 50);
      const apiMetrics = await productionMetricsCollector.getMetrics('api', 50);

      return {
        resourceUsage: this.getResourceUsageData(resourceMetrics),
        apiHealth: await this.getAPIHealthData(apiMetrics),
        serviceStatus: await this.getServiceStatusData(),
        storageUsage: await this.getStorageUsageData(),
        networkStatus: await this.getNetworkStatusData(),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get system dashboard:', error);
      return this.getEmptySystemDashboard();
    }
  }

  // ============================================================================
  // BUSINESS DASHBOARD
  // ============================================================================

  private async getBusinessDashboard(): Promise<BusinessDashboard> {
    try {
      const businessMetrics = await productionMetricsCollector.getMetrics('business', 100);

      return {
        subscriptionRate: this.getTimeSeriesData(businessMetrics.filter(m => m.eventType === 'subscription_start'), 'value'),
        conversionRate: await this.calculateConversionRate(),
        revenue: this.getTimeSeriesData(businessMetrics.filter(m => m.eventType === 'subscription_start'), 'value'),
        subscriptionBreakdown: await this.getSubscriptionBreakdown(),
        trialConversionRate: await this.calculateTrialConversionRate(),
        churnRate: await this.calculateChurnRate(),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get business dashboard:', error);
      return this.getEmptyBusinessDashboard();
    }
  }

  // ============================================================================
  // ALERTS DASHBOARD
  // ============================================================================

  private async getAlertsDashboard(): Promise<AlertsDashboard> {
    try {
      const alerts = productionAlertManager.getAlerts({ limit: 100 });
      const alertStats = productionAlertManager.getAlertStats();

      return {
        activeAlerts: alertStats.active,
        recentAlerts: alerts.slice(0, 10).map(alert => ({
          id: alert.id,
          title: alert.title,
          severity: alert.severity,
          category: alert.category,
          message: alert.message,
          timestamp: alert.timestamp,
          acknowledged: alert.acknowledged,
          resolved: alert.resolved,
        })),
        alertStats,
        alertsBySeverity: this.getAlertsBySeverity(alerts),
        alertsByCategory: this.getAlertsByCategory(alerts),
        topAlertRules: await this.getTopAlertRules(),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get alerts dashboard:', error);
      return this.getEmptyAlertsDashboard();
    }
  }

  // ============================================================================
  // QUIZ DASHBOARD
  // ============================================================================

  private async getQuizDashboard(): Promise<QuizDashboard> {
    try {
      const quizMetrics = await productionMetricsCollector.getMetrics('quiz', 200);

      return {
        quizCompletions: this.getQuizCompletionsTimeSeries(quizMetrics),
        quizStarts: this.getQuizStartsTimeSeries(quizMetrics),
        completionRate: await this.getQuizCompletionRateTimeSeries(quizMetrics),
        avgScores: await this.getAvgScoresTimeSeries(quizMetrics),
        quizDifficulty: this.getQuizDifficultyData(quizMetrics),
        quizTypeDistribution: this.getQuizTypeDistribution(quizMetrics),
        topicPerformance: await this.getTopicPerformance(quizMetrics),
        questionMetrics: this.getQuestionMetrics(quizMetrics),
      };

    } catch (error) {
      console.error('[Dashboard] Failed to get quiz dashboard:', error);
      return this.getEmptyQuizDashboard();
    }
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private getTimeSeriesData(metrics: any[], valueField: string): TimeSeriesData {
    // Group by time buckets (hourly for last 24 hours)
    const timeBuckets = this.groupByTimeBucket(metrics, 'hour');
    const labels = Object.keys(timeBuckets).sort();
    const values = labels.map(label => {
      const bucket = timeBuckets[label];
      const sum = bucket.reduce((acc: number, m: any) => acc + (m[valueField] || 0), 0);
      return Math.round(sum / bucket.length);
    });

    return {
      labels,
      values,
      unit: valueField === 'duration' ? 'ms' : undefined,
    };
  }

  private groupByTimeBucket(metrics: any[], bucketSize: 'hour' | 'day'): Record<string, any[]> {
    const buckets: Record<string, any[]> = {};

    for (const metric of metrics) {
      const date = new Date(metric.timestamp);
      const key = bucketSize === 'hour'
        ? `${date.getHours()}:00`
        : `${date.getMonth() + 1}/${date.getDate()}`;

      if (!buckets[key]) {
        buckets[key] = [];
      }
      buckets[key].push(metric);
    }

    return buckets;
  }

  private calculateCompletionRate(quizMetrics: any): number {
    if (!quizMetrics || quizMetrics.count === 0) return 0;

    const starts = quizMetrics.byEventType?.quiz_start || 0;
    const completions = quizMetrics.byEventType?.quiz_complete || 0;

    return starts > 0 ? Math.round((completions / starts) * 100) : 0;
  }

  private calculateErrorRate(errorMetrics: any): number {
    if (!errorMetrics || errorMetrics.count === 0) return 0;

    // Calculate error rate over last hour
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    const recentErrors = errorMetrics.recent?.filter((e: any) => e.timestamp > oneHourAgo) || [];

    return Math.round((recentErrors.length / 60) * 100); // Errors per minute
  }

  private calculateAvgResponseTime(performanceMetrics: any): number {
    if (!performanceMetrics || performanceMetrics.count === 0) return 0;

    const apiMetrics = performanceMetrics.byCategory?.api || [];
    if (apiMetrics.length === 0) return 0;

    return Math.round(performanceMetrics.avgDuration || 0);
  }

  private getSlowestEndpoints(metrics: any[]): EndpointPerformance[] {
    const apiMetrics = metrics.filter(m => m.category === 'api');
    const endpointMap = new Map<string, any[]>();

    for (const metric of apiMetrics) {
      const endpoint = metric.metadata?.endpoint || metric.name;
      if (!endpointMap.has(endpoint)) {
        endpointMap.set(endpoint, []);
      }
      endpointMap.get(endpoint)!.push(metric);
    }

    return Array.from(endpointMap.entries())
      .map(([endpoint, metrics]) => ({
        endpoint,
        avgResponseTime: Math.round(metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length),
        maxResponseTime: Math.round(Math.max(...metrics.map(m => m.duration))),
        minResponseTime: Math.round(Math.min(...metrics.map(m => m.duration))),
        callCount: metrics.length,
        errorRate: 0, // Calculate from API metrics
      }))
      .sort((a, b) => b.avgResponseTime - a.avgResponseTime)
      .slice(0, 10);
  }

  private calculatePerformanceTrends(metrics: any[]): TrendData {
    // Calculate trend comparing last 24 hours to previous 24 hours
    const now = Date.now();
    const last24h = metrics.filter(m => m.timestamp > now - (24 * 60 * 60 * 1000));
    const previous24h = metrics.filter(m => m.timestamp > now - (48 * 60 * 60 * 1000) && m.timestamp <= now - (24 * 60 * 60 * 1000));

    const last24hAvg = last24h.length > 0 ? last24h.reduce((sum, m) => sum + m.duration, 0) / last24h.length : 0;
    const previous24hAvg = previous24h.length > 0 ? previous24h.reduce((sum, m) => sum + m.duration, 0) / previous24h.length : 0;

    const change = last24hAvg - previous24hAvg;
    const changePercentage = previous24hAvg > 0 ? Math.round((change / previous24hAvg) * 100) : 0;

    return {
      period: 'day',
      change: Math.round(change),
      changePercentage,
      direction: changePercentage > 5 ? 'up' : changePercentage < -5 ? 'down' : 'stable',
    };
  }

  private getErrorRateTimeSeries(errorMetrics: any[]): TimeSeriesData {
    const timeBuckets = this.groupByTimeBucket(errorMetrics, 'hour');
    const labels = Object.keys(timeBuckets).sort();
    const values = labels.map(label => timeBuckets[label].length);

    return { labels, values };
  }

  private groupErrorsByType(errorMetrics: any[]): CategoryData[] {
    const typeMap = new Map<string, number>();

    for (const error of errorMetrics) {
      const type = error.errorType || 'unknown';
      typeMap.set(type, (typeMap.get(type) || 0) + 1);
    }

    return Array.from(typeMap.entries())
      .map(([type, count]) => ({
        category: type,
        value: count,
        percentage: Math.round((count / errorMetrics.length) * 100),
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }

  private groupErrorsBySeverity(errorMetrics: any[]): CategoryData[] {
    const severityMap = new Map<string, number>();

    for (const error of errorMetrics) {
      const severity = error.severity || 'unknown';
      severityMap.set(severity, (severityMap.get(severity) || 0) + 1);
    }

    return Array.from(severityMap.entries())
      .map(([severity, count]) => ({
        category: severity,
        value: count,
        percentage: Math.round((count / errorMetrics.length) * 100),
      }))
      .sort((a, b) => b.value - a.value);
  }

  private groupErrorsByUserImpact(errorMetrics: any[]): CategoryData[] {
    const impactMap = new Map<string, number>();

    for (const error of errorMetrics) {
      const impact = error.userImpact || 'unknown';
      impactMap.set(impact, (impactMap.get(impact) || 0) + 1);
    }

    return Array.from(impactMap.entries())
      .map(([impact, count]) => ({
        category: impact,
        value: count,
        percentage: Math.round((count / errorMetrics.length) * 100),
      }))
      .sort((a, b) => b.value - a.value);
  }

  private getRecentErrors(errorMetrics: any[]): ErrorInfo[] {
    return errorMetrics
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 20)
      .map(error => ({
        id: `error_${error.timestamp}`,
        type: error.errorType,
        message: error.errorMessage,
        severity: error.severity,
        timestamp: error.timestamp,
        count: 1,
        userImpact: error.userImpact,
      }));
  }

  private calculateErrorTrends(errorMetrics: any[]): TrendData {
    const now = Date.now();
    const last24h = errorMetrics.filter(m => m.timestamp > now - (24 * 60 * 60 * 1000));
    const previous24h = errorMetrics.filter(m => m.timestamp > now - (48 * 60 * 60 * 1000) && m.timestamp <= now - (24 * 60 * 60 * 1000));

    const change = last24h.length - previous24h.length;
    const changePercentage = previous24h.length > 0 ? Math.round((change / previous24h.length) * 100) : 0;

    return {
      period: 'day',
      change,
      changePercentage,
      direction: changePercentage > 5 ? 'up' : changePercentage < -5 ? 'down' : 'stable',
    };
  }

  private async getDailyActiveUsers(): Promise<TimeSeriesData> {
    // Implement with actual analytics data
    return {
      labels: [],
      values: [],
    };
  }

  private getSessionDurationData(behaviorMetrics: any[]): TimeSeriesData {
    // Extract session duration data
    return this.getTimeSeriesData(behaviorMetrics.filter(m => m.eventType === 'session_end'), 'duration');
  }

  private getScreenViewsData(behaviorMetrics: any[]): CategoryData[] {
    const screenMap = new Map<string, number>();

    for (const metric of behaviorMetrics) {
      if (metric.eventType === 'screen_view' && metric.screen) {
        screenMap.set(metric.screen, (screenMap.get(metric.screen) || 0) + 1);
      }
    }

    return Array.from(screenMap.entries())
      .map(([screen, count]) => ({
        category: screen,
        value: count,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }

  private getFeatureUsageData(behaviorMetrics: any[]): CategoryData[] {
    const featureMap = new Map<string, number>();

    for (const metric of behaviorMetrics) {
      if (metric.eventType === 'feature_usage' && metric.metadata?.featureName) {
        featureMap.set(metric.metadata.featureName, (featureMap.get(metric.metadata.featureName) || 0) + 1);
      }
    }

    return Array.from(featureMap.entries())
      .map(([feature, count]) => ({
        category: feature,
        value: count,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }

  private async calculateRetentionRate(): Promise<number> {
    // Implement with actual analytics data
    return 0;
  }

  private async identifyDropoffPoints(behaviorMetrics: any[]): Promise<DropoffPoint[]> {
    // Analyze user flow to identify dropoff points
    return [];
  }

  private getResourceUsageData(resourceMetrics: any[]): ResourceUsageData {
    const latestMemory = resourceMetrics.filter(m => m.resourceType === 'memory').slice(-1)[0];
    const latestStorage = resourceMetrics.filter(m => m.resourceType === 'storage').slice(-1)[0];

    return {
      memory: {
        current: latestMemory?.value || 0,
        max: 100,
        percentage: latestMemory?.value || 0,
        unit: latestMemory?.unit || '%',
        trend: 'stable',
        status: latestMemory?.value > 90 ? 'critical' : latestMemory?.value > 70 ? 'warning' : 'healthy',
      },
      storage: {
        current: latestStorage?.value || 0,
        max: 100,
        percentage: latestStorage?.value || 0,
        unit: latestStorage?.unit || '%',
        trend: 'stable',
        status: latestStorage?.value > 95 ? 'critical' : latestStorage?.value > 80 ? 'warning' : 'healthy',
      },
    };
  }

  private async getAPIHealthData(apiMetrics: any[]): Promise<APIHealthData> {
    const endpointMap = new Map<string, any[]>();

    for (const metric of apiMetrics) {
      const endpoint = metric.endpoint || 'unknown';
      if (!endpointMap.has(endpoint)) {
        endpointMap.set(endpoint, []);
      }
      endpointMap.get(endpoint)!.push(metric);
    }

    const endpoints = Array.from(endpointMap.entries()).map(([endpoint, metrics]) => {
      const successRate = metrics.filter(m => m.success).length / metrics.length;
      const avgResponseTime = metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length;

      return {
        endpoint,
        status: successRate > 0.95 ? 'healthy' : successRate > 0.75 ? 'degraded' : 'unhealthy',
        responseTime: Math.round(avgResponseTime),
        uptime: Math.round(successRate * 100),
        errorCount: metrics.filter(m => !m.success).length,
      };
    });

    const overallHealthy = endpoints.every(e => e.status === 'healthy');

    return {
      overall: overallHealthy ? 'healthy' : endpoints.some(e => e.status === 'unhealthy') ? 'unhealthy' : 'degraded',
      endpoints,
      lastCheck: Date.now(),
    };
  }

  private async getServiceStatusData(): Promise<ServiceStatusData> {
    // Implement actual service health checks
    return {
      api: { status: 'operational', lastCheck: Date.now() },
      database: { status: 'operational', lastCheck: Date.now() },
      storage: { status: 'operational', lastCheck: Date.now() },
      notifications: { status: 'operational', lastCheck: Date.now() },
      analytics: { status: 'operational', lastCheck: Date.now() },
    };
  }

  private async getStorageUsageData(): Promise<StorageUsageData> {
    // Implement actual storage usage tracking
    return {
      used: 0,
      available: 0,
      total: 0,
      percentage: 0,
      byType: [],
    };
  }

  private async getNetworkStatusData(): Promise<NetworkStatusData> {
    // Implement actual network status monitoring
    return {
      status: 'online',
      latency: 0,
      requestCount: 0,
      errorRate: 0,
    };
  }

  private async calculateConversionRate(): Promise<number> {
    // Implement with actual business metrics
    return 0;
  }

  private async getSubscriptionBreakdown(): Promise<CategoryData[]> {
    // Implement with actual subscription data
    return [];
  }

  private async calculateTrialConversionRate(): Promise<number> {
    // Implement with actual trial data
    return 0;
  }

  private async calculateChurnRate(): Promise<number> {
    // Implement with actual churn data
    return 0;
  }

  private getAlertsBySeverity(alerts: any[]): CategoryData[] {
    const severityMap = new Map<string, number>();

    for (const alert of alerts) {
      const severity = alert.severity;
      severityMap.set(severity, (severityMap.get(severity) || 0) + 1);
    }

    return Array.from(severityMap.entries())
      .map(([severity, count]) => ({
        category: severity,
        value: count,
      }))
      .sort((a, b) => b.value - a.value);
  }

  private getAlertsByCategory(alerts: any[]): CategoryData[] {
    const categoryMap = new Map<string, number>();

    for (const alert of alerts) {
      const category = alert.category;
      categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
    }

    return Array.from(categoryMap.entries())
      .map(([category, count]) => ({
        category: category,
        value: count,
      }))
      .sort((a, b) => b.value - a.value);
  }

  private async getTopAlertRules(): Promise<AlertRuleStats[]> {
    // Implement with actual alert rule statistics
    return [];
  }

  private getQuizCompletionsTimeSeries(quizMetrics: any[]): TimeSeriesData {
    const completions = quizMetrics.filter(m => m.eventType === 'quiz_complete');
    return this.getTimeSeriesData(completions, 'timestamp');
  }

  private getQuizStartsTimeSeries(quizMetrics: any[]): TimeSeriesData {
    const starts = quizMetrics.filter(m => m.eventType === 'quiz_start');
    return this.getTimeSeriesData(starts, 'timestamp');
  }

  private async getQuizCompletionRateTimeSeries(quizMetrics: any[]): Promise<TimeSeriesData> {
    // Calculate completion rate over time
    return {
      labels: [],
      values: [],
    };
  }

  private async getAvgScoresTimeSeries(quizMetrics: any[]): Promise<TimeSeriesData> {
    // Calculate average scores over time
    return {
      labels: [],
      values: [],
    };
  }

  private getQuizDifficultyData(quizMetrics: any[]): CategoryData[] {
    const difficultyMap = new Map<string, number>();

    for (const metric of quizMetrics) {
      if (metric.metadata?.difficulty) {
        const difficulty = metric.metadata.difficulty;
        difficultyMap.set(difficulty, (difficultyMap.get(difficulty) || 0) + 1);
      }
    }

    return Array.from(difficultyMap.entries())
      .map(([difficulty, count]) => ({
        category: difficulty,
        value: count,
      }))
      .sort((a, b) => b.value - a.value);
  }

  private getQuizTypeDistribution(quizMetrics: any[]): CategoryData[] {
    const typeMap = new Map<string, number>();

    for (const metric of quizMetrics) {
      const type = metric.quizType || 'unknown';
      typeMap.set(type, (typeMap.get(type) || 0) + 1);
    }

    return Array.from(typeMap.entries())
      .map(([type, count]) => ({
        category: type,
        value: count,
      }))
      .sort((a, b) => b.value - a.value);
  }

  private async getTopicPerformance(quizMetrics: any[]): Promise<TopicPerformanceData[]> {
    // Calculate performance by topic
    return [];
  }

  private getQuestionMetrics(quizMetrics: any[]): QuestionMetrics {
    const answered = quizMetrics.filter(m => m.eventType === 'question_answer');

    return {
      totalAnswered: answered.length,
      correctRate: 0,
      avgTimePerQuestion: 0,
      hintUsageRate: 0,
      skipRate: 0,
      difficulty: [],
    };
  }

  // ============================================================================
  // EMPTY DATA FALLBACKS
  // ============================================================================

  private getEmptyDashboardData(): DashboardData {
    return {
      overview: this.getEmptyOverviewMetrics(),
      performance: this.getEmptyPerformanceDashboard(),
      errors: this.getEmptyErrorDashboard(),
      engagement: this.getEmptyEngagementDashboard(),
      system: this.getEmptySystemDashboard(),
      business: this.getEmptyBusinessDashboard(),
      alerts: this.getEmptyAlertsDashboard(),
      quiz: this.getEmptyQuizDashboard(),
      timestamp: Date.now(),
    };
  }

  private getEmptyOverviewMetrics(): OverviewMetrics {
    return {
      totalUsers: 0,
      activeUsers: 0,
      totalQuizzes: 0,
      completionRate: 0,
      avgScore: 0,
      systemHealth: 'healthy',
      errorRate: 0,
      apiResponseTime: 0,
      uptime: 0,
    };
  }

  private getEmptyPerformanceDashboard(): PerformanceDashboard {
    return {
      apiResponseTimes: { labels: [], values: [] },
      screenTransitionTimes: { labels: [], values: [] },
      operationTimes: { labels: [], values: [] },
      quizGenerationTimes: { labels: [], values: [] },
      slowestEndpoints: [],
      performanceTrends: { period: 'day', change: 0, changePercentage: 0, direction: 'stable' },
    };
  }

  private getEmptyErrorDashboard(): ErrorDashboard {
    return {
      errorRate: { labels: [], values: [] },
      errorsByType: [],
      errorsBySeverity: [],
      errorsByUserImpact: [],
      recentErrors: [],
      errorTrends: { period: 'day', change: 0, changePercentage: 0, direction: 'stable' },
    };
  }

  private getEmptyEngagementDashboard(): EngagementDashboard {
    return {
      dailyActiveUsers: { labels: [], values: [] },
      sessionDuration: { labels: [], values: [] },
      screenViews: [],
      featureUsage: [],
      retentionRate: 0,
      dropoffPoints: [],
    };
  }

  private getEmptySystemDashboard(): SystemDashboard {
    return {
      resourceUsage: {
        memory: { current: 0, max: 100, percentage: 0, unit: '%', trend: 'stable', status: 'healthy' },
        storage: { current: 0, max: 100, percentage: 0, unit: '%', trend: 'stable', status: 'healthy' },
      },
      apiHealth: { overall: 'healthy', endpoints: [], lastCheck: Date.now() },
      serviceStatus: {
        api: { status: 'operational', lastCheck: Date.now() },
        database: { status: 'operational', lastCheck: Date.now() },
        storage: { status: 'operational', lastCheck: Date.now() },
        notifications: { status: 'operational', lastCheck: Date.now() },
        analytics: { status: 'operational', lastCheck: Date.now() },
      },
      storageUsage: { used: 0, available: 0, total: 0, percentage: 0, byType: [] },
      networkStatus: { status: 'online', latency: 0, requestCount: 0, errorRate: 0 },
    };
  }

  private getEmptyBusinessDashboard(): BusinessDashboard {
    return {
      subscriptionRate: { labels: [], values: [] },
      conversionRate: 0,
      revenue: { labels: [], values: [] },
      subscriptionBreakdown: [],
      trialConversionRate: 0,
      churnRate: 0,
    };
  }

  private getEmptyAlertsDashboard(): AlertsDashboard {
    return {
      activeAlerts: 0,
      recentAlerts: [],
      alertStats: {
        total: 0,
        bySeverity: { info: 0, warning: 0, error: 0, critical: 0 },
        byCategory: {
          performance: 0,
          error: 0,
          engagement: 0,
          system: 0,
          security: 0,
          business: 0,
          quiz: 0,
        },
        active: 0,
        acknowledged: 0,
        resolved: 0,
      },
      alertsBySeverity: [],
      alertsByCategory: [],
      topAlertRules: [],
    };
  }

  private getEmptyQuizDashboard(): QuizDashboard {
    return {
      quizCompletions: { labels: [], values: [] },
      quizStarts: { labels: [], values: [] },
      completionRate: { labels: [], values: [] },
      avgScores: { labels: [], values: [] },
      quizDifficulty: [],
      quizTypeDistribution: [],
      topicPerformance: [],
      questionMetrics: {
        totalAnswered: 0,
        correctRate: 0,
        avgTimePerQuestion: 0,
        hintUsageRate: 0,
        skipRate: 0,
        difficulty: [],
      },
    };
  }

  /**
   * Clear cached data
   */
  clearCache(): void {
    this.cache = null;
    this.cacheExpiry = 0;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const monitoringDashboardProvider = new MonitoringDashboardProvider();

// ============================================================================
// DASHBOARD TEMPLATES
// ============================================================================

export const DASHBOARD_TEMPLATES = {
  OVERVIEW: {
    name: 'Overview',
    description: 'High-level system health and key metrics',
    refreshInterval: 60000, // 1 minute
    widgets: [
      { type: 'metric', metric: 'totalUsers', title: 'Total Users' },
      { type: 'metric', metric: 'activeUsers', title: 'Active Users' },
      { type: 'metric', metric: 'systemHealth', title: 'System Health' },
      { type: 'metric', metric: 'errorRate', title: 'Error Rate' },
      { type: 'chart', chart: 'apiResponseTime', title: 'API Response Time' },
      { type: 'chart', chart: 'errorRate', title: 'Error Rate Trend' },
    ],
  },

  PERFORMANCE: {
    name: 'Performance',
    description: 'Detailed performance metrics and trends',
    refreshInterval: 30000, // 30 seconds
    widgets: [
      { type: 'chart', chart: 'apiResponseTimes', title: 'API Response Times' },
      { type: 'chart', chart: 'screenTransitionTimes', title: 'Screen Transition Times' },
      { type: 'chart', chart: 'quizGenerationTimes', title: 'Quiz Generation Times' },
      { type: 'table', table: 'slowestEndpoints', title: 'Slowest Endpoints' },
      { type: 'metric', metric: 'performanceTrend', title: 'Performance Trend' },
    ],
  },

  ERRORS: {
    name: 'Errors',
    description: 'Error tracking and analysis',
    refreshInterval: 30000, // 30 seconds
    widgets: [
      { type: 'metric', metric: 'errorRate', title: 'Current Error Rate' },
      { type: 'chart', chart: 'errorRate', title: 'Error Rate Trend' },
      { type: 'chart', chart: 'errorsByType', title: 'Errors by Type' },
      { type: 'chart', chart: 'errorsBySeverity', title: 'Errors by Severity' },
      { type: 'table', table: 'recentErrors', title: 'Recent Errors' },
    ],
  },

  QUIZ: {
    name: 'Quiz Analytics',
    description: 'Quiz-specific metrics and performance',
    refreshInterval: 60000, // 1 minute
    widgets: [
      { type: 'metric', metric: 'totalQuizzes', title: 'Total Quizzes' },
      { type: 'metric', metric: 'completionRate', title: 'Completion Rate' },
      { type: 'chart', chart: 'quizCompletions', title: 'Quiz Completions' },
      { type: 'chart', chart: 'completionRate', title: 'Completion Rate Trend' },
      { type: 'chart', chart: 'avgScores', title: 'Average Scores' },
      { type: 'chart', chart: 'quizDifficulty', title: 'Quiz Difficulty Distribution' },
    ],
  },

  ALERTS: {
    name: 'Alerts',
    description: 'Active and recent alerts',
    refreshInterval: 15000, // 15 seconds
    widgets: [
      { type: 'metric', metric: 'activeAlerts', title: 'Active Alerts' },
      { type: 'table', table: 'recentAlerts', title: 'Recent Alerts' },
      { type: 'chart', chart: 'alertsBySeverity', title: 'Alerts by Severity' },
      { type: 'chart', chart: 'alertsByCategory', title: 'Alerts by Category' },
    ],
  },
};