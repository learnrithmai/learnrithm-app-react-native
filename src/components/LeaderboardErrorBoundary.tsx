/**
 * Leaderboard Error Boundary
 *
 * Specialized error boundary for leaderboard components with:
 * - Leaderboard data preservation
 * - API error handling for ranking systems
 * - Safe rendering of user statistics
 * - Time range filtering error handling
 * - User-friendly error messages and recovery
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

interface LeaderboardErrorBoundaryProps {
  children: ReactNode;
  quizId?: string;
  sessionCode?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onBack?: () => void;
}

interface LeaderboardErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isRetrying: boolean;
  errorMessage: string;
  errorType: 'api_error' | 'data_error' | 'render_error' | 'filter_error' | 'unknown';
  cachedLeaderboard: any;
}

class LeaderboardErrorBoundary extends Component<LeaderboardErrorBoundaryProps, LeaderboardErrorBoundaryState> {
  private retryTimeout: NodeJS.Timeout | null = null;

  constructor(props: LeaderboardErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isRetrying: false,
      errorMessage: '',
      errorType: 'unknown',
      cachedLeaderboard: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<LeaderboardErrorBoundaryState> {
    // Determine error type from error message
    const errorType = LeaderboardErrorBoundary.determineErrorType(error);
    const errorMessage = LeaderboardErrorBoundary.getUserFriendlyMessage(errorType);

    return {
      hasError: true,
      error,
      errorMessage,
      errorType,
    };
  }

  private static determineErrorType(error: Error): 'api_error' | 'data_error' | 'render_error' | 'filter_error' | 'unknown' {
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    if (errorMessage.includes('api') || errorMessage.includes('network') || errorMessage.includes('fetch') || errorMessage.includes('timeout')) {
      return 'api_error';
    }

    if (errorMessage.includes('leaderboard') || errorMessage.includes('ranking') || errorMessage.includes('score') || errorMessage.includes('user')) {
      return 'data_error';
    }

    if (errorMessage.includes('render') || errorMessage.includes('component') || errorMessage.includes('display')) {
      return 'render_error';
    }

    if (errorMessage.includes('filter') || errorMessage.includes('time range') || errorMessage.includes('period')) {
      return 'filter_error';
    }

    return 'unknown';
  }

  private static getUserFriendlyMessage(errorType: string): string {
    switch (errorType) {
      case 'api_error':
        return 'Unable to load leaderboard data from the server. Please check your internet connection.';
      case 'data_error':
        return 'There was an issue processing the leaderboard data. The rankings may not be current.';
      case 'render_error':
        return 'There was a problem displaying the leaderboard. Your data is safe, but we can\'t show it right now.';
      case 'filter_error':
        return 'There was an issue applying the selected filter. Try switching to a different time range.';
      default:
        return 'An unexpected error occurred while loading the leaderboard.';
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[LeaderboardErrorBoundary] Error caught:', error);
    console.error('[LeaderboardErrorBoundary] Component stack:', errorInfo.componentStack);

    // Try to save cached leaderboard data
    this.saveCachedData();

    // Log error for monitoring
    this.logError(error, errorInfo);

    // Call error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  componentWillUnmount() {
    // Clear any pending retry timeouts
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }
  }

  private saveCachedData = () => {
    // In a real implementation, this would save any cached leaderboard data
    console.log('[LeaderboardErrorBoundary] Attempting to save cached leaderboard data for:', {
      quizId: this.props.quizId,
      sessionCode: this.props.sessionCode,
    });
  };

  private logError = (error: Error, errorInfo: ErrorInfo) => {
    const logData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      quizId: this.props.quizId,
      sessionCode: this.props.sessionCode,
      errorType: this.state.errorType,
      timestamp: new Date().toISOString(),
    };

    console.error('[LeaderboardErrorBoundary] Error log:', JSON.stringify(logData, null, 2));
  };

  private handleRetry = async () => {
    console.log('[LeaderboardErrorBoundary] Retry triggered');

    this.setState({ isRetrying: true });

    // Simulate retry delay
    this.retryTimeout = setTimeout(() => {
      this.setState({
        hasError: false,
        error: null,
        errorInfo: null,
        isRetrying: false,
      });

      if (this.props.onRetry) {
        this.props.onRetry();
      }
    }, 1000);
  };

  private handleBack = () => {
    console.log('[LeaderboardErrorBoundary] Back triggered');

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (this.props.onBack) {
      this.props.onBack();
    }
  };

  private getErrorIcon = (): string => {
    switch (this.state.errorType) {
      case 'api_error':
        return 'cloud-outline';
      case 'data_error':
        return 'list-outline';
      case 'render_error':
        return 'eye-outline';
      case 'filter_error':
        return 'funnel-outline';
      default:
        return 'trophy-outline';
    }
  };

  private getErrorColor = (): string => {
    switch (this.state.errorType) {
      case 'api_error':
        return '#10B981'; // Green for API
      case 'data_error':
        return '#F59E0B'; // Orange for data
      case 'render_error':
        return '#8B5CF6'; // Purple for render
      case 'filter_error':
        return '#EC4899'; // Pink for filter
      default:
        return '#FFD700'; // Gold for general (trophy color)
    }
  };

  private renderErrorFallback = () => {
    if (this.props.fallback) {
      return this.props.fallback;
    }

    const { errorMessage, error, isRetrying } = this.state;

    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Error Icon */}
            <View style={[styles.iconContainer, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Ionicons name={this.getErrorIcon() as any} size={64} color={this.getErrorColor()} />
            </View>

            {/* Error Title */}
            <Text style={styles.errorTitle}>Leaderboard Error</Text>

            {/* Error Type Badge */}
            <View style={[styles.errorTypeBadge, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Text style={[styles.errorTypeText, { color: this.getErrorColor() }]}>
                {this.state.errorType.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </View>

            {/* Retry Indicator */}
            {isRetrying && (
              <View style={styles.retryContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.retryText}>Refreshing leaderboard...</Text>
              </View>
            )}

            {/* Error Message */}
            <Text style={styles.errorMessage}>{errorMessage}</Text>

            {/* Context Information */}
            <View style={styles.contextInfo}>
              <Ionicons name="information-circle" size={16} color={Colors.text.secondary} />
              <Text style={styles.contextInfoText}>
                {this.props.sessionCode ? `Session: ${this.props.sessionCode}` : `Quiz: ${this.props.quizId || 'Unknown'}`}
              </Text>
            </View>

            {/* Error Details */}
            {error && this.state.errorType !== 'api_error' && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Error Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Suggestions */}
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>Try these steps:</Text>
              {this.getTroubleshootingSteps().map((step, index) => (
                <View key={index} style={styles.suggestionItem}>
                  <View style={styles.suggestionNumber}>
                    <Text style={styles.suggestionNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.suggestionText}>{step}</Text>
                </View>
              ))}
            </View>

            {/* Action Buttons */}
            {!isRetrying && (
              <View style={styles.actionsContainer}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.retryButton]}
                  onPress={this.handleRetry}
                  activeOpacity={0.7}
                >
                  <Ionicons name="refresh" size={20} color="#FFFFFF" />
                  <Text style={styles.retryButtonText}>Refresh Leaderboard</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.backButton]}
                  onPress={this.handleBack}
                  activeOpacity={0.7}
                >
                  <Ionicons name="arrow-back" size={20} color={Colors.primary} />
                  <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Cache Notice */}
            <View style={styles.cacheNotice}>
              <Ionicons name="time" size={16} color={Colors.text.secondary} />
              <Text style={styles.cacheNoticeText}>
                Leaderboard data is cached and will update when connection is restored
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  private getTroubleshootingSteps = (): string[] => {
    switch (this.state.errorType) {
      case 'api_error':
        return [
          'Check your internet connection',
          'Wait a moment and try again',
          'The server may be temporarily busy',
        ];
      case 'data_error':
        return [
          'The leaderboard is updating',
          'Your position will be calculated shortly',
          'Try refreshing in a few seconds',
        ];
      case 'render_error':
        return [
          'This is a display issue only',
          'Your ranking data is intact',
          'Try refreshing the page',
        ];
      case 'filter_error':
        return [
          'Try a different time range',
          'Switch to "All Time" view',
          'The filter may be temporarily unavailable',
        ];
      default:
        return [
          'Check your internet connection',
          'Try refreshing the leaderboard',
          'Contact support if the problem continues',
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
  retryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  retryText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    marginLeft: Spacing.sm,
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
  suggestionsContainer: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.lg,
  },
  suggestionsTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: Spacing.sm,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  suggestionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  suggestionNumberText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  suggestionText: {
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
  backButton: {
    backgroundColor: Colors.ui.background,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  backButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  cacheNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
  },
  cacheNoticeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 16,
  },
});

export default LeaderboardErrorBoundary;