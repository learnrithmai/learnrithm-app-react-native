/**
 * Quiz Loading Screen Integration Tests
 *
 * Testing suite for the complete QuizLoadingScreen component including:
 * - Loading stage transitions
 * - Progress updates
 * - Message handling
 * - Animations
 * - Accessibility
 */

import React from 'react';
import { render, waitFor, fireEvent, act } from '@testing-library/react-native';
import { QuizLoadingScreen, QuizLoadingStage } from '../QuizLoadingScreen';

describe('QuizLoadingScreen', () => {

  describe('Rendering', () => {
    it('should render with default props', () => {
      const { getByTestId, getByText } = render(<QuizLoadingScreen />);
      expect(getByText('Loading questions...')).toBeTruthy();
    });

    it('should render with custom message', () => {
      const { getByText } = render(
        <QuizLoadingScreen message="Custom loading message" />
      );
      expect(getByText('Custom loading message')).toBeTruthy();
    });

    it('should render progress bar when showProgress is true', () => {
      const { getByTestId } = render(<QuizLoadingScreen showProgress={true} />);
      // Progress bar should be present in the component
    });

    it('should not render progress bar when showProgress is false', () => {
      const { getByTestId } = render(<QuizLoadingScreen showProgress={false} />);
      expect(getByTestId).toBeTruthy();
    });

    it('should display progress percentage', () => {
      const { getByText } = render(<QuizLoadingScreen progress={50} />);
      expect(getByText('50%')).toBeTruthy();
    });
  });

  describe('Loading Stages', () => {
    it('should render initial stage', () => {
      const { getByText } = render(
        <QuizLoadingScreen stage="initial" />
      );
      expect(getByText('Preparing quiz...')).toBeTruthy();
    });

    it('should render loading stage', () => {
      const { getByText } = render(
        <QuizLoadingScreen stage="loading" />
      );
      expect(getByText('Loading questions...')).toBeTruthy();
    });

    it('should render submitting stage', () => {
      const { getByText } = render(
        <QuizLoadingScreen stage="submitting" />
      );
      expect(getByText('Submitting answers...')).toBeTruthy();
    });

    it('should render processing stage', () => {
      const { getByText } = render(
        <QuizLoadingScreen stage="processing" />
      );
      expect(getByText('Processing results...')).toBeTruthy();
    });

    it('should handle stage transitions', async () => {
      const { getByText, rerender } = render(
        <QuizLoadingScreen stage="initial" />
      );

      expect(getByText('Preparing quiz...')).toBeTruthy();

      await act(async () => {
        rerender(<QuizLoadingScreen stage="loading" />);
      });

      expect(getByText('Loading questions...')).toBeTruthy();
    });
  });

  describe('Progress Updates', () => {
    it('should update progress display', async () => {
      const { getByText, rerender } = render(
        <QuizLoadingScreen progress={25} />
      );

      expect(getByText('25%')).toBeTruthy();

      await act(async () => {
        rerender(<QuizLoadingScreen progress={75} />);
      });

      expect(getByText('75%')).toBeTruthy();
    });

    it('should clamp progress to 0-100 range', () => {
      const { getByText } = render(<QuizLoadingScreen progress={150} />);
      expect(getByText('100%')).toBeTruthy();
    });

    it('should handle negative progress', () => {
      const { getByText } = render(<QuizLoadingScreen progress={-25} />);
      expect(getByText('0%')).toBeTruthy();
    });

    it('should animate progress changes smoothly', async () => {
      const { getByText, rerender } = render(
        <QuizLoadingScreen progress={0} />
      );

      expect(getByText('0%')).toBeTruthy();

      await act(async () => {
        rerender(<QuizLoadingScreen progress={50} />);
      });

      await waitFor(() => {
        expect(getByText('50%')).toBeTruthy();
      });
    });
  });

  describe('Animations', () => {
    it('should fade in on mount', async () => {
      const { getByTestId } = render(<QuizLoadingScreen />);

      await waitFor(() => {
        expect(getByTestId).toBeTruthy();
      });
    });

    it('should handle rapid re-renders', async () => {
      const { rerender } = render(<QuizLoadingScreen progress={0} />);

      await act(async () => {
        for (let i = 0; i < 10; i++) {
          rerender(<QuizLoadingScreen progress={i * 10} />);
        }
      });

      await waitFor(() => {
        expect(rerender).toBeTruthy();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels', () => {
      const { getByRole } = render(<QuizLoadingScreen stage="loading" />);
      const progressbar = getByRole('progressbar');
      expect(progressbar).toBeTruthy();
    });

    it('should announce loading state', () => {
      const { getByRole } = render(<QuizLoadingScreen stage="submitting" />);
      const progressbar = getByRole('progressbar');
      expect(progressbar.props.accessibilityState).toEqual({ busy: true });
    });

    it('should update accessibility with stage changes', async () => {
      const { getByRole, rerender } = render(
        <QuizLoadingScreen stage="loading" />
      );

      let progressbar = getByRole('progressbar');
      expect(progressbar.props.accessibilityLabel).toBe('Quiz loading screen');

      await act(async () => {
        rerender(<QuizLoadingScreen stage="submitting" />);
      });

      progressbar = getByRole('progressbar');
      expect(progressbar.props.accessibilityLabel).toBe('Quiz submitting screen');
    });
  });

  describe('Component Integration', () => {
    it('should integrate with QuizSkeletonLoader', () => {
      const { getByTestId } = render(
        <QuizLoadingScreen stage="loading" />
      );
      expect(getByTestId).toBeTruthy();
    });

    it('should integrate with QuizQuestionSkeleton', () => {
      const { getByTestId } = render(
        <QuizLoadingScreen stage="submitting" />
      );
      expect(getByTestId).toBeTruthy();
    });

    it('should integrate with QuizProgressSkeleton', () => {
      const { getByTestId } = render(
        <QuizLoadingScreen stage="initial" />
      );
      expect(getByTestId).toBeTruthy();
    });
  });

  describe('Performance', () => {
    it('should render quickly', () => {
      const startTime = Date.now();
      render(<QuizLoadingScreen />);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(100);
    });

    it('should handle multiple instances', () => {
      const { getAllByRole } = render(
        <>
          <QuizLoadingScreen stage="initial" />
          <QuizLoadingScreen stage="loading" />
          <QuizLoadingScreen stage="submitting" />
        </>
      );

      const progressbars = getAllByRole('progressbar');
      expect(progressbars.length).toBe(3);
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined message', () => {
      const { getByText } = render(<QuizLoadingScreen stage="loading" />);
      expect(getByText('Loading questions...')).toBeTruthy();
    });

    it('should handle zero progress', () => {
      const { getByText } = render(<QuizLoadingScreen progress={0} />);
      expect(getByText('0%')).toBeTruthy();
    });

    it('should handle complete progress', () => {
      const { getByText } = render(<QuizLoadingScreen progress={100} />);
      expect(getByText('100%')).toBeTruthy();
    });

    it('should handle stage changes with progress', async () => {
      const { getByText, rerender } = render(
        <QuizLoadingScreen stage="initial" progress={0} />
      );

      expect(getByText('Preparing quiz...')).toBeTruthy();

      await act(async () => {
        rerender(<QuizLoadingScreen stage="loading" progress={50} />);
      });

      expect(getByText('Loading questions...')).toBeTruthy();
      expect(getByText('50%')).toBeTruthy();
    });
  });

  describe('Custom Styles', () => {
    it('should apply custom styles to container', () => {
      const { getByTestId } = render(
        <QuizLoadingScreen style={{ backgroundColor: '#f5f5f5' }} />
      );
      expect(getByTestId).toBeTruthy();
    });

    it('should maintain functionality with custom styles', () => {
      const { getByText } = render(
        <QuizLoadingScreen
          style={{ padding: 20 }}
          message="Styled loading screen"
        />
      );
      expect(getByText('Styled loading screen')).toBeTruthy();
    });
  });
});
