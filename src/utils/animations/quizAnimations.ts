/**
 * Quiz Animation Utilities
 *
 * Comprehensive animation library for quiz components including:
 * - Transition animations
 * - Micro-interactions
 * - Loading animations
 * - Feedback animations
 * - Streak animations
 * - Progress animations
 */

import { Animated } from 'react-native';

// ============================================================================
// ANIMATION CONFIGURATION
// ============================================================================

export const ANIMATION_CONFIG = {
  // Duration presets
  duration: {
    instant: 100,
    fast: 200,
    normal: 300,
    slow: 500,
    slower: 800,
    slowest: 1200,
  },

  // Easing functions
  easing: {
    ease: 'ease' as const,
    easeIn: 'ease-in' as const,
    easeOut: 'ease-out' as const,
    easeInOut: 'ease-in-out' as const,
    spring: 'spring' as const,
    bounce: 'bounce' as const,
  },

  // Spring physics
  spring: {
    bounciness: 8,
    speed: 4,
    damping: 0.7,
    stiffness: 100,
    mass: 1,
  },
};

// ============================================================================
// TRANSITION ANIMATIONS
// ============================================================================

/**
 * Fade in animation
 */
export const fadeIn = (
  value: Animated.Value,
  toValue: number = 1,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Fade out animation
 */
export const fadeOut = (
  value: Animated.Value,
  toValue: number = 0,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Slide in from left
 */
export const slideInLeft = (
  value: Animated.Value,
  distance: number = -50,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue: 0,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Slide in from right
 */
export const slideInRight = (
  value: Animated.Value,
  distance: number = 50,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue: 0,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Slide in from top
 */
export const slideInTop = (
  value: Animated.Value,
  distance: number = -50,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue: 0,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Slide in from bottom
 */
export const slideInBottom = (
  value: Animated.Value,
  distance: number = 50,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue: 0,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Scale in animation
 */
export const scaleIn = (
  value: Animated.Value,
  toValue: number = 1,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.spring(value, {
    toValue,
    ...ANIMATION_CONFIG.spring,
    useNativeDriver: true,
  });
};

/**
 * Scale out animation
 */
export const scaleOut = (
  value: Animated.Value,
  toValue: number = 0,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(value, {
    toValue,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Combined fade and scale animation
 */
export const fadeInScale = (
  fadeValue: Animated.Value,
  scaleValue: Animated.Value,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.parallel([
    fadeIn(fadeValue, 1, duration),
    scaleIn(scaleValue, 1, duration),
  ]);
};

/**
 * Combined fade and slide animation
 */
export const fadeInSlide = (
  fadeValue: Animated.Value,
  slideValue: Animated.Value,
  direction: 'left' | 'right' | 'top' | 'bottom' = 'left',
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  const distance = direction === 'left' || direction === 'top' ? -50 : 50;
  slideValue.setValue(distance);

  return Animated.parallel([
    fadeIn(fadeValue, 1, duration),
    Animated.timing(slideValue, {
      toValue: 0,
      duration,
      useNativeDriver: true,
    }),
  ]);
};

// ============================================================================
// MICRO-INTERACTIONS
// ============================================================================

/**
 * Button press animation
 */
export const buttonPress = (
  scaleValue: Animated.Value,
  onPress: () => void,
  duration: number = ANIMATION_CONFIG.duration.fast
) => {
  Animated.sequence([
    Animated.timing(scaleValue, {
      toValue: 0.95,
      duration: duration / 2,
      useNativeDriver: true,
    }),
    Animated.timing(scaleValue, {
      toValue: 1,
      duration: duration / 2,
      useNativeDriver: true,
    }),
  ]).start();

  onPress();
};

/**
 * Button press animation with haptic feedback
 */
export const buttonPressWithHaptic = (
  scaleValue: Animated.Value,
  onPress: () => void,
  hapticStyle: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' = 'light',
  duration: number = ANIMATION_CONFIG.duration.fast
) => {
  // Trigger haptic feedback
  import('expo-haptics').then(({ Haptics }) => {
    const hapticMap = {
      light: Haptics.ImpactFeedbackStyle.Light,
      medium: Haptics.ImpactFeedbackStyle.Medium,
      heavy: Haptics.ImpactFeedbackStyle.Heavy,
      success: Haptics.NotificationFeedbackType.Success,
      warning: Haptics.NotificationFeedbackType.Warning,
      error: Haptics.NotificationFeedbackType.Error,
    };

    if (hapticStyle === 'success' || hapticStyle === 'warning' || hapticStyle === 'error') {
      Haptics.notificationAsync(hapticMap[hapticStyle]);
    } else {
      Haptics.impactAsync(hapticMap[hapticStyle]);
    }
  });

  buttonPress(scaleValue, onPress, duration);
};

/**
 * Shake animation for wrong answers
 */
export const shake = (
  shakeValue: Animated.Value,
  intensity: number = 10,
  duration: number = ANIMATION_CONFIG.duration.fast
): Animated.CompositeAnimation => {
  shakeValue.setValue(0);

  return Animated.sequence([
    Animated.timing(shakeValue, {
      toValue: intensity,
      duration: duration / 5,
      useNativeDriver: true,
    }),
    Animated.timing(shakeValue, {
      toValue: -intensity,
      duration: duration / 5,
      useNativeDriver: true,
    }),
    Animated.timing(shakeValue, {
      toValue: intensity / 2,
      duration: duration / 5,
      useNativeDriver: true,
    }),
    Animated.timing(shakeValue, {
      toValue: -intensity / 2,
      duration: duration / 5,
      useNativeDriver: true,
    }),
    Animated.timing(shakeValue, {
      toValue: 0,
      duration: duration / 5,
      useNativeDriver: true,
    }),
  ]);
};

/**
 * Pulse animation for emphasis
 */
export const pulse = (
  scaleValue: Animated.Value,
  pulseCount: number = 3,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  const animations: Animated.CompositeAnimation[] = [];

  for (let i = 0; i < pulseCount; i++) {
    animations.push(
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 1.1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
      ])
    );
  }

  return Animated.sequence(animations);
};

/**
 * Bounce animation for rewards
 */
export const bounce = (
  value: Animated.Value,
  bounciness: number = ANIMATION_CONFIG.spring.bounciness,
  speed: number = ANIMATION_CONFIG.spring.speed
): Animated.CompositeAnimation => {
  return Animated.spring(value, {
    toValue: 1,
    bounciness,
    speed,
    useNativeDriver: true,
  });
};

/**
 * Rotate animation
 */
export const rotate = (
  rotateValue: Animated.Value,
  toValue: number,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  return Animated.timing(rotateValue, {
    toValue,
    duration,
    useNativeDriver: true,
  });
};

/**
 * Continuous rotation (for loading spinners)
 */
export const continuousRotate = (
  rotateValue: Animated.Value,
  duration: number = 2000
): Animated.CompositeAnimation => {
  return Animated.loop(
    Animated.timing(rotateValue, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    })
  );
};

// ============================================================================
// LOADING ANIMATIONS
// ============================================================================

/**
 * Pulse loading animation
 */
export const loadingPulse = (
  opacityValue: Animated.Value,
  scaleValue: Animated.Value,
  duration: number = 1500
): Animated.CompositeAnimation => {
  return Animated.loop(
    Animated.sequence([
      Animated.parallel([
        Animated.timing(opacityValue, {
          toValue: 0.5,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 0.95,
          duration: duration / 2,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(opacityValue, {
          toValue: 1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
      ]),
    ])
  );
};

/**
 * Skeleton loading shimmer
 */
export const shimmerLoading = (
  translateValue: Animated.Value,
  width: number,
  duration: number = 1500
): Animated.CompositeAnimation => {
  return Animated.loop(
    Animated.timing(translateValue, {
      toValue: width,
      duration,
      useNativeDriver: true,
    })
  );
};

/**
 * Progress bar animation
 */
export const progressAnimation = (
  widthValue: Animated.Value,
  toValue: number,
  duration: number = ANIMATION_CONFIG.duration.slow
): Animated.CompositeAnimation => {
  return Animated.timing(widthValue, {
    toValue,
    duration,
    useNativeDriver: false, // Width animation requires native driver false
  });
};

/**
 * Staggered fade in for lists
 */
export const staggeredFadeIn = (
  items: Animated.Value[],
  delay: number = 100,
  duration: number = ANIMATION_CONFIG.duration.normal
): Animated.CompositeAnimation => {
  const animations = items.map((value, index) =>
    Animated.timing(value, {
      toValue: 1,
      duration,
      delay: index * delay,
      useNativeDriver: true,
    })
  );

  return Animated.parallel(animations);
};

/**
 * Sequential slide in for lists
 */
export const sequentialSlideIn = (
  items: { slide: Animated.Value; fade: Animated.Value }[],
  delay: number = 100,
  duration: number = ANIMATION_CONFIG.duration.normal,
  direction: 'left' | 'right' | 'top' | 'bottom' = 'left'
): Animated.CompositeAnimation => {
  const animations = items.map((item, index) => {
    const distance = direction === 'left' || direction === 'top' ? -50 : 50;
    item.slide.setValue(distance);
    item.fade.setValue(0);

    return Animated.delay(index * delay).start(() => {
      Animated.parallel([
        Animated.timing(item.fade, {
          toValue: 1,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(item.slide, {
          toValue: 0,
          duration,
          useNativeDriver: true,
        }),
      ]).start();
    });
  });

  return Animated.parallel(animations);
};

// ============================================================================
// FEEDBACK ANIMATIONS
// ============================================================================

/**
 * Correct answer celebration
 */
export const celebrateCorrect = (
  scaleValue: Animated.Value,
  rotateValue: Animated.Value,
  confettiValue: Animated.Value
): Animated.CompositeAnimation => {
  scaleValue.setValue(0.5);
  rotateValue.setValue(0);
  confettiValue.setValue(0);

  return Animated.parallel([
    Animated.spring(scaleValue, {
      toValue: 1,
      ...ANIMATION_CONFIG.spring,
      useNativeDriver: true,
    }),
    Animated.timing(rotateValue, {
      toValue: 1,
      duration: ANIMATION_CONFIG.duration.normal,
      useNativeDriver: true,
    }),
    Animated.timing(confettiValue, {
      toValue: 1,
      duration: ANIMATION_CONFIG.duration.slow,
      useNativeDriver: true,
    }),
  ]);
};

/**
 * Wrong answer shake
 */
export const indicateWrong = (
  shakeValue: Animated.Value,
  opacityValue: Animated.Value
): Animated.CompositeAnimation => {
  return Animated.parallel([
    shake(shakeValue),
    Animated.sequence([
      Animated.timing(opacityValue, {
        toValue: 0.5,
        duration: ANIMATION_CONFIG.duration.fast,
        useNativeDriver: true,
      }),
      Animated.timing(opacityValue, {
        toValue: 1,
        duration: ANIMATION_CONFIG.duration.fast,
        useNativeDriver: true,
      }),
    ]),
  ]);
};

/**
 * Success feedback
 */
export const successFeedback = (
  scaleValue: Animated.Value,
  opacityValue: Animated.Value
): Animated.CompositeAnimation => {
  return Animated.parallel([
    Animated.spring(scaleValue, {
      toValue: 1.2,
      ...ANIMATION_CONFIG.spring,
      useNativeDriver: true,
    }),
    Animated.timing(opacityValue, {
      toValue: 1,
      duration: ANIMATION_CONFIG.duration.fast,
      useNativeDriver: true,
    }),
  ]);
};

/**
 * Warning feedback
 */
export const warningFeedback = (
  shakeValue: Animated.Value,
  opacityValue: Animated.Value
): Animated.CompositeAnimation => {
  return Animated.parallel([
    shake(shakeValue, 8),
    Animated.sequence([
      Animated.timing(opacityValue, {
        toValue: 0.6,
        duration: ANIMATION_CONFIG.duration.fast,
        useNativeDriver: true,
      }),
      Animated.timing(opacityValue, {
        toValue: 1,
        duration: ANIMATION_CONFIG.duration.fast,
        useNativeDriver: true,
      }),
    ]),
  ]);
};

// ============================================================================
// STREAK ANIMATIONS
// ============================================================================

/**
 * Streak increase animation
 */
export const streakIncrease = (
  scaleValue: Animated.Value,
  glowValue: Animated.Value,
  streakLevel: number
): Animated.CompositeAnimation => {
  const intensity = Math.min(streakLevel * 0.1, 1); // Cap at 1.0

  return Animated.sequence([
    // Initial pop
    Animated.parallel([
      Animated.spring(scaleValue, {
        toValue: 1.3,
        ...ANIMATION_CONFIG.spring,
        useNativeDriver: true,
      }),
      Animated.timing(glowValue, {
        toValue: intensity,
        duration: ANIMATION_CONFIG.duration.normal,
        useNativeDriver: true,
      }),
    ]),
    // Settle back
    Animated.parallel([
      Animated.spring(scaleValue, {
        toValue: 1,
        ...ANIMATION_CONFIG.spring,
        useNativeDriver: true,
      }),
      Animated.timing(glowValue, {
        toValue: 0,
        duration: ANIMATION_CONFIG.duration.slow,
        useNativeDriver: true,
      }),
    ]),
  ]);
};

/**
 * Continuous streak pulse
 */
export const continuousStreakPulse = (
  scaleValue: Animated.Value,
  glowValue: Animated.Value
): Animated.CompositeAnimation => {
  return Animated.loop(
    Animated.sequence([
      Animated.parallel([
        Animated.timing(scaleValue, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowValue, {
          toValue: 0.5,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(glowValue, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    ])
  );
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Create animated values for common use cases
 */
export const createAnimationValues = () => ({
  fade: new Animated.Value(0),
  scale: new Animated.Value(1),
  slide: new Animated.Value(0),
  rotate: new Animated.Value(0),
  shake: new Animated.Value(0),
  progress: new Animated.Value(0),
  glow: new Animated.Value(0),
});

/**
 * Reset animation values
 */
export const resetAnimationValues = (values: ReturnType<typeof createAnimationValues>) => {
  values.fade.setValue(0);
  values.scale.setValue(1);
  values.slide.setValue(0);
  values.rotate.setValue(0);
  values.shake.setValue(0);
  values.progress.setValue(0);
  values.glow.setValue(0);
};

/**
 * Cancel all running animations
 */
export const cancelAllAnimations = (values: ReturnType<typeof createAnimationValues>) => {
  Object.values(values).forEach(value => {
    if (value instanceof Animated.Value) {
      value.stopAnimation();
    }
  });
};

/**
 * Parallel animation helper
 */
export const parallelAnimations = (...animations: Animated.CompositeAnimation[]): Animated.CompositeAnimation => {
  return Animated.parallel(animations);
};

/**
 * Sequential animation helper
 */
export const sequentialAnimations = (...animations: Animated.CompositeAnimation[]): Animated.CompositeAnimation => {
  return Animated.sequence(animations);
};

/**
 * Delay helper
 */
export const delayAnimation = (ms: number): Animated.CompositeAnimation => {
  return Animated.timing(new Animated.Value(0), {
    toValue: 0,
    duration: ms,
    useNativeDriver: true,
  });
};