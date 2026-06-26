/**
 * Quiz Error Handling Hook
 *
 * React hook for managing quiz operations with comprehensive error handling
 */

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import {
  quizErrorHandler,
  QuizError,
  QuizErrorType,
  RecoveryAction,
  ErrorSeverity,
} from '@/utils/quizErrorHandler';
import { quizValidator } from '@/utils/quizValidation';
import { quizApi } from '@/lib/api/client';

interface UseQuizErrorHandlingOptions {
  enableRetry?: boolean;
  maxRetries?: number;
  retryDelay?: number;
  onFatalError?: () => void;
}

interface QuizOperationState {
  isLoading: boolean;
  error: QuizError | null;
  data: any;
  retries: number;
}

interface QuizOperationResult {
  execute: (operation: () => Promise<any>, context?: string) => Promise<any>;
  isLoading: boolean;
  error: QuizError | null;
  retry: () => void;
  reset: () => void;
  clearError: () => void;
  isRetryable: boolean;
}

/**
 * Hook for handling quiz operations with error management
 */
export const useQuizErrorHandling = (
  options: UseQuizErrorHandlingOptions = {}
): QuizOperationResult => {
  const {
    enableRetry = true,
    maxRetries = 3,
    retryDelay = 1000,
    onFatalError,
  } = options;

  const router = useRouter();
  const [state, setState] = useState<QuizOperationState>({
    isLoading: false,
    error: null,
    data: null,
    retries: 0,
  });

  const lastOperation = useRef<(() => Promise<any>) | null>(null);
  const lastContext = useRef<string | undefined>(undefined);

  /**
   * Execute operation with error handling
   */
  const execute = useCallback(
    async (operation: () => Promise<any>, context?: string): Promise<any> => {
      lastOperation.current = operation;
      lastContext.current = context;

      setState(prev => ({
        ...prev,
        isLoading: true,
        error: null,
      }));

      try {
        const result = await operation();

        // Validate result if it contains quiz data
        if (result && (result.questions || result.metadata)) {
          const validation = quizValidator.validateQuizData({
            questions: result.questions,
            metadata: result.metadata,
          });

          if (!validation.isValid) {
            throw quizErrorHandler.handleInvalidQuizData(
              context || 'quiz-operation',
              validation.errors
            );
          }

          // Log warnings
          if (validation.warnings.length > 0) {
            console.warn(`[useQuizErrorHandling] Validation warnings:`, validation.warnings);
          }
        }

        setState({
          isLoading: false,
          error: null,
          data: result,
          retries: 0,
        });

        return result;
      } catch (error) {
        const parsedError = quizErrorHandler.parseError(error, {
          operation: context,
          timestamp: new Date().toISOString(),
        });

        // Log to Sentry
        quizErrorHandler.logToSentry(parsedError);

        setState(prev => ({
          ...prev,
          isLoading: false,
          error: parsedError,
        }));

        // Handle fatal errors
        if (parsedError.severity === ErrorSeverity.CRITICAL) {
          if (onFatalError) {
            onFatalError();
          }
        }

        // Auto-retry for retryable errors
        if (enableRetry && parsedError.retryable && state.retries < maxRetries) {
          console.log(`[useQuizErrorHandling] Retrying operation (${state.retries + 1}/${maxRetries})`);

          await new Promise(resolve => setTimeout(resolve, retryDelay));

          setState(prev => ({
            ...prev,
            retries: prev.retries + 1,
          }));

          return execute(operation, context);
        }

        throw parsedError;
      }
    },
    [enableRetry, maxRetries, retryDelay, onFatalError, state.retries]
  );

  /**
   * Retry the last operation
   */
  const retry = useCallback(async () => {
    if (!lastOperation.current) {
      console.warn('[useQuizErrorHandling] No operation to retry');
      return;
    }

    if (!state.error?.retryable) {
      console.warn('[useQuizErrorHandling] Error is not retryable');
      return;
    }

    setState(prev => ({
      ...prev,
      error: null,
      retries: 0, // Reset retries on manual retry
    }));

    await execute(lastOperation.current, lastContext.current);
  }, [execute, state.error]);

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    setState({
      isLoading: false,
      error: null,
      data: null,
      retries: 0,
    });
    lastOperation.current = null;
    lastContext.current = undefined;
  }, []);

  /**
   * Clear error but keep data
   */
  const clearError = useCallback(() => {
    setState(prev => ({
      ...prev,
      error: null,
    }));
  }, []);

  return {
    execute,
    isLoading: state.isLoading,
    error: state.error,
    retry,
    reset,
    clearError,
    isRetryable: state.error?.retryable ?? false,
  };
};

/**
 * Hook for quiz session operations with enhanced error handling
 */
export const useQuizSession = () => {
  const router = useRouter();
  const { execute, isLoading, error, retry, reset } = useQuizErrorHandling({
    maxRetries: 2,
  });

  /**
   * Join quiz session with validation
   */
  const joinSession = useCallback(async (sessionCode: string) => {
    // Validate session code format
    const validation = quizValidator.validateSessionCode(sessionCode);
    if (!validation.isValid) {
      throw quizErrorHandler.handleMissingSessionCode();
    }

    return execute(async () => {
      const response = await quizApi.joinSession(sessionCode.trim());

      // Validate API response
      const responseValidation = quizValidator.validateApiResponse(response, [
        'success',
        'metadata',
      ]);

      if (!responseValidation.isValid) {
        throw quizErrorHandler.parseError(
          new Error('Invalid API response structure'),
          { operation: 'joinSession' }
        );
      }

      // Validate metadata
      const metadataValidation = quizValidator.validateQuizMetadata(response.metadata);
      if (!metadataValidation.isValid) {
        throw quizErrorHandler.handleInvalidQuizData(
          sessionCode,
          metadataValidation.errors
        );
      }

      return response;
    }, 'joinSession');
  }, [execute]);

  /**
   * Start quiz session with validation
   */
  const startSession = useCallback(async (sessionCode: string) => {
    return execute(async () => {
      const response = await quizApi.startSession(sessionCode.trim());

      // Validate API response
      const responseValidation = quizValidator.validateApiResponse(response, [
        'success',
        'questions',
      ]);

      if (!responseValidation.isValid) {
        throw quizErrorHandler.parseError(
          new Error('Invalid API response structure'),
          { operation: 'startSession' }
        );
      }

      // Validate questions
      const questionsValidation = quizValidator.validateQuizQuestions(response.questions);
      if (!questionsValidation.isValid) {
        throw quizErrorHandler.handleInvalidQuizData(
          sessionCode,
          questionsValidation.errors
        );
      }

      // Log warnings
      if (questionsValidation.warnings.length > 0) {
        console.warn('[useQuizSession] Question validation warnings:', questionsValidation.warnings);
      }

      return response;
    }, 'startSession');
  }, [execute]);

  /**
   * Submit quiz answers with validation
   */
  const submitSession = useCallback(async (
    sessionCode: string,
    completedQuestions: any[],
    timeSpent?: number
  ) => {
    return execute(async () => {
      const submission = {
        completedQuestions,
        timeSpent,
      };

      // Validate submission data
      const submissionValidation = quizValidator.validateQuizSubmission(submission);
      if (!submissionValidation.isValid) {
        throw quizErrorHandler.parseError(
          new Error('Invalid submission data'),
          { operation: 'submitSession', validationErrors: submissionValidation.errors }
        );
      }

      const response = await quizApi.submitSession(sessionCode.trim(), submission);

      // Validate API response
      const responseValidation = quizValidator.validateApiResponse(response, [
        'success',
        'result',
      ]);

      if (!responseValidation.isValid) {
        throw quizErrorHandler.parseError(
          new Error('Invalid API response structure'),
          { operation: 'submitSession' }
        );
      }

      return response;
    }, 'submitSession');
  }, [execute]);

  /**
   * Navigate back with error handling
   */
  const navigateBack = useCallback(() => {
    try {
      router.back();
    } catch (error) {
      const navError = quizErrorHandler.handleNavigationError('previous screen', error as Error);
      quizErrorHandler.logToSentry(navError);
      // Force dismiss if navigation fails
      router.dismiss();
    }
  }, [router]);

  return {
    joinSession,
    startSession,
    submitSession,
    navigateBack,
    isLoading,
    error,
    retry,
    reset,
  };
};

/**
 * Hook for quiz generation with progress tracking and error handling
 */
export const useQuizGeneration = () => {
  const { execute, isLoading, error, retry, reset } = useQuizErrorHandling({
    maxRetries: 3,
    retryDelay: 2000,
  });

  /**
   * Generate quiz with comprehensive error handling
   */
  const generateQuiz = useCallback(async (params: {
    topic: string;
    numberOfQuestions: number;
    difficulty?: string;
    educationLevel?: string;
    subtopics?: string[];
  }) => {
    // Validate input parameters
    if (!params.topic || params.topic.trim().length === 0) {
      throw quizErrorHandler.parseError(
        new Error('Topic is required'),
        { operation: 'generateQuiz' }
      );
    }

    if (params.numberOfQuestions < 1 || params.numberOfQuestions > 50) {
      throw quizErrorHandler.parseError(
        new Error('Number of questions must be between 1 and 50'),
        { operation: 'generateQuiz' }
      );
    }

    return execute(async () => {
      const response = await quizApi.generateQuiz(params);

      // Validate response
      const responseValidation = quizValidator.validateApiResponse(response, ['success']);
      if (!responseValidation.isValid) {
        throw quizErrorHandler.parseError(
          new Error('Invalid API response'),
          { operation: 'generateQuiz' }
        );
      }

      if (!response.success) {
        throw quizErrorHandler.handleQuizGenerationFailure(
          params.topic,
          response.message || 'Unknown reason'
        );
      }

      // Validate generated questions if present
      if (response.questions) {
        const questionsValidation = quizValidator.validateQuizQuestions(response.questions);
        if (!questionsValidation.isValid) {
          throw quizErrorHandler.handleInvalidQuizData(
            'generated-quiz',
            questionsValidation.errors
          );
        }
      }

      return response;
    }, 'generateQuiz');
  }, [execute]);

  return {
    generateQuiz,
    isLoading,
    error,
    retry,
    reset,
  };
};

/**
 * Hook for progress sync with offline support
 */
export const useQuizProgressSync = (quizId: string, topicId: string, courseId: string) => {
  const { execute, error, retry } = useQuizErrorHandling({
    enableRetry: true,
    maxRetries: 5,
  });

  /**
   * Sync progress with offline queue support
   */
  const syncProgress = useCallback(async (
    score: number,
    passed: boolean,
    completedAt: string
  ) => {
    // Store progress locally first
    const localProgress = {
      quizId,
      topicId,
      courseId,
      score,
      passed,
      completedAt,
      synced: false,
    };

    try {
      await AsyncStorage.setItem(
        `quiz_progress_${quizId}`,
        JSON.stringify(localProgress)
      );
    } catch (storageError) {
      console.error('Failed to store progress locally:', storageError);
    }

    // Try to sync with server
    return execute(async () => {
      try {
        // Import progressTracking dynamically to avoid circular dependency
        const { progressTracking } = await import('@/services/progressTracking');

        await progressTracking.completeQuiz(topicId, courseId, score, passed);

        // Mark as synced
        localProgress.synced = true;
        await AsyncStorage.setItem(
          `quiz_progress_${quizId}`,
          JSON.stringify(localProgress)
        );

        return { success: true, local: false };
      } catch (syncError) {
        // Return local success even if sync fails
        console.warn('Progress sync failed, keeping local copy:', syncError);
        return { success: true, local: true };
      }
    }, 'syncProgress');
  }, [execute, quizId, topicId, courseId]);

  /**
   * Get pending sync items
   */
  const getPendingSync = useCallback(async (): Promise<any[]> => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const progressKeys = allKeys.filter(key => key.startsWith('quiz_progress_') && key.includes(quizId));

      const pendingItems = [];
      for (const key of progressKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          if (!parsed.synced) {
            pendingItems.push(parsed);
          }
        }
      }

      return pendingItems;
    } catch (error) {
      console.error('Failed to get pending sync items:', error);
      return [];
    }
  }, [quizId]);

  return {
    syncProgress,
    getPendingSync,
    error,
    retry,
  };
};

export default useQuizErrorHandling;