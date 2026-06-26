/**
 * Quiz Performance Analytics Integration Tests
 *
 * Comprehensive tests for the quiz performance analytics system.
 * Tests the integration of analytics tracking with quiz completion,
 * answer patterns, and performance metrics calculation.
 */

import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { render } from '@testing-library/react-native';
import { useQuizPerformanceAnalytics } from '@/hooks/useQuizPerformanceAnalytics';
import { QuizPerformanceTracker } from '@/components/quiz/QuizPerformanceTracker';
import {
  trackQuizCompletion,
  getCompletionMetrics,
  trackAnswerPattern,
  getAnswerPatternMetrics,
  getAdvancedPerformanceMetrics,
  createPerformanceSnapshot,
} from '@/services/quizAnalyticsService';
import {
  updateQuizAnalytics,
  getQuizAnalytics,
  getAllQuizAnalytics,
} from '@/utils/quizAnalyticsStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logQuizEvent } from '@/services/analytics';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage');
jest.mock('@/services/quizAnalyticsService');
jest.mock('@/utils/quizAnalyticsStorage');
jest.mock('@/services/analytics');
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user-123' },
  }),
}));

describe('Quiz Performance Analytics Integration', () => {
  const mockUserId = 'test-user-123';
  const mockQuizId = 'test-quiz-456';
  const mockTopic = 'Mathematics';
  const mockDifficulty = 'medium' as const;
  const mockQuestionCount = 10;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ============================================================================
  // HOOK INTEGRATION TESTS
  // ============================================================================

  describe('useQuizPerformanceAnalytics Hook', () => {
    it('should initialize quiz session on mount', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      expect(trackQuizCompletion).toHaveBeenCalledWith(
        mockUserId,
        mockQuizId,
        expect.objectContaining({
          quizId: mockQuizId,
          userId: mockUserId,
          status: 'started',
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );
    });

    it('should track individual answers', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      await act(async () => {
        await result.current.trackAnswer(
          'q-1',
          'What is 2+2?',
          '4',
          '4',
          true,
          5000,
          'Arithmetic',
          'easy'
        );
      });

      expect(trackAnswerPattern).toHaveBeenCalledWith(
        mockUserId,
        mockQuizId,
        expect.objectContaining({
          questionId: 'q-1',
          question: 'What is 2+2?',
          isCorrect: true,
          timeTaken: 5000,
        })
      );

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_QUESTION_ANSWERED',
        expect.objectContaining({
          is_correct: true,
          question_id: 'q-1',
        })
      );
    });

    it('should track quiz completion', async () => {
      const mockAnalytics = {
        userId: mockUserId,
        generatedAt: new Date().toISOString(),
        summary: {
          totalQuizzesTaken: 1,
          overallAccuracy: 80,
          totalQuestionsAnswered: 10,
          averageTimePerQuestion: 30,
          totalPointsEarned: 80,
          currentLevel: 1,
          improvementRate: 0,
          strengthsCount: 2,
          weaknessesCount: 1,
        },
        accuracyTrends: {
          daily: [],
          weekly: [],
          monthly: [],
          overall: 0,
        },
        topicAnalysis: [],
        performanceCharts: {
          accuracyOverTime: { type: 'line', labels: [], datasets: [] },
          topicDistribution: { type: 'bar', labels: [], datasets: [] },
          difficultyBreakdown: { type: 'bar', labels: [], datasets: [] },
          timeVsAccuracy: { type: 'scatter', labels: [], datasets: [] },
        },
        recommendations: [],
        timeRange: {
          start: new Date().toISOString(),
          end: new Date().toISOString(),
          type: 'month',
        },
      };

      (updateQuizAnalytics as jest.Mock).mockResolvedValue(mockAnalytics);
      (createPerformanceSnapshot as jest.Mock).mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // Track some answers first
      await act(async () => {
        await result.current.trackAnswer(
          'q-1',
          'Question 1',
          'A',
          'A',
          true,
          10000,
          mockTopic,
          mockDifficulty
        );
        await result.current.trackAnswer(
          'q-2',
          'Question 2',
          'B',
          'C',
          false,
          15000,
          mockTopic,
          mockDifficulty
        );
      });

      // Track completion
      let completionResult;
      await act(async () => {
        completionResult = await result.current.trackQuizCompletion(
          8, // correctCount
          2, // incorrectCount
          0, // skippedCount
          300, // timeTaken (seconds)
          80, // score
          80 // percentage
        );
      });

      expect(trackQuizCompletion).toHaveBeenCalledWith(
        mockUserId,
        mockQuizId,
        expect.objectContaining({
          status: 'completed',
          correctCount: 8,
          incorrectCount: 2,
          timeTaken: 300,
        })
      );

      expect(updateQuizAnalytics).toHaveBeenCalled();
      expect(createPerformanceSnapshot).toHaveBeenCalled();
      expect(completionResult).toEqual(mockAnalytics);
    });

    it('should track quiz abandonment', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // Track one answer
      await act(async () => {
        await result.current.trackAnswer(
          'q-1',
          'Question 1',
          'A',
          'A',
          true,
          10000,
          mockTopic,
          mockDifficulty
        );
      });

      // Simulate component unmount (abandonment)
      const { unmount } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      unmount();

      // Abandonment should be tracked
      await waitFor(() => {
        expect(trackQuizCompletion).toHaveBeenCalledWith(
          mockUserId,
          mockQuizId,
          expect.objectContaining({
            status: 'abandoned',
            answeredCount: 1,
          })
        );
      });
    });

    it('should provide real-time session analytics', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // Track multiple answers
      await act(async () => {
        await result.current.trackAnswer('q-1', 'Q1', 'A', 'A', true, 10000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-2', 'Q2', 'B', 'B', true, 15000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-3', 'Q3', 'C', 'D', false, 20000, mockTopic, mockDifficulty);
      });

      const sessionAnalytics = result.current.getCurrentSessionAnalytics();

      expect(sessionAnalytics).not.toBeNull();
      expect(sessionAnalytics?.questionsAnswered).toBe(3);
      expect(sessionAnalytics?.correctAnswers).toBe(2);
      expect(sessionAnalytics?.incorrectAnswers).toBe(1);
      expect(sessionAnalytics?.accuracy).toBeCloseTo(66.7, 1);
      expect(sessionAnalytics?.completionPercentage).toBe(30);
    });
  });

  // ============================================================================
  // COMPONENT INTEGRATION TESTS
  // ============================================================================

  describe('QuizPerformanceTracker Component', () => {
    it('should integrate with quiz screen lifecycle', async () => {
      const onAnswerTracked = jest.fn();
      const onCompletionTracked = jest.fn();

      const { toJSON } = render(
        <QuizPerformanceTracker
          quizId={mockQuizId}
          topic={mockTopic}
          difficulty={mockDifficulty}
          questionCount={mockQuestionCount}
          onAnswerTracked={onAnswerTracked}
          onCompletionTracked={onCompletionTracked}
        />
      );

      // Component should not render anything visible
      expect(toJSON()).toBeNull();
    });

    it('should provide convenience methods for quiz screens', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      // Wait for session initialization
      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // Check that convenience methods are available
      expect(typeof result.current.trackAnswer).toBe('function');
      expect(typeof result.current.trackQuizCompletion).toBe('function');
      expect(typeof result.current.getCurrentSessionAnalytics).toBe('function');
      expect(typeof result.current.trackQuizAbandonment).toBe('function');
    });
  });

  // ============================================================================
  // END-TO-END SCENARIOS
  // ============================================================================

  describe('End-to-End Quiz Scenarios', () => {
    it('should handle complete quiz flow from start to finish', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: 5,
        })
      );

      // 1. Quiz starts
      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
        expect(result.current.sessionProgress?.answersTracked).toBe(0);
      });

      // 2. User answers questions
      const answers = [
        { qId: 'q-1', correct: true, time: 10000 },
        { qId: 'q-2', correct: true, time: 12000 },
        { qId: 'q-3', correct: false, time: 15000 },
        { qId: 'q-4', correct: true, time: 11000 },
        { qId: 'q-5', correct: false, time: 20000 },
      ];

      for (const answer of answers) {
        await act(async () => {
          await result.current.trackAnswer(
            answer.qId,
            `Question ${answer.qId}`,
            answer.correct ? 'correct' : 'incorrect',
            'correct',
            answer.correct,
            answer.time,
            mockTopic,
            mockDifficulty
          );
        });
      }

      // 3. Check session progress
      const sessionAnalytics = result.current.getCurrentSessionAnalytics();
      expect(sessionAnalytics?.questionsAnswered).toBe(5);
      expect(sessionAnalytics?.correctAnswers).toBe(3);
      expect(sessionAnalytics?.accuracy).toBe(60);

      // 4. Quiz completes
      let completionResult;
      await act(async () => {
        completionResult = await result.current.trackQuizCompletion(
          3, // correctCount
          2, // incorrectCount
          0, // skippedCount
          68, // totalTime (seconds)
          60, // score
          60 // percentage
        );
      });

      // 5. Verify analytics were created
      expect(completionResult).not.toBeNull();
      expect(updateQuizAnalytics).toHaveBeenCalled();
      expect(createPerformanceSnapshot).toHaveBeenCalled();

      // 6. Session is no longer active
      expect(result.current.isSessionActive).toBe(false);
    });

    it('should handle quiz abandonment scenario', async () => {
      const { result, unmount } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: 10,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // User answers 3 questions out of 10
      await act(async () => {
        await result.current.trackAnswer('q-1', 'Q1', 'A', 'A', true, 10000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-2', 'Q2', 'B', 'B', true, 12000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-3', 'Q3', 'C', 'D', false, 15000, mockTopic, mockDifficulty);
      });

      // User abandons quiz (unmount component)
      unmount();

      // Abandonment should be tracked automatically
      await waitFor(() => {
        expect(trackQuizCompletion).toHaveBeenCalledWith(
          mockUserId,
          mockQuizId,
          expect.objectContaining({
            status: 'abandoned',
            answeredCount: 3,
            completionPercentage: 30, // 3/10 * 100
          })
        );
      });
    });

    it('should handle quiz with skipped questions', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: 5,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // User answers 3, skips 2
      await act(async () => {
        await result.current.trackAnswer('q-1', 'Q1', 'A', 'A', true, 10000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-2', 'Q2', 'B', 'B', true, 12000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-3', 'Q3', 'skipped', '', false, 5000, mockTopic, mockDifficulty, {
          wasSkipped: true,
        });
        await result.current.trackAnswer('q-4', 'Q4', 'C', 'C', true, 11000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-5', 'Q5', 'skipped', '', false, 3000, mockTopic, mockDifficulty, {
          wasSkipped: true,
        });
      });

      const sessionAnalytics = result.current.getCurrentSessionAnalytics();
      expect(sessionAnalytics?.skippedAnswers).toBe(2);
      expect(sessionAnalytics?.correctAnswers).toBe(3);
      expect(sessionAnalytics?.incorrectAnswers).toBe(0);
      expect(sessionAnalytics?.completionPercentage).toBe(100); // All questions were attempted or skipped
    });
  });

  // ============================================================================
  // ERROR HANDLING TESTS
  // ============================================================================

  describe('Error Handling', () => {
    it('should handle tracking errors gracefully', async () => {
      (trackAnswerPattern as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const onError = jest.fn();
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: mockQuestionCount,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      await act(async () => {
        await result.current.trackAnswer(
          'q-1',
          'Question 1',
          'A',
          'A',
          true,
          10000,
          mockTopic,
          mockDifficulty
        );
      });

      // Error should be available but not crash
      expect(result.current.error).toBe('Failed to track answer');
    });

    it('should continue operation despite individual errors', async () => {
      let callCount = 0;
      (trackAnswerPattern as jest.Mock).mockImplementation(() => {
        callCount++;
        if (callCount === 2) {
          return Promise.reject(new Error('Intermittent error'));
        }
        return Promise.resolve();
      });

      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: 5,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      // Track multiple answers - one should fail
      await act(async () => {
        await result.current.trackAnswer('q-1', 'Q1', 'A', 'A', true, 10000, mockTopic, mockDifficulty);
        await result.current.trackAnswer('q-2', 'Q2', 'B', 'B', true, 12000, mockTopic, mockDifficulty); // This fails
        await result.current.trackAnswer('q-3', 'Q3', 'C', 'C', true, 11000, mockTopic, mockDifficulty);
      });

      // First and third calls should succeed
      expect(callCount).toBe(3);

      // Session should still be active
      expect(result.current.isSessionActive).toBe(true);
    });
  });

  // ============================================================================
  // PERFORMANCE TESTS
  // ============================================================================

  describe('Performance Tests', () => {
    it('should handle large answer volumes efficiently', async () => {
      const { result } = renderHook(() =>
        useQuizPerformanceAnalytics({
          quizId: mockQuizId,
          topic: mockTopic,
          difficulty: mockDifficulty,
          questionCount: 100,
        })
      );

      await waitFor(() => {
        expect(result.current.isSessionActive).toBe(true);
      });

      const startTime = Date.now();

      // Track 100 answers
      await act(async () => {
        for (let i = 0; i < 100; i++) {
          await result.current.trackAnswer(
            `q-${i + 1}`,
            `Question ${i + 1}`,
            i % 3 === 0 ? 'A' : 'B',
            'A',
            i % 3 === 0,
            10000 + i * 100,
            mockTopic,
            mockDifficulty
          );
        }
      });

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete in reasonable time (< 5 seconds for 100 answers)
      expect(duration).toBeLessThan(5000);

      const sessionAnalytics = result.current.getCurrentSessionAnalytics();
      expect(sessionAnalytics?.questionsAnswered).toBe(100);
    });
  });
});