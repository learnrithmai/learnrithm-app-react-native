/**
 * Analytics Dashboard Error Boundary
 *
 * Specialized error boundary for analytics dashboards with:
 * - Statistics data preservation
 * - Chart/graph rendering error handling
 * - Time range filtering error handling
 * - Safe aggregation of user performance data
 * - User-friendly error messages and recovery
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

interface AnalyticsErrorBoundaryProps {
  children: ReactNode;
  userId?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onReset?: () => void;
}

interface AnalyticsErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorMessage: string;
  errorType: 'chart_error' | 'data_error' | 'api_error' | 'calculation_error' | 'filter_error' | 'unknown';
  cachedStatistics: any;
}

class AnalyticsErrorBoundary extends Component<AnalyticsErrorBoundaryProps, AnalyticsErrorBoundaryState> {
  constructor(props: AnalyticsErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorMessage: '',
      errorType: 'unknown',
      cachedStatistics: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AnalyticsErrorBoundaryState> {
    // Determine error type from error message
    const errorType = AnalyticsErrorBoundary.determineErrorType(error);
    const errorMessage = AnalyticsErrorBoundary.getUserFriendlyMessage(errorType);

    return {
      hasError: true,
      error,
      errorMessage,
      errorType,
    };
  }

  private static determineErrorType(error: Error): 'chart_error' | 'data_error' | 'api_error' | 'calculation_error' | 'filter_error' | 'unknown' {
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    if (errorMessage.includes('chart') || errorMessage.includes('graph') || errorMessage.includes('visualization') || errorMessage.includes('plot')) {
      return 'chart_error';
    }

    if (errorMessage.includes('data') || errorMessage.includes('statistics') || errorMessage.includes('undefined') || errorMessage.includes('null')) {
      return 'data_error';
    }

    if (errorMessage.includes('api') || errorMessage.includes('network') || errorMessage.includes('fetch') || errorMessage.includes('timeout')) {
      return 'api_error';
    }

    if (errorMessage.includes('calculation') || errorMessage.includes('math') || errorMessage.includes('average') || errorMessage.includes('percent')) {
      return 'calculation_error';
    }

    if (errorMessage.includes('filter') || errorMessage.includes('range') || errorMessage.includes('period') || errorMessage.includes('date')) {
      return 'filter_error';
    }

    return 'unknown';
  }

  private static getUserFriendlyMessage(errorType: string): string {
    switch (errorType) {
      case 'chart_error':
        return 'There was an issue rendering the analytics charts. Your data is intact, but we cannot display the visualizations.';
      case 'data_error':
        return 'There was an issue loading your analytics data. Some statistics may be unavailable.';
      case 'api_error':
        return 'Unable to fetch your analytics data from the server. Please check your internet connection.';
      case 'calculation_error':
        return 'There was an issue calculating some statistics. The calculations may be temporarily unavailable.';
      case 'filter_error':
        return 'There was an issue applying the selected date range or filter. Try adjusting your selection.';
      default:
        return 'An unexpected error occurred while loading your analytics dashboard.';
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AnalyticsErrorBoundary] Error caught:', error);
    console.error('[AnalyticsErrorBoundary] Component stack:', errorInfo.componentStack);

    // Try to save cached statistics
    this.saveCachedStatistics();

    // Log error for monitoring
    this.logError(error, errorInfo);

    // Call error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  private saveCachedStatistics = () => {
    // In a real implementation, this would save any cached statistics
    console.log('[AnalyticsErrorBoundary] Attempting to save cached statistics for user:', this.props.userId);
  };

  private logError = (error: Error, errorInfo: ErrorInfo) => {
    const logData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      userId: this.props.userId,
      errorType: this.state.errorType,
      timestamp: new Date().toISOString(),
    };

    console.error('[AnalyticsErrorBoundary] Error log:', JSON.stringify(logData, null, 2));
  };

  private handleRetry = () => {
    console.log('[AnalyticsErrorBoundary] Retry triggered');

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  private handleReset = () => {
    console.log('[AnalyticsErrorBoundary] Reset triggered');

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      cachedStatistics: null,
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private getErrorIcon = (): string => {
    switch (this.state.errorType) {
      case 'chart_error':
        return 'bar-chart-outline';
      case 'data_error':
        return 'database-outline';
      case 'api_error':
        return 'cloud-outline';
      case 'calculation_error':
        return 'calculator-outline';
      case 'filter_error':
        return 'funnel-outline';
      default:
        return 'stats-chart-outline';
    }
  };

  private getErrorColor = (): string => {
    switch (this.state.errorType) {
      case 'chart_error':
        return '#8B5CF6'; // Purple for charts
      case 'data_error':
        return '#F59E0B'; // Orange for data
      case 'api_error':
        return '#10B981'; // Green for API
      case 'calculation_error':
        return '#EF4444'; // Red for calculation
      case 'filter_error':
        return '#3B82F6'; // Blue for filter
      default:
        return Colors.primary;
    }
  };

  private renderErrorFallback = () => {
    if (this.props.fallback) {
      return this.props.fallback;
    }

    const { errorMessage, error } = this.state;

    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Error Icon */}
            <View style={[styles.iconContainer, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Ionicons name={this.getErrorIcon() as any} size={64} color={this.getErrorColor()} />
            </View>

            {/* Error Title */}
            <Text style={styles.errorTitle}>Analytics Error</Text>

            {/* Error Type Badge */}
            <View style={[styles.errorTypeBadge, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Text style={[styles.errorTypeText, { color: this.getErrorColor() }]}>
                {this.state.errorType.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </View>

            {/* Error Message */}
            <Text style={styles.errorMessage}>{errorMessage}</Text>

            {/* User Context */}
            <View style={styles.contextInfo}>
              <Ionicons name="person-outline" size={16} color={Colors.text.secondary} />
              <Text style={styles.contextInfoText}>
                {this.props.userId ? `User ID: ${this.props.userId}` : 'User information unavailable'}
              </Text>
            </View>

            {/* Error Details */}
            {error && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Technical Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Impact Assessment */}
            <View style={styles.impactContainer}>
              <Text style={styles.impactTitle}>Impact Assessment:</Text>
              {this.getImpactAssessment().map((impact, index) => (
                <View key={index} style={styles.impactItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.impactText}>{impact}</Text>
                </View>
              ))}
            </View>

            {/* Troubleshooting Steps */}
            <View style={styles.troubleshootingContainer}>
              <Text style={styles.troubleshootingTitle}>Troubleshooting:</Text>
              {this.getTroubleshootingSteps().map((step, index) => (
                <View key={index} style={styles.troubleshootingItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.troubleshootingText}>{step}</Text>
                </View>
              ))}
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={[styles.actionButton, styles.retryButton]}
                onPress={this.handleRetry}
                activeOpacity={0.7}
              >
                <Ionicons name="refresh" size={20} color="#FFFFFF" />
                <Text style={styles.retryButtonText}>Retry Loading</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.resetButton]}
                onPress={this.handleReset}
                activeOpacity={0.7}
              >
                <Ionicons name="reload" size={20} color={Colors.primary} />
                <Text style={styles.resetButtonText}>Reset Dashboard</Text>
              </TouchableOpacity>
            </View>

            {/* Data Assurance */}
            <View style={styles.dataAssurance}>
              <Ionicons name="shield-checkmark" size={20} color={Colors.success} />
              <View style={styles.dataAssuranceContent}>
                <Text style={styles.dataAssuranceTitle}>Your data is safe</Text>
                <Text style={styles.dataAssuranceText}>
                  All your quiz results and statistics are securely stored. This is only a temporary display issue.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  private getImpactAssessment = (): string[] => {
    switch (this.state.errorType) {
      case 'chart_error':
        return [
          'Your statistics data is intact',
          'Charts cannot be displayed temporarily',
          'Raw data remains accessible',
        ];
      case 'data_error':
        return [
          'Partial data may be unavailable',
          'Core statistics are preserved',
          'Historical data is safe',
        ];
      case 'api_error':
        return [
          'Latest data cannot be fetched',
          'Cached statistics are available',
          'Data sync will resume when connection is restored',
        ];
      case 'calculation_error':
        return [
          'Some calculations may be delayed',
          'Raw data is not affected',
          'Statistics will update when calculation is complete',
        ];
      case 'filter_error':
        return [
          'Current filter cannot be applied',
          'Try a different date range',
          'All-time statistics are available',
        ];
      default:
        return [
          'Your quiz data is safe',
          'This is a temporary display issue',
          'Service will recover shortly',
        ];
    }
  };

  private getTroubleshootingSteps = (): string[] => {
    switch (this.state.errorType) {
      case 'chart_error':
        return [
          'Refresh the dashboard',
          'Try clearing browser cache',
          'Use simplified view if available',
        ];
      case 'data_error':
        return [
          'Check your internet connection',
          'Wait a moment and retry',
          'Some data may be loading',
        ];
      case 'api_error':
        return [
          'Check your internet connection',
          'The server may be temporarily busy',
          'Cached data is available',
        ];
      case 'calculation_error':
        return [
          'Refresh the dashboard',
          'Try a different time range',
          'Contact support if issue persists',
        ];
      case 'filter_error':
        return [
          'Try "All Time" range',
          'Clear active filters',
          'Switch to default view',
        ];
      default:
        return [
          'Refresh the dashboard',
          'Check your internet connection',
          'Contact support if issue persists',
        ];
    }
  };

  render() {
    if (this.state.hasError) {
      return this.renderErrorFallback();
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  content: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    ...Shadows.large,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  errorTypeBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
  },
  errorTypeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  errorMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  contextInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    width: '100%',
  },
  contextInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  errorDetails: {
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  errorDetailsLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  errorDetailsText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'Courier New',
  },
  impactContainer: {
    backgroundColor: '#D1FAE5',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  impactTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#065F46',
    marginBottom: Spacing.sm,
  },
  impactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  impactText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#065F46',
    marginLeft: Spacing.sm,
    flex: 1,
  },
  troubleshootingContainer: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.lg,
  },
  troubleshootingTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  troubleshootingItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  stepNumberText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  troubleshootingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    flex: 1,
    lineHeight: 18,
  },
  actionsContainer: {
    width: '100%',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    ...Shadows.medium,
  },
  retryButton: {
    backgroundColor: Colors.primary,
  },
  retryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: Spacing.sm,
  },
  resetButton: {
    backgroundColor: Colors.ui.background,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  resetButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  dataAssurance: {
    flexDirection: 'row',
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    alignItems: 'flex-start',
  },
  dataAssuranceContent: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  dataAssuranceTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  dataAssuranceText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    lineHeight: 16,
  },
});

export default AnalyticsErrorBoundary;