/**
 * Quiz Error Handler Utility
 *
 * Comprehensive error handling for quiz operations:
 * - API timeouts
 * - Quiz generation failures
 * - Progress sync errors
 * - Navigation failures
 * - Missing quiz data
 * - Invalid API responses
 * - Network connectivity issues
 */

import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';

// Error types for quiz operations
export enum QuizErrorType {
  // API errors
  API_TIMEOUT = 'API_TIMEOUT',
  API_NETWORK_ERROR = 'API_NETWORK_ERROR',
  API_SERVER_ERROR = 'API_SERVER_ERROR',
  API_AUTH_ERROR = 'API_AUTH_ERROR',

  // Quiz generation errors
  QUIZ_GENERATION_FAILED = 'QUIZ_GENERATION_FAILED',
  QUIZ_VALIDATION_ERROR = 'QUIZ_VALIDATION_ERROR',
  QUIZ_CORRUPTED_DATA = 'QUIZ_CORRUPTED_DATA',

  // Progress sync errors
  PROGRESS_SYNC_FAILED = 'PROGRESS_SYNC_FAILED',
  PROGRESS_STORAGE_ERROR = 'PROGRESS_STORAGE_ERROR',

  // Navigation errors
  NAVIGATION_FAILED = 'NAVIGATION_FAILED',
  SCREEN_LOAD_FAILED = 'SCREEN_LOAD_FAILED',

  // Data errors
  MISSING_QUIZ_DATA = 'MISSING_QUIZ_DATA',
  INVALID_QUIZ_DATA = 'INVALID_QUIZ_DATA',
  MISSING_SESSION_CODE = 'MISSING_SESSION_CODE',

  // Unknown errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'low',       // User can continue without fixing
  MEDIUM = 'medium', // Affects functionality but app still works
  HIGH = 'high',     // Critical error, blocks functionality
  CRITICAL = 'critical', // App-breaking error
}

// Recovery action types
export enum RecoveryAction {
  RETRY = 'retry',
  REFRESH = 'refresh',
  RESET_QUIZ = 'reset_quiz',
  NAVIGATE_BACK = 'navigate_back',
  CONTACT_SUPPORT = 'contact_support',
  CLEAR_CACHE = 'clear_cache',
  NONE = 'none',
}

// Error context interface
export interface QuizErrorContext {
  errorType: QuizErrorType;
  severity: ErrorSeverity;
  userMessage: string;
  technicalMessage: string;
  recoveryActions: RecoveryAction[];
  retryable: boolean;
  metadata?: Record<string, any>;
}

// Quiz error class
export class QuizError extends Error {
  public readonly errorType: QuizErrorType;
  public readonly severity: ErrorSeverity;
  public readonly userMessage: string;
  public readonly recoveryActions: RecoveryAction[];
  public readonly retryable: boolean;
  public readonly metadata?: Record<string, any>;
  public readonly originalError?: Error;

  constructor(
    errorType: QuizErrorType,
    userMessage: string,
    technicalMessage: string,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    recoveryActions: RecoveryAction[] = [RecoveryAction.RETRY],
    retryable: boolean = true,
    metadata?: Record<string, any>,
    originalError?: Error
  ) {
    super(technicalMessage);
    this.name = 'QuizError';
    this.errorType = errorType;
    this.severity = severity;
    this.userMessage = userMessage;
    this.recoveryActions = recoveryActions;
    this.retryable = retryable;
    this.metadata = metadata;
    this.originalError = originalError;
  }

  // Get error context for UI
  getContext(): QuizErrorContext {
    return {
      errorType: this.errorType,
      severity: this.severity,
      userMessage: this.userMessage,
      technicalMessage: this.message,
      recoveryActions: this.recoveryActions,
      retryable: this.retryable,
      metadata: this.metadata,
    };
  }
}

// Error handler utility
export class QuizErrorHandler {
  private static instance: QuizErrorHandler;

  private constructor() {}

  public static getInstance(): QuizErrorHandler {
    if (!QuizErrorHandler.instance) {
      QuizErrorHandler.instance = new QuizErrorHandler();
    }
    return QuizErrorHandler.instance;
  }

  /**
   * Handle API timeout errors with enhanced user messaging
   */
  handleApiTimeout(operation: string, timeoutMs: number, originalError?: Error): QuizError {
    const userMessage = `This is taking longer than expected. The request timed out after ${Math.round(timeoutMs / 1000)} seconds. Please check your internet connection and try again.`;
    const technicalMessage = `API timeout during ${operation} after ${timeoutMs}ms`;

    return new QuizError(
      QuizErrorType.API_TIMEOUT,
      userMessage,
      technicalMessage,
      ErrorSeverity.MEDIUM,
      [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT],
      true,
      { operation, timeoutMs },
      originalError
    );
  }

  /**
   * Handle network errors with enhanced user messaging
   */
  handleNetworkError(operation: string, originalError?: Error): QuizError {
    const userMessage = 'Having trouble connecting to the internet. Please check your connection and try again. If the problem persists, your network might be blocking our service.';
    const technicalMessage = `Network error during ${operation}: ${originalError?.message || 'Unknown error'}`;

    return new QuizError(
      QuizErrorType.API_NETWORK_ERROR,
      userMessage,
      technicalMessage,
      ErrorSeverity.MEDIUM,
      [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT],
      true,
      { operation },
      originalError
    );
  }

  /**
   * Handle quiz generation failures with enhanced user messaging
   */
  handleQuizGenerationFailure(topic: string, reason: string, originalError?: Error): QuizError {
    const userMessage = `We couldn't create a quiz for "${topic}" right now. The AI service might be busy or unavailable. Please try again in a moment, or choose a different topic to practice with.`;
    const technicalMessage = `Quiz generation failed for topic "${topic}": ${reason}`;

    return new QuizError(
      QuizErrorType.QUIZ_GENERATION_FAILED,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.RETRY, RecoveryAction.NAVIGATE_BACK],
      true,
      { topic, reason },
      originalError
    );
  }

  /**
   * Handle progress sync errors with enhanced user messaging
   */
  handleProgressSyncError(operation: string, originalError?: Error): QuizError {
    const userMessage = 'We had trouble saving your progress to the cloud, but don\'t worry - your answers are saved locally! We\'ll try syncing again automatically when you\'re back online.';
    const technicalMessage = `Progress sync failed during ${operation}: ${originalError?.message || 'Unknown error'}`;

    return new QuizError(
      QuizErrorType.PROGRESS_SYNC_FAILED,
      userMessage,
      technicalMessage,
      ErrorSeverity.LOW,
      [RecoveryAction.RETRY],
      true,
      { operation },
      originalError
    );
  }

  /**
   * Handle navigation errors with enhanced user messaging
   */
  handleNavigationError(targetScreen: string, originalError?: Error): QuizError {
    const userMessage = 'We couldn\'t move to the next screen. Please go back and try navigating again. If this keeps happening, try restarting the app.';
    const technicalMessage = `Navigation failed to ${targetScreen}: ${originalError?.message || 'Unknown error'}`;

    return new QuizError(
      QuizErrorType.NAVIGATION_FAILED,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.NAVIGATE_BACK, RecoveryAction.RETRY],
      false,
      { targetScreen },
      originalError
    );
  }

  /**
   * Handle missing quiz data with enhanced user messaging
   */
  handleMissingQuizData(quizId: string, dataType: string): QuizError {
    const userMessage = 'We couldn\'t find the quiz data you\'re looking for. It might have been deleted or the link might be incorrect. Please go back and try selecting a different quiz.';
    const technicalMessage = `Missing ${dataType} for quiz ${quizId}`;

    return new QuizError(
      QuizErrorType.MISSING_QUIZ_DATA,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.NAVIGATE_BACK],
      false,
      { quizId, dataType }
    );
  }

  /**
   * Handle invalid quiz data with enhanced user messaging
   */
  handleInvalidQuizData(quizId: string, validationErrors: string[]): QuizError {
    const userMessage = 'This quiz has some problems and can\'t be displayed properly. This might be due to a data issue. Please try refreshing, or contact support if the problem persists.';
    const technicalMessage = `Invalid quiz data for ${quizId}: ${validationErrors.join(', ')}`;

    return new QuizError(
      QuizErrorType.INVALID_QUIZ_DATA,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.NAVIGATE_BACK, RecoveryAction.CONTACT_SUPPORT],
      false,
      { quizId, validationErrors }
    );
  }

  /**
   * Handle API server errors with enhanced user messaging
   */
  handleApiServerError(statusCode: number, operation: string, errorMessage?: string): QuizError {
    let userMessage = 'Something went wrong on our end. Please try again later.';
    let severity = ErrorSeverity.HIGH;
    let recoveryActions = [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT];

    // Customize messages based on status code
    switch (statusCode) {
      case 400:
        userMessage = 'There\'s something wrong with the request. Please check your input and try again. If you keep seeing this, contact support.';
        severity = ErrorSeverity.MEDIUM;
        recoveryActions = [RecoveryAction.NAVIGATE_BACK];
        break;
      case 401:
        userMessage = 'Your session has expired. Please log in again to continue.';
        severity = ErrorSeverity.CRITICAL;
        recoveryActions = [RecoveryAction.REFRESH];
        break;
      case 403:
        userMessage = 'You don\'t have access to this quiz. It might be private or restricted to certain users.';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.NAVIGATE_BACK];
        break;
      case 404:
        userMessage = 'We couldn\'t find this quiz. It may have been deleted, or the link might be incorrect. Please check and try again.';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.NAVIGATE_BACK];
        break;
      case 409:
        userMessage = 'There\'s a conflict with this action. Please refresh the page and try again.';
        severity = ErrorSeverity.MEDIUM;
        recoveryActions = [RecoveryAction.RETRY, RecoveryAction.REFRESH];
        break;
      case 429:
        userMessage = 'You\'re doing that a bit too fast! Please take a short break and try again in a moment.';
        severity = ErrorSeverity.MEDIUM;
        recoveryActions = [RecoveryAction.RETRY];
        break;
      case 500:
        userMessage = 'Our servers are having some technical difficulties. Please try again in a few minutes. We\'re working to fix this!';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT];
        break;
      case 502:
        userMessage = 'We\'re experiencing some connectivity issues. Please try again in a moment.';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT];
        break;
      case 503:
        userMessage = 'The service is temporarily unavailable for maintenance. Please try again later. Thanks for your patience!';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT];
        break;
      case 504:
        userMessage = 'The request took too long to process. Please try again with a smaller quiz or slower connection.';
        severity = ErrorSeverity.HIGH;
        recoveryActions = [RecoveryAction.RETRY];
        break;
    }

    const technicalMessage = `API server error ${statusCode} during ${operation}: ${errorMessage || 'No message'}`;

    return new QuizError(
      QuizErrorType.API_SERVER_ERROR,
      userMessage,
      technicalMessage,
      severity,
      recoveryActions,
      statusCode < 500, // Only retry if not a server error
      { statusCode, operation, errorMessage }
    );
  }

  /**
   * Handle missing session code with enhanced user messaging
   */
  handleMissingSessionCode(): QuizError {
    const userMessage = 'To join a quiz, you need a session code. Please check your invitation link or ask your teacher for the correct code and try again.';
    const technicalMessage = 'Missing session code for quiz join operation';

    return new QuizError(
      QuizErrorType.MISSING_SESSION_CODE,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.NAVIGATE_BACK],
      false
    );
  }

  /**
   * Handle corrupted quiz data with enhanced user messaging
   */
  handleCorruptedQuizData(quizId: string, corruptionReason: string): QuizError {
    const userMessage = 'This quiz data seems to be corrupted or incomplete. Try clearing your browser cache, or contact support if the problem persists.';
    const technicalMessage = `Corrupted quiz data for ${quizId}: ${corruptionReason}`;

    return new QuizError(
      QuizErrorType.QUIZ_CORRUPTED_DATA,
      userMessage,
      technicalMessage,
      ErrorSeverity.HIGH,
      [RecoveryAction.CLEAR_CACHE, RecoveryAction.CONTACT_SUPPORT],
      false,
      { quizId, corruptionReason }
    );
  }

  /**
   * Parse and categorize any error into a QuizError
   */
  parseError(error: any, context?: Record<string, any>): QuizError {
    // If already a QuizError, return as-is
    if (error instanceof QuizError) {
      return error;
    }

    // Handle Axios errors
    if (error?.response) {
      const statusCode = error.response.status;
      const operation = context?.operation || 'unknown operation';
      return this.handleApiServerError(statusCode, operation, error.response.data?.error);
    }

    // Handle timeout errors
    if (error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
      return this.handleApiTimeout(
        context?.operation || 'API request',
        context?.timeoutMs || 90000,
        error
      );
    }

    // Handle network errors
    if (error?.code === 'ENETWORK' || error?.message?.includes('network')) {
      return this.handleNetworkError(context?.operation || 'API request', error);
    }

    // Handle generic errors
    return new QuizError(
      QuizErrorType.UNKNOWN_ERROR,
      'An unexpected error occurred. Please try again.',
      error?.message || 'Unknown error',
      ErrorSeverity.MEDIUM,
      [RecoveryAction.RETRY, RecoveryAction.CONTACT_SUPPORT],
      true,
      context,
      error
    );
  }

  /**
   * Log error to Sentry
   */
  logToSentry(error: QuizError): void {
    Sentry.captureException(error, {
      contexts: {
        quiz: {
          errorType: error.errorType,
          severity: error.severity,
          retryable: error.retryable,
          ...error.metadata,
        },
      },
      tags: {
        quiz_error_type: error.errorType,
        error_severity: error.severity,
      },
      level: error.severity === ErrorSeverity.CRITICAL ? 'error' : 'warning',
      extra: {
        userMessage: error.userMessage,
        recoveryActions: error.recoveryActions.join(', '),
      },
    });
  }

  /**
   * Show user-friendly error alert
   */
  showErrorAlert(error: QuizError, onRetry?: () => void): void {
    const buttons: any[] = [
      {
        text: 'OK',
        style: 'default',
        onPress: () => {
          // Default action
        },
      },
    ];

    // Add retry button if retryable
    if (error.retryable && error.recoveryActions.includes(RecoveryAction.RETRY)) {
      buttons.unshift({
        text: 'Retry',
        style: 'default',
        onPress: onRetry,
      });
    }

    // Add contact support button for critical errors
    if (error.severity === ErrorSeverity.CRITICAL ||
        error.recoveryActions.includes(RecoveryAction.CONTACT_SUPPORT)) {
      buttons.push({
        text: 'Contact Support',
        style: 'default',
        onPress: () => {
          this.contactSupport(error);
        },
      });
    }

    Alert.alert(
      this.getAlertTitle(error.errorType),
      error.userMessage,
      buttons,
      { cancelable: true }
    );

    // Log to Sentry
    this.logToSentry(error);
  }

  /**
   * Get alert title based on error type
   */
  private getAlertTitle(errorType: QuizErrorType): string {
    switch (errorType) {
      case QuizErrorType.API_TIMEOUT:
      case QuizErrorType.API_NETWORK_ERROR:
        return 'Connection Issue';
      case QuizErrorType.QUIZ_GENERATION_FAILED:
        return 'Generation Failed';
      case QuizErrorType.PROGRESS_SYNC_FAILED:
        return 'Sync Issue';
      case QuizErrorType.NAVIGATION_FAILED:
        return 'Navigation Error';
      case QuizErrorType.MISSING_QUIZ_DATA:
      case QuizErrorType.MISSING_SESSION_CODE:
        return 'Not Found';
      case QuizErrorType.INVALID_QUIZ_DATA:
      case QuizErrorType.QUIZ_CORRUPTED_DATA:
        return 'Data Error';
      case QuizErrorType.API_AUTH_ERROR:
        return 'Authentication Required';
      case QuizErrorType.API_SERVER_ERROR:
        return 'Server Error';
      default:
        return 'Error';
    }
  }

  /**
   * Contact support with error context
   */
  private contactSupport(error: QuizError): void {
    const subject = encodeURIComponent(`Quiz Error: ${error.errorType}`);
    const body = encodeURIComponent(
      `Error Type: ${error.errorType}\n` +
      `User Message: ${error.userMessage}\n` +
      `Technical Message: ${error.message}\n` +
      `Timestamp: ${new Date().toISOString()}\n` +
      `Metadata: ${JSON.stringify(error.metadata || {}, null, 2)}`
    );

    Linking.openURL(`mailto:support@learnrithm.com?subject=${subject}&body=${body}`);
  }

  /**
   * Clear corrupted data cache
   */
  async clearQuizCache(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const quizKeys = keys.filter(key =>
        key.startsWith('quiz_') ||
        key.startsWith('solo-quiz-') ||
        key.includes('progress')
      );

      if (quizKeys.length > 0) {
        await AsyncStorage.multiRemove(quizKeys);
        console.log(`[QuizErrorHandler] Cleared ${quizKeys.length} quiz cache entries`);
      }
    } catch (error) {
      console.error('[QuizErrorHandler] Error clearing cache:', error);
    }
  }
}

// Export singleton instance
export const quizErrorHandler = QuizErrorHandler.getInstance();

// Export convenience function
export const handleQuizError = (
  error: any,
  context?: Record<string, any>,
  onRetry?: () => void
): void => {
  const parsedError = quizErrorHandler.parseError(error, context);
  quizErrorHandler.showErrorAlert(parsedError, onRetry);
};

// Export for testing
export default QuizErrorHandler;