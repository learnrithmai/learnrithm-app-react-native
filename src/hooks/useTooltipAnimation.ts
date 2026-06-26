/**
 * useTooltipAnimation Hook
 *
 * Custom hook for managing tooltip animations using React Native Reanimated.
 */

import { useCallback, useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  runOnJS,
  type AnimatedStyle,
} from 'react-native-reanimated';
import type { TooltipAnimation } from '@/types/tooltip';

interface UseTooltipAnimationOptions {
  animation?: TooltipAnimation;
  onAnimationStart?: () => void;
  onAnimationEnd?: () => void;
}

interface UseTooltipAnimationReturn {
  opacity: Animated.SharedValue<number>;
  scale: Animated.SharedValue<number>;
  translateY: Animated.SharedValue<number>;
  animatedStyles: AnimatedStyle<any>;
  triggerAnimation: (show: boolean) => void;
}

const ANIMATION_CONFIG = {
  fade: {
    duration: 200,
  },
  scale: {
    duration: 300,
    springConfig: {
      damping: 15,
      stiffness: 150,
      mass: 0.5,
    },
  },
  slide: {
    duration: 250,
  },
  bounce: {
    duration: 400,
    springConfig: {
      damping: 8,
      stiffness: 200,
      mass: 0.6,
    },
  },
};

export const useTooltipAnimation = (
  options: UseTooltipAnimationOptions = {}
): UseTooltipAnimationReturn => {
  const { animation = 'fade', onAnimationStart, onAnimationEnd } = options;

  // Animation values
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.8);
  const translateY = useSharedValue(20);

  /**
   * Trigger show animation
   */
  const triggerShow = useCallback(() => {
    onAnimationStart?.();

    switch (animation) {
      case 'fade':
        opacity.value = withTiming(1, ANIMATION_CONFIG.fade, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        scale.value = withTiming(1, ANIMATION_CONFIG.fade);
        translateY.value = withTiming(0, ANIMATION_CONFIG.fade);
        break;

      case 'scale':
        opacity.value = withTiming(1, { duration: 150 });
        scale.value = withSpring(1, ANIMATION_CONFIG.scale.springConfig, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        translateY.value = withTiming(0, { duration: 150 });
        break;

      case 'slide':
        opacity.value = withTiming(1, ANIMATION_CONFIG.slide);
        scale.value = withTiming(1, ANIMATION_CONFIG.slide);
        translateY.value = withTiming(0, ANIMATION_CONFIG.slide, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        break;

      case 'bounce':
        opacity.value = withTiming(1, { duration: 150 });
        scale.value = withSequence(
          withSpring(1.1, ANIMATION_CONFIG.bounce.springConfig),
          withSpring(1, { damping: 10, stiffness: 150 })
        );
        translateY.value = withTiming(0, { duration: 200 }, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        break;

      default:
        opacity.value = withTiming(1, ANIMATION_CONFIG.fade);
        scale.value = withTiming(1, ANIMATION_CONFIG.fade);
        translateY.value = withTiming(0, ANIMATION_CONFIG.fade);
    }
  }, [animation, onAnimationStart, onAnimationEnd]);

  /**
   * Trigger hide animation
   */
  const triggerHide = useCallback(() => {
    onAnimationStart?.();

    switch (animation) {
      case 'fade':
        opacity.value = withTiming(0, ANIMATION_CONFIG.fade, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        break;

      case 'scale':
        scale.value = withTiming(0.8, { duration: 150 }, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        opacity.value = withTiming(0, { duration: 150 });
        break;

      case 'slide':
        opacity.value = withTiming(0, ANIMATION_CONFIG.slide);
        translateY.value = withTiming(20, ANIMATION_CONFIG.slide, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        break;

      case 'bounce':
        opacity.value = withTiming(0, { duration: 150 });
        scale.value = withTiming(0.8, { duration: 150 }, () => {
          if (onAnimationEnd) runOnJS(onAnimationEnd)();
        });
        break;

      default:
        opacity.value = withTiming(0, ANIMATION_CONFIG.fade);
        scale.value = withTiming(0.8, ANIMATION_CONFIG.fade);
    }
  }, [animation, onAnimationStart, onAnimationEnd]);

  /**
   * Trigger animation based on show/hide state
   */
  const triggerAnimation = useCallback(
    (show: boolean) => {
      if (show) {
        triggerShow();
      } else {
        triggerHide();
      }
    },
    [triggerShow, triggerHide]
  );

  /**
   * Animated styles for the tooltip
   */
  const animatedStyles = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: scale.value },
      { translateY: translateY.value },
    ],
  }));

  // Reset initial values on mount
  useEffect(() => {
    opacity.value = 0;
    scale.value = 0.8;
    translateY.value = 20;
  }, []);

  return {
    opacity,
    scale,
    translateY,
    animatedStyles,
    triggerAnimation,
  };
};