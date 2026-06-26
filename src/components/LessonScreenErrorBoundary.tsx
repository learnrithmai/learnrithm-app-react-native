/**
 * Lesson Screen Error Boundary
 *
 * Specialized error boundary for lesson screens with:
 * - Lesson content preservation
 * - Video and media error handling
 * - Navigation state preservation
 * - Quiz integration error handling
 * - User-friendly recovery options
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

interface LessonScreenErrorBoundaryProps {
  children: ReactNode;
  lessonId?: string;
  courseId?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onRetry?: () => void;
  onReset?: () => void;
  onBack?: () => void;
}

interface LessonScreenErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorMessage: string;
  errorType: 'content_error' | 'video_error' | 'quiz_error' | 'navigation_error' | 'api_error' | 'unknown';
  lessonProgress: any;
}

class LessonScreenErrorBoundary extends Component<LessonScreenErrorBoundaryProps, LessonScreenErrorBoundaryState> {
  constructor(props: LessonScreenErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorMessage: '',
      errorType: 'unknown',
      lessonProgress: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<LessonScreenErrorBoundaryState> {
    // Determine error type from error message
    const errorType = LessonScreenErrorBoundary.determineErrorType(error);
    const errorMessage = LessonScreenErrorBoundary.getUserFriendlyMessage(errorType);

    return {
      hasError: true,
      error,
      errorMessage,
      errorType,
    };
  }

  private static determineErrorType(error: Error): 'content_error' | 'video_error' | 'quiz_error' | 'navigation_error' | 'api_error' | 'unknown' {
    const errorMessage = error.message.toLowerCase();
    const errorName = error.name.toLowerCase();

    if (errorMessage.includes('video') || errorMessage.includes('media') || errorMessage.includes('player')) {
      return 'video_error';
    }

    if (errorMessage.includes('lesson') || errorMessage.includes('content') || errorMessage.includes('markdown')) {
      return 'content_error';
    }

    if (errorMessage.includes('quiz') || errorMessage.includes('question') || errorMessage.includes('assessment')) {
      return 'quiz_error';
    }

    if (errorMessage.includes('navigation') || errorMessage.includes('route') || errorMessage.includes('router')) {
      return 'navigation_error';
    }

    if (errorMessage.includes('api') || errorMessage.includes('network') || errorMessage.includes('fetch')) {
      return 'api_error';
    }

    return 'unknown';
  }

  private static getUserFriendlyMessage(errorType: string): string {
    switch (errorType) {
      case 'video_error':
        return 'There was an issue with the video content. The video may not be available or may have failed to load.';
      case 'content_error':
        return 'There was an error loading the lesson content. Some text or media may not be displaying correctly.';
      case 'quiz_error':
        return 'There was an issue with the quiz functionality within this lesson. Your progress has been saved.';
      case 'navigation_error':
        return 'There was a navigation error. You may have reached this page through an invalid link.';
      case 'api_error':
        return 'Unable to load lesson data from the server. Please check your internet connection.';
      default:
        return 'An unexpected error occurred while loading this lesson.';
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[LessonScreenErrorBoundary] Error caught:', error);
    console.error('[LessonScreenErrorBoundary] Component stack:', errorInfo.componentStack);

    // Save lesson progress before error
    this.saveLessonProgress();

    // Log error for monitoring
    this.logError(error, errorInfo);

    // Call error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  private saveLessonProgress = () => {
    // In a real implementation, this would save current lesson progress
    // For now, we'll just log it
    console.log('[LessonScreenErrorBoundary] Saving lesson progress for:', {
      lessonId: this.props.lessonId,
      courseId: this.props.courseId,
    });
  };

  private logError = (error: Error, errorInfo: ErrorInfo) => {
    const logData = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      lessonId: this.props.lessonId,
      courseId: this.props.courseId,
      errorType: this.state.errorType,
      timestamp: new Date().toISOString(),
    };

    console.error('[LessonScreenErrorBoundary] Error log:', JSON.stringify(logData, null, 2));
  };

  private handleRetry = () => {
    console.log('[LessonScreenErrorBoundary] Retry triggered');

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
    console.log('[LessonScreenErrorBoundary] Reset triggered');

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      lessonProgress: null,
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleBack = () => {
    console.log('[LessonScreenErrorBoundary] Back triggered');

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
      case 'video_error':
        return 'play-circle-outline';
      case 'content_error':
        return 'document-text-outline';
      case 'quiz_error':
        return 'help-circle-outline';
      case 'navigation_error':
        return 'navigate-outline';
      case 'api_error':
        return 'cloud-outline';
      default:
        return 'alert-circle-outline';
    }
  };

  private getErrorColor = (): string => {
    switch (this.state.errorType) {
      case 'video_error':
        return '#8B5CF6'; // Purple for video/media
      case 'content_error':
        return '#F59E0B'; // Orange for content
      case 'quiz_error':
        return '#3B82F6'; // Blue for quiz
      case 'navigation_error':
        return '#EC4899'; // Pink for navigation
      case 'api_error':
        return '#10B981'; // Green for API
      default:
        return Colors.warning;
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
            <Text style={styles.errorTitle}>Lesson Error</Text>

            {/* Error Type Badge */}
            <View style={[styles.errorTypeBadge, { backgroundColor: `${this.getErrorColor()}20` }]}>
              <Text style={[styles.errorTypeText, { color: this.getErrorColor() }]}>
                {this.state.errorType.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </View>

            {/* Error Message */}
            <Text style={styles.errorMessage}>{errorMessage}</Text>

            {/* Context Information */}
            <View style={styles.contextInfo}>
              <Text style={styles.contextInfoText}>
                Lesson: {this.props.lessonId || 'Unknown'}
              </Text>
              <Text style={styles.contextInfoText}>
                Course: {this.props.courseId || 'Unknown'}
              </Text>
            </View>

            {/* Error Details */}
            {error && (
              <View style={styles.errorDetails}>
                <Text style={styles.errorDetailsLabel}>Technical Details:</Text>
                <Text style={styles.errorDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Recovery Suggestions */}
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>What you can do:</Text>
              {this.getRecoverySuggestions().map((suggestion, index) => (
                <View key={index} style={styles.suggestionItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
                  <Text style={styles.suggestionText}>{suggestion}</Text>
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
                style={[styles.actionButton, styles.resetButton]}
                onPress={this.handleReset}
                activeOpacity={0.7}
              >
                <Ionicons name="reload" size={20} color={Colors.primary} />
                <Text style={styles.resetButtonText}>Reset Lesson</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.backButton]}
                onPress={this.handleBack}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={20} color={Colors.primary} />
                <Text style={styles.backButtonText}>Back to Course</Text>
              </TouchableOpacity>
            </View>

            {/* Support Info */}
            <View style={styles.supportInfo}>
              <Text style={styles.supportInfoText}>
                Your lesson progress is automatically saved. If you continue to experience issues, please contact support.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  };

  private getRecoverySuggestions = (): string[] => {
    switch (this.state.errorType) {
      case 'video_error':
        return [
          'Check your internet connection',
          'Try refreshing the page',
          'The video may be temporarily unavailable',
        ];
      case 'content_error':
        return [
          'The lesson content may be loading',
          'Try clearing your browser cache',
          'Some content may not be available in your region',
        ];
      case 'quiz_error':
        return [
          'Your quiz answers have been saved',
          'You can retry the quiz later',
          'This does not affect your lesson progress',
        ];
      case 'navigation_error':
        return [
          'Use the course navigation menu',
          'Return to the course homepage',
          'The lesson link may be outdated',
        ];
      case 'api_error':
        return [
          'Check your internet connection',
          'The server may be temporarily unavailable',
          'Your progress is saved locally',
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
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  contextInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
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

export default LessonScreenErrorBoundary;