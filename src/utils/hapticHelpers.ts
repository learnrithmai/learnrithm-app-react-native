/**
 * Haptic Helper Utilities
 *
 * Utility functions for easily integrating haptic feedback
 * into existing components and interactions
 */

import { useHapticFeedback } from '@/hooks/useHapticFeedback';

/**
 * Haptic wrapper function for onPress handlers
 * @param onPress - Original onPress handler
 * @param hapticType - Type of haptic feedback
 * @returns Enhanced onPress handler with haptic feedback
 */
export const withHapticFeedback = (
  onPress: () => void | Promise<void>,
  hapticType: 'buttonPress' | 'cardPress' | 'toggle' | 'success' | 'warning' | 'error' | 'achievement' | 'delete',
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  return async (...args: any[]) => {
    const haptic = useHaptic();

    // Trigger haptic feedback
    switch (hapticType) {
      case 'buttonPress':
        await haptic.triggerButtonPress();
        break;
      case 'cardPress':
        await haptic.triggerCardPress();
        break;
      case 'toggle':
        await haptic.triggerToggle();
        break;
      case 'success':
        await haptic.triggerSuccess();
        break;
      case 'warning':
        await haptic.triggerWarning();
        break;
      case 'error':
        await haptic.triggerError();
        break;
      case 'achievement':
        await haptic.triggerAchievement();
        break;
      case 'delete':
        await haptic.triggerDelete();
        break;
    }

    // Call original onPress and return result
    return await onPress(...args);
  };
};

/**
 * Haptic wrapper for long press handlers
 * @param onLongPress - Original onLongPress handler
 * @param useHaptic - Haptic feedback hook
 * @returns Enhanced onLongPress handler with haptic feedback
 */
export const withLongPressHaptic = (
  onLongPress: () => void | Promise<void>,
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  return async () => {
    const haptic = useHaptic();
    await haptic.triggerLongPress();
    await onLongPress();
  };
};

/**
 * Haptic wrapper for tab change handlers
 * @param onChange - Original onChange handler
 * @param useHaptic - Haptic feedback hook
 * @returns Enhanced onChange handler with haptic feedback
 */
export const withTabChangeHaptic = (
  onChange: () => void | Promise<void>,
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  return async () => {
    const haptic = useHaptic();
    await haptic.triggerTabChange();
    await onChange();
  };
};

/**
 * Haptic wrapper for refresh handlers
 * @param onRefresh - Original onRefresh handler
 * @param useHaptic - Haptic feedback hook
 * @returns Enhanced onRefresh handler with haptic feedback
 */
export const withRefreshHaptic = (
  onRefresh: () => void | Promise<void>,
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  return async () => {
    const haptic = useHaptic();
    await haptic.triggerRefresh();
    await onRefresh();
  };
};

/**
 * Haptic wrapper for scroll boundary detection
 * @param useHaptic - Haptic feedback hook
 * @returns Function to trigger scroll boundary haptic
 */
export const createScrollBoundaryHaptic = (useHaptic: () => ReturnType<typeof useHapticFeedback>) => {
  return async () => {
    const haptic = useHaptic();
    await haptic.triggerScrollBoundary();
  };
};

/**
 * Class name generator with haptic feedback integration
 * @param baseClassName - Base CSS class name
 * @param hapticEnabled - Whether haptic is enabled
 * @returns Enhanced className string
 */
export const withHapticClassName = (
  baseClassName: string,
  hapticEnabled: boolean
): string => {
  if (!hapticEnabled) return baseClassName;
  return `${baseClassName} haptic-enabled`;
};

/**
 * Props enhancer for TouchableOpacity with haptic feedback
 * @param props - Original TouchableOpacity props
 * @param hapticType - Type of haptic feedback
 * @param useHaptic - Haptic feedback hook
 * @returns Enhanced props with haptic feedback
 */
export const enhanceTouchableOpacityProps = (
  props: any,
  hapticType: 'buttonPress' | 'cardPress' | 'toggle' | 'delete',
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  const enhancedProps = { ...props };

  if (props.onPress) {
    enhancedProps.onPress = withHapticFeedback(props.onPress, hapticType, useHaptic);
  }

  if (props.onLongPress) {
    enhancedProps.onLongPress = withLongPressHaptic(props.onLongPress, useHaptic);
  }

  return enhancedProps;
};

/**
 * Haptic feedback timing utility
 * Ensures haptic feedback doesn't interfere with animations
 * @param hapticFn - Haptic function to call
 * @param delayMs - Delay in milliseconds
 */
export const delayedHaptic = async (
  hapticFn: () => Promise<void>,
  delayMs: number = 0
): Promise<void> => {
  if (delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  await hapticFn();
};

/**
 * Conditional haptic feedback
 * @param condition - Condition to check
 * @param hapticFn - Haptic function to call if condition is true
 */
export const conditionalHaptic = async (
  condition: boolean,
  hapticFn: () => Promise<void>
): Promise<void> => {
  if (condition) {
    await hapticFn();
  }
};

/**
 * Sequence haptic feedback
 * @param hapticFns - Array of haptic functions to call in sequence
 * @param delayMs - Delay between each haptic in milliseconds
 */
export const sequenceHaptic = async (
  hapticFns: Array<() => Promise<void>>,
  delayMs: number = 100
): Promise<void> => {
  for (const hapticFn of hapticFns) {
    await hapticFn();
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
};

/**
 * Rate-limited haptic feedback
 * Prevents haptic spam by enforcing minimum time between feedback
 * @param hapticFn - Haptic function to call
 * @param minIntervalMs - Minimum interval between haptics
 */
export const createRateLimitedHaptic = (
  hapticFn: () => Promise<void>,
  minIntervalMs: number = 300
) => {
  let lastCall = 0;

  return async () => {
    const now = Date.now();
    if (now - lastCall >= minIntervalMs) {
      lastCall = now;
      await hapticFn();
    }
  };
};

/**
 * Context-aware haptic feedback
 * Provides appropriate haptic feedback based on app context
 * @param context - App context (e.g., 'quiz', 'dashboard', 'settings')
 * @param action - Action being performed
 * @param useHaptic - Haptic feedback hook
 */
export const contextAwareHaptic = async (
  context: string,
  action: string,
  useHaptic: () => ReturnType<typeof useHapticFeedback>
) => {
  const haptic = useHaptic();

  // Quiz-specific haptics
  if (context === 'quiz') {
    switch (action) {
      case 'correct_answer':
        await haptic.triggerSuccess();
        return;
      case 'incorrect_answer':
        await haptic.triggerError();
        return;
      case 'achievement_unlock':
        await haptic.triggerAchievement();
        return;
      case 'streak_milestone':
        await haptic.triggerPattern('triple');
        return;
    }
  }

  // Dashboard-specific haptics
  if (context === 'dashboard') {
    switch (action) {
      case 'card_press':
        await haptic.triggerCardPress();
        return;
      case 'refresh':
        await haptic.triggerRefresh();
        return;
    }
  }

  // Settings-specific haptics
  if (context === 'settings') {
    switch (action) {
      case 'toggle':
        await haptic.triggerToggle();
        return;
      case 'save':
        await haptic.triggerSuccess();
        return;
    }
  }

  // Default fallback
  await haptic.triggerButtonPress();
};

/**
 * Accessibility-aware haptic feedback
 * Respects user's reduce motion preference
 * @param hapticFn - Haptic function to call
 * @param reduceMotion - Whether reduce motion is enabled
 */
export const accessibilityAwareHaptic = async (
  hapticFn: () => Promise<void>,
  reduceMotion: boolean
): Promise<void> => {
  if (!reduceMotion) {
    await hapticFn();
  }
};

/**
 * Performance-optimized haptic feedback
 * Uses requestIdleCallback for non-critical haptics
 * @param hapticFn - Haptic function to call
 */
export const optimizedHaptic = (hapticFn: () => Promise<void>): void => {
  const executeHaptic = async () => {
    try {
      await hapticFn();
    } catch (error) {
      console.error('Optimized haptic error:', error);
    }
  };

  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(() => {
      executeHaptic();
    });
  } else {
    // Fallback for browsers that don't support requestIdleCallback
    setTimeout(() => {
      executeHaptic();
    }, 0);
  }
};