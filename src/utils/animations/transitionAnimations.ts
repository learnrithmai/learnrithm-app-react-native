/**
 * Transition Animation Library
 *
 * Comprehensive transition animations for quiz screens including:
 * - Screen transitions
 * - Question transitions
 * - State change animations
 * - Navigation transitions
 */

import { Animated, ViewStyle } from 'react-native';

// ============================================================================
// SCREEN TRANSITION ANIMATIONS
// ============================================================================

export interface ScreenTransitionConfig {
  duration?: number;
  delay?: number;
  useNativeDriver?: boolean;
}

/**
 * Fade in screen transition
 */
export const fadeInTransition = (
  config: ScreenTransitionConfig = {}
): Animated.CompositeAnimation => {
  const { duration = 300, useNativeDriver = true } = config;
  const animatedValue = new Animated.Value(0);

  return Animated.timing(animatedValue, {
    toValue: 1,
    duration,
    useNativeDriver,
  });
};

/**
 * Fade out screen transition
 */
export const fadeOutTransition = (
  config: ScreenTransitionConfig = {}
): Animated.CompositeAnimation => {
  const { duration = 300, useNativeDriver = true } = config;
  const animatedValue = new Animated.Value(1);

  return Animated.timing(animatedValue, {
    toValue: 0,
    duration,
    useNativeDriver,
  });
};

/**
 * Slide and fade transition (for question changes)
 */
export const slideAndFadeTransition = (
  direction: 'left' | 'right' | 'up' | 'down' = 'right',
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle } => {
  const { duration = 400, useNativeDriver = true } = config;

  const fadeValue = new Animated.Value(0);
  const slideValue = new Animated.Value(1);

  const animations = {
    left: { startX: -50, endX: 0 },
    right: { startX: 50, endX: 0 },
    up: { startX: 0, endX: 0 },
    down: { startX: 0, endX: 0 },
  };

  const slideConfig = {
    left: { startTranslateY: 0, endTranslateY: 0 },
    right: { startTranslateY: 0, endTranslateY: 0 },
    up: { startTranslateY: -50, endTranslateY: 0 },
    down: { startTranslateY: 50, endTranslateY: 0 },
  };

  const animation = Animated.parallel([
    Animated.timing(fadeValue, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(slideValue, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    opacity: fadeValue,
    transform: [
      {
        translateX: slideValue.interpolate({
          inputRange: [0, 1],
          outputRange: [animations[direction].endX, animations[direction].startX],
        }),
      },
      {
        translateY: slideValue.interpolate({
          inputRange: [0, 1],
          outputRange: [slideConfig[direction].endTranslateY, slideConfig[direction].startTranslateY],
        }),
      },
    ],
  };

  return { animation, style };
};

/**
 * Scale and fade transition (for modals)
 */
export const scaleAndFadeTransition = (
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle } => {
  const { duration = 300, useNativeDriver = true } = config;

  const fadeValue = new Animated.Value(0);
  const scaleValue = new Animated.Value(0.8);

  const animation = Animated.parallel([
    Animated.timing(fadeValue, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.spring(scaleValue, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    opacity: fadeValue,
    transform: [{ scale: scaleValue }],
  };

  return { animation, style };
};

// ============================================================================
// QUESTION TRANSITION ANIMATIONS
// ============================================================================

/**
 * Question slide-in animation
 */
export const questionSlideIn = (
  direction: 'left' | 'right' = 'left',
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle } => {
  const { duration = 400, useNativeDriver = true } = config;

  const fadeValue = new Animated.Value(0);
  const slideValue = new Animated.Value(direction === 'left' ? -50 : 50);
  const scaleValue = new Animated.Value(0.95);

  const animation = Animated.parallel([
    Animated.timing(fadeValue, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(slideValue, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
    Animated.spring(scaleValue, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    opacity: fadeValue,
    transform: [
      { translateX: slideValue },
      { scale: scaleValue },
    ],
  };

  return { animation, style };
};

/**
 * Question slide-out animation
 */
export const questionSlideOut = (
  direction: 'left' | 'right' = 'right',
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle } => {
  const { duration = 300, useNativeDriver = true } = config;

  const fadeValue = new Animated.Value(1);
  const slideValue = new Animated.Value(0);
  const scaleValue = new Animated.Value(1);

  const animation = Animated.parallel([
    Animated.timing(fadeValue, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(slideValue, {
      toValue: direction === 'right' ? 50 : -50,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(scaleValue, {
      toValue: 0.95,
      duration,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    opacity: fadeValue,
    transform: [
      { translateX: slideValue },
      { scale: scaleValue },
    ],
  };

  return { animation, style };
};

/**
 * Combined question transition (out then in)
 */
export const questionTransition = (
  direction: 'left' | 'right' = 'right',
  onOutComplete?: () => void,
  config: ScreenTransitionConfig = {}
): Animated.CompositeAnimation => {
  const { outAnimation, outStyle } = questionSlideOut(direction, config);
  const { inAnimation, inStyle } = questionSlideIn(direction, config);

  return Animated.sequence([
    outAnimation,
    Animated.timing(new Animated.Value(0), {
      toValue: 0,
      duration: 50,
      useNativeDriver: true,
    }),
    inAnimation,
  ]);
};

// ============================================================================
// STATE CHANGE ANIMATIONS
// ============================================================================

/**
 * Loading to content transition
 */
export const loadingToContentTransition = (
  config: ScreenTransitionConfig = {}
): { loadingAnimation: Animated.CompositeAnimation; contentAnimation: Animated.CompositeAnimation } => {
  const { duration = 400, useNativeDriver = true } = config;

  const loadingFade = new Animated.Value(1);
  const loadingScale = new Animated.Value(1);
  const contentFade = new Animated.Value(0);
  const contentSlide = new Animated.Value(20);

  const loadingAnimation = Animated.parallel([
    Animated.timing(loadingFade, {
      toValue: 0,
      duration: duration / 2,
      useNativeDriver: true,
    }),
    Animated.timing(loadingScale, {
      toValue: 0.8,
      duration: duration / 2,
      useNativeDriver: true,
    }),
  ]);

  const contentAnimation = Animated.parallel([
    Animated.timing(contentFade, {
      toValue: 1,
      duration: duration,
      delay: duration / 2,
      useNativeDriver: true,
    }),
    Animated.timing(contentSlide, {
      toValue: 0,
      duration: duration,
      delay: duration / 2,
      useNativeDriver: true,
    }),
  ]);

  return { loadingAnimation, contentAnimation };
};

/**
 * Quiz completion transition
 */
export const quizCompletionTransition = (
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle } => {
  const { duration = 600, useNativeDriver = true } = config;

  const fadeValue = new Animated.Value(0);
  const scaleValue = new Animated.Value(0.5);
  const rotateValue = new Animated.Value(0);

  const animation = Animated.parallel([
    Animated.timing(fadeValue, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.spring(scaleValue, {
      toValue: 1,
      friction: 6,
      tension: 40,
      useNativeDriver: true,
    }),
    Animated.timing(rotateValue, {
      toValue: 1,
      duration: duration * 1.5,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    opacity: fadeValue,
    transform: [
      { scale: scaleValue },
      {
        rotate: rotateValue.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '360deg'],
        }),
      },
    ],
  };

  return { animation, style };
};

// ============================================================================
// MODAL TRANSITION ANIMATIONS
// ============================================================================

/**
 * Modal slide up transition
 */
export const modalSlideUp = (
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle; backdropStyle: ViewStyle } => {
  const { duration = 300, useNativeDriver = true } = config;

  const modalSlide = new Animated.Value(300);
  const modalFade = new Animated.Value(0);
  const backdropFade = new Animated.Value(0);

  const animation = Animated.parallel([
    Animated.timing(modalSlide, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(modalFade, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(backdropFade, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    transform: [{ translateY: modalSlide }],
    opacity: modalFade,
  };

  const backdropStyle: ViewStyle = {
    opacity: backdropFade,
  };

  return { animation, style, backdropStyle };
};

/**
 * Modal slide down (dismiss) transition
 */
export const modalSlideDown = (
  config: ScreenTransitionConfig = {}
): { animation: Animated.CompositeAnimation; style: ViewStyle; backdropStyle: ViewStyle } => {
  const { duration = 250, useNativeDriver = true } = config;

  const modalSlide = new Animated.Value(0);
  const modalFade = new Animated.Value(1);
  const backdropFade = new Animated.Value(1);

  const animation = Animated.parallel([
    Animated.timing(modalSlide, {
      toValue: 300,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(modalFade, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(backdropFade, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
  ]);

  const style: ViewStyle = {
    transform: [{ translateY: modalSlide }],
    opacity: modalFade,
  };

  const backdropStyle: ViewStyle = {
    opacity: backdropFade,
  };

  return { animation, style, backdropStyle };
};

// ============================================================================
// NAVIGATION TRANSITION ANIMATIONS
// ============================================================================

/**
 * Push screen transition
 */
export const pushScreenTransition = (
  config: ScreenTransitionConfig = {}
): { newScreenAnimation: Animated.CompositeAnimation; oldScreenAnimation: Animated.CompositeAnimation } => {
  const { duration = 350, useNativeDriver = true } = config;

  const newScreenSlide = new Animated.Value(1);
  const oldScreenSlide = new Animated.Value(0);
  const oldScreenScale = new Animated.Value(1);

  const newScreenAnimation = Animated.timing(newScreenSlide, {
    toValue: 0,
    duration,
    useNativeDriver: true,
  });

  const oldScreenAnimation = Animated.parallel([
    Animated.timing(oldScreenSlide, {
      toValue: -0.3,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(oldScreenScale, {
      toValue: 0.95,
      duration,
      useNativeDriver: true,
    }),
  ]);

  return { newScreenAnimation, oldScreenAnimation };
};

/**
 * Pop screen transition
 */
export const popScreenTransition = (
  config: ScreenTransitionConfig = {}
): { currentScreenAnimation: Animated.CompositeAnimation; previousScreenAnimation: Animated.CompositeAnimation } => {
  const { duration = 350, useNativeDriver = true } = config;

  const currentScreenSlide = new Animated.Value(0);
  const currentScreenFade = new Animated.Value(1);
  const previousScreenSlide = new Animated.Value(-0.3);
  const previousScreenScale = new Animated.Value(0.95);

  const currentScreenAnimation = Animated.parallel([
    Animated.timing(currentScreenSlide, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(currentScreenFade, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
  ]);

  const previousScreenAnimation = Animated.parallel([
    Animated.timing(previousScreenSlide, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
    Animated.timing(previousScreenScale, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    }),
  ]);

  return { currentScreenAnimation, previousScreenAnimation };
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Create transition hook
 */
export const createTransition = (
  type: 'fadeIn' | 'fadeOut' | 'slideAndFade' | 'scaleAndFade' | 'questionSlideIn' | 'questionSlideOut',
  config?: ScreenTransitionConfig
) => {
  const transitions = {
    fadeIn: () => ({ animation: fadeInTransition(config), style: {} }),
    fadeOut: () => ({ animation: fadeOutTransition(config), style: {} }),
    slideAndFade: () => slideAndFadeTransition('right', config),
    scaleAndFade: () => scaleAndFadeTransition(config),
    questionSlideIn: () => questionSlideIn('left', config),
    questionSlideOut: () => questionSlideOut('right', config),
  };

  return transitions[type]();
};

/**
 * Sequential transition helper
 */
export const sequentialTransitions = (
  ...transitions: Array<{ animation: Animated.CompositeAnimation; onComplete?: () => void }>
): Animated.CompositeAnimation => {
  return Animated.sequence(
    transitions.map(({ animation, onComplete }) =>
      Animated.timing(new Animated.Value(0), {
        toValue: 0,
        duration: 0,
        useNativeDriver: true,
      }).start(onComplete)
    )
  );
};

/**
 * Parallel transition helper
 */
export const parallelTransitions = (
  ...transitions: Array<{ animation: Animated.CompositeAnimation; onComplete?: () => void }>
): Animated.CompositeAnimation => {
  return Animated.parallel(
    transitions.map(({ animation }) => animation)
  );
};