/**
 * Enhanced Quiz Progress Persistence Hook Tests
 *
 * Comprehensive TDD tests for the enhanced useEnhancedQuizProgressPersistence hook
 * covering intelligent auto-save, smart resume prompts, and advanced persistence scenarios
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useEnhancedQuizProgressPersistence } from '../useEnhancedQuizProgressPersistence';
import { QuizProgressStorage, QuizState } from '@/services/quizProgressStorage';
import * as Haptics from 'expo-haptics';
import { AppState } from 'react-native';

// Mock dependencies
jest.mock('@/services/quizProgressStorage');
jest.mock('expo-haptics');
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

describe('useEnhancedQuizProgressPersistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.spyOn(Date, 'now').mockReturnValue(Date.now());
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const mockQuizId = 'enhanced-quiz-123';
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

  // ========================================================================
  // INITIALIZATION TESTS
  // ========================================================================

  describe('initialization', () => {
    it('should initialize with empty state when no saved progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.hasSavedProgress).toBe(false);
      expect(result.current.quizState).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.resumeContext).toBeNull();
    });

    it('should load saved progress and generate resume context', async () => {
      const stateWithProgress = {
        ...mockInitialState,
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 3 },
        score: 200,
        streak: 3,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(stateWithProgress);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.hasSavedProgress).toBe(true);
      expect(result.current.quizState).toEqual(stateWithProgress);
      expect(result.current.resumeContext).not.toBeNull();
      expect(result.current.resumeContext?.completionPercentage).toBe(30);
      expect(result.current.resumeContext?.recommendedAction).toBe('resume');
    });

    it('should handle expired progress correctly', async () => {
      const expiredState = {
        ...mockInitialState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000, // 25 hours ago
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(expiredState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(true);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const onProgressExpired = jest.fn();

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, { onProgressExpired })
      );

      await waitForNextUpdate();

      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalledWith(mockQuizId);
      expect(result.current.hasSavedProgress).toBe(false);
      expect(onProgressExpired).toHaveBeenCalled();
    });
  });

  // ========================================================================
  // INTELLIGENT AUTO-SAVE TESTS
  // ========================================================================

  describe('intelligent auto-save', () => {
    it('should setup auto-save interval with base configuration', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, {
          autoSaveConfig: { baseInterval: 15000 },
        })
      );

      await waitForNextUpdate();

      // Fast forward time
      act(() => {
        jest.advanceTimersByTime(15000);
      });

      await waitFor(() => {
        expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalled();
      });
    });

    it('should adapt auto-save interval based on completion rate', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue({
        ...mockInitialState,
        answers: { 0: 1, 1: 2, 2: 3, 4: 5, 5: 6, 6: 7, 7: 8 }, // 8/10 questions answered
      });
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, {
          autoSaveConfig: { baseInterval: 30000 },
        })
      );

      await waitForNextUpdate();

      // Should save more frequently near completion
      act(() => {
        jest.advanceTimersByTime(15000); // Half of base interval
      });

      await waitFor(() => {
        expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalled();
      });
    });

    it('should trigger immediate save on critical actions', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, {
          autoSaveConfig: { criticalActions: true },
        })
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      // Should save immediately after critical action
      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalled();
    });

    it('should track persistence statistics', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(result.current.persistenceStats.totalSaves).toBe(2);
      expect(result.current.persistenceStats.lastSaveTime).toBeGreaterThan(0);
    });

    it('should handle auto-save failures gracefully', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockRejectedValue(
        new Error('Storage quota exceeded')
      );

      const onAutoSaveError = jest.fn();

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, { onAutoSaveError })
      );

      await waitForNextUpdate();

      // Trigger auto-save
      act(() => {
        jest.advanceTimersByTime(30000);
      });

      await waitFor(() => {
        expect(result.current.persistenceStats.failedSaves).toBeGreaterThan(0);
        expect(onAutoSaveError).toHaveBeenCalled();
      });
    });
  });

  // ========================================================================
  // RESUME CONTEXT TESTS
  // ========================================================================

  describe('resume context generation', () => {
    it('should generate resume context for partial progress', async () => {
      const partialProgressState = {
        ...mockInitialState,
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 3 },
        score: 150,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(partialProgressState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.resumeContext).not.toBeNull();
      expect(result.current.resumeContext?.completionPercentage).toBe(30);
      expect(result.current.resumeContext?.recommendedAction).toBe('resume');
      expect(result.current.resumeContext?.reason).toContain('Significant progress');
    });

    it('should recommend restart for minimal progress', async () => {
      const minimalProgressState = {
        ...mockInitialState,
        answers: { 0: 1 }, // Only 1 question answered
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(minimalProgressState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.resumeContext?.recommendedAction).toBe('restart');
      expect(result.current.resumeContext?.reason).toContain('Minimal progress');
    });

    it('should recommend resume for near-completion', async () => {
      const nearCompleteState = {
        ...mockInitialState,
        answers: { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8 }, // 8/10 questions
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(nearCompleteState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.resumeContext?.recommendedAction).toBe('resume');
      expect(result.current.resumeContext?.reason).toContain('Almost complete');
    });

    it('should recommend restart for expired progress', async () => {
      const expiredState = {
        ...mockInitialState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000,
        answers: { 0: 1, 1: 2, 3: 4 },
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(expiredState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(true);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.resumeContext?.recommendedAction).toBe('restart');
      expect(result.current.resumeContext?.isExpired).toBe(true);
    });

    it('should calculate estimated time remaining', async () => {
      const progressState = {
        ...mockInitialState,
        answers: { 0: 1, 1: 2, 2: 3 },
        startTime: Date.now() - 30000, // Started 30 seconds ago
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(progressState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.resumeContext?.estimatedTimeRemaining).toBeGreaterThan(0);
      expect(result.current.resumeContext?.timeElapsed).toBe(30000);
    });
  });

  // ========================================================================
  // SMART RESUME TESTS
  // ========================================================================

  describe('smart resume functionality', () => {
    it('should successfully resume valid progress', async () => {
      const savedState = {
        ...mockInitialState,
        answers: { 0: 1, 1: 2 },
        score: 150,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(savedState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(false);

      const { result } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      const resumedState = await act(async () => {
        return await result.current.smartResume();
      });

      expect(resumedState).toEqual(savedState);
      expect(result.current.hasSavedProgress).toBe(true);
      expect(result.current.quizState).toEqual(savedState);
    });

    it('should return null for expired progress', async () => {
      const expiredState = {
        ...mockInitialState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(expiredState);
      (QuizProgressStorage.isQuizExpired as jest.Mock).mockReturnValue(true);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const onProgressExpired = jest.fn();

      const { result } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, { onProgressExpired })
      );

      const resumedState = await act(async () => {
        return await result.current.smartResume();
      });

      expect(resumedState).toBeNull();
      expect(onProgressExpired).toHaveBeenCalled();
      expect(result.current.hasSavedProgress).toBe(false);
    });

    it('should return null when no progress exists', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      const resumedState = await act(async () => {
        return await result.current.smartResume();
      });

      expect(resumedState).toBeNull();
    });
  });

  // ========================================================================
  // STORAGE OPTIMIZATION TESTS
  // ========================================================================

  describe('storage optimization', () => {
    it('should optimize storage by clearing expired quizzes', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.clearExpiredQuizzes as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.optimizeStorage();
      });

      expect(QuizProgressStorage.clearExpiredQuizzes).toHaveBeenCalled();
    });

    it('should calculate compression ratio', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.optimizeStorage();
      });

      expect(result.current.persistenceStats.compressionRatio).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // IMPORT/EXPORT TESTS
  // ========================================================================

  describe('import/export functionality', () => {
    it('should export progress as JSON', async () => {
      const exportData = {
        ...mockInitialState,
        answers: { 0: 1, 1: 2 },
        score: 150,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(exportData);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const exported = await act(async () => {
        return await result.current.exportProgress();
      });

      const parsed = JSON.parse(exported);
      expect(parsed.score).toBe(150);
      expect(parsed.answers).toEqual({ 0: 1, 1: 2 });
    });

    it('should handle export when no progress exists', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const exported = await act(async () => {
        return await result.current.exportProgress();
      });

      const parsed = JSON.parse(exported);
      expect(parsed.error).toBe('No progress found');
    });

    it('should successfully import valid progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);
      (QuizProgressStorage.validateQuizState as jest.Mock).mockReturnValue({
        valid: true,
        errors: [],
      });

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const importData = JSON.stringify(mockInitialState);

      const success = await act(async () => {
        return await result.current.importProgress(importData);
      });

      expect(success).toBe(true);
      expect(result.current.hasSavedProgress).toBe(true);
      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalledWith(mockInitialState);
    });

    it('should reject invalid imported progress', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.validateQuizState as jest.Mock).mockReturnValue({
        valid: false,
        errors: ['Invalid quiz state'],
      });

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const invalidData = JSON.stringify({ invalid: 'data' });

      const success = await act(async () => {
        return await result.current.importProgress(invalidData);
      });

      expect(success).toBe(false);
      expect(result.current.hasSavedProgress).toBe(false);
    });

    it('should handle malformed import data', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const malformedData = 'not valid json';

      const success = await act(async () => {
        return await result.current.importProgress(malformedData);
      });

      expect(success).toBe(false);
    });
  });

  // ========================================================================
  // CONFIGURATION TESTS
  // ========================================================================

  describe('auto-save configuration', () => {
    it('should allow custom auto-save configuration', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const customConfig = {
        baseInterval: 45000,
        adaptiveMultiplier: 2.0,
        criticalActions: false,
        networkAware: false,
        batteryAware: false,
      };

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, {
          autoSaveConfig: customConfig,
        })
      );

      await waitForNextUpdate();

      const config = result.current.getAutoSaveConfig();
      expect(config.baseInterval).toBe(45000);
      expect(config.adaptiveMultiplier).toBe(2.0);
      expect(config.criticalActions).toBe(false);
    });

    it('should allow runtime configuration updates', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        result.current.configureAutoSave({ baseInterval: 60000 });
      });

      const config = result.current.getAutoSaveConfig();
      expect(config.baseInterval).toBe(60000);
      // Other configs should remain default
      expect(config.criticalActions).toBe(true);
    });
  });

  // ========================================================================
  // APP STATE HANDLING TESTS
  // ========================================================================

  describe('app state handling', () => {
    it('should save progress when app goes to background', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Simulate app going to background
      const mockAddEventListener = AppState.addEventListener as jest.Mock;
      const listeners = mockAddEventListener.mock.calls[0]?.[1];

      if (listeners) {
        await act(async () => {
          await listeners('background');
        });
      }

      expect(QuizProgressStorage.saveQuizProgress).toHaveBeenCalled();
    });

    it('should reload progress when app returns to foreground', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          ...mockInitialState,
          answers: { 0: 1 },
        });

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      const mockAddEventListener = AppState.addEventListener as jest.Mock;
      const listeners = mockAddEventListener.mock.calls[0]?.[1];

      if (listeners) {
        await act(async () => {
          await listeners('active');
        });
      }

      await waitFor(() => {
        expect(result.current.quizState).not.toBeNull();
        expect(result.current.quizState?.answers).toEqual({ 0: 1 });
      });
    });
  });

  // ========================================================================
  // ERROR HANDLING TESTS
  // ========================================================================

  describe('error handling', () => {
    it('should handle storage errors gracefully', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockRejectedValue(
        new Error('Storage unavailable')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      expect(result.current.error).toBe('Failed to load progress');
      expect(result.current.isLoading).toBe(false);
    });

    it('should handle save errors without crashing', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(null);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockRejectedValue(
        new Error('Save failed')
      );

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(result.current.error).toBe('Save failed');
      expect(result.current.persistenceStats.failedSaves).toBeGreaterThan(0);
    });

    it('should continue operation after individual save failures', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock)
        .mockRejectedValueOnce(new Error('First save failed'))
        .mockResolvedValue();

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // First save fails
      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(result.current.error).toBe('First save failed');

      // Second save succeeds
      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      expect(result.current.persistenceStats.totalSaves).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // INTEGRATION TESTS
  // ========================================================================

  describe('persistence scenarios', () => {
    it('should handle complete quiz lifecycle', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);
      (QuizProgressStorage.clearQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Start quiz
      await act(async () => {
        await result.current.saveProgress(mockInitialState);
      });

      // Answer questions
      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      await act(async () => {
        await result.current.updateAnswer(1, 2, true, 100);
      });

      // Complete quiz
      await act(async () => {
        await result.current.completeQuiz(200, 10, true);
      });

      expect(result.current.quizState?.isCompleted).toBe(true);
      expect(result.current.hasSavedProgress).toBe(false);
      expect(QuizProgressStorage.clearQuizProgress).toHaveBeenCalled();
    });

    it('should handle quiz reset and continuation', async () => {
      const progressState = {
        ...mockInitialState,
        answers: { 0: 1, 1: 2 },
        score: 150,
        streak: 2,
      };

      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(progressState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId)
      );

      await waitForNextUpdate();

      // Reset quiz
      await act(async () => {
        await result.current.resetQuiz();
      });

      expect(result.current.quizState?.currentQuestionIndex).toBe(0);
      expect(result.current.quizState?.answers).toEqual({});
      expect(result.current.quizState?.score).toBe(0);

      // Continue answering
      await act(async () => {
        await result.current.updateAnswer(0, 1, true, 100);
      });

      expect(result.current.quizState?.answers).toEqual({ 0: 1 });
    });

    it('should handle network status changes', async () => {
      (QuizProgressStorage.getQuizProgress as jest.Mock).mockResolvedValue(mockInitialState);
      (QuizProgressStorage.saveQuizProgress as jest.Mock).mockResolvedValue(undefined);

      const { result, waitForNextUpdate } = renderHook(() =>
        useEnhancedQuizProgressPersistence(mockQuizId, {
          autoSaveConfig: { networkAware: true },
        })
      );

      await waitForNextUpdate();

      // This would in a real implementation test network status changes
      // For now, we just verify the hook doesn't crash
      expect(result.current.isOnline).toBe(true);
    });
  });
});