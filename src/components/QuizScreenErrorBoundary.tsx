/**
 * Quiz Screen Error Boundary
 *
 * Specialized error boundary for the main quiz screen with:
 * - Quiz state preservation and recovery
 * - API error handling with retry mechanisms
 * - User-friendly error messages and recovery options
 * - Integration with quiz progress tracking
 * - Comprehensive error logging and monitoring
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
import AsyncStorage from '@react-native-async-storage/async-storage';

interface QuizScreenErrorBoundaryProps {
  children: ReactNode;
  quizId?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onReset?: () => void;
  enableAutoRecovery?: boolean;
}

interface QuizScreenErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isRecovering: boolean;
  recoveryAttempts: number;
  savedQuizState: any;
  errorMessage: string;
  errorSeverity: 'low' | 'medium' | 'high' | 'critical';
}

interface QuizState {
  currentQuestionIndex: number;
  selectedAnswers: any[];
  userAnswers: any[];
  timeRemaining: number;
  score: number;
  isComplete: boolean;
}

class QuizScreenErrorBoundary extends Component<QuizScreenErrorBoundaryProps, QuizScreenErrorBoundaryState> {
  private maxRecoveryAttempts = 3;
  private recoveryTimeouts: NodeJS.Timeout[] = [];

  constructor(props: QuizScreenErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      recoveryAttempts: 0,
      savedQuizState: null,
      errorMessage: '',
      errorSeverity: 'medium',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<QuizScreenErrorBoundaryState> {
    // Determine error severity based on error type
    const severity = QuizScreenErrorBoundary.determineErrorSeverity(error);
    const errorMessage = QuizScreenErrorBoundary.getUserFriendlyMessage(error, severity);

    return {
      hasError: true,
      error,
      errorMessage,
      errorSeverity: severity,
    };
  }

  private static determineErrorSeverity(error: Error): 'low' | 'medium' | 'high' | 'critical' {
    const errorName = error.name.toLowerCase();
    const errorMessage = error.message.toLowerCase();

    // Network/API errors
    if (errorMessage.includes('network') || errorMessage.includes('timeout') || errorName.includes('network')) {
      return 'medium';
    }

    // Data corruption errors
    if (errorMessage.includes('corrupt') || errorMessage.includes('invalid data') || errorMessage.includes('parse')) {
      return 'high';
    }

    // Critical system errors
    if (errorName.includes('runtime') || errorMessage.includes('fatal') || errorMessage.includes('crash')) {
      return 'critical';
    }

    // Default to medium severity
    return 'medium';
  }

  private static getUserFriendlyMessage(error: Error, severity: string): string {
    const errorMessage = error.message.toLowerCase();

    if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      return 'Network connection issue. Please check your internet connection and try again.';
    }

    if (errorMessage.includes('timeout')) {
      return 'Request timed out. The server is taking longer than expected to respond.';
    }

    if (errorMessage.includes('corrupt') || errorMessage.includes('invalid data')) {
      return 'Quiz data appears to be corrupted. We\'ll try to recover your progress.';
    }

    if (errorMessage.includes('parse') || errorMessage.includes('json')) {
      return 'There was an issue processing the quiz data. Please try again.';
    }

    if (severity === 'critical') {
      return 'A critical error occurred. Please restart the quiz.';
    }

    return 'An unexpected error occurred. Your progress has been saved.';
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[QuizScreenErrorBoundary] Error caught:', error);
    console.error('[QuizScreenErrorBoundary] Component stack:', errorInfo.componentStack);

    // Save quiz state for recovery
    this.saveQuizState();

    // Log error for monitoring
    this.logError(error, errorInfo);

    // Attempt automatic recovery if enabled
    if (this.props.enableAutoRecovery && this.state.errorSeverity !== 'critical') {
      this.attemptRecovery();
    }

    // Call error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  componentWillUnmount() {
    // Clear recovery timeouts
    this.recoveryTimeouts.forEach(timeout => clearTimeout(timeout));
  }

  private saveQuizState = async () => {
    if (!this.props.quizId) return;

    try {
      // Try to get current quiz state from AsyncStorage
      const quizStateKeys = [
        `quiz_progress_${this.props.quizId}`,
        `quiz_state_${this.props.quizId}`,
        `quiz_answers_${this.props.quizId}`,
        `quiz_timer_${this.props.quizId}`,
      ];

      const savedState: any = {};
      for (const key of quizStateKeys) {
        try {
          const value = await AsyncStorage.getItem(key);
          if (value) {
            savedState[key.replace(`_${this.props.quizId}`, '')] = JSON.parse(value);
          }
        } catch (err) {
          console.warn(`[QuizScreenErrorBoundary] Failed to read ${key}:`, err);
        }
      }

      if (Object.keys(savedState).length > 0) {
        this.setState({ savedQuizState: savedState });
        console.log('[QuizScreenErrorBoundary] Quiz state saved for recovery');
      }
    } catch (error) {
      console.error('[QuizScreenErrorBoundary] Failed to save quiz state:', error);
    }
  };

  private logError = (error: Error, errorInfo: ErrorInfo) => {
    // Log to console (in production, this would go to Sentry/monitoring service)
    const logData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      quizId: this.props.quizId,
      severity: this.state.errorSeverity,
      timestamp: new Date().toISOString(),
    };

    console.error('[QuizScreenErrorBoundary] Error log:', JSON.stringify(logData, null, 2));

    // Store error for later analysis
    try {
      const errorLog = AsyncStorage.getItem('quiz_error_log') || '[]';
      const errors = JSON.parse(errorLog);
      errors.push(logData);
      // Keep only last 50 errors
      if (errors.length > 50) errors.splice(0, errors.length - 50);
      AsyncStorage.setItem('quiz_error_log', JSON.stringify(errors));
    } catch (err) {
      console.warn('[QuizScreenErrorBoundary] Failed to store error log:', err);
    }
  };

  private attemptRecovery = async () => {
    const { recoveryAttempts, errorSeverity } = this.state;

    if (recoveryAttempts >= this.maxRecoveryAttempts) {
      console.warn('[QuizScreenErrorBoundary] Max recovery attempts reached');
      return;
    }

    if (errorSeverity === 'critical') {
      console.warn('[QuizScreenErrorBoundary] Cannot recover from critical error');
      return;
    }

    this.setState({ isRecovering: true });

    try {
      // Recovery strategy based on error type
      const delay = this.getRecoveryDelay();
      await this.delay(delay);

      // Clear any corrupted cache
      await this.clearCorruptedData();

      // Reset error state for retry
      this.setState(prevState => ({
        hasError: false,
        error: null,
        errorInfo: null,
        isRecovering: false,
        recoveryAttempts: prevState.recoveryAttempts + 1,
      }));

    } catch (recoveryError) {
      console.error('[QuizScreenErrorBoundary] Recovery failed:', recoveryError);
      this.setState({ isRecovering: false });
    }
  };

  private getRecoveryDelay = (): number => {
    // Exponential backoff: 2s, 4s, 6s
    return 2000 * (this.state.recoveryAttempts + 1);
  };

  private clearCorruptedData = async () => {
    if (!this.props.quizId) return;

    try {
      // Clear any cached data that might be corrupted
      const cacheKeys = [
        `quiz_cache_${this.props.quizId}`,
        `quiz_questions_${this.props.quizId}`,
      ];

      for (const key of cacheKeys) {
        await AsyncStorage.removeItem(key);
      }

      console.log('[QuizScreenErrorBoundary] Cleared corrupted data');
    } catch (error) {
      console.warn('[QuizScreenErrorBoundary] Failed to clear corrupted data:', error);
    }
  };

  private delay = (ms: number): Promise<void> => {
    return new Promise(resolve => {
      const timeout = setTimeout(resolve, ms);
      this.recoveryTimeouts.push(timeout);
    });
  };

  private handleRetry = () => {
    console.log('[QuizScreenErrorBoundary] Manual retry');

    // Clear any cached data
    this.clearCorruptedData();

    // Reset error state
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      recoveryAttempts: 0,
    });

    // Call retry callback if provided
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  private handleReset = () => {
    console.log('[QuizScreenErrorBoundary] Reset');

    // Reset error state
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      isRecovering: false,
      recoveryAttempts: 0,
      savedQuizState: null,
    });

    // Call reset callback if provided
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private getErrorIcon = (): string => {
    switch (this.state.errorSeverity) {
      case 'low':
        return 'information-circle';
      case 'medium':
        return 'warning';
      case 'high':
        return 'alert-circle';
      case 'critical':
        return 'close-circle';
      default:
        return 'alert-circle';
    }
  };

  private getErrorColor = (): string => {
    switch (this.state.errorSeverity) {
      case 'low':
        return Colors.text.secondary;
      case 'medium':
        return '#F59E0B';
      case 'high':
        return '#EF4444';
      case 'critical':
        return '#DC2626';
      default:
        return Colors.warning;
    }
  };

  private renderErrorFallback = () => {
    if (this.props.fallback) {
      return this.props.fallback;
    }

    const { isRecovering, recoveryAttempts, errorMessage, error, savedQuizState } = this.state;

    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Error Icon */}
            <View style={[styles.iconContainer, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Ionicons name={this.getErrorIcon() as any} size={64} color={this.getErrorColor()} />
            </View>

            {/* Error Title */}
            <Text style={styles.errorTitle}>
              {this.state.errorSeverity === 'critical' ? 'Critical Error' : 'Quiz Error'}
            </Text>

            {/* Recovery Indicator */}
            {isRecovering && (
              <View style={styles.recoveryContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.recoveryText}>
                  Attempting recovery... ({recoveryAttempts}/{this.maxRecoveryAttempts})
                </Text>
              </View>
            )}

            {/* Error Message */}
            <Text style={styles.errorMessage}>{errorMessage}</Text>

            {/* Progress Saved Notice */}
            {savedQuizState && !isRecovering && (
              <View style={styles.progressSavedNotice}>
                <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
                <Text style={styles.progressSavedText}>
                  Your progress has been saved and can be recovered
                </Text>
              </View>
            )}

            {/* Error Details (for critical errors) */}
            {error && this.state.errorSeverity === 'critical' && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Technical Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Action Buttons */}
            {!isRecovering && (
              <View style={styles.actionsContainer}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.retryButton]}
                  onPress={this.handleRetry}
                  activeOpacity={0.7}
                >
                  <Ionicons name="refresh" size={20} color="#FFFFFF" />
                  <Text style={styles.retryButtonText}>Try Again</Text>
                </TouchableOpacity>

                {this.state.errorSeverity !== 'critical' && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.resetButton]}
                    onPress={this.handleReset}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="reload" size={20} color={Colors.primary} />
                    <Text style={styles.resetButtonText}>Reset Quiz</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.actionButton, styles.supportButton]}
                  onPress={() => console.log('Contact support')}
                  activeOpacity={0.7}
                >
                  <Ionicons name="help-circle" size={20} color={Colors.primary} />
                  <Text style={styles.supportButtonText}>Get Help</Text>
                </TouchableOpacity>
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
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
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
  errorMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  progressSavedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  progressSavedText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#065F46',
    marginLeft: Spacing.sm,
    flex: 1,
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
  actionsContainer: {
    width: '100%',
    gap: Spacing.sm,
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
    backgroundColor: Colors.primaryLight,
  },
  resetButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  supportButton: {
    backgroundColor: Colors.ui.background,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  supportButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
});

export default QuizScreenErrorBoundary;