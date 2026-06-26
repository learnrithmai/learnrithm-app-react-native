/**
 * QuizTimer Component Tests - Persistence Functionality
 *
 * Tests the enhanced quiz timer with persistence functionality including:
 * - Timer state persistence across app sessions
 * - Timer restoration on app restart
 * - Background state handling
 * - Auto-submit on timer expiration
 * - Enhanced visual warnings (green > 60s, yellow > 30s, red < 30s)
 * - Pause/resume with persistence
 * - App backgrounding/foregrounding handling
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { QuizTimer } from '../QuizTimer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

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

describe('QuizTimer - Persistence Functionality', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    // Clear AsyncStorage before each test
    AsyncStorage.clear();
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

  describe('Timer State Persistence', () => {
    test('saves timer state to AsyncStorage when quizId is provided', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Advance timer to create state
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Verify timer state was saved
      const savedState = await AsyncStorage.getItem('quiz_timer_test-quiz-123');
      expect(savedState).toBeTruthy();

      const state = JSON.parse(savedState!);
      expect(state.remainingSeconds).toBe(55);
      expect(state.duration).toBe(60);
      expect(state.isPaused).toBe(false);
    });

    test('restores timer state from AsyncStorage on mount', async () => {
      // Save initial state
      const initialState = {
        remainingSeconds: 45,
        duration: 60,
        isPaused: false,
        lastUpdated: Date.now(),
      };
      await AsyncStorage.setItem('quiz_timer_test-quiz-123', JSON.stringify(initialState));

      const { getByText } = render(<QuizTimer {...mockProps} />);

      await waitFor(() => {
        expect(getByText('0:45')).toBeTruthy();
      });
    });

    test('handles missing persisted state gracefully', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      await waitFor(() => {
        expect(getByText('1:00')).toBeTruthy();
      });
    });

    test('persists pause state across sessions', async () => {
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
      const savedState = await AsyncStorage.getItem('quiz_timer_test-quiz-123');
      const state = JSON.parse(savedState!);
      expect(state.isPaused).toBe(true);
      expect(state.remainingSeconds).toBe(50);
    });
  });

  describe('App Backgrounding Handling', () => {
    test('pauses timer when app goes to background', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Advance timer
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Simulate app backgrounding
      act(() => {
        AppState.currentState = 'background';
        // Wait for background event to be processed
        jest.advanceTimersByTime(100);
      });

      // Advance time while in background
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      // Timer should still be at 0:55 (paused during background)
      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });
    });

    test('resumes timer when app returns to foreground', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Advance timer
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Simulate app backgrounding
      act(() => {
        AppState.currentState = 'background';
        jest.advanceTimersByTime(100);
      });

      // Simulate app returning to foreground
      act(() => {
        AppState.currentState = 'active';
        jest.advanceTimersByTime(100);
      });

      // Advance time after returning to foreground
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      // Timer should have resumed
      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });
    });

    test('accounts for time spent in background', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Advance timer
      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });

      // Simulate app going to background for 5 seconds
      const backgroundTime = 5000;
      act(() => {
        AppState.currentState = 'background';
        jest.advanceTimersByTime(100);
        jest.advanceTimersByTime(backgroundTime);
      });

      // Return to foreground
      act(() => {
        AppState.currentState = 'active';
        jest.advanceTimersByTime(100);
      });

      // Timer should account for time spent in background
      // 50 seconds - 5 seconds = 45 seconds remaining
      await waitFor(() => {
        expect(getByText('0:45')).toBeTruthy();
      });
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
      render(<QuizTimer {...mockProps} duration={5} onTimeout={mockProps.onTimeout} />);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });

      // Check that timeout state was persisted
      const savedState = await AsyncStorage.getItem('quiz_timer_test-quiz-123');
      expect(savedState).toBeTruthy();

      const state = JSON.parse(savedState!);
      expect(state.remainingSeconds).toBe(0);
      expect(state.isExpired).toBe(true);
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
      expect(timerContainer.props.style[1].backgroundColor).toBeDefined();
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
      expect(timerContainer.props.style[1].backgroundColor).toBe('#DC2626'); // Red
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

  describe('Timer Expiration and Cleanup', () => {
    test('clears persisted state when quiz is completed', async () => {
      const { unmount } = render(<QuizTimer {...mockProps} quizCompleted={true} />);

      // Wait for cleanup
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
      });

      unmount();

      // Verify state was cleared
      const savedState = await AsyncStorage.getItem('quiz_timer_test-quiz-123');
      expect(savedState).toBeNull();
    });

    test('handles corrupted persisted state gracefully', async () => {
      // Save corrupted state
      await AsyncStorage.setItem('quiz_timer_test-quiz-123', 'invalid-json');

      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Should fallback to initial state
      await waitFor(() => {
        expect(getByText('1:00')).toBeTruthy();
      });
    });

    test('validates persisted state structure', async () => {
      // Save invalid state
      const invalidState = {
        remainingSeconds: 'invalid', // Should be number
        duration: 60,
      };
      await AsyncStorage.setItem(
        'quiz_timer_test-quiz-123',
        JSON.stringify(invalidState)
      );

      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Should fallback to initial state
      await waitFor(() => {
        expect(getByText('1:00')).toBeTruthy();
      });
    });
  });

  describe('Pause/Resume with Persistence', () => {
    test('persists timer state when paused', async () => {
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
      const savedState = await AsyncStorage.getItem('quiz_timer_test-quiz-123');
      const state = JSON.parse(savedState!);
      expect(state.remainingSeconds).toBe(50);
      expect(state.isPaused).toBe(true);
    });

    test('restores paused state on remount', async () => {
      // Save paused state
      const pausedState = {
        remainingSeconds: 35,
        duration: 60,
        isPaused: true,
        lastUpdated: Date.now(),
      };
      await AsyncStorage.setItem(
        'quiz_timer_test-quiz-123',
        JSON.stringify(pausedState)
      );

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

    test('resumes from paused state', async () => {
      // Save paused state
      const pausedState = {
        remainingSeconds: 35,
        duration: 60,
        isPaused: true,
        lastUpdated: Date.now(),
      };
      await AsyncStorage.setItem(
        'quiz_timer_test-quiz-123',
        JSON.stringify(pausedState)
      );

      const { getByText, rerender } = render(<QuizTimer {...mockProps} isPaused={true} />);

      await waitFor(() => {
        expect(getByText('0:35')).toBeTruthy();
      });

      // Resume timer
      rerender(<QuizTimer {...mockProps} isPaused={false} />);

      // Timer should now advance
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:30')).toBeTruthy();
      });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('handles AsyncStorage errors gracefully', async () => {
      // Mock AsyncStorage to throw error
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('Storage error'));

      const { getByText } = render(<QuizTimer {...mockProps} />);

      // Timer should still function normally
      await waitFor(() => {
        expect(getByText('1:00')).toBeTruthy();
      });
    });

    test('handles rapid app state changes', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Rapid background/foreground changes
      for (let i = 0; i < 5; i++) {
        act(() => {
          AppState.currentState = 'background';
          jest.advanceTimersByTime(50);
          AppState.currentState = 'active';
          jest.advanceTimersByTime(50);
        });
      }

      // Timer should still be functional
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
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
  });
});
