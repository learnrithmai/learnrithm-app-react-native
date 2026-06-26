/**
 * Haptic Helper Utilities Tests
 *
 * Tests for haptic feedback utility functions
 */

import {
  withHapticFeedback,
  withLongPressHaptic,
  withTabChangeHaptic,
  withRefreshHaptic,
  createScrollBoundaryHaptic,
  delayedHaptic,
  conditionalHaptic,
  sequenceHaptic,
  createRateLimitedHaptic,
  contextAwareHaptic,
  accessibilityAwareHaptic,
  optimizedHaptic,
} from '@/utils/hapticHelpers';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import { renderHook } from '@testing-library/react-native';

// Mock useHapticFeedback
jest.mock('@/hooks/useHapticFeedback');

describe('Haptic Helper Utilities', () => {
  let mockHaptic: any;

  beforeEach(() => {
    mockHaptic = {
      triggerButtonPress: jest.fn(),
      triggerCardPress: jest.fn(),
      triggerToggle: jest.fn(),
      triggerSuccess: jest.fn(),
      triggerWarning: jest.fn(),
      triggerError: jest.fn(),
      triggerAchievement: jest.fn(),
      triggerDelete: jest.fn(),
      triggerTabChange: jest.fn(),
      triggerRefresh: jest.fn(),
      triggerScrollBoundary: jest.fn(),
      triggerLongPress: jest.fn(),
    };

    (useHapticFeedback as jest.Mock).mockReturnValue(mockHaptic);
  });

  describe('withHapticFeedback', () => {
    it('should wrap onPress with button press haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'buttonPress', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerButtonPress).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with card press haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'cardPress', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerCardPress).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with toggle haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'toggle', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerToggle).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with success haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'success', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerSuccess).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with warning haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'warning', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerWarning).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with error haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'error', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerError).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with achievement haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'achievement', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerAchievement).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should wrap onPress with delete haptic', async () => {
      const originalOnPress = jest.fn();
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'delete', () => mockHaptic);

      await wrappedOnPress();

      expect(mockHaptic.triggerDelete).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
    });

    it('should handle async onPress functions', async () => {
      const originalOnPress = jest.fn().mockResolvedValue('result');
      const wrappedOnPress = withHapticFeedback(originalOnPress, 'buttonPress', () => mockHaptic);

      const result = await wrappedOnPress();

      expect(mockHaptic.triggerButtonPress).toHaveBeenCalled();
      expect(originalOnPress).toHaveBeenCalled();
      expect(result).toBe('result');
    });
  });

  describe('withLongPressHaptic', () => {
    it('should wrap onLongPress with long press haptic', async () => {
      const originalOnLongPress = jest.fn();
      const wrappedOnLongPress = withLongPressHaptic(originalOnLongPress, () => mockHaptic);

      await wrappedOnLongPress();

      expect(mockHaptic.triggerLongPress).toHaveBeenCalled();
      expect(originalOnLongPress).toHaveBeenCalled();
    });
  });

  describe('withTabChangeHaptic', () => {
    it('should wrap onChange with tab change haptic', async () => {
      const originalOnChange = jest.fn();
      const wrappedOnChange = withTabChangeHaptic(originalOnChange, () => mockHaptic);

      await wrappedOnChange();

      expect(mockHaptic.triggerTabChange).toHaveBeenCalled();
      expect(originalOnChange).toHaveBeenCalled();
    });
  });

  describe('withRefreshHaptic', () => {
    it('should wrap onRefresh with refresh haptic', async () => {
      const originalOnRefresh = jest.fn();
      const wrappedOnRefresh = withRefreshHaptic(originalOnRefresh, () => mockHaptic);

      await wrappedOnRefresh();

      expect(mockHaptic.triggerRefresh).toHaveBeenCalled();
      expect(originalOnRefresh).toHaveBeenCalled();
    });
  });

  describe('createScrollBoundaryHaptic', () => {
    it('should create scroll boundary haptic function', async () => {
      const scrollBoundaryHaptic = createScrollBoundaryHaptic(() => mockHaptic);

      await scrollBoundaryHaptic();

      expect(mockHaptic.triggerScrollBoundary).toHaveBeenCalled();
    });

    it('should create independent haptic functions', async () => {
      const haptic1 = createScrollBoundaryHaptic(() => mockHaptic);
      const haptic2 = createScrollBoundaryHaptic(() => mockHaptic);

      await haptic1();
      await haptic2();

      expect(mockHaptic.triggerScrollBoundary).toHaveBeenCalledTimes(2);
    });
  });

  describe('delayedHaptic', () => {
    it('should trigger haptic immediately with no delay', async () => {
      const hapticFn = jest.fn();

      await delayedHaptic(hapticFn, 0);

      expect(hapticFn).toHaveBeenCalled();
    });

    it('should delay haptic execution', async () => {
      const hapticFn = jest.fn();
      const delay = 100;

      const startTime = Date.now();
      await delayedHaptic(hapticFn, delay);
      const endTime = Date.now();

      expect(hapticFn).toHaveBeenCalled();
      expect(endTime - startTime).toBeGreaterThanOrEqual(delay);
    });
  });

  describe('conditionalHaptic', () => {
    it('should trigger haptic when condition is true', async () => {
      const hapticFn = jest.fn();

      await conditionalHaptic(true, hapticFn);

      expect(hapticFn).toHaveBeenCalled();
    });

    it('should not trigger haptic when condition is false', async () => {
      const hapticFn = jest.fn();

      await conditionalHaptic(false, hapticFn);

      expect(hapticFn).not.toHaveBeenCalled();
    });

    it('should handle complex conditions', async () => {
      const hapticFn = jest.fn();

      await conditionalHaptic(1 + 1 === 2, hapticFn);
      expect(hapticFn).toHaveBeenCalled();

      await conditionalHaptic(1 + 1 === 3, hapticFn);
      expect(hapticFn).toHaveBeenCalledTimes(1);
    });
  });

  describe('sequenceHaptic', () => {
    it('should execute haptics in sequence', async () => {
      const hapticFn1 = jest.fn();
      const hapticFn2 = jest.fn();
      const hapticFn3 = jest.fn();

      await sequenceHaptic([hapticFn1, hapticFn2, hapticFn3], 50);

      expect(hapticFn1).toHaveBeenCalled();
      expect(hapticFn2).toHaveBeenCalled();
      expect(hapticFn3).toHaveBeenCalled();
    });

    it('should handle empty sequence', async () => {
      await expect(sequenceHaptic([], 50)).resolves.not.toThrow();
    });

    it('should handle single haptic in sequence', async () => {
      const hapticFn = jest.fn();

      await sequenceHaptic([hapticFn], 50);

      expect(hapticFn).toHaveBeenCalled();
    });
  });

  describe('createRateLimitedHaptic', () => {
    it('should allow haptic after minimum interval', async () => {
      const hapticFn = jest.fn();
      const rateLimitedHaptic = createRateLimitedHaptic(hapticFn, 100);

      await rateLimitedHaptic();
      expect(hapticFn).toHaveBeenCalledTimes(1);

      await new Promise(resolve => setTimeout(resolve, 150));

      await rateLimitedHaptic();
      expect(hapticFn).toHaveBeenCalledTimes(2);
    });

    it('should prevent haptic spam', async () => {
      const hapticFn = jest.fn();
      const rateLimitedHaptic = createRateLimitedHaptic(hapticFn, 300);

      await rateLimitedHaptic();
      await rateLimitedHaptic();
      await rateLimitedHaptic();

      expect(hapticFn).toHaveBeenCalledTimes(1);
    });

    it('should reset after interval', async () => {
      const hapticFn = jest.fn();
      const rateLimitedHaptic = createRateLimitedHaptic(hapticFn, 100);

      await rateLimitedHaptic();
      await new Promise(resolve => setTimeout(resolve, 150));
      await rateLimitedHaptic();

      expect(hapticFn).toHaveBeenCalledTimes(2);
    });
  });

  describe('contextAwareHaptic', () => {
    it('should trigger appropriate haptic for quiz context', async () => {
      await contextAwareHaptic('quiz', 'correct_answer', () => mockHaptic);
      expect(mockHaptic.triggerSuccess).toHaveBeenCalled();

      await contextAwareHaptic('quiz', 'incorrect_answer', () => mockHaptic);
      expect(mockHaptic.triggerError).toHaveBeenCalled();

      await contextAwareHaptic('quiz', 'achievement_unlock', () => mockHaptic);
      expect(mockHaptic.triggerAchievement).toHaveBeenCalled();
    });

    it('should trigger appropriate haptic for dashboard context', async () => {
      await contextAwareHaptic('dashboard', 'card_press', () => mockHaptic);
      expect(mockHaptic.triggerCardPress).toHaveBeenCalled();

      await contextAwareHaptic('dashboard', 'refresh', () => mockHaptic);
      expect(mockHaptic.triggerRefresh).toHaveBeenCalled();
    });

    it('should trigger appropriate haptic for settings context', async () => {
      await contextAwareHaptic('settings', 'toggle', () => mockHaptic);
      expect(mockHaptic.triggerToggle).toHaveBeenCalled();

      await contextAwareHaptic('settings', 'save', () => mockHaptic);
      expect(mockHaptic.triggerSuccess).toHaveBeenCalled();
    });

    it('should default to button press for unknown context', async () => {
      await contextAwareHaptic('unknown', 'unknown_action', () => mockHaptic);
      expect(mockHaptic.triggerButtonPress).toHaveBeenCalled();
    });
  });

  describe('accessibilityAwareHaptic', () => {
    it('should trigger haptic when reduce motion is disabled', async () => {
      const hapticFn = jest.fn();

      await accessibilityAwareHaptic(hapticFn, false);

      expect(hapticFn).toHaveBeenCalled();
    });

    it('should not trigger haptic when reduce motion is enabled', async () => {
      const hapticFn = jest.fn();

      await accessibilityAwareHaptic(hapticFn, true);

      expect(hapticFn).not.toHaveBeenCalled();
    });
  });

  describe('optimizedHaptic', () => {
    it('should execute haptic immediately if requestIdleCallback is not available', async () => {
      const hapticFn = jest.fn();
      const originalRequestIdleCallback = (global as any).requestIdleCallback;

      delete (global as any).requestIdleCallback;

      optimizedHaptic(hapticFn);

      await new Promise(resolve => setTimeout(resolve, 10));
      expect(hapticFn).toHaveBeenCalled();

      (global as any).requestIdleCallback = originalRequestIdleCallback;
    });

    it('should not throw errors', () => {
      const hapticFn = jest.fn().mockRejectedValue(new Error('Test error'));

      expect(() => {
        optimizedHaptic(hapticFn);
      }).not.toThrow();
    });
  });

  describe('integration tests', () => {
    it('should work with complex interaction flows', async () => {
      const buttonPresses = [
        withHapticFeedback(jest.fn(), 'buttonPress', () => mockHaptic),
        withHapticFeedback(jest.fn(), 'cardPress', () => mockHaptic),
        withHapticFeedback(jest.fn(), 'success', () => mockHaptic),
      ];

      for (const press of buttonPresses) {
        await press();
      }

      expect(mockHaptic.triggerButtonPress).toHaveBeenCalled();
      expect(mockHaptic.triggerCardPress).toHaveBeenCalled();
      expect(mockHaptic.triggerSuccess).toHaveBeenCalled();
    });

    it('should handle error cases gracefully', async () => {
      const errorOnPress = jest.fn().mockRejectedValue(new Error('Test error'));
      const wrappedOnPress = withHapticFeedback(errorOnPress, 'buttonPress', () => mockHaptic);

      await expect(wrappedOnPress()).rejects.toThrow('Test error');
      expect(mockHaptic.triggerButtonPress).toHaveBeenCalled();
    });
  });
});