/**
 * Quiz Resume Prompts Hook Tests
 *
 * Comprehensive tests for the useQuizResumePrompts hook covering
 * prompt strategies, user decisions, and UI integration
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useQuizResumePrompts } from '../useQuizResumePrompts';
import { useEnhancedQuizProgressPersistence } from '../useEnhancedQuizProgressPersistence';
import { ResumePromptContext } from '../useEnhancedQuizProgressPersistence';

// Mock the enhanced persistence hook
jest.mock('../useEnhancedQuizProgressPersistence');

describe('useQuizResumePrompts', () => {
  const mockQuizId = 'resume-test-quiz';

  const mockResumeContext: ResumePromptContext = {
    hasProgress: true,
    completionPercentage: 65,
    timeElapsed: 300000, // 5 minutes
    lastUpdated: Date.now() - 100000, // Updated ~2 minutes ago
    isExpired: false,
    estimatedTimeRemaining: 180000, // 3 minutes
    recommendedAction: 'resume',
    reason: 'Significant progress made, continue where you left off',
  };

  const mockPersistenceHook = {
    quizState: null,
    hasSavedProgress: true,
    isLoading: false,
    error: null,
    isAutoSaving: false,
    lastSaveTime: Date.now(),
    resumeContext: mockResumeContext,
    persistenceStats: {
      totalSaves: 5,
      failedSaves: 0,
      lastSaveTime: Date.now(),
      averageSaveTime: 150,
      storageSize: 2048,
      compressionRatio: 0.85,
    },
    isOnline: true,
    batteryLevel: 100,
    saveProgress: jest.fn(),
    updateAnswer: jest.fn(),
    navigateToQuestion: jest.fn(),
    skipQuestion: jest.fn(),
    completeQuiz: jest.fn(),
    clearProgress: jest.fn(),
    resetQuiz: jest.fn(),
    getResumeContext: jest.fn(),
    smartResume: jest.fn(),
    optimizeStorage: jest.fn(),
    exportProgress: jest.fn(),
    importProgress: jest.fn(),
    checkForExpiredProgress: jest.fn(),
    configureAutoSave: jest.fn(),
    getAutoSaveConfig: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(mockPersistenceHook);
  });

  // ========================================================================
  // INITIALIZATION TESTS
  // ========================================================================

  describe('initialization', () => {
    it('should initialize with default prompt options', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const options = result.current.getPromptOptions();
      expect(options.showProgress).toBe(true);
      expect(options.showTimeRemaining).toBe(true);
      expect(options.showScore).toBe(true);
      expect(options.allowManualChoice).toBe(true);
    });

    it('should initialize with custom prompt options', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          initialOptions: {
            showProgress: false,
            showRecommendation: false,
          },
        })
      );

      const options = result.current.getPromptOptions();
      expect(options.showProgress).toBe(false);
      expect(options.showRecommendation).toBe(false);
      expect(options.showScore).toBe(true); // Default for non-specified options
    });

    it('should initialize with selected strategy', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          initialStrategy: 'time-based',
        })
      );

      expect(result.current.selectedStrategy).not.toBeNull();
      expect(result.current.selectedStrategy?.id).toBe('time-based');
    });
  });

  // ========================================================================
  // PROMPT DISPLAY TESTS
  // ========================================================================

  describe('prompt display', () => {
    it('should show prompt when resume context is available', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      expect(result.current.isPromptVisible).toBe(true);
      expect(result.current.shouldShowPrompt).toBe(true);
    });

    it('should not show prompt when no resume context', () => {
      const noContextHook = { ...mockPersistenceHook, resumeContext: null };
      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(noContextHook);

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, noContextHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      expect(result.current.isPromptVisible).toBe(false);
      expect(result.current.shouldShowPrompt).toBe(false);
    });

    it('should hide prompt correctly', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      expect(result.current.isPromptVisible).toBe(true);

      act(() => {
        result.current.hidePrompt();
      });

      expect(result.current.isPromptVisible).toBe(false);
      expect(result.current.shouldShowPrompt).toBe(false);
    });

    it('should generate appropriate prompt text based on strategy', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          initialStrategy: 'progress-based',
        })
      );

      const promptText = result.current.getPromptText();

      expect(promptText).toContain('65%'); // Completion percentage
      expect(promptText).toContain('continue'); // Action suggestion
    });

    it('should generate prompt buttons with recommendations', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const buttons = result.current.getPromptOptionsButtons();

      expect(buttons).toHaveLength(3);
      expect(buttons[0].recommended).toBe(true);
      expect(buttons[0].action).toBe('resume'); // Default action for progress-based
    });
  });

  // ========================================================================
  // DECISION MAKING TESTS
  // ========================================================================

  describe('decision making', () => {
    it('should handle resume decision', async () => {
      const onDecisionMade = jest.fn();

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          onDecisionMade,
        })
      );

      act(() => {
        result.current.showPrompt();
      });

      await act(async () => {
        await result.current.makeDecision('resume');
      });

      expect(mockPersistenceHook.smartResume).toHaveBeenCalled();
      expect(result.current.isPromptVisible).toBe(false);
      expect(onDecisionMade).toHaveBeenCalled();
    });

    it('should handle restart decision', async () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      await act(async () => {
        await result.current.makeDecision('restart');
      });

      expect(mockPersistenceHook.resetQuiz).toHaveBeenCalled();
      expect(result.current.isPromptVisible).toBe(false);
    });

    it('should handle discard decision', async () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      await act(async () => {
        await result.current.makeDecision('discard');
      });

      expect(mockPersistenceHook.clearProgress).toHaveBeenCalled();
      expect(result.current.isPromptVisible).toBe(false);
    });

    it('should record decision with timing', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      // Simulate user taking time to decide
      act(() => {
        jest.advanceTimersByTime(3000);
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      const history = result.current.getDecisionHistory();
      expect(history).toHaveLength(1);
      expect(history[0].decision).toBe('resume');
      expect(history[0].timeToDecision).toBe(3000);
    });

    it('should not record decision if no context', () => {
      const noContextHook = { ...mockPersistenceHook, resumeContext: null };
      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(noContextHook);

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, noContextHook)
      );

      act(() => {
        result.current.recordDecision('resume');
      });

      const history = result.current.getDecisionHistory();
      expect(history).toHaveLength(0);
    });
  });

  // ========================================================================
  // STRATEGY MANAGEMENT TESTS
  // ========================================================================

  describe('strategy management', () => {
    it('should provide available strategies', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const strategies = result.current.getAvailableStrategies();

      expect(strategies).toHaveLength(4);
      expect(strategies.map(s => s.id)).toContain('progress-based');
      expect(strategies.map(s => s.id)).toContain('time-based');
      expect(strategies.map(s => s.id)).toContain('expiration-based');
      expect(strategies.map(s => s.id)).toContain('smart-recommendation');
    });

    it('should change strategy dynamically', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          initialStrategy: 'progress-based',
        })
      );

      const strategies = result.current.getAvailableStrategies();
      const timeStrategy = strategies.find(s => s.id === 'time-based')!;

      act(() => {
        result.current.setStrategy(timeStrategy);
      });

      expect(result.current.selectedStrategy?.id).toBe('time-based');
    });

    it('should test strategy and show prompt', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const strategies = result.current.getAvailableStrategies();
      const strategy = strategies.find(s => s.id === 'expiration-based')!;

      act(() => {
        result.current.testStrategy(strategy);
      });

      expect(result.current.selectedStrategy?.id).toBe('expiration-based');
      expect(result.current.isPromptVisible).toBe(true);
    });

    it('should generate different prompt text per strategy', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const strategies = result.current.getAvailableStrategies();

      strategies.forEach(strategy => {
        act(() => {
          result.current.setStrategy(strategy);
        });

        const promptText = result.current.getPromptText();
        expect(promptText).toBeTruthy();
        expect(promptText.length).toBeGreaterThan(0);
      });
    });
  });

  // ========================================================================
  // CONFIGURATION TESTS
  // ========================================================================

  describe('configuration', () => {
    it('should update prompt options', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.configurePrompts({
          showProgress: false,
          showScore: false,
        });
      });

      const options = result.current.getPromptOptions();
      expect(options.showProgress).toBe(false);
      expect(options.showScore).toBe(false);
      expect(options.showTimeRemaining).toBe(true); // Unchanged
    });

    it('should allow configuration updates during runtime', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const initialOptions = result.current.getPromptOptions();

      act(() => {
        result.current.configurePrompts({ showExplanation: false });
      });

      const updatedOptions = result.current.getPromptOptions();
      expect(initialOptions.showExplanation).toBe(true);
      expect(updatedOptions.showExplanation).toBe(false);
    });
  });

  // ========================================================================
  // ANALYTICS TESTS
  // ========================================================================

  describe('analytics', () => {
    it('should track decision history', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.recordDecision('resume');
      });

      act(() => {
        result.current.recordDecision('restart');
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      const history = result.current.getDecisionHistory();
      expect(history).toHaveLength(3);
      expect(history[0].decision).toBe('resume');
      expect(history[1].decision).toBe('restart');
    });

    it('should filter decision history by quiz ID', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.recordDecision('resume');
      });

      const specificHistory = result.current.getDecisionHistory(mockQuizId);
      expect(specificHistory).toHaveLength(1);

      const otherHistory = result.current.getDecisionHistory('other-quiz-id');
      expect(otherHistory).toHaveLength(0);
    });

    it('should calculate decision statistics', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.recordDecision('resume');
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      act(() => {
        result.current.recordDecision('restart');
      });

      act(() => {
        result.current.recordDecision('discard');
      });

      const stats = result.current.getDecisionStats();

      expect(stats.totalDecisions).toBe(4);
      expect(stats.resumeRate).toBe(50); // 2 out of 4
      expect(stats.restartRate).toBe(25); // 1 out of 4
      expect(stats.discardRate).toBe(25); // 1 out of 4
    });

    it('should calculate average decision time', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      const stats = result.current.getDecisionStats();
      expect(stats.averageDecisionTime).toBe(5000);
    });

    it('should handle empty decision history', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      const stats = result.current.getDecisionStats();

      expect(stats.totalDecisions).toBe(0);
      expect(stats.resumeRate).toBe(0);
      expect(stats.restartRate).toBe(0);
      expect(stats.discardRate).toBe(0);
      expect(stats.averageDecisionTime).toBe(0);
    });
  });

  // ========================================================================
  // AUTO-SHOW PROMPT TESTS
  // ========================================================================

  describe('auto-show prompt behavior', () => {
    it('should auto-show prompt based on strategy', () => {
      const contextHook = {
        ...mockPersistenceHook,
        resumeContext: null,
      };

      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(contextHook);

      const { result, rerender } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, contextHook, {
          initialStrategy: 'progress-based',
        })
      );

      expect(result.current.isPromptVisible).toBe(false);

      // Update the hook to have resume context
      const updatedHook = { ...mockPersistenceHook, resumeContext: mockResumeContext };
      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(updatedHook);

      rerender({});

      // Prompt should auto-show based on strategy
      expect(result.current.isPromptVisible).toBe(true);
    });

    it('should not auto-show if strategy conditions not met', () => {
      const minimalContext = {
        ...mockResumeContext,
        completionPercentage: 10, // Too low for progress-based strategy
      };

      const minimalHook = { ...mockPersistenceHook, resumeContext: minimalContext };
      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(minimalHook);

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, minimalHook, {
          initialStrategy: 'progress-based',
        })
      );

      // Should not auto-show for minimal progress
      expect(result.current.isPromptVisible).toBe(false);
    });
  });

  // ========================================================================
  // CALLBACK TESTS
  // ========================================================================

  describe('callbacks', () => {
    it('should call onPromptShown callback', () => {
      const onPromptShown = jest.fn();

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          onPromptShown,
        })
      );

      act(() => {
        result.current.showPrompt();
      });

      expect(onPromptShown).toHaveBeenCalledWith(mockResumeContext);
    });

    it('should call onDecisionMade callback with decision data', () => {
      const onDecisionMade = jest.fn();

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          onDecisionMade,
        })
      );

      act(() => {
        result.current.showPrompt();
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      expect(onDecisionMade).toHaveBeenCalledWith(
        expect.objectContaining({
          quizId: mockQuizId,
          decision: 'resume',
          timestamp: expect.any(Number),
          context: mockResumeContext,
        })
      );
    });
  });

  // ========================================================================
  // INTEGRATION TESTS
  // ========================================================================

  describe('integration scenarios', () => {
    it('should handle complete prompt flow', async () => {
      const onPromptShown = jest.fn();
      const onDecisionMade = jest.fn();

      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook, {
          onPromptShown,
          onDecisionMade,
        })
      );

      // Show prompt
      act(() => {
        result.current.showPrompt();
      });

      expect(result.current.isPromptVisible).toBe(true);
      expect(onPromptShown).toHaveBeenCalled();

      // Get prompt text and buttons
      const promptText = result.current.getPromptText();
      const buttons = result.current.getPromptOptionsButtons();

      expect(promptText).toBeTruthy();
      expect(buttons.length).toBeGreaterThan(0);

      // Make decision
      await act(async () => {
        await result.current.makeDecision('resume');
      });

      expect(result.current.isPromptVisible).toBe(false);
      expect(mockPersistenceHook.smartResume).toHaveBeenCalled();
      expect(onDecisionMade).toHaveBeenCalled();

      // Check statistics
      const stats = result.current.getDecisionStats();
      expect(stats.totalDecisions).toBe(1);
      expect(stats.resumeRate).toBe(100);
    });

    it('should handle strategy change during active prompt', () => {
      const { result } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      act(() => {
        result.current.showPrompt();
      });

      const initialText = result.current.getPromptText();

      const strategies = result.current.getAvailableStrategies();
      const newStrategy = strategies.find(s => s.id === 'smart-recommendation')!;

      act(() => {
        result.current.setStrategy(newStrategy);
      });

      const newText = result.current.getPromptText();

      expect(initialText).not.toBe(newText);
    });

    it('should handle multiple prompts for different quizzes', () => {
      const otherQuizId = 'other-quiz-456';
      const otherContext = { ...mockResumeContext, completionPercentage: 80 };

      const { result, rerender } = renderHook(() =>
        useQuizResumePrompts(mockQuizId, mockPersistenceHook)
      );

      // First quiz prompt
      act(() => {
        result.current.showPrompt();
      });

      act(() => {
        result.current.recordDecision('resume');
      });

      // Simulate switching to other quiz
      const otherHook = { ...mockPersistenceHook, resumeContext: otherContext };
      (useEnhancedQuizProgressPersistence as jest.Mock).mockReturnValue(otherHook);

      const { result: otherResult } = renderHook(() =>
        useQuizResumePrompts(otherQuizId, otherHook)
      );

      act(() => {
        otherResult.showPrompt();
      });

      act(() => {
        otherResult.recordDecision('restart');
      });

      // Each hook should maintain its own history
      expect(result.current.getDecisionHistory(mockQuizId)).toHaveLength(1);
      const { result: otherHookResult } = renderHook(() =>
        useQuizResumePrompts(otherQuizId, otherHook)
      );
      expect(otherHookResult.current.getDecisionHistory(otherQuizId)).toHaveLength(1);
    });
  });
});