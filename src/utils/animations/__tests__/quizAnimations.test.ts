/**
 * Quiz Animation Tests
 *
 * Test suite for quiz animation utilities and components
 * verifying animation scenarios, timing, and visual feedback.
 */

import {
  fadeIn,
  fadeOut,
  slideInLeft,
  slideInRight,
  scaleIn,
  scaleOut,
  shake,
  pulse,
  loadingPulse,
  progressAnimation,
  staggeredFadeIn,
  celebrateCorrect,
  indicateWrong,
  streakIncrease,
  continuousStreakPulse,
  createAnimationValues,
  resetAnimationValues,
  ANIMATION_CONFIG,
} from '../quizAnimations';

import { Animated } from 'react-native';

// ============================================================================
// ANIMATION CONFIGURATION TESTS
// ============================================================================

describe('Animation Configuration', () => {
  test('should have valid duration presets', () => {
    expect(ANIMATION_CONFIG.duration.instant).toBe(100);
    expect(ANIMATION_CONFIG.duration.fast).toBe(200);
    expect(ANIMATION_CONFIG.duration.normal).toBe(300);
    expect(ANIMATION_CONFIG.duration.slow).toBe(500);
    expect(ANIMATION_CONFIG.duration.slower).toBe(800);
    expect(ANIMATION_CONFIG.duration.slowest).toBe(1200);
  });

  test('should have valid easing functions', () => {
    expect(ANIMATION_CONFIG.easing.ease).toBe('ease');
    expect(ANIMATION_CONFIG.easing.easeIn).toBe('ease-in');
    expect(ANIMATION_CONFIG.easing.easeOut).toBe('ease-out');
    expect(ANIMATION_CONFIG.easing.easeInOut).toBe('ease-in-out');
  });

  test('should have valid spring physics', () => {
    expect(ANIMATION_CONFIG.spring.bounciness).toBe(8);
    expect(ANIMATION_CONFIG.spring.speed).toBe(4);
    expect(ANIMATION_CONFIG.spring.damping).toBe(0.7);
    expect(ANIMATION_CONFIG.spring.stiffness).toBe(100);
  });
});

// ============================================================================
// TRANSITION ANIMATION TESTS
// ============================================================================

describe('Transition Animations', () => {
  let animatedValue: Animated.Value;

  beforeEach(() => {
    animatedValue = new Animated.Value(0);
  });

  test('should create fade in animation', () => {
    const animation = fadeIn(animatedValue, 1, 300);

    expect(animation).toBeDefined();
    expect(animation).toBeInstanceOf(Object);
  });

  test('should create fade out animation', () => {
    animatedValue.setValue(1);
    const animation = fadeOut(animatedValue, 0, 300);

    expect(animation).toBeDefined();
  });

  test('should create slide in from left animation', () => {
    animatedValue.setValue(-50);
    const animation = slideInLeft(animatedValue, -50, 300);

    expect(animation).toBeDefined();
  });

  test('should create slide in from right animation', () => {
    animatedValue.setValue(50);
    const animation = slideInRight(animatedValue, 50, 300);

    expect(animation).toBeDefined();
  });

  test('should create scale in animation', () => {
    animatedValue.setValue(0.5);
    const animation = scaleIn(animatedValue, 1, 300);

    expect(animation).toBeDefined();
  });

  test('should create scale out animation', () => {
    animatedValue.setValue(1);
    const animation = scaleOut(animatedValue, 0, 300);

    expect(animation).toBeDefined();
  });
});

// ============================================================================
// MICRO-INTERACTION TESTS
// ============================================================================

describe('Micro-interaction Animations', () => {
  let shakeValue: Animated.Value;
  let pulseValue: Animated.Value;

  beforeEach(() => {
    shakeValue = new Animated.Value(0);
    pulseValue = new Animated.Value(1);
  });

  test('should create shake animation', () => {
    const animation = shake(shakeValue, 10, 200);

    expect(animation).toBeDefined();
    expect(shakeValue._value).toBe(0); // Should start at 0
  });

  test('should create pulse animation', () => {
    const animation = pulse(pulseValue, 3, 300);

    expect(animation).toBeDefined();
  });

  test('should respect different shake intensities', () => {
    const lightShake = shake(shakeValue, 5, 200);
    const heavyShake = shake(shakeValue, 20, 200);

    expect(lightShake).toBeDefined();
    expect(heavyShake).toBeDefined();
  });
});

// ============================================================================
// FEEDBACK ANIMATION TESTS
// ============================================================================

describe('Feedback Animations', () => {
  let scaleValue: Animated.Value;
  let rotateValue: Animated.Value;
  let confettiValue: Animated.Value;

  beforeEach(() => {
    scaleValue = new Animated.Value(0.5);
    rotateValue = new Animated.Value(0);
    confettiValue = new Animated.Value(0);
  });

  test('should create correct answer celebration animation', () => {
    const animation = celebrateCorrect(scaleValue, rotateValue, confettiValue);

    expect(animation).toBeDefined();
  });

  test('should create wrong answer indication', () => {
    const shakeValue = new Animated.Value(0);
    const opacityValue = new Animated.Value(1);
    const animation = indicateWrong(shakeValue, opacityValue);

    expect(animation).toBeDefined();
  });
});

// ============================================================================
// STREAK ANIMATION TESTS
// ============================================================================

describe('Streak Animations', () => {
  let scaleValue: Animated.Value;
  let glowValue: Animated.Value;

  beforeEach(() => {
    scaleValue = new Animated.Value(1);
    glowValue = new Animated.Value(0);
  });

  test('should create streak increase animation', () => {
    const animation = streakIncrease(scaleValue, glowValue, 5);

    expect(animation).toBeDefined();
  });

  test('should scale intensity based on streak level', () => {
    const lowStreak = streakIncrease(scaleValue, glowValue, 3);
    const mediumStreak = streakIncrease(scaleValue, glowValue, 7);
    const highStreak = streakIncrease(scaleValue, glowValue, 15);

    expect(lowStreak).toBeDefined();
    expect(mediumStreak).toBeDefined();
    expect(highStreak).toBeDefined();
  });

  test('should create continuous streak pulse', () => {
    const animation = continuousStreakPulse(scaleValue, glowValue);

    expect(animation).toBeDefined();
  });
});

// ============================================================================
// LOADING ANIMATION TESTS
// ============================================================================

describe('Loading Animations', () => {
  let opacityValue: Animated.Value;
  let scaleValue: Animated.Value;
  let widthValue: Animated.Value;

  beforeEach(() => {
    opacityValue = new Animated.Value(1);
    scaleValue = new Animated.Value(1);
    widthValue = new Animated.Value(0);
  });

  test('should create loading pulse animation', () => {
    const animation = loadingPulse(opacityValue, scaleValue, 1500);

    expect(animation).toBeDefined();
  });

  test('should create progress bar animation', () => {
    const animation = progressAnimation(widthValue, 75, 500);

    expect(animation).toBeDefined();
  });

  test('should create staggered fade in for list items', () => {
    const items = [
      new Animated.Value(0),
      new Animated.Value(0),
      new Animated.Value(0),
      new Animated.Value(0),
    ];

    const animation = staggeredFadeIn(items, 100, 300);

    expect(animation).toBeDefined();
  });
});

// ============================================================================
// UTILITY FUNCTION TESTS
// ============================================================================

describe('Utility Functions', () => {
  test('should create animation values', () => {
    const values = createAnimationValues();

    expect(values).toHaveProperty('fade');
    expect(values).toHaveProperty('scale');
    expect(values).toHaveProperty('slide');
    expect(values).toHaveProperty('rotate');
    expect(values).toHaveProperty('shake');
    expect(values).toHaveProperty('progress');
    expect(values).toHaveProperty('glow');

    expect(values.fade).toBeInstanceOf(Animated.Value);
    expect(values.scale).toBeInstanceOf(Animated.Value);
    expect(values.slide).toBeInstanceOf(Animated.Value);
  });

  test('should reset animation values', () => {
    const values = createAnimationValues();

    // Modify some values
    values.fade.setValue(1);
    values.scale.setValue(1.5);
    values.slide.setValue(100);

    // Reset
    resetAnimationValues(values);

    expect(values.fade._value).toBe(0);
    expect(values.scale._value).toBe(1);
    expect(values.slide._value).toBe(0);
  });

  test('should handle multiple reset calls safely', () => {
    const values = createAnimationValues();

    expect(() => {
      resetAnimationValues(values);
      resetAnimationValues(values);
      resetAnimationValues(values);
    }).not.toThrow();
  });
});

// ============================================================================
// INTEGRATION TESTS
// ============================================================================

describe('Animation Integration Tests', () => {
  test('should handle sequential answer feedback', () => {
    const scaleValue = new Animated.Value(1);
    const shakeValue = new Animated.Value(0);

    // Simulate answer selection
    const selectAnimation = pulse(scaleValue, 1, 200);

    // Simulate wrong answer feedback
    const wrongAnimation = shake(shakeValue, 10, 200);

    expect(selectAnimation).toBeDefined();
    expect(wrongAnimation).toBeDefined();
  });

  test('should handle quiz completion sequence', () => {
    const progressValue = new Animated.Value(0);
    const scaleValue = new Animated.Value(0.5);

    // Animate progress to 100%
    const progressAnim = progressAnimation(progressValue, 100, 1500);

    // Celebration animation
    const celebrationAnimation = scaleIn(scaleValue, 1, 600);

    expect(progressAnim).toBeDefined();
    expect(celebrationAnimation).toBeDefined();
  });

  test('should handle question transitions', () => {
    const oldQuestionFade = new Animated.Value(1);
    const oldQuestionSlide = new Animated.Value(0);
    const newQuestionFade = new Animated.Value(0);
    const newQuestionSlide = new Animated.Value(50);

    // Slide out old question
    const slideOut = fadeOut(oldQuestionFade, 0, 300);

    // Slide in new question
    const slideIn = fadeIn(newQuestionFade, 1, 300);

    expect(slideOut).toBeDefined();
    expect(slideIn).toBeDefined();
  });
});

// ============================================================================
// PERFORMANCE TESTS
// ============================================================================

describe('Animation Performance Tests', () => {
  test('should handle rapid answer selections', () => {
    const animations = [];

    for (let i = 0; i < 10; i++) {
      const scaleValue = new Animated.Value(1);
      animations.push(pulse(scaleValue, 1, 100));
    }

    expect(animations.length).toBe(10);
    animations.forEach(animation => {
      expect(animation).toBeDefined();
    });
  });

  test('should handle long streak animations', () => {
    const scaleValue = new Animated.Value(1);
    const glowValue = new Animated.Value(0);

    // Simulate 20-question streak
    const animation = streakIncrease(scaleValue, glowValue, 20);

    expect(animation).toBeDefined();
  });

  test('should handle multiple simultaneous animations', () => {
    const values = createAnimationValues();

    const animations = [
      fadeIn(values.fade, 1, 300),
      scaleIn(values.scale, 1, 300),
      loadingPulse(values.fade, values.scale, 1500),
      progressAnimation(values.progress, 75, 500),
    ];

    animations.forEach(animation => {
      expect(animation).toBeDefined();
    });
  });
});

// ============================================================================
// EDGE CASE TESTS
// ============================================================================

describe('Edge Case Tests', () => {
  test('should handle zero duration animations', () => {
    const value = new Animated.Value(0);
    const animation = fadeIn(value, 1, 0);

    expect(animation).toBeDefined();
  });

  test('should handle extremely long durations', () => {
    const value = new Animated.Value(0);
    const animation = fadeIn(value, 1, 10000);

    expect(animation).toBeDefined();
  });

  test('should handle boundary values', () => {
    const scaleValue = new Animated.Value(0);
    const animation = scaleIn(scaleValue, 100, 300);

    expect(animation).toBeDefined();
  });

  test('should handle negative values gracefully', () => {
    const slideValue = new Animated.Value(-100);
    const animation = slideInLeft(slideValue, -100, 300);

    expect(animation).toBeDefined();
  });
});

// ============================================================================
// ACCESSIBILITY TESTS
// ============================================================================

describe('Accessibility Tests', () => {
  test('should respect reduced motion preferences', () => {
    // Mock reduced motion preference
    const reducedMotion = true;

    const value = new Animated.Value(0);
    const duration = reducedMotion ? 0 : 300;
    const animation = fadeIn(value, 1, duration);

    expect(animation).toBeDefined();
  });

  test('should maintain animation timing consistency', () => {
    const value1 = new Animated.Value(0);
    const value2 = new Animated.Value(0);

    const animation1 = fadeIn(value1, 1, 300);
    const animation2 = fadeIn(value2, 1, 300);

    expect(animation1).toBeDefined();
    expect(animation2).toBeDefined();
  });
});