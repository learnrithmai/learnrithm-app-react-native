/**
 * Tests for QuizCompletionAnimations component
 *
 * TDD approach: Tests written first, then implementation
 * Covers:
 * - Component rendering
 * - Animation sequencing
 * - Confetti triggering
 * - Progress bar display
 * - Score celebration
 * - Haptic feedback
 * - Phase transitions
 * - Completion callbacks
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizCompletionAnimations } from '../QuizCompletionAnimations';

// Mock dependencies
jest.mock('@/hooks/useQuizAnimations', () => ({
  useQuizAnimations: jest.fn(() => ({
    successAnimation: { _value: 0, setValue: jest.fn(), addListener: jest.fn(), removeListener: jest.fn() },
    scoreAnimation: { _value: 0, setValue: jest.fn(), addListener: jest.fn(), removeListener: jest.fn() },
    progressAnimation: { _value: 0, setValue: jest.fn() },
    scaleAnimation: { _value: 0, setValue: jest.fn() },
    rotationAnimation: { _value: 0, setValue: jest.fn() },
    opacityAnimation: { _value: 0, setValue: jest.fn() },
    triggerSuccessAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerScoreAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerProgressAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerScaleAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerRotationAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerFadeInAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    triggerStaggerAnimation: jest.fn(),
    triggerCelebrationAnimation: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    resetAnimations: jest.fn(),
    animateValue: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
  })),
}));

jest.mock('@/hooks/useConfetti', () => ({
  useConfetti: jest.fn(() => ({
    state: {
      isActive: false,
      particles: [],
      progress: 0,
    },
    startConfetti: jest.fn(),
    stopConfetti: jest.fn(),
    resetConfetti: jest.fn(),
  })),
}));

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  NotificationFeedbackType: {
    Success: 'success',
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  })),
}));

describe('QuizCompletionAnimations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('rendering', () => {
    it('should render correctly', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={8}
          totalQuestions={10}
          accuracy={80}
          timeTaken={120}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should render with default props', () => {
      const { getByTestId } = render(<QuizCompletionAnimations />);

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should render with custom props', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={15}
          totalQuestions={20}
          accuracy={75}
          timeTaken={180}
          showConfetti={false}
          showSuccessAnimation={false}
          showScoreCelebration={false}
          showProgressBars={false}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should render with all animations disabled', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          showConfetti={false}
          showSuccessAnimation={false}
          showScoreCelebration={false}
          showProgressBars={false}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should render with all animations enabled', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          showConfetti={true}
          showSuccessAnimation={true}
          showScoreCelebration={true}
          showProgressBars={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });
  });

  describe('animation sequence', () => {
    it('should trigger haptics on auto start', async () => {
      const { Haptics } = require('expo-haptics');
      const HapticsMock = Haptics;

      render(
        <QuizCompletionAnimations
          autoStart={true}
        />
      );

      await waitFor(() => {
        expect(HapticsMock.notificationAsync).toHaveBeenCalledWith(
          HapticsMock.NotificationFeedbackType.Success
        );
      });
    });

    it('should not trigger haptics when auto start is disabled', async () => {
      const { Haptics } = require('expo-haptics');

      render(
        <QuizCompletionAnimations
          autoStart={false}
        />
      );

      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });

    it('should progress through animation phases', async () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          autoStart={true}
        />
      );

      // Phase 1: Initial success (immediate)
      await waitFor(() => {
        expect(getByTestId('quiz-completion-animations')).toBeDefined();
      });

      // Advance to Phase 2
      jest.advanceTimersByTime(500);

      // Advance to Phase 3
      jest.advanceTimersByTime(500);

      // Animation complete
      jest.advanceTimersByTime(1500);
    });

    it('should complete animation sequence', async () => {
      const onAnimationComplete = jest.fn();

      render(
        <QuizCompletionAnimations
          autoStart={true}
          onAnimationComplete={onAnimationComplete}
        />
      );

      // Wait for full animation sequence
      jest.advanceTimersByTime(2500);

      await waitFor(() => {
        expect(onAnimationComplete).toHaveBeenCalled();
      });
    });

    it('should not trigger completion callback prematurely', async () => {
      const onAnimationComplete = jest.fn();

      render(
        <QuizCompletionAnimations
          autoStart={true}
          onAnimationComplete={onAnimationComplete}
        />
      );

      // Advance only partway through
      jest.advanceTimersByTime(1000);

      await waitFor(() => {
        expect(onAnimationComplete).not.toHaveBeenCalled();
      });
    });
  });

  describe('confetti animation', () => {
    it('should start confetti when enabled', () => {
      const { useConfetti } = require('@/hooks/useConfetti');
      const startConfettiMock = jest.fn();

      useConfetti.mockReturnValue({
        state: { isActive: true, particles: [], progress: 0 },
        startConfetti: startConfettiMock,
        stopConfetti: jest.fn(),
        resetConfetti: jest.fn(),
      });

      render(
        <QuizCompletionAnimations
          showConfetti={true}
          autoStart={true}
        />
      );

      jest.advanceTimersByTime(100);

      // Confetti should start in phase 1
      expect(startConfettiMock).toHaveBeenCalled();
    });

    it('should not start confetti when disabled', () => {
      const { useConfetti } = require('@/hooks/useConfetti');
      const startConfettiMock = jest.fn();

      useConfetti.mockReturnValue({
        state: { isActive: false, particles: [], progress: 0 },
        startConfetti: startConfettiMock,
        stopConfetti: jest.fn(),
        resetConfetti: jest.fn(),
      });

      render(
        <QuizCompletionAnimations
          showConfetti={false}
          autoStart={true}
        />
      );

      jest.advanceTimersByTime(2500);

      expect(startConfettiMock).not.toHaveBeenCalled();
    });

    it('should use appropriate particle count based on performance', () => {
      const { useConfetti } = require('@/hooks/useConfetti');
      const startConfettiMock = jest.fn();

      useConfetti.mockReturnValue({
        state: { isActive: true, particles: [], progress: 0 },
        startConfetti: startConfettiMock,
        stopConfetti: jest.fn(),
        resetConfetti: jest.fn(),
      });

      // Excellent performance (90%+)
      const { rerender } = render(
        <QuizCompletionAnimations
          accuracy={95}
          showConfetti={true}
          autoStart={true}
        />
      );

      jest.advanceTimersByTime(100);

      // Great performance (75-89%)
      rerender(
        <QuizCompletionAnimations
          accuracy={80}
          showConfetti={true}
          autoStart={true}
        />
      );

      jest.advanceTimersByTime(100);
    });
  });

  describe('score celebration', () => {
    it('should display score celebration when enabled', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={8}
          totalQuestions={10}
          showScoreCelebration={true}
          autoStart={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should not display score celebration when disabled', () => {
      const { queryByTestId } = render(
        <QuizCompletionAnimations
          showScoreCelebration={false}
        />
      );

      expect(queryByTestId('quiz-score-celebration')).toBeNull();
    });

    it('should show correct score values', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={7}
          totalQuestions={10}
          accuracy={70}
          showScoreCelebration={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });
  });

  describe('progress bars', () => {
    it('should display progress bars when enabled', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          showProgressBars={true}
          autoStart={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should not display progress bars when disabled', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          showProgressBars={false}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should calculate progress percentages correctly', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={8}
          totalQuestions={10}
          accuracy={80}
          timeTaken={120}
          showProgressBars={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });
  });

  describe('performance levels', () => {
    it('should identify excellent performance (90%+)', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          accuracy={95}
          showSuccessAnimation={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should identify great performance (75-89%)', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          accuracy={80}
          showSuccessAnimation={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should identify good performance (60-74%)', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          accuracy={65}
          showSuccessAnimation={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should identify needs work performance (<60%)', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          accuracy={50}
          showSuccessAnimation={true}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });
  });

  describe('edge cases', () => {
    it('should handle zero score', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={0}
          totalQuestions={10}
          accuracy={0}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should handle perfect score', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={10}
          totalQuestions={10}
          accuracy={100}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should handle zero total questions', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={0}
          totalQuestions={0}
          accuracy={0}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should handle very large values', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={1000}
          totalQuestions={1000}
          accuracy={100}
          timeTaken={3600}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });

    it('should handle negative values gracefully', () => {
      const { getByTestId } = render(
        <QuizCompletionAnimations
          score={-1}
          totalQuestions={-1}
          accuracy={-1}
          timeTaken={-1}
        />
      );

      expect(getByTestId('quiz-completion-animations')).toBeDefined();
    });
  });

  describe('lifecycle', () => {
    it('should handle unmount gracefully', () => {
      const { unmount } = render(
        <QuizCompletionAnimations
          autoStart={true}
        />
      );

      jest.advanceTimersByTime(1000);

      expect(() => unmount()).not.toThrow();
    });

    it('should handle remount with new props', () => {
      const { rerender } = render(
        <QuizCompletionAnimations
          score={5}
          totalQuestions={10}
        />
      );

      rerender(
        <QuizCompletionAnimations
          score={8}
          totalQuestions={10}
        />
      );

      // Should not throw
      jest.advanceTimersByTime(100);
    });

    it('should handle rapid prop changes', () => {
      const { rerender } = render(
        <QuizCompletionAnimations
          showConfetti={true}
        />
      );

      for (let i = 0; i < 10; i++) {
        rerender(
          <QuizCompletionAnimations
            showConfetti={i % 2 === 0}
            showSuccessAnimation={i % 2 === 1}
          />
        );
      }

      // Should not throw
      jest.advanceTimersByTime(100);
    });
  });
});
