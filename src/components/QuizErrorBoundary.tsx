/**
 * Quiz Error Boundary Component
 *
 * React Error Boundary specifically for quiz screens with:
 * - Automatic error recovery
 * - User-friendly error messages
 * - State preservation and restoration
 * - Retry mechanisms
 * - Fallback UI rendering
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizErrorHandler, QuizError, QuizErrorType, ErrorSeverity, RecoveryAction } from '@/utils/quizErrorHandler';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizErrorBoundaryProps {
  children: ReactNode;
  quizId?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onReset?: () => void;
  enableRecovery?: boolean;
}

interface QuizErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isRecovering: boolean;
  recoveryAttempts: number;
  savedState: any;
  errorType: QuizErrorType | null;
  severity: ErrorSeverity | null;
  userMessage: string | null;
}

interface QuizState {
  currentQuestionIndex: number;
  selectedAnswers: any[];
  userAnswers: any[];
  timeRemaining: number;
  score: number;
}

class QuizErrorBoundary extends Component<QuizErrorBoundaryProps, QuizErrorBoundaryState> {
  private maxRecoveryAttempts = 3;
  private recoveryTimeouts: NodeJS.Timeout[] = [];

  constructor(props: QuizErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      recoveryAttempts: 0,
      savedState: null,
      errorType: null,
      severity: null,
      userMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<QuizErrorBoundaryState> {
    // Parse error to get user-friendly information
    const parsedError = quizErrorHandler.parseError(error, {
      component: 'QuizErrorBoundary',
    });

    return {
      hasError: true,
      error,
      errorType: parsedError.errorType,
      severity: parsedError.severity,
      userMessage: parsedError.userMessage,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[QuizErrorBoundary] Caught error:', error);
    console.error('[QuizErrorBoundary] Component stack:', errorInfo.componentStack);

    // Save current quiz state before error
    this.saveQuizState();

    // Parse error for handling
    const parsedError = quizErrorHandler.parseError(error, {
      quizId: this.props.quizId,
      componentStack: errorInfo.componentStack,
    });

    // Log to Sentry
    quizErrorHandler.logToSentry(parsedError);

    this.setState({
      errorInfo,
      errorType: parsedError.errorType,
      severity: parsedError.severity,
      userMessage: parsedError.userMessage,
    });

    // Call error callback if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Attempt automatic recovery for non-critical errors
    if (this.props.enableRecovery && parsedError.severity !== ErrorSeverity.CRITICAL) {
      this.attemptRecovery();
    }
  }

  componentWillUnmount() {
    // Clear any pending recovery timeouts
    this.recoveryTimeouts.forEach(timeout => clearTimeout(timeout));
  }

  /**
   * Save current quiz state for recovery
   */
  private saveQuizState = async () => {
    try {
      // Try to get quiz state from AsyncStorage
      const quizState = await AsyncStorage.getItem(`quiz_state_${this.props.quizId}`);
      if (quizState) {
        this.setState({ savedState: JSON.parse(quizState) });
        console.log('[QuizErrorBoundary] Saved quiz state for recovery');
      }
    } catch (error) {
      console.error('[QuizErrorBoundary] Failed to save quiz state:', error);
    }
  };

  /**
   * Attempt automatic recovery based on error type
   */
  private attemptRecovery = async () => {
    const { errorType, severity, recoveryAttempts } = this.state;

    if (recoveryAttempts >= this.maxRecoveryAttempts) {
      console.warn('[QuizErrorBoundary] Max recovery attempts reached');
      return;
    }

    if (severity === ErrorSeverity.CRITICAL) {
      console.warn('[QuizErrorBoundary] Cannot recover from critical error');
      return;
    }

    this.setState({ isRecovering: true });

    try {
      // Recovery strategy based on error type
      switch (errorType) {
        case QuizErrorType.API_TIMEOUT:
        case QuizErrorType.API_NETWORK_ERROR:
          // Wait and retry
          await this.delay(2000);
          break;

        case QuizErrorType.PROGRESS_SYNC_FAILED:
          // Clear corrupted progress data
          await this.clearProgressData();
          await this.delay(1000);
          break;

        case QuizErrorType.QUIZ_CORRUPTED_DATA:
        case QuizErrorType.INVALID_QUIZ_DATA:
          // Clear cache and retry
          await quizErrorHandler.clearQuizCache();
          await this.delay(1500);
          break;

        default:
          await this.delay(1000);
      }

      // Increment recovery attempts
      this.setState(prev => ({
        recoveryAttempts: prev.recoveryAttempts + 1,
        isRecovering: false,
      }));

      // Reset error state to retry
      this.resetError();

    } catch (recoveryError) {
      console.error('[QuizErrorBoundary] Recovery failed:', recoveryError);
      this.setState({
        isRecovering: false,
        recoveryAttempts,
      });
    }
  };

  /**
   * Clear progress data for recovery
   */
  private clearProgressData = async () => {
    try {
      if (this.props.quizId) {
        await AsyncStorage.removeItem(`quiz_progress_${this.props.quizId}`);
        await AsyncStorage.removeItem(`quiz_state_${this.props.quizId}`);
        console.log('[QuizErrorBoundary] Cleared progress data for recovery');
      }
    } catch (error) {
      console.error('[QuizErrorBoundary] Failed to clear progress data:', error);
    }
  };

  /**
   * Delay helper for recovery
   */
  private delay = (ms: number): Promise<void> => {
    return new Promise(resolve => {
      const timeout = setTimeout(resolve, ms);
      this.recoveryTimeouts.push(timeout);
    });
  };

  /**
   * Reset error state manually
   */
  private resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      recoveryAttempts: 0,
      errorType: null,
      severity: null,
      userMessage: null,
    });

    // Call reset callback if provided
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  /**
   * Handle manual retry
   */
  private handleRetry = () => {
    console.log('[QuizErrorBoundary] Manual retry triggered');

    // Clear quiz cache if it's a data error
    if (this.state.errorType === QuizErrorType.QUIZ_CORRUPTED_DATA ||
        this.state.errorType === QuizErrorType.INVALID_QUIZ_DATA) {
      quizErrorHandler.clearQuizCache();
    }

    this.resetError();

    // Call retry callback if provided
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  /**
   * Handle navigate back action
   */
  private handleNavigateBack = () => {
    console.log('[QuizErrorBoundary] Navigate back triggered');

    // Clear quiz state
    if (this.props.quizId) {
      AsyncStorage.removeItem(`quiz_state_${this.props.quizId}`).catch(err => {
        console.error('[QuizErrorBoundary] Failed to clear quiz state:', err);
      });
    }

    this.resetError();
  };

  /**
   * Handle clear cache action
   */
  private handleClearCache = async () => {
    console.log('[QuizErrorBoundary] Clear cache triggered');
    await quizErrorHandler.clearQuizCache();
    this.resetError();
  };

  /**
   * Get error icon based on severity
   */
  private getErrorIcon = (): string => {
    switch (this.state.severity) {
      case ErrorSeverity.LOW:
        return 'information-circle';
      case ErrorSeverity.MEDIUM:
        return 'warning';
      case ErrorSeverity.HIGH:
        return 'alert-circle';
      case ErrorSeverity.CRITICAL:
        return 'close-circle';
      default:
        return 'alert-circle';
    }
  };

  /**
   * Get error color based on severity
   */
  private getErrorColor = (): string => {
    switch (this.state.severity) {
      case ErrorSeverity.LOW:
        return Colors.text.secondary;
      case ErrorSeverity.MEDIUM:
        return '#F59E0B';
      case ErrorSeverity.HIGH:
        return Colors.warning;
      case ErrorSeverity.CRITICAL:
        return '#DC2626';
      default:
        return Colors.warning;
    }
  };

  /**
   * Get severity label
   */
  private getSeverityLabel = (): string => {
    switch (this.state.severity) {
      case ErrorSeverity.LOW:
        return 'Notice';
      case ErrorSeverity.MEDIUM:
        return 'Warning';
      case ErrorSeverity.HIGH:
        return 'Error';
      case ErrorSeverity.CRITICAL:
        return 'Critical';
      default:
        return 'Error';
    }
  };

  /**
   * Render error fallback UI
   */
  private renderErrorFallback = () => {
    if (this.props.fallback) {
      return this.props.fallback;
    }

    const { isRecovering, recoveryAttempts, userMessage, error } = this.state;

    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Error Icon */}
            <View style={[styles.iconContainer, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Ionicons name={this.getErrorIcon() as any} size={64} color={this.getErrorColor()} />
            </View>

            {/* Error Title */}
            <Text style={styles.severityLabel}>{this.getSeverityLabel()}</Text>
            <Text style={styles.errorTypeLabel}>
              {this.state.errorType?.replace(/_/g, ' ').toLowerCase() || 'Error'}
            </Text>

            {/* Recovery Indicator */}
            {isRecovering && (
              <View style={styles.recoveryContainer}>
                <ActivityIndicator color={Colors.primary} />
                <Text style={styles.recoveryText}>
                  Attempting recovery... ({recoveryAttempts}/{this.maxRecoveryAttempts})
                </Text>
              </View>
            )}

            {/* User Message */}
            <Text style={styles.userMessage}>{userMessage || 'An unexpected error occurred'}</Text>

            {/* Error Details */}
            {error && this.state.severity === ErrorSeverity.CRITICAL && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Error Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Recovery Information */}
            {recoveryAttempts > 0 && !isRecovering && (
              <View style={styles.recoveryInfo}>
                <Text style={styles.recoveryInfoText}>
                  Recovery attempts exhausted. Please try manual recovery.
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actionsContainer}>
              {!isRecovering && (
                <>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.retryButton]}
                    onPress={this.handleRetry}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="refresh" size={20} color="#FFFFFF" />
                    <Text style={styles.retryButtonText}>Try Again</Text>
                  </TouchableOpacity>

                  {this.state.severity !== ErrorSeverity.CRITICAL && (
                    <TouchableOpacity
                      style={[styles.actionButton, styles.clearCacheButton]}
                      onPress={this.handleClearCache}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="trash" size={20} color={Colors.primary} />
                      <Text style={styles.clearCacheButtonText}>Clear Cache</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.actionButton, styles.backButton]}
                    onPress={this.handleNavigateBack}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="arrow-back" size={20} color={Colors.primary} />
                    <Text style={styles.backButtonText}>Go Back</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Support Information */}
            {this.state.severity === ErrorSeverity.CRITICAL && (
              <View style={styles.supportInfo}>
                <Text style={styles.supportInfoText}>
                  If this problem persists, please contact support with the error details above.
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    );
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
    minHeight: 400,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  severityLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  errorTypeLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    textTransform: 'capitalize',
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  recoveryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  recoveryText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  userMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: Typography.body.fontSize.regular * 1.5,
    marginBottom: Spacing.lg,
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
  recoveryInfo: {
    backgroundColor: '#FEF3C7',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.lg,
  },
  recoveryInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#92400E',
    textAlign: 'center',
  },
  actionsContainer: {
    width: '100%',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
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
  clearCacheButton: {
    backgroundColor: Colors.primaryLight,
  },
  clearCacheButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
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
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
  },
  supportInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    textAlign: 'center',
    lineHeight: Typography.body.fontSize.small * 1.4,
  },
});

export default QuizErrorBoundary;
