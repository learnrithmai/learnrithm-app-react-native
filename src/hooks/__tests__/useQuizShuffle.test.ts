/**
 * useQuizShuffle Hook Tests
 *
 * Tests the quiz shuffle hook including:
 * - Shuffle state management
 * - Loading and error states
 * - Answer deshuffling
 * - Reshuffling functionality
 * - Retry attempts
 * - Cache management
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useQuizShuffle, useQuestionShuffle, useOptionShuffle, useQuizRetryShuffle } from '../useQuizShuffle';
import { quizShuffleService } from '@/services/quizShuffleService';
import { QuizQuestion } from '@/constants/quizData';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock dependencies
jest.mock('@/services/quizShuffleService');
jest.mock('@react-native-async-storage/async-storage');

describe('useQuizShuffle', () => {
  const mockQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 1',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 1,
      explanation: 'Explanation 1',
      difficulty: 'easy',
      points: 10,
    },
    {
      id: 'q2',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 2',
      options: ['Option A', 'Option B', 'Option C'],
      correctAnswer: 0,
      explanation: 'Explanation 2',
      difficulty: 'medium',
      points: 15,
    },
  ];

  const mockQuizId = 'quiz-123';
  const mockUserId = 'user-456';
  const mockShuffleResult = {
    questions: mockQuestions.map((q, index) => ({
      ...q,
      options: [...q.options].reverse(), // Simulate shuffled
      originalCorrectAnswer: q.correctAnswer,
      shuffledCorrectAnswer: q.options.length - 1 - q.correctAnswer,
      deshuffleMap: q.options.map((_, i) => q.options.length - 1 - i),
    })),
    seed: 12345,
    timestamp: Date.now(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (quizShuffleService.getShuffleConfiguration as jest.Mock).mockResolvedValue(
      mockShuffleResult
    );
    (quizShuffleService.deshuffleUserAnswers as jest.Mock).mockImplementation(
      (answers) => answers
    );
    (quizShuffleService.getOriginalQuestion as jest.Mock).mockImplementation(
      (id) => mockQuestions.find((q) => String(q.id) === String(id)) || null
    );
    (quizShuffleService.clearShuffleState as jest.Mock).mockResolvedValue(undefined);
  });

  describe('basic functionality', () => {
    test('should load shuffled questions on mount', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      expect(result.current.isLoading).toBe(true);

      await waitForNextUpdate();

      expect(result.current.isLoading).toBe(false);
      expect(result.current.shuffledQuestions).toHaveLength(mockQuestions.length);
      expect(result.current.error).toBeNull();
    });

    test('should call shuffle service with correct parameters', async () => {
      const { waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
          attemptNumber: 2,
          shuffleQuestions: true,
          shuffleOptions: true,
        })
      );

      await waitForNextUpdate();

      expect(quizShuffleService.getShuffleConfiguration).toHaveBeenCalledWith(
        mockQuestions,
        mockQuizId,
        expect.objectContaining({
          userId: mockUserId,
          attemptNumber: 2,
          shuffleQuestions: true,
          shuffleOptions: true,
        })
      );
    });

    test('should provide shuffle info', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      expect(result.current.shuffleInfo).toBeDefined();
      expect(result.current.shuffleInfo?.isShuffled).toBe(true);
      expect(result.current.shuffleInfo?.seed).toBeDefined();
    });
  });

  describe('deshuffleAnswers', () => {
    test('should deshuffle user answers', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      const userAnswers = { q1: 0, q2: 1 };
      const deshuffled = result.current.deshuffleAnswers(userAnswers);

      expect(quizShuffleService.deshuffleUserAnswers).toHaveBeenCalledWith(
        userAnswers,
        mockQuizId,
        mockUserId,
        1
      );
    });

    test('should return answers as-is if no shuffle result', async () => {
      (quizShuffleService.getShuffleConfiguration as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      const userAnswers = { q1: 0 };
      const deshuffled = result.current.deshuffleAnswers(userAnswers);

      expect(deshuffled).toEqual(userAnswers);
    });
  });

  describe('getOriginalQuestion', () => {
    test('should get original question', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      const original = result.current.getOriginalQuestion('q1');

      expect(quizShuffleService.getOriginalQuestion).toHaveBeenCalledWith(
        'q1',
        mockQuizId,
        mockUserId,
        1
      );
      expect(original).toBeDefined();
    });

    test('should return null if no shuffle result', async () => {
      (quizShuffleService.getShuffleConfiguration as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      const original = result.current.getOriginalQuestion('q1');

      expect(original).toBeNull();
    });
  });

  describe('reshuffle', () => {
    test('should reshuffle with new options', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      act(() => {
        result.current.reshuffle({ forceNewShuffle: true });
      });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(quizShuffleService.getShuffleConfiguration).toHaveBeenCalledWith(
        mockQuestions,
        mockQuizId,
        expect.objectContaining({
          forceNewShuffle: true,
        })
      );
    });

    test('should handle reshuffle errors', async () => {
      (quizShuffleService.getShuffleConfiguration as jest.Mock).mockRejectedValue(
        new Error('Shuffle failed')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      // First load
      await waitForNextUpdate();

      act(() => {
        result.current.reshuffle({ forceNewShuffle: true });
      });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.error).toBeDefined();
      expect(result.current.error?.message).toBe('Failed to reshuffle questions');
    });
  });

  describe('clearShuffle', () => {
    test('should clear shuffle state', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      act(() => {
        result.current.clearShuffle();
      });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(quizShuffleService.clearShuffleState).toHaveBeenCalledWith(
        mockQuizId,
        mockUserId,
        1
      );
      expect(result.current.shuffledQuestions).toEqual([]);
    });

    test('should handle clear errors', async () => {
      (quizShuffleService.clearShuffleState as jest.Mock).mockRejectedValue(
        new Error('Clear failed')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      act(() => {
        result.current.clearShuffle();
      });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.error).toBeDefined();
      expect(result.current.error?.message).toBe('Failed to clear shuffle');
    });
  });

  describe('error handling', () => {
    test('should handle shuffle errors gracefully', async () => {
      (quizShuffleService.getShuffleConfiguration as jest.Mock).mockRejectedValue(
        new Error('Network error')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeDefined();
      expect(result.current.error?.message).toBe('Failed to shuffle questions');

      // Should provide fallback questions
      expect(result.current.shuffledQuestions).toHaveLength(mockQuestions.length);
    });

    test('should handle empty questions array', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle([], mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      expect(result.current.shuffledQuestions).toEqual([]);
    });
  });

  describe('useQuestionShuffle', () => {
    test('should shuffle questions only', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuestionShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      expect(quizShuffleService.getShuffleConfiguration).toHaveBeenCalledWith(
        mockQuestions,
        mockQuizId,
        expect.objectContaining({
          shuffleQuestions: true,
          shuffleOptions: false,
        })
      );
    });
  });

  describe('useOptionShuffle', () => {
    test('should shuffle options only', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useOptionShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      await waitForNextUpdate();

      expect(quizShuffleService.getShuffleConfiguration).toHaveBeenCalledWith(
        mockQuestions,
        mockQuizId,
        expect.objectContaining({
          shuffleQuestions: false,
          shuffleOptions: true,
        })
      );
    });
  });

  describe('useQuizRetryShuffle', () => {
    test('should setup retry shuffle', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizRetryShuffle(mockQuestions, mockQuizId, mockUserId, 2)
      );

      await waitForNextUpdate();

      expect(quizShuffleService.getShuffleConfiguration).toHaveBeenCalledWith(
        mockQuestions,
        mockQuizId,
        expect.objectContaining({
          userId: mockUserId,
          attemptNumber: 2,
          forceNewShuffle: true,
        })
      );
    });
  });

  describe('integration scenarios', () => {
    test('should handle complete quiz workflow', async () => {
      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
        })
      );

      // Initial load
      expect(result.current.isLoading).toBe(true);
      await waitForNextUpdate();
      expect(result.current.isLoading).toBe(false);

      // Check shuffle info
      expect(result.current.shuffleInfo?.isShuffled).toBe(true);

      // Get original question
      const original = result.current.getOriginalQuestion('q1');
      expect(original).toBeDefined();

      // Deshuffle answers
      const answers = { q1: 1 };
      const deshuffled = result.current.deshuffleAnswers(answers);
      expect(deshuffled).toBeDefined();

      // Clear shuffle
      act(() => {
        result.current.clearShuffle();
      });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.shuffledQuestions).toEqual([]);
    });

    test('should handle retry workflow', async () => {
      const { result: firstAttempt, waitForNextUpdate: waitForFirst } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
          attemptNumber: 1,
        })
      );

      await waitForFirst();

      const firstSeed = firstAttempt.current.shuffleInfo?.seed;

      const { result: secondAttempt, waitForNextUpdate: waitForSecond } = renderHook(() =>
        useQuizShuffle(mockQuestions, mockQuizId, {
          userId: mockUserId,
          attemptNumber: 2,
        })
      );

      await waitForSecond();

      const secondSeed = secondAttempt.current.shuffleInfo?.seed;

      expect(firstSeed).not.toBe(secondSeed);
    });
  });

  describe('performance optimizations', () => {
    test('should not reload on options change', async () => {
      const { result, waitForNextUpdate, rerender } = renderHook(
        ({ options }) => useQuizShuffle(mockQuestions, mockQuizId, options),
        {
          initialProps: {
            options: { userId: mockUserId },
          },
        }
      );

      await waitForNextUpdate();

      const firstCallCount = (quizShuffleService.getShuffleConfiguration as jest.Mock).mock.calls.length;

      // Rerender with same options
      rerender({ options: { userId: mockUserId } });

      // Should not call service again
      const secondCallCount = (quizShuffleService.getShuffleConfiguration as jest.Mock).mock.calls.length;

      expect(secondCallCount).toBe(firstCallCount);
    });
  });
});
