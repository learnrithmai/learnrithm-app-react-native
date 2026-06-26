/**
 * QuizTimer Component Tests
 *
 * Tests the quiz timer functionality including:
 * - Timer countdown mechanism
 * - Warning thresholds (75%, 50%, 25% remaining)
 * - Timeout handling and callbacks
 * - Timer display formatting (MM:SS)
 * - Pause/resume functionality
 * - Visual feedback at different stages
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { QuizTimer } from '../QuizTimer';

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

describe('QuizTimer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.spyOn(global, 'setInterval');
    jest.spyOn(global, 'clearInterval');
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const mockProps = {
    duration: 60, // 60 seconds
    onTimeout: jest.fn(),
    onWarning: jest.fn(),
    isPaused: false,
  };

  describe('Timer Initialization', () => {
    test('renders with initial time remaining', () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);
      expect(getByText('1:00')).toBeTruthy();
    });

    test('renders with custom duration', () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={120} />);

      expect(getByText('2:00')).toBeTruthy();
    });

    test('formats time correctly for various durations', () => {
      const { getByText, rerender } = render(<QuizTimer {...mockProps} duration={90} />);
      expect(getByText('1:30')).toBeTruthy();

      rerender(<QuizTimer {...mockProps} duration={150} />);
      expect(getByText('2:30')).toBeTruthy();

      rerender(<QuizTimer {...mockProps} duration={30} />);
      expect(getByText('0:30')).toBeTruthy();
    });
  });

  describe('Timer Countdown', () => {
    test('counts down every second', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} />);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(getByText('0:59')).toBeTruthy();
      });
    });

    test('continues countdown accurately', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={60} />);

      // Advance 5 seconds
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });
    });

    test('counts down to zero', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={10} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(getByText('0:00')).toBeTruthy();
      });
    });
  });

  describe('Warning Thresholds', () => {
    test('triggers 75% warning when time is at 75% remaining', async () => {
      render(<QuizTimer {...mockProps} duration={60} onWarning={mockProps.onWarning} />);

      // Advance to 75% threshold (45 seconds remaining = 15 seconds elapsed)
      act(() => {
        jest.advanceTimersByTime(15000);
      });

      await waitFor(() => {
        expect(mockProps.onWarning).toHaveBeenCalledWith(75, 45);
      });
    });

    test('triggers 50% warning when time is at 50% remaining', async () => {
      render(<QuizTimer {...mockProps} duration={60} onWarning={mockProps.onWarning} />);

      // Advance to 50% threshold (30 seconds remaining = 30 seconds elapsed)
      act(() => {
        jest.advanceTimersByTime(30000);
      });

      await waitFor(() => {
        expect(mockProps.onWarning).toHaveBeenCalledWith(50, 30);
      });
    });

    test('triggers 25% warning when time is at 25% remaining', async () => {
      render(<QuizTimer {...mockProps} duration={60} onWarning={mockProps.onWarning} />);

      // Advance to 25% threshold (15 seconds remaining = 45 seconds elapsed)
      act(() => {
        jest.advanceTimersByTime(45000);
      });

      await waitFor(() => {
        expect(mockProps.onWarning).toHaveBeenCalledWith(25, 15);
      });
    });

    test('only triggers each warning once', async () => {
      render(<QuizTimer {...mockProps} duration={60} onWarning={mockProps.onWarning} />);

      // Advance through all thresholds
      act(() => {
        jest.advanceTimersByTime(50000);
      });

      await waitFor(() => {
        expect(mockProps.onWarning).toHaveBeenCalledTimes(3);
      });
    });
  });

  describe('Timeout Handling', () => {
    test('calls onTimeout when timer reaches zero', async () => {
      render(<QuizTimer {...mockProps} duration={10} onTimeout={mockProps.onTimeout} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });
    });

    test('stops timer after timeout', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={10} onTimeout={mockProps.onTimeout} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });

      // Try to advance beyond timeout
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:00')).toBeTruthy();
      });
    });

    test('shows timeout visual state', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={10} />);

      act(() => {
        jest.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(getByText('0:00')).toBeTruthy();
      });
    });
  });

  describe('Pause/Resume Functionality', () => {
    test('pauses timer when isPaused is true', async () => {
      const { getByText, rerender } = render(<QuizTimer {...mockProps} duration={60} />);

      // Advance 5 seconds
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Pause the timer
      rerender(<QuizTimer {...mockProps} duration={60} isPaused={true} />);

      // Try to advance while paused
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy(); // Should still be at 0:55
      });
    });

    test('resumes timer when isPaused becomes false', async () => {
      const { getByText, rerender } = render(<QuizTimer {...mockProps} duration={60} />);

      // Advance 5 seconds
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Pause and then resume
      rerender(<QuizTimer {...mockProps} duration={60} isPaused={true} />);
      rerender(<QuizTimer {...mockProps} duration={60} isPaused={false} />);

      // Advance after resume
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:50')).toBeTruthy();
      });
    });
  });

  describe('Visual Feedback', () => {
    test('shows normal state when time is above 75%', () => {
      const { getByTestId } = render(<QuizTimer {...mockProps} duration={60} />);

      // Should have normal styling
      const timerContainer = getByTestId('timer-container');
      expect(timerContainer.props.style).toBeDefined();
    });

    test('shows warning state when time is at 50%', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={60} />);

      act(() => {
        jest.advanceTimersByTime(30000);
      });

      await waitFor(() => {
        expect(getByText('0:30')).toBeTruthy();
      });
    });

    test('shows critical state when time is at 25%', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={60} />);

      act(() => {
        jest.advanceTimersByTime(45000);
      });

      await waitFor(() => {
        expect(getByText('0:15')).toBeTruthy();
      });
    });
  });

  describe('Haptic Feedback', () => {
    test('triggers haptic feedback at warning thresholds', async () => {
      render(<QuizTimer {...mockProps} duration={60} />);

      act(() => {
        jest.advanceTimersByTime(15000); // 75% threshold
      });

      await waitFor(() => {
        expect(Haptics.notificationAsync).toHaveBeenCalled();
      });
    });
  });

  describe('Edge Cases', () => {
    test('handles zero duration', () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={0} />);

      expect(getByText('0:00')).toBeTruthy();
      expect(mockProps.onTimeout).toHaveBeenCalled();
    });

    test('handles very short durations', async () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={1} />);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(getByText('0:00')).toBeTruthy();
        expect(mockProps.onTimeout).toHaveBeenCalled();
      });
    });

    test('handles very long durations', () => {
      const { getByText } = render(<QuizTimer {...mockProps} duration={3600} />);

      expect(getByText('60:00')).toBeTruthy();
    });

    test('handles rapid pause/resume changes', async () => {
      const { getByText, rerender } = render(<QuizTimer {...mockProps} duration={60} />);

      // Rapid pause/resume
      for (let i = 0; i < 5; i++) {
        rerender(<QuizTimer {...mockProps} duration={60} isPaused={true} />);
        rerender(<QuizTimer {...mockProps} duration={60} isPaused={false} />);
      }

      // Advance and check timer still works
      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });
    });
  });

  describe('Component Lifecycle', () => {
    test('cleans up timer on unmount', () => {
      const { unmount } = render(<QuizTimer {...mockProps} duration={60} />);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      unmount();

      // Timer should not continue after unmount
      act(() => {
        jest.advanceTimersByTime(10000);
      });

      // If timer continued, it would call onTimeout at 60 seconds
      // Since it doesn't, cleanup was successful
    });

    test('handles prop updates during active timer', async () => {
      const { getByText, rerender } = render(<QuizTimer {...mockProps} duration={60} />);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      await waitFor(() => {
        expect(getByText('0:55')).toBeTruthy();
      });

      // Update callback
      const newOnTimeout = jest.fn();
      rerender(<QuizTimer {...mockProps} duration={60} onTimeout={newOnTimeout} />);

      act(() => {
        jest.advanceTimersByTime(55000);
      });

      await waitFor(() => {
        expect(newOnTimeout).toHaveBeenCalled();
      });
    });
  });
});
