/**
 * TDD Tests for Cheat Detection Storage Service
 *
 * Tests for persisting cheat detection data across quiz sessions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { CheatDetectionStorageService } from '../cheatDetectionStorage';
import type { CheatDetectionState, CheatEvent, CheatWarning } from '@/types/cheatDetection';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage');

describe('CheatDetectionStorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await CheatDetectionStorageService.clearAll();
  });

  describe('Initialization', () => {
    it('should initialize new cheat detection state', async () => {
      const state = await CheatDetectionStorageService.initialize('quiz-123');

      expect(state).toBeDefined();
      expect(state.quizId).toBe('quiz-123');
      expect(state.isActive).toBe(true);
      expect(state.events).toEqual([]);
      expect(state.warnings).toEqual([]);
      expect(state.penalties).toEqual([]);
      expect(state.isCancelled).toBe(false);
    });

    it('should load existing state if available', async () => {
      const existingState: CheatDetectionState = {
        isActive: true,
        quizId: 'quiz-123',
        startTime: Date.now(),
        events: [],
        warnings: [],
        penalties: [],
        currentWarningCount: 1,
        isCancelled: false
      };

      await AsyncStorage.setItem(
        'cheat_detection_quiz-123',
        JSON.stringify(existingState)
      );

      const state = await CheatDetectionStorageService.initialize('quiz-123');

      expect(state.quizId).toBe('quiz-123');
      expect(state.currentWarningCount).toBe(1);
    });
  });

  describe('Event Management', () => {
    it('should add cheat event', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const event: CheatEvent = {
        type: 'TAB_SWITCH',
        timestamp: Date.now(),
        duration: 5000,
        questionIndex: 2
      };

      await CheatDetectionStorageService.addEvent('quiz-123', event);

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.events).toHaveLength(1);
      expect(state.events[0]).toEqual(event);
    });

    it('should add multiple events', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      for (let i = 0; i < 3; i++) {
        const event: CheatEvent = {
          type: 'SCREENSHOT',
          timestamp: Date.now() + i * 1000,
          questionIndex: i
        };
        await CheatDetectionStorageService.addEvent('quiz-123', event);
      }

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.events).toHaveLength(3);
    });

    it('should count events by type', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const tabSwitch: CheatEvent = {
        type: 'TAB_SWITCH',
        timestamp: Date.now(),
        duration: 5000,
        questionIndex: 0
      };

      const screenshot: CheatEvent = {
        type: 'SCREENSHOT',
        timestamp: Date.now(),
        questionIndex: 1
      };

      await CheatDetectionStorageService.addEvent('quiz-123', tabSwitch);
      await CheatDetectionStorageService.addEvent('quiz-123', screenshot);
      await CheatDetectionStorageService.addEvent('quiz-123', tabSwitch);

      const tabSwitchCount = await CheatDetectionStorageService.getEventCount('quiz-123', 'TAB_SWITCH');
      const screenshotCount = await CheatDetectionStorageService.getEventCount('quiz-123', 'SCREENSHOT');

      expect(tabSwitchCount).toBe(2);
      expect(screenshotCount).toBe(1);
    });
  });

  describe('Warning Management', () => {
    it('should add warning', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const warning: CheatWarning = {
        id: 'warn-1',
        cheatType: 'TAB_SWITCH',
        timestamp: Date.now(),
        severity: 'MEDIUM',
        message: 'Tab switching detected',
        questionIndex: 2
      };

      await CheatDetectionStorageService.addWarning('quiz-123', warning);

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.warnings).toHaveLength(1);
      expect(state.warnings[0]).toEqual(warning);
      expect(state.currentWarningCount).toBe(1);
    });

    it('should increment warning count', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const warning: CheatWarning = {
        id: 'warn-1',
        cheatType: 'SCREENSHOT',
        timestamp: Date.now(),
        severity: 'HIGH',
        message: 'Screenshot detected'
      };

      await CheatDetectionStorageService.addWarning('quiz-123', warning);
      await CheatDetectionStorageService.addWarning('quiz-123', { ...warning, id: 'warn-2' });

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.currentWarningCount).toBe(2);
    });

    it('should dismiss warning', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const warning: CheatWarning = {
        id: 'warn-1',
        cheatType: 'TAB_SWITCH',
        timestamp: Date.now(),
        severity: 'MEDIUM',
        message: 'Tab switching detected'
      };

      await CheatDetectionStorageService.addWarning('quiz-123', warning);
      await CheatDetectionStorageService.dismissWarning('quiz-123', 'warn-1');

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.warnings[0].dismissed).toBe(true);
    });
  });

  describe('Quiz Cancellation', () => {
    it('should cancel quiz', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      await CheatDetectionStorageService.cancelQuiz('quiz-123', 'Excessive tab switching');

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.isCancelled).toBe(true);
      expect(state.cancellationReason).toBe('Excessive tab switching');
    });

    it('should not allow events after cancellation', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');
      await CheatDetectionStorageService.cancelQuiz('quiz-123', 'Test cancellation');

      const event: CheatEvent = {
        type: 'TAB_SWITCH',
        timestamp: Date.now(),
        duration: 5000
      };

      await CheatDetectionStorageService.addEvent('quiz-123', event);

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.events).toHaveLength(0);
    });
  });

  describe('State Management', () => {
    it('should get current state', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const state = await CheatDetectionStorageService.getState('quiz-123');

      expect(state).toBeDefined();
      expect(state.quizId).toBe('quiz-123');
      expect(state.isActive).toBe(true);
    });

    it('should update state', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const updatedState: Partial<CheatDetectionState> = {
        currentWarningCount: 5
      };

      await CheatDetectionStorageService.updateState('quiz-123', updatedState);

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.currentWarningCount).toBe(5);
    });

    it('should deactivate state', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');
      await CheatDetectionStorageService.deactivate('quiz-123');

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state.isActive).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should clear specific quiz state', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');
      await CheatDetectionStorageService.clearQuiz('quiz-123');

      const state = await CheatDetectionStorageService.getState('quiz-123');
      expect(state).toBeNull();
    });

    it('should clear all states', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');
      await CheatDetectionStorageService.initialize('quiz-456');
      await CheatDetectionStorageService.clearAll();

      const state1 = await CheatDetectionStorageService.getState('quiz-123');
      const state2 = await CheatDetectionStorageService.getState('quiz-456');

      expect(state1).toBeNull();
      expect(state2).toBeNull();
    });
  });

  describe('Integrity Score', () => {
    it('should calculate integrity score', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const tabSwitch: CheatEvent = {
        type: 'TAB_SWITCH',
        timestamp: Date.now(),
        duration: 5000
      };

      const screenshot: CheatEvent = {
        type: 'SCREENSHOT',
        timestamp: Date.now(),
        questionIndex: 0
      };

      await CheatDetectionStorageService.addEvent('quiz-123', tabSwitch);
      await CheatDetectionStorageService.addEvent('quiz-123', screenshot);

      const score = await CheatDetectionStorageService.calculateIntegrityScore('quiz-123', 10);

      expect(score).toBeLessThan(100);
      expect(score).toBeGreaterThan(50);
    });

    it('should return 100 for no violations', async () => {
      await CheatDetectionStorageService.initialize('quiz-123');

      const score = await CheatDetectionStorageService.calculateIntegrityScore('quiz-123', 10);

      expect(score).toBe(100);
    });
  });
});
