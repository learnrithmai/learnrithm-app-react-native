/**
 * QuizTimer Component Tests - Enhanced Features
 *
 * Tests the enhanced quiz timer functionality including:
 * - Enhanced color-coded warnings (green > 60s, yellow > 30s, red < 30s)
 * - Timer state persistence
 * - Auto-submit on timer expiration
 * - App backgrounding/foregrounding handling
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { QuizTimer } from '../QuizTimer';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock useSafeAreaInsets
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'Light',
    Medium: 'Medium',
    Heavy: 'Heavy',
  },
  NotificationFeedbackType: {
    Success: 'Success',
    Warning: 'Warning',
    Error: 'Error',
  },
}));

import * as Haptics from 'expo-haptics';

describe('QuizTimer - Enhanced Features', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Clear AsyncStorage
    AsyncStorage.clear();
    // Reset AsyncStorage mocks
    AsyncStorage.getItem.mockResolvedValue(null);
    AsyncStorage.setItem.mockResolvedValue(undefined);
    AsyncStorage.removeItem.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  const mockProps = {
    quizId: 'test-quiz-123',
    duration: 60,
    onTimeout: jest.fn(),
    onWarning: jest.fn(),
    isPaused: false,
  };

  describe('Enhanced Color-coded Warnings', () => {
    test('shows green color when more than 60 seconds remaining', () => {
      const { getByTestId } = render(<QuizTimer {...mockProps} duration={120} />);

      const timerContainer = getByTestId('timer-container');
      expect(timerContainer.props.style[1].backgroundColor).toBe('#10B981'); // Green
    });

    test('shows yellow color when between 30 and 60 seconds remaining', async () => {
      const { getByText, getByTestId } = render(<QuizTimer {...mockProps} duration={90} />);

      // Advance to 50 seconds remaining
      act(() => {
        jest.advanceTimersByTime(40000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });

      const timerContainer = getByTestId('timer-container');
      // Should have yellow/orange tint
      expect(timerContainer.props.style[1].backgroundColor).toBe('#FEF3E7');
    });

    test('shows red color when less than 30 seconds remaining', async () => {
      const { getByText, getByTestId } = render(<QuizTimer {...mockProps} duration={60} />);

      // Advance to 25 seconds remaining
      act(() => {
        jest.advanceTimersByTime(35000);
      });

      await waitFor(() => {
        expect(getByText('0:25')).toBeTruthy();
      });

      const timerContainer = getByTestId('timer-container');
      // Should have red tint
      expect(timerContainer.props.style[1].backgroundColor).toBe('#FEE2E2');
    });

    test('triggers haptic feedback when crossing 30-second threshold', async () => {
      render(<QuizTimer {...mockProps} duration={60} />);

      // Advance to 29 seconds remaining (cross 30-second threshold)
      act(() => {
        jest.advanceTimersByTime(31000);
      });

      await waitFor(() => {
        expect(Haptics.notificationAsync).toHaveBeenCalledWith(
          Haptics.NotificationFeedbackType.Warning
        );
      });
    });
  });

  describe('Timer State Persistence', () => {
    test('saves timer state to AsyncStorage when quizId is provided', async () => {
      AsyncStorage.setItem.mockResolvedValue(undefined);

      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Advance timer to trigger state save
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Wait for async operations
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      // Verify timer state was saved
      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const saveCall = AsyncStorage.setItem.mock.calls.find(call =>
        call[0] === 'quiz_timer_test-quiz-123'
      );
      expect(saveCall).toBeTruthy();

      const savedState = JSON.parse(saveCall[1]);
      expect(savedState.remainingSeconds).toBe(55);
      expect(savedState.duration).toBe(60);
    });

    test('restores timer state from AsyncStorage on mount', async () => {
      const savedState = {
        remainingSeconds: 45,
        duration: 60,
        isPaused: false,
        lastUpdated: Date.now(),
      };
      AsyncStorage.getItem.mockResolvedValue(JSON.stringify(savedState));

      const { getByText } = render(<QuizTimer {...mockProps} />);

      await waitFor(() => {
        expect(getByText('0:45')).toBeTruthy();
      });

      expect(AsyncStorage.getItem).toHaveBeenCalledWith('quiz_timer_test-quiz-123');
    });

    test('persists pause state across sessions', async () => {
      AsyncStorage.setItem.mockResolvedValue(undefined);

      const { getByText, rerender } = render(<QuizTimer {...mockProps} />);

      // Advance timer
      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });

      // Pause timer
      rerender(<QuizTimer {...mockProps} isPaused={true} />);

      // Wait for state to persist
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      // Verify pause state was saved
      const saveCalls = AsyncStorage.setItem.mock.calls.filter(call =>
        call[0] === 'quiz_timer_test-quiz-123'
      );
      expect(saveCalls.length).toBeGreaterThan(0);

      const lastState = JSON.parse(saveCalls[saveCalls.length - 1][1]);
      expect(lastState.isPaused).toBe(true);
      expect(lastState.remainingSeconds).toBe(50);
    });
  });

  describe('Auto-submit on Timer Expiration', () => {
    test('calls onTimeout callback when timer reaches zero', async () => {
      render(<QuizTimer {...mockProps} duration={10} onTimeout={mockProps.onTimeout} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });
    });

    test('persists timeout state', async () => {
      AsyncStorage.setItem.mockResolvedValue(undefined);

      render(<QuizTimer {...mockProps} duration={5} onTimeout={mockProps.onTimeout} />);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });

      // Wait for async operations
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      // Check that timeout state was persisted
      const saveCalls = AsyncStorage.setItem.mock.calls.filter(call =>
        call[0] === 'quiz_timer_test-quiz-123'
      );
      expect(saveCalls.length).toBeGreaterThan(0);

      const lastState = JSON.parse(saveCalls[saveCalls.length - 1][1]);
      expect(lastState.remainingSeconds).toBe(0);
      expect(lastState.isExpired).toBe(true);
    });

    test('prevents timer continuation after timeout', async () => {
      const { getByText } = render(
        <QuizTimer {...mockProps} duration={5} onTimeout={mockProps.onTimeout} />
      );

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });

      // Try to advance beyond timeout
      act(() => {
        jest.advanceTimersByTime(3000);
      });

      // Timer should stay at 0:00
      await waitFor(() => {
        expect(getByText('0:00')).toBeTruthy();
        expect(mockProps.onTimeout).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('Pause/Resume with Persistence', () => {
    test('persists timer state when paused', async () => {
      AsyncStorage.setItem.mockResolvedValue(undefined);

      const { getByText, rerender } = render(<QuizTimer {...mockProps} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });

      // Pause timer
      rerender(<QuizTimer {...mockProps} isPaused={true} />);

      // Wait for persistence
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      // Verify persisted state
      const saveCalls = AsyncStorage.setItem.mock.calls.filter(call =>
        call[0] === 'quiz_timer_test-quiz-123'
      );
      const lastState = JSON.parse(saveCalls[saveCalls.length - 1][1]);
      expect(lastState.remainingSeconds).toBe(50);
      expect(lastState.isPaused).toBe(true);
    });

    test('restores paused state on remount', async () => {
      const pausedState = {
        remainingSeconds: 35,
        duration: 60,
        isPaused: true,
        lastUpdated: Date.now(),
      };
      AsyncStorage.getItem.mockResolvedValue(JSON.stringify(pausedState));

      const { getByText } = render(<QuizTimer {...mockProps} isPaused={true} />);

      await waitFor(() => {
        expect(getByText('0:35')).toBeTruthy();
      });

      // Verify timer doesn't advance while paused
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:35')).toBeTruthy();
      });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('handles AsyncStorage errors gracefully', async () => {
      // Mock AsyncStorage to throw error
      AsyncStorage.setItem.mockRejectedValue(new Error('Storage error'));

      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Timer should still function normally
      await waitFor(() => {
        expect(getByText('1:00')).toBeTruthy();
      });
    });

    test('handles zero quizId gracefully', () => {
      const { getByText } = render(<QuizTimer {...mockProps} quizId="" />);

      // Should render without persistence
      expect(getByText('1:00')).toBeTruthy();
    });

    test('handles very long timer durations', () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={3600} />);

      expect(getByText('60:00')).toBeTruthy();
    });

    test('clears persisted state when quiz is completed', async () => {
      AsyncStorage.setItem.mockResolvedValue(undefined);
      AsyncStorage.removeItem.mockResolvedValue(undefined);

      const { unmount } = render(<QuizTimer {...mockProps} quizCompleted={true} />);

      // Wait for cleanup
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      unmount();

      // Verify state was cleared
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith('quiz_timer_test-quiz-123');
    });
  });
});
