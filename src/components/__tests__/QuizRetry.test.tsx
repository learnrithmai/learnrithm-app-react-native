/**
 * QuizRetry Component Tests
 *
 * Tests the QuizRetry component including:
 * - Retry button rendering
 * - Retry limit display
 * - Retry availability states
 * - User interactions
 * - Disabled states
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizRetry } from '../QuizRetry';

// Mock dependencies
jest.mock('../../store/quizStore', () => ({
  useQuizStore: jest.fn(() => ({
    state: {
      quizHistory: {
        quizAttempts: [],
        quizHistory: null,
        isLoading: false,
        error: null,
      },
    },
    dispatch: jest.fn(),
  })),
}));

jest.mock('@expo-router', () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  })),
}));

jest.mock('@/lib/haptics', () => ({
  haptic: { tap: jest.fn(), select: jest.fn(), success: jest.fn(), error: jest.fn() },
}));
import { haptic } from '@/lib/haptics';

describe('QuizRetry Component', () => {
  const mockProps = {
    quizId: 'test-quiz-1',
    quizTitle: 'Test Quiz',
    maxRetries: 3,
    onRetry: jest.fn(),
    onRetryLimitReached: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render retry button when retries are available', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      expect(getByText('Try Again')).toBeTruthy();
    });

    it('should display remaining retry count', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      expect(getByText(/2 retries left/i)).toBeTruthy();
    });

    it('should show retry limit message when no retries available', () => {
      const { getByText, queryByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={3}
        />
      );

      expect(getByText(/Retry limit reached/i)).toBeTruthy();
      expect(queryByText('Try Again')).toBeNull();
    });

    it('should render retry options modal', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          showOptions
        />
      );

      expect(getByText('Retry Options')).toBeTruthy();
    });
  });

  describe('User Interactions', () => {
    it('should call onRetry when retry button is pressed', async () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      fireEvent.press(getByText('Try Again'));

      await waitFor(() => {
        expect(mockProps.onRetry).toHaveBeenCalled();
      });
    });

    it('should trigger haptic feedback on button press', async () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      fireEvent.press(getByText('Try Again'));

      await waitFor(() => {
        expect(haptic.tap).toHaveBeenCalled();
      });
    });

    it('should show retry options when options button is pressed', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          showOptions
        />
      );

      fireEvent.press(getByText('Retry Options'));

      // Verify options modal is shown
      expect(getByText('Standard Retry')).toBeTruthy();
      expect(getByText('Review Mode')).toBeTruthy();
    });
  });

  describe('Retry States', () => {
    it('should be disabled when loading', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          isLoading
        />
      );

      const retryButton = getByText('Try Again').parent;
      expect(retryButton).toBeDisabled();
    });

    it('should be disabled when at retry limit', () => {
      const { queryByTestId } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={3}
        />
      );

      const retryButton = queryByTestId('retry-button');
      expect(retryButton).toBeNull();
    });

    it('should show different messages based on retry count', () => {
      const { getByText, rerender } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={0}
        />
      );

      expect(getByText(/3 retries left/i)).toBeTruthy();

      rerender(
        <QuizRetry
          {...mockProps}
          currentRetries={2}
        />
      );

      expect(getByText(/1 retry left/i)).toBeTruthy();
    });
  });

  describe('Retry Options', () => {
    it('should handle standard retry option', async () => {
      const onRetryWithOptions = jest.fn();
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          showOptions
          onRetryWithOptions={onRetryWithOptions}
        />
      );

      fireEvent.press(getByText('Retry Options'));
      fireEvent.press(getByText('Standard Retry'));

      await waitFor(() => {
        expect(onRetryWithOptions).toHaveBeenCalledWith({ mode: 'standard' });
      });
    });

    it('should handle review mode option', async () => {
      const onRetryWithOptions = jest.fn();
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          showOptions
          onRetryWithOptions={onRetryWithOptions}
        />
      );

      fireEvent.press(getByText('Retry Options'));
      fireEvent.press(getByText('Review Mode'));

      await waitFor(() => {
        expect(onRetryWithOptions).toHaveBeenCalledWith({ mode: 'review' });
      });
    });

    it('should close options modal when cancel is pressed', () => {
      const { getByText, queryByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          showOptions
        />
      );

      fireEvent.press(getByText('Retry Options'));
      fireEvent.press(getByText('Cancel'));

      // Modal should be closed
      expect(queryByText('Standard Retry')).toBeNull();
    });
  });

  describe('Retry with Warning', () => {
    it('should show warning when last retry attempt', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={2}
          showWarning
        />
      );

      expect(getByText(/Last attempt/i)).toBeTruthy();
    });

    it('should display warning message', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={2}
          showWarning
          warningMessage="This is your last attempt!"
        />
      );

      expect(getByText('This is your last attempt!')).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels', () => {
      const { getByLabelText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      expect(getByLabelText('Try Again button')).toBeTruthy();
    });

    it('should announce retry count to screen readers', () => {
      const { getByLabelText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
        />
      );

      const retryButton = getByLabelText('Try Again button');
      expect(retryButton.props.accessibilityHint).toContain('2 retries left');
    });
  });

  describe('Styling and Layout', () => {
    it('should apply custom styles when provided', () => {
      const customStyle = { backgroundColor: 'custom-color' };
      const { getByTestId } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          containerStyle={customStyle}
        />
      );

      const container = getByTestId('retry-container');
      expect(container.props.style).toMatchObject(customStyle);
    });

    it('should show compact version in compact mode', () => {
      const { getByText, queryByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          compact
        />
      );

      expect(getByText('Try Again')).toBeTruthy();
      expect(queryByText(/retries left/i)).toBeNull();
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero max retries', () => {
      const { queryByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={0}
          maxRetries={0}
        />
      );

      expect(queryByText('Try Again')).toBeNull();
    });

    it('should handle negative current retries', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={-1}
        />
      );

      expect(getByText(/3 retries left/i)).toBeTruthy();
    });

    it('should handle missing onRetry callback gracefully', () => {
      const { getByText } = render(
        <QuizRetry
          {...mockProps}
          currentRetries={1}
          onRetry={undefined as any}
        />
      );

      expect(() => fireEvent.press(getByText('Try Again'))).not.toThrow();
    });
  });
});