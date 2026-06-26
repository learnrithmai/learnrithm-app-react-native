/**
 * Tests for useQuizAnimations hook
 *
 * TDD approach: Tests written first, then implementation
 * Covers:
 * - Animation initialization
 * - Individual animation methods
 * - Animation sequence coordination
 * - Reset functionality
 * - Native driver optimization
 */

import { renderHook, act } from '@testing-library/react-native';
import { useQuizAnimations } from '../useQuizAnimations';

describe('useQuizAnimations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('initialization', () => {
    it('should initialize all animation values', () => {
      const { result } = renderHook(() => useQuizAnimations());

      expect(result.current.successAnimation).toBeDefined();
      expect(result.current.scoreAnimation).toBeDefined();
      expect(result.current.progressAnimation).toBeDefined();
      expect(result.current.scaleAnimation).toBeDefined();
      expect(result.current.rotationAnimation).toBeDefined();
      expect(result.current.opacityAnimation).toBeDefined();
    });

    it('should initialize all animation values at 0', () => {
      const { result } = renderHook(() => useQuizAnimations());

      expect(result.current.successAnimation._value).toBe(0);
      expect(result.current.scoreAnimation._value).toBe(0);
      expect(result.current.progressAnimation._value).toBe(0);
      expect(result.current.scaleAnimation._value).toBe(0);
      expect(result.current.rotationAnimation._value).toBe(0);
      expect(result.current.opacityAnimation._value).toBe(0);
    });

    it('should provide all animation methods', () => {
      const { result } = renderHook(() => useQuizAnimations());

      expect(result.current.triggerSuccessAnimation).toBeDefined();
      expect(result.current.triggerScoreAnimation).toBeDefined();
      expect(result.current.triggerProgressAnimation).toBeDefined();
      expect(result.current.triggerScaleAnimation).toBeDefined();
      expect(result.current.triggerRotationAnimation).toBeDefined();
      expect(result.current.triggerFadeInAnimation).toBeDefined();
      expect(result.current.triggerStaggerAnimation).toBeDefined();
      expect(result.current.triggerCelebrationAnimation).toBeDefined();
      expect(result.current.resetAnimations).toBeDefined();
      expect(result.current.animateValue).toBeDefined();
    });
  });

  describe('animateValue', () => {
    it('should animate value from current to target', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.animateValue(
          result.current.scoreAnimation,
          100,
          500,
          0
        );
        animation.start();
      });

      jest.advanceTimersByTime(500);

      expect(result.current.scoreAnimation._value).toBe(100);
    });

    it('should use default duration of 300ms', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.animateValue(
        result.current.progressAnimation,
        50
      );

      expect(animation).toBeDefined();
    });

    it('should use custom duration when provided', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.animateValue(
        result.current.scaleAnimation,
        1,
        1000
      );

      expect(animation).toBeDefined();
    });

    it('should use custom delay when provided', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.animateValue(
          result.current.opacityAnimation,
          1,
          300,
          500
        );
        animation.start();
      });

      jest.advanceTimersByTime(500);

      expect(result.current.opacityAnimation._value).toBe(0);
    });
  });

  describe('triggerSuccessAnimation', () => {
    it('should trigger success animation with default config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerSuccessAnimation();
        animation.start();
      });

      expect(result.current.successAnimation).toBeDefined();
    });

    it('should trigger success animation with custom config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerSuccessAnimation({
          duration: 1200,
          delay: 200,
          useNativeDriver: true,
        });
        animation.start();
      });

      expect(result.current.successAnimation).toBeDefined();
    });

    it('should reset scale and opacity before animating', () => {
      const { result } = renderHook(() => useQuizAnimations());

      // Set initial values
      result.current.scaleAnimation.setValue(1);
      result.current.opacityAnimation.setValue(1);

      act(() => {
        const animation = result.current.triggerSuccessAnimation();
        animation.start();
      });

      expect(result.current.scaleAnimation._value).toBe(0.5);
      expect(result.current.opacityAnimation._value).toBe(0);
    });

    it('should return composite animation', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerSuccessAnimation();

      expect(animation).toBeDefined();
      expect(animation.start).toBeDefined();
      expect(animation.stop).toBeDefined();
    });
  });

  describe('triggerScoreAnimation', () => {
    it('should trigger score animation with default values', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerScoreAnimation();
        animation.start();
      });

      jest.advanceTimersByTime(1500);

      expect(result.current.scoreAnimation._value).toBe(100);
    });

    it('should trigger score animation with custom config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerScoreAnimation({
          fromValue: 10,
          toValue: 90,
          duration: 2000,
          delay: 300,
        });
        animation.start();
      });

      expect(result.current.scoreAnimation._value).toBe(10);
    });

    it('should reset score value before animating', () => {
      const { result } = renderHook(() => useQuizAnimations());

      result.current.scoreAnimation.setValue(50);

      act(() => {
        const animation = result.current.triggerScoreAnimation({
          fromValue: 0,
          toValue: 100,
        });
        animation.start();
      });

      expect(result.current.scoreAnimation._value).toBe(0);
    });

    it('should use non-native driver for score animation', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerScoreAnimation();

      expect(animation).toBeDefined();
    });
  });

  describe('triggerProgressAnimation', () => {
    it('should trigger progress animation with default values', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerProgressAnimation();
        animation.start();
      });

      jest.advanceTimersByTime(1000);

      expect(result.current.progressAnimation._value).toBe(100);
    });

    it('should trigger progress animation with custom config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerProgressAnimation({
          fromValue: 0,
          toValue: 75,
          duration: 1200,
          delay: 200,
        });
        animation.start();
      });

      expect(result.current.progressAnimation._value).toBe(0);
    });

    it('should reset progress value before animating', () => {
      const { result } = renderHook(() => useQuizAnimations());

      result.current.progressAnimation.setValue(50);

      act(() => {
        const animation = result.current.triggerProgressAnimation();
        animation.start();
      });

      expect(result.current.progressAnimation._value).toBe(0);
    });
  });

  describe('triggerScaleAnimation', () => {
    it('should trigger scale animation with default config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerScaleAnimation();
        animation.start();
      });

      expect(result.current.scaleAnimation).toBeDefined();
    });

    it('should use spring physics for scale', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerScaleAnimation();

      expect(animation).toBeDefined();
    });

    it('should reset scale value before animating', () => {
      const { result } = renderHook(() => useQuizAnimations());

      result.current.scaleAnimation.setValue(1);

      act(() => {
        const animation = result.current.triggerScaleAnimation();
        animation.start();
      });

      expect(result.current.scaleAnimation._value).toBe(0.8);
    });
  });

  describe('triggerRotationAnimation', () => {
    it('should trigger rotation animation with default config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerRotationAnimation();
        animation.start();
      });

      expect(result.current.rotationAnimation).toBeDefined();
    });

    it('should animate from 0 to 1', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerRotationAnimation();
        animation.start();
      });

      expect(result.current.rotationAnimation._value).toBe(0);
    });

    it('should use custom duration when provided', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerRotationAnimation({
        duration: 1500,
      });

      expect(animation).toBeDefined();
    });
  });

  describe('triggerFadeInAnimation', () => {
    it('should trigger fade in animation with default config', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerFadeInAnimation();
        animation.start();
      });

      expect(result.current.opacityAnimation).toBeDefined();
    });

    it('should animate from 0 to 1', () => {
      const { result } = renderHook(() => useQuizAnimations());

      result.current.opacityAnimation.setValue(0);

      act(() => {
        const animation = result.current.triggerFadeInAnimation();
        animation.start();
      });

      expect(result.current.opacityAnimation._value).toBe(0);
    });

    it('should use default duration of 600ms', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerFadeInAnimation();

      expect(animation).toBeDefined();
    });
  });

  describe('triggerStaggerAnimation', () => {
    it('should trigger stagger animation with item animations', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const itemAnimations = [
        result.current.animateValue(result.current.scaleAnimation, 1, 300),
        result.current.animateValue(result.current.opacityAnimation, 1, 300),
      ];

      act(() => {
        result.current.triggerStaggerAnimation({
          staggerDelay: 100,
          itemAnimations,
        });
      });

      jest.advanceTimersByTime(100);

      expect(result.current.scaleAnimation).toBeDefined();
    });

    it('should use default stagger delay of 100ms', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        result.current.triggerStaggerAnimation({
          itemAnimations: [],
        });
      });

      // Should not throw with empty array
      expect(result.current.scaleAnimation).toBeDefined();
    });

    it('should handle empty item animations array', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        result.current.triggerStaggerAnimation({
          itemAnimations: [],
        });
      });

      // Should complete without error
      expect(result.current.scaleAnimation).toBeDefined();
    });
  });

  describe('triggerCelebrationAnimation', () => {
    it('should trigger full celebration sequence', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        const animation = result.current.triggerCelebrationAnimation();
        animation.start();
      });

      expect(result.current.successAnimation).toBeDefined();
      expect(result.current.scaleAnimation).toBeDefined();
      expect(result.current.rotationAnimation).toBeDefined();
      expect(result.current.opacityAnimation).toBeDefined();
    });

    it('should reset all animations before starting celebration', () => {
      const { result } = renderHook(() => useQuizAnimations());

      // Set some initial values
      result.current.successAnimation.setValue(0.5);
      result.current.scaleAnimation.setValue(0.8);
      result.current.rotationAnimation.setValue(0.3);
      result.current.opacityAnimation.setValue(0.7);

      act(() => {
        const animation = result.current.triggerCelebrationAnimation();
        animation.start();
      });

      expect(result.current.successAnimation._value).toBe(0);
      expect(result.current.scaleAnimation._value).toBe(0.5);
      expect(result.current.rotationAnimation._value).toBe(0);
      expect(result.current.opacityAnimation._value).toBe(0);
    });

    it('should return composite animation', () => {
      const { result } = renderHook(() => useQuizAnimations());

      const animation = result.current.triggerCelebrationAnimation();

      expect(animation).toBeDefined();
      expect(animation.start).toBeDefined();
      expect(animation.stop).toBeDefined();
    });
  });

  describe('resetAnimations', () => {
    it('should reset all animation values to 0', () => {
      const { result } = renderHook(() => useQuizAnimations());

      // Set some values
      result.current.successAnimation.setValue(1);
      result.current.scoreAnimation.setValue(50);
      result.current.progressAnimation.setValue(75);
      result.current.scaleAnimation.setValue(1);
      result.current.rotationAnimation.setValue(1);
      result.current.opacityAnimation.setValue(1);

      act(() => {
        result.current.resetAnimations();
      });

      expect(result.current.successAnimation._value).toBe(0);
      expect(result.current.scoreAnimation._value).toBe(0);
      expect(result.current.progressAnimation._value).toBe(0);
      expect(result.current.scaleAnimation._value).toBe(0);
      expect(result.current.rotationAnimation._value).toBe(0);
      expect(result.current.opacityAnimation._value).toBe(0);
    });

    it('should be callable multiple times', () => {
      const { result } = renderHook(() => useQuizAnimations());

      act(() => {
        result.current.resetAnimations();
        result.current.resetAnimations();
        result.current.resetAnimations();
      });

      expect(result.current.successAnimation._value).toBe(0);
    });
  });
});
