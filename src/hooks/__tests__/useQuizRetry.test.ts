/**
 * useQuizRetry Hook Tests
 *
 * Tests the quiz retry management hook including:
 * - Retry state calculation
 * - Retry availability checking
 * - Retry count tracking
 * - Retry limit enforcement
 * - Statistics calculation
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useQuizRetry } from '../useQuizRetry';
import { useQuizStore, useQuizHistory } from '@/store/quizStore';

// Mock the quiz store
jest.mock('@/store/quizStore', () => ({
  useQuizStore: jest.fn(),
  useQuizHistory: jest.fn(),
}));

describe('useQuizRetry Hook', () => {
  const mockDispatch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    (useQuizStore as jest.Mock).mockReturnValue({
      state: {
        quizSession: {
          currentQuiz: null,
          isLoading: false,
          error: null,
        },
        quizNavigation: {
          navigationHistory: [],
          currentScreen: '',
          canGoBack: true,
          isFinalQuiz: false,
          navigationContext: {
            flowType: 'learning',
            entryPoint: 'dashboard',
          },
          quizFlowState: {
            isInQuiz: false,
            canSkipQuestions: true,
            showImmediateFeedback: true,
          },
        },
        topicProgress: {
          topicProgress: [],
          isLoading: false,
          error: null,
        },
        quizHistory: {
          quizAttempts: [],
          quizHistory: null,
          isLoading: false,
          error: null,
        },
      },
      dispatch: mockDispatch,
    });

    (useQuizHistory as jest.Mock).mockReturnValue({
      quizAttempts: [],
      quizHistory: null,
    });
  });

  describe('Retry State Calculation', () => {
    it('should calculate initial retry state with no attempts', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.retryState).toEqual({
        currentRetries: 0,
        remainingRetries: 3,
        isRetryAvailable: true,
        isRetryLimitReached: false,
        retryAttempts: [],
        lastRetryAt: undefined,
      });
    });

    it('should calculate retry state with existing attempts', () => {
      const mockAttempts = [
        {
          attemptId: 'attempt-1',
          quizId: 'test-quiz-1',
          quizTitle: 'Test Quiz',
          topicId: 'topic-1',
          courseId: 'course-1',
          score: 60,
          totalQuestions: 10,
          accuracy: 60,
          timeSpent: 120,
          attemptedAt: '2024-01-01T10:00:00Z',
          answers: [],
          passed: false,
          difficulty: 'medium',
        },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.retryState).toEqual({
        currentRetries: 1,
        remainingRetries: 2,
        isRetryAvailable: true,
        isRetryLimitReached: false,
        retryAttempts: [
          {
            attemptId: 'attempt-1',
            attemptedAt: '2024-01-01T10:00:00Z',
            score: 60,
            passed: false,
          },
        ],
        lastRetryAt: '2024-01-01T10:00:00Z',
      });
    });

    it('should calculate retry state at limit', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 70, attemptedAt: '2024-01-01T11:00:00Z', passed: false },
        { attemptId: 'attempt-3', quizId: 'test-quiz-1', score: 80, attemptedAt: '2024-01-01T12:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.retryState.isRetryAvailable).toBe(false);
      expect(result.current.retryState.isRetryLimitReached).toBe(true);
      expect(result.current.retryState.remainingRetries).toBe(0);
    });
  });

  describe('Retry Availability', () => {
    it('should be available when below limit', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.isRetryAvailable).toBe(true);
      expect(result.current.currentRetries).toBe(1);
      expect(result.current.remainingRetries).toBe(2);
    });

    it('should not be available when at limit', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 70, attemptedAt: '2024-01-01T11:00:00Z', passed: false },
        { attemptId: 'attempt-3', quizId: 'test-quiz-1', score: 80, attemptedAt: '2024-01-01T12:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.isRetryAvailable).toBe(false);
      expect(result.current.isRetryLimitReached).toBe(true);
    });
  });

  describe('handleRetry', () => {
    it('should dispatch retry action when available', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      act(() => {
        result.current.handleRetry({ mode: 'standard' });
      });

      expect(mockDispatch).toHaveBeenCalledTimes(2); // retryQuizWithOptions and incrementRetryCount
    });

    it('should not dispatch retry action when not available', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 70, attemptedAt: '2024-01-01T11:00:00Z', passed: false },
        { attemptId: 'attempt-3', quizId: 'test-quiz-1', score: 80, attemptedAt: '2024-01-01T12:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      act(() => {
        result.current.handleRetry();
      });

      expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('should dispatch retry with options', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      act(() => {
        result.current.handleRetry({ mode: 'review', preserveAnswers: true });
      });

      expect(mockDispatch).toHaveBeenCalled();
    });
  });

  describe('checkAvailability', () => {
    it('should return true when retry available', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      const isAvailable = result.current.checkAvailability();

      expect(isAvailable).toBe(true);
      expect(mockDispatch).toHaveBeenCalled();
    });

    it('should return false when retry not available', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 70, attemptedAt: '2024-01-01T11:00:00Z', passed: false },
        { attemptId: 'attempt-3', quizId: 'test-quiz-1', score: 80, attemptedAt: '2024-01-01T12:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      const isAvailable = result.current.checkAvailability();

      expect(isAvailable).toBe(false);
    });
  });

  describe('getRetryStats', () => {
    it('should calculate stats with no attempts', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      const stats = result.current.getRetryStats();

      expect(stats).toEqual({
        totalRetries: 0,
        averageScore: 0,
        bestScore: 0,
        improvementRate: 0,
        passedRetries: 0,
      });
    });

    it('should calculate stats with attempts', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 80, attemptedAt: '2024-01-01T11:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      const stats = result.current.getRetryStats();

      expect(stats).toEqual({
        totalRetries: 2,
        averageScore: 70,
        bestScore: 80,
        improvementRate: 33.33,
        passedRetries: 1,
      });
    });

    it('should calculate improvement rate correctly', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 50, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'test-quiz-1', score: 75, attemptedAt: '2024-01-01T11:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      const stats = result.current.getRetryStats();

      expect(stats.improvementRate).toBe(50); // (75-50)/50 * 100
    });
  });

  describe('setRetryLimit', () => {
    it('should dispatch set retry limit action', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      act(() => {
        result.current.setRetryLimit(5);
      });

      expect(mockDispatch).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero max retries', () => {
      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 0 }));

      expect(result.current.isRetryAvailable).toBe(false);
      expect(result.current.isRetryLimitReached).toBe(false);
    });

    it('should filter attempts by quiz ID', () => {
      const mockAttempts = [
        { attemptId: 'attempt-1', quizId: 'test-quiz-1', score: 60, attemptedAt: '2024-01-01T10:00:00Z', passed: false },
        { attemptId: 'attempt-2', quizId: 'different-quiz', score: 80, attemptedAt: '2024-01-01T11:00:00Z', passed: true },
      ];

      (useQuizHistory as jest.Mock).mockReturnValue({
        quizAttempts: mockAttempts,
        quizHistory: null,
      });

      const { result } = renderHook(() => useQuizRetry({ quizId: 'test-quiz-1', maxRetries: 3 }));

      expect(result.current.currentRetries).toBe(1);
      expect(result.current.remainingRetries).toBe(2);
    });
  });
});