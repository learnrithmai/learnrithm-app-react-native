/**
 * Quiz Progress Persistence Integration Tests
 *
 * Comprehensive integration tests for quiz progress persistence functionality
 * Testing auto-save, resume prompts, and persistence scenarios
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useQuizProgressPersistence } from '@/hooks/useQuizProgressPersistence';
import { QuizProgressStorage, QuizState } from '@/services/quizProgressStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage');

describe('Quiz Progress Persistence Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  const mockQuizId = 'integration-quiz-123';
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
    metadata: {
      totalQuestions: 10,
      topic: 'Mathematics',
      difficulty: 'medium',
    },
  };

  describe('Auto-save functionality', () => {
    it('should auto-save at specified intervals', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId, { autoSaveInterval: 5000 })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedState = {
        ...mockInitialState,
        currentQuestionIndex: 1,
        answers: { 0: 1 },
        score: 100,
      };

      await act(async () => {
        await result.current.saveProgress(updatedState);
        setImmediate(() => result.current.saveProgress(updatedState));
      });

      // Fast-forward 5 seconds
      jest.advanceTimersByTime(5000);

      await waitFor(() => {
        expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalled();
      });
    });

    it('should not auto-save when quiz is completed', async () => {
      const completedState = { ...mockInitialState, isCompleted: true };
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(completedState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId, { autoSaveInterval: 5000 })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Fast-forward past auto-save interval
      jest.advanceTimersByTime(10000);

      expect(QuizProgressStorage.saveQuizProgress).not.toHaveBeenCalled();
    });

    it('should handle auto-save errors gracefully', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock)
        .mockRejectedValueOnce(new Error('Storage full'))
        .mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId, { autoSaveInterval: 30000 })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const updatedState = { ...mockInitialState, score: 100 };

      await act(async () => {
        try {
          await result.current.saveProgress(updatedState);
        } catch (error) {
          // Expected error
        }
      });

      expect(result.current.error).toBe('Storage full');
    });
  });

  describe('Resume prompt scenarios', () => {
    it('should detect incomplete quiz and show resume prompt', async () => {
      const incompleteState = {
        ...mockInitialState,
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 1 },
        score: 250,
        streak: 2,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(incompleteState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.hasSavedProgress).toBe(true);
      expect(result.current.quizState).toEqual(incompleteState);
    });

    it('should calculate progress summary correctly', async () => {
      const partialState = {
        ...mockInitialState,
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 1 },
        score: 250,
        startTime: Date.now() - 120000, // 2 minutes ago
        metadata: {
          totalQuestions: 10,
          topic: 'Science',
          difficulty: 'hard',
        },
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(partialState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const summary = result.current.getProgressSummary();

      expect(summary).not.toBeNull();
      expect(summary?.currentQuestion).toBe(3);
      expect(summary?.answeredQuestions).toBe(3);
      expect(summary?.score).toBe(250);
      expect(summary?.completionPercentage).toBe(30);
      expect(summary?.timeElapsed).toBeGreaterThan(0);
    });

    it('should not show resume prompt for expired quizzes', async () => {
      const expiredState = {
        ...mockInitialState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000, // 25 hours ago
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(expiredState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(true);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId, { expirationMs: 24 * 60 * 60 * 1000 })
      );

      await waitForNextUpdate();

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
    });

    it('should handle resume with minimal progress', async () => {
      const minimalState = {
        ...mockInitialState,
        currentQuestionIndex: 0,
        answers: {},
        score: 0,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(minimalState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const summary = result.current.getProgressSummary();
      expect(summary?.completionPercentage).toBe(0);
    });
  });

  describe('Persistence scenarios', () => {
    it('should persist and restore quiz state correctly', async () => {
      const stateToSave = {
        ...mockInitialState,
        currentQuestionIndex: 5,
        answers: { 0: 1, 1: 2, 2: 1, 3: 0, 4: 3 },
        score: 450,
        streak: 4,
        maxStreak: 5,
        skipped: [2],
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Save state
      await act(async () => {
        await result.current.saveProgress(stateToSave);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          quizId: mockQuizId,
          currentQuestionIndex: 5,
          score: 450,
          streak: 4,
          maxStreak: 5,
        })
      );

      // Simulate app reload by creating new hook instance
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(stateToSave);

      const { result: newResult, waitForNextUpdate: waitForNewUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNewUpdate();

      expect(newResult.current.quizState).toEqual(stateToSave);
      expect(newResult.current.hasSavedProgress).toBe(true);
    });

    it('should handle answer updates with persistence', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Submit multiple answers
      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      await act(async () => {
        await result.current.updateAnswer(1, 2, true, 100);
      });

      await act(async () => {
        await result.current.updateAnswer(2, 0, false, 0);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledTimes(3);

      // Check streak persistence
      const lastCall = (QuizProgressStorage.saveQuizProgress as jest.Mock).mock.calls[2][0];
      expect(lastCall.streak).toBe(0);
      expect(lastCall.maxStreak).toBe(2);
      expect(lastCall.score).toBe(200);
    });

    it('should handle question navigation with persistence', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Navigate through questions
      await act(async () => {
        await result.current.navigateToQuestion(3);
      });

      await act(async () => {
        await result.current.navigateToQuestion(7);
      });

      await act(async () => {
        await result.current.navigateToQuestion(1);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledTimes(3);

      const lastState = (QuizProgressStorage.saveQuizProgress as jest.Mock).mock.calls[2][0];
      expect(lastState.currentQuestionIndex).toBe(1);
    });

    it('should handle question skipping with persistence', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Skip multiple questions
      await act(async () => {
        await result.current.skipQuestion(2);
      });

      await act(async () => {
        await result.current.skipQuestion(5);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledTimes(2);

      const lastState = (QuizProgressStorage.saveQuizProgress as jest.Mock).mock.calls[1][0];
      expect(lastState.skipped).toEqual([2, 5]);
      expect(lastState.currentQuestionIndex).toBe(2); // Incremented twice from 0
    });

    it('should handle quiz completion and cleanup', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Complete quiz
      await act(async () => {
        await result.current.completeQuiz(850, 10, true);
      });

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          isCompleted: true,
          score: 850,
        })
      );

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
    });
  });

  describe('Error handling scenarios', () => {
    it('should handle corrupted saved data', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue('corrupted data');
      (QuizProgressStorage.validateQuizState as jest.Mock).mockReturnValue({
        valid: false,
        errors: ['Invalid data format'],
      });
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
    });

    it('should handle storage unavailability', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockRejectedValue(new Error('Storage unavailable'));
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockRejectedValue(new Error('Storage unavailable'));

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.error).toBe('Storage unavailable');
      expect(result.current.hasSavedProgress).toBe(false);
    });

    it('should handle resetQuiz errors', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockRejectedValue(new Error('Reset failed'));

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        try {
          await result.current.resetQuiz();
        } catch (error) {
          // Expected error
        }
      });

      expect(result.current.error).toBe('Reset failed');
    });
  });

  describe('Performance scenarios', () => {
    it('should handle rapid state changes', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Simulate rapid answer submissions
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          act(async () => {
            await result.current.updateAnswer(i, i % 4, i % 2 === 0, 100);
          })
        );
      }

      await Promise.all(promises);

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledTimes(10);
    });

    it('should handle large quiz states', async () => {
      const largeState: QuizState = {
        ...mockInitialState,
        metadata: {
          totalQuestions: 100,
          topic: 'Comprehensive Exam',
          difficulty: 'hard',
        },
        answers: {},
        score: 0,
      };

      // Add 50 answers
      for (let i = 0; i < 50; i++) {
        largeState.answers[i] = i % 4;
      }

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(largeState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const summary = result.current.getProgressSummary();
      expect(summary?.answeredQuestions).toBe(50);
      expect(summary?.completionPercentage).toBe(50);
    });
  });
});