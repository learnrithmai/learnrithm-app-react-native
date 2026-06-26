/**
 * Quiz Progress Persistence Hook Tests
 *
 * TDD tests for the useQuizProgressPersistence hook
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useQuizProgressPersistence } from '../useQuizProgressPersistence';
import { QuizProgressStorage, QuizState } from '@/services/quizProgressStorage';
import * as Haptics from 'expo-haptics';

// Mock dependencies
jest.mock('@/services/quizProgressStorage');
jest.mock('expo-haptics');

describe('useQuizProgressPersistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  const mockQuizId = 'test-quiz-123';
  const mockInitialState: QuizState = {
    quizId: mockQuizId,
    currentQuestionIndex: 0,
    answers: {},
    score: 0,
    streak: 0,
    maxStreak: 0,
    skipped: [],
    startTime: Date.now(),
    lastUpdated: Date.now(),
    isCompleted: false,
    timeLimit: 600000,
  };

  describe('initialization', () => {
    it('should initialize with empty state when no saved progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.hasSavedProgress).toBe(false);
      expect(result.current.quizState).toBeNull();
      expect(result.current.isLoading).toBe(false);
    });

    it('should load saved progress on mount', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.hasSavedProgress).toBe(true);
      expect(result.current.quizState).toEqual(mockInitialState);
      expect(QuizProgressStorage.getQuizProgress).toHaveBeenCalledWith(mockQuizId);
    });

    it('should clear expired progress on mount', async () => {
      const expiredState = {
        ...mockInitialState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(expiredState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(true);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
    });
  });

  describe('saveProgress', () => {
    it('should save current quiz state', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const newState = {
        ...mockInitialState,
        currentQuestionIndex: 2,
        answers: { 0: 1, 1: 2 },
        score: 150,
      };

      await act(async () => {
        await result.current.saveProgress(newState);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          quizId: mockQuizId,
          currentQuestionIndex: 2,
          score: 150,
        })
      );
    });

    it('should trigger haptic feedback on save', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(Haptics.impactAsync).toHaveBeenCalled();
    });

    it('should handle save errors gracefully', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockRejectedValue(
        new Error('Save failed')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(result.current.error).toBe('Save failed');
    });
  });

  describe('updateAnswer', () => {
    it('should update answer and save progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          answers: { 0: 1 },
          score: 100,
        })
      );
    });

    it('should update streak correctly', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue({
        ...mockInitialState,
        streak: 2,
        maxStreak: 3,
      });
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          streak: 3,
          maxStreak: 3,
        })
      );
    });

    it('should reset streak on incorrect answer', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue({
        ...mockInitialState,
        streak: 5,
        maxStreak: 5,
      });
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.updateAnswer(0, 2, false, 0);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          streak: 0,
          maxStreak: 5,
        })
      );
    });
  });

  describe('navigateToQuestion', () => {
    it('should update current question index and save', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.navigateToQuestion(5);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          currentQuestionIndex: 5,
        })
      );
    });

    it('should trigger haptic feedback', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.navigateToQuestion(3);
      });

      expect(Haptics.impactAsync).toHaveBeenCalled();
    });
  });

  describe('skipQuestion', () => {
    it('should add question to skipped and navigate', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.skipQuestion(3);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          skipped: [3],
          currentQuestionIndex: 4,
        })
      );
    });

    it('should not duplicate skipped questions', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue({
        ...mockInitialState,
        skipped: [1, 2],
      });
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.skipQuestion(2);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          skipped: [1, 2],
        })
      );
    });
  });

  describe('completeQuiz', () => {
    it('should mark quiz as completed and save', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.completeQuiz(85, 10);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          isCompleted: true,
          score: 85,
        })
      );
    });

    it('should clear progress after completion', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.completeQuiz(85, 10, true);
      });

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
    });
  });

  describe('clearProgress', () => {
    it('should clear saved progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.clearProgress();
      });

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
    });
  });

  describe('resetQuiz', () => {
    it('should reset quiz to initial state', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue({
        ...mockInitialState,
        currentQuestionIndex: 5,
        answers: { 0: 1, 1: 2, 2: 3 },
        score: 250,
        streak: 4,
        skipped: [6, 7],
      });
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.resetQuiz();
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          currentQuestionIndex: 0,
          answers: {},
          score: 0,
          streak: 0,
          skipped: [],
        })
      );
    });
  });

  describe('getProgressSummary', () => {
    it('should return progress summary', async () => {
      const stateWithProgress = {
        ...mockInitialState,
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 3 },
        score: 200,
        startTime: Date.now() - 5000,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(stateWithProgress);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const summary = result.current.getProgressSummary();

      expect(summary).toEqual({
        currentQuestion: 3,
        answeredQuestions: 3,
        score: 200,
        timeElapsed: expect.any(Number),
        completionPercentage: expect.any(Number),
      });
    });

    it('should return null when no progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const summary = result.current.getProgressSummary();
      expect(summary).toBeNull();
    });
  });
});