/**
 * Quiz Performance Tracker Component
 *
 * Invisible component that integrates performance analytics into quiz screens.
 * Handles automatic tracking of quiz sessions, answers, and completion.
 *
 * Usage:
 * <QuizPerformanceTracker
 *   quizId="quiz-123"
 *   topic="Mathematics"
 *   difficulty="medium"
 *   questionCount={10}
 *   onAnswerTracked={(data) => console.log('Answer tracked', data)}
 *   onCompletionTracked={(analytics) => console.log('Quiz completed', analytics)}
 * />
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { useQuizPerformanceAnalytics } from '@/hooks/useQuizPerformanceAnalytics';
import { Platform } from 'react-native';

interface QuizPerformanceTrackerProps {
  quizId: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  questionCount: number;
  autoTrack?: boolean;
  onAnswerTracked?: (answerData: {
    questionId: string;
    isCorrect: boolean;
    timeTaken: number;
    currentAccuracy: number;
    sessionProgress: number;
  }) => void;
  onCompletionTracked?: (analytics: any) => void;
  onAbandonmentTracked?: () => void;
  onError?: (error: string) => void;
}

interface AnswerTrackingData {
  questionId: string;
  question: string;
  selectedAnswer: string | number;
  correctAnswer: string;
  isCorrect: boolean;
  timeToAnswer: number;
  questionTopic?: string;
  questionDifficulty?: 'easy' | 'medium' | 'hard';
  additionalData?: {
    wasSkipped?: boolean;
    wasChanged?: boolean;
    confidenceLevel?: 'high' | 'medium' | 'low';
    attempts?: number;
  };
}

export const QuizPerformanceTracker: React.FC<QuizPerformanceTrackerProps> = ({
  quizId,
  topic,
  difficulty,
  questionCount,
  autoTrack = true,
  onAnswerTracked,
  onCompletionTracked,
  onAbandonmentTracked,
  onError,
}) => {
  const answerStartTimeRef = useRef<number>(Date.now());
  const currentQuestionRef = useRef<string | null>(null);

  const {
    trackAnswer,
    trackQuizCompletion,
    trackQuizAbandonment,
    currentSessionAnalytics,
    isSessionActive,
    sessionProgress,
    error,
  } = useQuizPerformanceAnalytics({
    quizId,
    topic,
    difficulty,
    questionCount,
    autoTrack,
  });

  // ============================================================================
  // ERROR HANDLING
  // ============================================================================

  useEffect(() => {
    if (error && onError) {
      onError(error);
    }
  }, [error, onError]);

  // ============================================================================
  // ANSWER TRACKING METHODS
  // ============================================================================

  /**
   * Call this when the user starts viewing a question
   */
  const startQuestionTimer = useCallback((questionId: string) => {
    currentQuestionRef.current = questionId;
    answerStartTimeRef.current = Date.now();
  }, []);

  /**
   * Call this when the user submits an answer
   */
  const recordAnswer = useCallback((answerData: AnswerTrackingData) => {
    const timeToAnswer = Date.now() - answerStartTimeRef.current;

    // Track the answer
    trackAnswer(
      answerData.questionId,
      answerData.question,
      answerData.selectedAnswer,
      answerData.correctAnswer,
      answerData.isCorrect,
      timeToAnswer,
      answerData.questionTopic,
      answerData.questionDifficulty,
      answerData.additionalData
    );

    // Calculate current accuracy
    const currentAccuracy = currentSessionAnalytics
      ? currentSessionAnalytics.accuracy
      : 0;

    const sessionProgressValue = sessionProgress
      ? sessionProgress.progressPercentage
      : 0;

    // Notify parent component
    if (onAnswerTracked) {
      onAnswerTracked({
        questionId: answerData.questionId,
        isCorrect: answerData.isCorrect,
        timeTaken: timeToAnswer,
        currentAccuracy,
        sessionProgress: sessionProgressValue,
      });
    }

    // Reset timer for next question
    answerStartTimeRef.current = Date.now();
  }, [trackAnswer, currentSessionAnalytics, sessionProgress, onAnswerTracked]);

  /**
   * Call this when a user skips a question
   */
  const recordSkip = useCallback((
    questionId: string,
    question: string,
    questionTopic?: string,
    questionDifficulty?: 'easy' | 'medium' | 'hard'
  ) => {
    const timeToSkip = Date.now() - answerStartTimeRef.current;

    trackAnswer(
      questionId,
      question,
      'skipped',
      '',
      false,
      timeToSkip,
      questionTopic,
      questionDifficulty,
      { wasSkipped: true }
    );

    // Reset timer for next question
    answerStartTimeRef.current = Date.now();
  }, [trackAnswer]);

  // ============================================================================
  // QUIZ COMPLETION METHODS
  // ============================================================================

  /**
   * Call this when the quiz is completed
   */
  const recordCompletion = useCallback(async (
    correctCount: number,
    incorrectCount: number,
    skippedCount: number,
    timeTaken: number,
    score?: number,
    percentage?: number
  ) => {
    const analytics = await trackQuizCompletion(
      correctCount,
      incorrectCount,
      skippedCount,
      timeTaken,
      score,
      percentage
    );

    if (onCompletionTracked && analytics) {
      onCompletionTracked(analytics);
    }

    return analytics;
  }, [trackQuizCompletion, onCompletionTracked]);

  /**
   * Call this when the user abandons the quiz
   */
  const recordAbandonment = useCallback(async () => {
    await trackQuizAbandonment();

    if (onAbandonmentTracked) {
      onAbandonmentTracked();
    }
  }, [trackQuizAbandonment, onAbandonmentTracked]);

  // ============================================================================
  // REAL-TIME ANALYTICS METHODS
  // ============================================================================

  /**
   * Get current session analytics
   */
  const getSessionAnalytics = useCallback(() => {
    return currentSessionAnalytics;
  }, [currentSessionAnalytics]);

  /**
   * Check if session is active
   */
  const getIsActive = useCallback(() => {
    return isSessionActive;
  }, [isSessionActive]);

  /**
   * Get session progress
   */
  const getProgress = useCallback(() => {
    return sessionProgress;
  }, [sessionProgress]);

  // ============================================================================
  // EXPOSE METHODS VIA IMPERATIVE HANDLE
  // ============================================================================

  // Expose methods globally for easy access from quiz screens
  useEffect(() => {
    if (typeof global !== 'undefined') {
      (global as any).quizPerformanceTracker = {
        startQuestionTimer,
        recordAnswer,
        recordSkip,
        recordCompletion,
        recordAbandonment,
        getSessionAnalytics,
        getIsActive,
        getProgress,
      };
    }
  }, [
    startQuestionTimer,
    recordAnswer,
    recordSkip,
    recordCompletion,
    recordAbandonment,
    getSessionAnalytics,
    getIsActive,
    getProgress,
  ]);

  // ============================================================================
  // RENDER
  // ============================================================================

  // This component doesn't render anything
  return null;
};

// ============================================================================
// CONVENIENCE HOOK FOR QUIZ SCREENS
// ============================================================================

/**
 * Convenience hook to access the performance tracker from quiz screens
 */
export function useQuizPerformanceTracker() {
  return {
    startQuestionTimer: (questionId: string) => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        (global as any).quizPerformanceTracker.startQuestionTimer(questionId);
      }
    },
    recordAnswer: (answerData: AnswerTrackingData) => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        (global as any).quizPerformanceTracker.recordAnswer(answerData);
      }
    },
    recordSkip: (
      questionId: string,
      question: string,
      questionTopic?: string,
      questionDifficulty?: 'easy' | 'medium' | 'hard'
    ) => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        (global as any).quizPerformanceTracker.recordSkip(questionId, question, questionTopic, questionDifficulty);
      }
    },
    recordCompletion: async (
      correctCount: number,
      incorrectCount: number,
      skippedCount: number,
      timeTaken: number,
      score?: number,
      percentage?: number
    ) => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        return await (global as any).quizPerformanceTracker.recordCompletion(
          correctCount,
          incorrectCount,
          skippedCount,
          timeTaken,
          score,
          percentage
        );
      }
      return null;
    },
    recordAbandonment: async () => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        await (global as any).quizPerformanceTracker.recordAbandonment();
      }
    },
    getSessionAnalytics: () => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        return (global as any).quizPerformanceTracker.getSessionAnalytics();
      }
      return null;
    },
    getIsActive: () => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        return (global as any).quizPerformanceTracker.getIsActive();
      }
      return false;
    },
    getProgress: () => {
      if (typeof global !== 'undefined' && (global as any).quizPerformanceTracker) {
        return (global as any).quizPerformanceTracker.getProgress();
      }
      return null;
    },
  };
}

export default QuizPerformanceTracker;