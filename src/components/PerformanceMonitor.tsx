/**
 * Performance Monitor Component
 *
 * Real-time performance monitoring dashboard for development and testing
 * Displays render metrics, context performance, and optimization recommendations
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { usePerformanceMonitor, generatePerformanceReport } from '@/utils/performanceOptimizer';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';

interface PerformanceData {
  componentName: string;
  renderCount: number;
  avgRenderTime: number;
  maxRenderTime: number;
  stateUpdates: number;
  score: number;
}

export const PerformanceMonitor: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const [performanceData, setPerformanceData] = useState<PerformanceData[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<number>(1000);

  // Monitor key components
  const authMetrics = usePerformanceMonitor('AuthContext', visible);
  const quizMetrics = usePerformanceMonitor('QuizFlowContext', visible);
  const progressMetrics = usePerformanceMonitor('QuizProgressContext', visible);

  const updatePerformanceData = useCallback(() => {
    const monitors = [
      { name: 'AuthContext', metrics: authMetrics },
      { name: 'QuizFlowContext', metrics: quizMetrics },
      { name: 'QuizProgressContext', metrics: progressMetrics },
    ];

    const data: PerformanceData[] = monitors.map(({ name, metrics }) => ({
      componentName: name,
      renderCount: metrics.metrics.renderCount,
      avgRenderTime: metrics.metrics.averageRenderTime,
      maxRenderTime: metrics.metrics.maxRenderTime,
      stateUpdates: metrics.metrics.stateUpdateCount,
      score: calculatePerformanceScore(metrics.metrics),
    }));

    setPerformanceData(data);
  }, [authMetrics, quizMetrics, progressMetrics]);

  useEffect(() => {
    if (!visible) return;

    updatePerformanceData();

    const interval = setInterval(updatePerformanceData, refreshInterval);

    return () => clearInterval(interval);
  }, [visible, refreshInterval, updatePerformanceData]);

  const calculatePerformanceScore = (metrics: any): number => {
    let score = 100;

    if (metrics.averageRenderTime > 16) score -= 20;
    if (metrics.averageRenderTime > 50) score -= 30;
    if (metrics.maxRenderTime > 100) score -= 20;
    if (metrics.renderCount > 100) score -= 15;
    if (metrics.stateUpdateCount > 50) score -= 15;

    return Math.max(0, score);
  };

  const getScoreColor = (score: number): string => {
    if (score >= 80) return Colors.secondary;
    if (score >= 60) return Colors.warning;
    return Colors.danger;
  };

  const getScoreLabel = (score: number): string => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Poor';
  };

  const generateOverallReport = useCallback(() => {
    const reports = performanceData.map(data => ({
      componentName: data.componentName,
      metrics: {
        renderCount: data.renderCount,
        lastRenderTime: data.avgRenderTime,
        averageRenderTime: data.avgRenderTime,
        maxRenderTime: data.maxRenderTime,
        minRenderTime: 0,
        stateUpdateCount: data.stateUpdates,
        contextUpdateCount: 0,
      },
      timestamp: Date.now(),
      recommendations: [],
    }));

    return generatePerformanceReport(reports);
  }, [performanceData]);

  if (!visible) return null;

  const overallReport = generateOverallReport();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Performance Monitor</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Text style={styles.closeButtonText}>✕</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Overall Score */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Overall Performance</Text>
          <View style={styles.scoreContainer}>
            <Text style={[styles.scoreValue, { color: getScoreColor(overallReport.overallScore) }]}>
              {overallReport.overallScore}
            </Text>
            <Text style={styles.scoreLabel}>out of 100</Text>
          </View>
          <Text style={[styles.scoreStatus, { color: getScoreColor(overallReport.overallScore) }]}>
            {getScoreLabel(overallReport.overallScore)}
          </Text>
        </View>

        {/* Component Performance */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Component Performance</Text>
          {performanceData.map((data) => (
            <TouchableOpacity
              key={data.componentName}
              style={styles.componentRow}
              onPress={() => setSelectedComponent(
                selectedComponent === data.componentName ? null : data.componentName
              )}
            >
              <View style={styles.componentInfo}>
                <Text style={styles.componentName}>{data.componentName}</Text>
                <Text style={styles.componentScore}>
                  Score: <Text style={{ color: getScoreColor(data.score) }}>{data.score}</Text>
                </Text>
              </View>
              <View style={styles.componentMetrics}>
                <Text style={styles.metricText}>
                  Renders: {data.renderCount}
                </Text>
                <Text style={styles.metricText}>
                  Avg: {data.avgRenderTime.toFixed(2)}ms
                </Text>
                <Text style={styles.metricText}>
                  Max: {data.maxRenderTime.toFixed(2)}ms
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Detailed Metrics */}
        {selectedComponent && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{selectedComponent} Details</Text>
            {performanceData
              .filter(d => d.componentName === selectedComponent)
              .map(data => (
                <View key={data.componentName} style={styles.detailSection}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Render Count:</Text>
                    <Text style={styles.detailValue}>{data.renderCount}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Avg Render Time:</Text>
                    <Text style={styles.detailValue}>{data.avgRenderTime.toFixed(2)}ms</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Max Render Time:</Text>
                    <Text style={styles.detailValue}>{data.maxRenderTime.toFixed(2)}ms</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>State Updates:</Text>
                    <Text style={styles.detailValue}>{data.stateUpdates}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Performance Score:</Text>
                    <Text style={[styles.detailValue, { color: getScoreColor(data.score) }]}>
                      {data.score}/100
                    </Text>
                  </View>
                </View>
              ))}
          </View>
        )}

        {/* Recommendations */}
        {overallReport.criticalIssues.length > 0 && (
          <View style={[styles.card, styles.criticalCard]}>
            <Text style={styles.cardTitle}>Critical Issues</Text>
            {overallReport.criticalIssues.map((issue, index) => (
              <Text key={index} style={styles.issueText}>
                • {issue}
              </Text>
            ))}
          </View>
        )}

        {overallReport.warnings.length > 0 && (
          <View style={[styles.card, styles.warningCard]}>
            <Text style={styles.cardTitle}>Warnings</Text>
            {overallReport.warnings.map((warning, index) => (
              <Text key={index} style={styles.warningText}>
                • {warning}
              </Text>
            ))}
          </View>
        )}

        {overallReport.optimizations.length > 0 && (
          <View style={[styles.card, styles.optimizationCard]}>
            <Text style={styles.cardTitle}>Optimization Opportunities</Text>
            {overallReport.optimizations.map((opt, index) => (
              <Text key={index} style={styles.optimizationText}>
                • {opt}
              </Text>
            ))}
          </View>
        )}

        {/* Refresh Interval */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Refresh Interval</Text>
          <View style={styles.intervalButtons}>
            {[500, 1000, 2000, 5000].map(interval => (
              <TouchableOpacity
                key={interval}
                style={[
                  styles.intervalButton,
                  refreshInterval === interval && styles.intervalButtonActive,
                ]}
                onPress={() => setRefreshInterval(interval)}
              >
                <Text
                  style={[
                    styles.intervalButtonText,
                    refreshInterval === interval && styles.intervalButtonTextActive,
                  ]}
                >
                  {interval}ms
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    zIndex: 9999,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  headerTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  closeButton: {
    padding: Spacing.sm,
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.sm,
  },
  closeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
  },
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginVertical: Spacing.md,
  },
  scoreValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 48,
    marginRight: Spacing.xs,
  },
  scoreLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  scoreStatus: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  componentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  componentInfo: {
    flex: 1,
  },
  componentName: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  componentScore: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  componentMetrics: {
    alignItems: 'flex-end',
  },
  metricText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  detailSection: {
    gap: Spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  detailValue: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  criticalCard: {
    backgroundColor: `${Colors.danger}10`,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  warningCard: {
    backgroundColor: `${Colors.warning}10`,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  optimizationCard: {
    backgroundColor: `${Colors.secondary}10`,
    borderWidth: 1,
    borderColor: Colors.secondary,
  },
  issueText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  warningText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  optimizationText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  intervalButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  intervalButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  intervalButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  intervalButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  intervalButtonTextActive: {
    color: Colors.text.primary,
    fontWeight: '600',
  },
});

export default PerformanceMonitor;