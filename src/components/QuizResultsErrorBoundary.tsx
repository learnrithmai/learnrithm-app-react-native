/**
 * Quiz Results Error Boundary
 *
 * Specialized error boundary for quiz results screens with:
 * - Results data preservation
 * - Safe rendering of quiz statistics
 * - Graceful handling of missing data
 * - Export functionality error handling
 * - User-friendly error messages and recovery options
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

interface QuizResultsErrorBoundaryProps {
  children: ReactNode;
  resultId?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onBack?: () => void;
}

interface QuizResultsErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isRecovering: boolean;
  errorMessage: string;
  errorType: 'data_error' | 'render_error' | 'export_error' | 'api_error' | 'unknown';
}

class QuizResultsErrorBoundary extends Component<QuizResultsErrorBoundaryProps, QuizResultsErrorBoundaryState> {
  constructor(props: QuizResultsErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      errorMessage: '',
      errorType: 'unknown',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<QuizResultsErrorBoundaryState> {
    // Determine error type from error message
    const errorType = QuizResultsErrorBoundary.determineErrorType(error);
    const errorMessage = QuizResultsErrorBoundary.getUserFriendlyMessage(errorType);

    return {
      hasError: true,
      error,
      errorMessage,
      errorType,
    };
  }

  private static determineErrorType(error: Error): 'data_error' | 'render_error' | 'export_error' | 'api_error' | 'unknown' {
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    if (errorMessage.includes('result') || errorMessage.includes('data') || errorMessage.includes('undefined') || errorMessage.includes('null')) {
      return 'data_error';
    }

    if (errorMessage.includes('render') || errorMessage.includes('component') || errorName.includes('render')) {
      return 'render_error';
    }

    if (errorMessage.includes('export') || errorMessage.includes('pdf') || errorMessage.includes('share')) {
      return 'export_error';
    }

    if (errorMessage.includes('api') || errorMessage.includes('network') || errorMessage.includes('fetch')) {
      return 'api_error';
    }

    return 'unknown';
  }

  private static getUserFriendlyMessage(errorType: string): string {
    switch (errorType) {
      case 'data_error':
        return 'There was an issue loading your quiz results. The data may be incomplete or corrupted.';
      case 'render_error':
        return 'There was a problem displaying your quiz results. We\'re working to fix this issue.';
      case 'export_error':
        return 'There was an error exporting your results. Please try the export again.';
      case 'api_error':
        return 'Unable to fetch your results from the server. Please check your connection.';
      default:
        return 'An unexpected error occurred while loading your quiz results.';
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[QuizResultsErrorBoundary] Error caught:', error);
    console.error('[QuizResultsErrorBoundary] Component stack:', errorInfo.componentStack);

    // Log error for monitoring
    this.logError(error, errorInfo);

    // Call error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  private logError = (error: Error, errorInfo: ErrorInfo) => {
    const logData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      resultId: this.props.resultId,
      errorType: this.state.errorType,
      timestamp: new Date().toISOString(),
    };

    console.error('[QuizResultsErrorBoundary] Error log:', JSON.stringify(logData, null, 2));

    // Store error for analysis
    try {
      const errorLogKey = 'quiz_results_error_log';
      const errorLog = `${errorLogKey}_${Date.now()}`;
      // AsyncStorage would be used here for persistence
    } catch (err) {
      console.warn('[QuizResultsErrorBoundary] Failed to store error log:', err);
    }
  };

  private handleRetry = () => {
    console.log('[QuizResultsErrorBoundary] Retry triggered');

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  private handleBack = () => {
    console.log('[QuizResultsErrorBoundary] Back triggered');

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
      case 'data_error':
        return 'document-outline';
      case 'render_error':
        return 'code-working-outline';
      case 'export_error':
        return 'share-outline';
      case 'api_error':
        return 'cloud-outline';
      default:
        return 'alert-circle-outline';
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
            <View style={styles.iconContainer}>
              <Ionicons name={this.getErrorIcon() as any} size={64} color={Colors.warning} />
            </View>

            {/* Error Title */}
            <Text style={styles.errorTitle}>Results Error</Text>

            {/* Error Type Badge */}
            <View style={styles.errorTypeBadge}>
              <Text style={styles.errorTypeText}>
                {this.state.errorType.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </View>

            {/* Error Message */}
            <Text style={styles.errorMessage}>{errorMessage}</Text>

            {/* Error Details */}
            {error && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Error Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Suggested Actions */}
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>Suggested Actions:</Text>
              {this.getSuggestedActions().map((action, index) => (
                <View key={index} style={styles.suggestionItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                  <Text style={styles.suggestionText}>{action}</Text>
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
                <Text style={styles.retryButtonText}>Try Again</Text>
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

            {/* Support Info */}
            <View style={styles.supportInfo}>
              <Text style={styles.supportInfoText}>
                If the problem persists, your quiz data is safe. Contact support for assistance.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  private getSuggestedActions = (): string[] => {
    switch (this.state.errorType) {
      case 'data_error':
        return [
          'Check your internet connection',
          'Wait a moment and try again',
          'Your quiz results are saved on the server',
        ];
      case 'render_error':
        return [
          'This is a display issue only',
          'Your results data is intact',
          'Try refreshing the page',
        ];
      case 'export_error':
        return [
          'Try the export again',
          'Check if you have enough storage space',
          'Try a different export format',
        ];
      case 'api_error':
        return [
          'Check your internet connection',
          'The server may be temporarily unavailable',
          'Your results are safe and will be available soon',
        ];
      default:
        return [
          'Try refreshing the page',
          'Check your internet connection',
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
    backgroundColor: '#FEF3C7',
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
    backgroundColor: Colors.ui.background,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
  },
  errorTypeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    letterSpacing: 0.5,
  },
  errorMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  errorDetails: {
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.lg,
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
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  suggestionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    marginLeft: Spacing.sm,
    flex: 1,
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
  supportInfo: {
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
  },
  supportInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default QuizResultsErrorBoundary;