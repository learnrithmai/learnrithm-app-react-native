/**
 * Quiz Animations Hook
 *
 * Provides animation utilities for quiz completion:
 * - Success animations with timing controls
 * - Score celebration animations
 * - Progress bar animations
 * - Confetti trigger controls
 * - Stagger animations for multiple elements
 *
 * Uses React Native Animated API with native driver for performance
 */

import { useRef, useEffect, useCallback } from 'react';
import { Animated } from 'react-native';

export interface QuizAnimationConfig {
  duration?: number;
  delay?: number;
  useNativeDriver?: boolean;
}

export interface ScoreAnimationConfig {
  fromValue?: number;
  toValue?: number;
  duration?: number;
  delay?: number;
}

export interface ProgressAnimationConfig {
  fromValue?: number;
  toValue?: number;
  duration?: number;
  delay?: number;
}

export interface StaggerAnimationConfig {
  staggerDelay?: number;
  itemAnimations: Animated.CompositeAnimation[];
}

export interface QuizAnimationControllers {
  successAnimation: Animated.Value;
  scoreAnimation: Animated.Value;
  progressAnimation: Animated.Value;
  scaleAnimation: Animated.Value;
  rotationAnimation: Animated.Value;
  opacityAnimation: Animated.Value;
}

export interface QuizAnimationMethods {
  triggerSuccessAnimation: (config?: QuizAnimationConfig) => Animated.CompositeAnimation;
  triggerScoreAnimation: (config?: ScoreAnimationConfig) => Animated.CompositeAnimation;
  triggerProgressAnimation: (config?: ProgressAnimationConfig) => Animated.CompositeAnimation;
  triggerScaleAnimation: (config?: QuizAnimationConfig) => Animated.CompositeAnimation;
  triggerRotationAnimation: (config?: QuizAnimationConfig) => Animated.CompositeAnimation;
  triggerFadeInAnimation: (config?: QuizAnimationConfig) => Animated.CompositeAnimation;
  triggerStaggerAnimation: (config?: StaggerAnimationConfig) => void;
  triggerCelebrationAnimation: () => Animated.CompositeAnimation;
  resetAnimations: () => void;
  animateValue: (
    value: Animated.Value,
    toValue: number,
    duration?: number,
    delay?: number
  ) => Animated.CompositeAnimation;
}

export function useQuizAnimations(): QuizAnimationControllers & QuizAnimationMethods {
  // Animation values
  const successAnimation = useRef(new Animated.Value(0)).current;
  const scoreAnimation = useRef(new Animated.Value(0)).current;
  const progressAnimation = useRef(new Animated.Value(0)).current;
  const scaleAnimation = useRef(new Animated.Value(0)).current;
  const rotationAnimation = useRef(new Animated.Value(0)).current;
  const opacityAnimation = useRef(new Animated.Value(0)).current;

  /**
   * Generic animation helper
   */
  const animateValue = useCallback((
    value: Animated.Value,
    toValue: number,
    duration = 300,
    delay = 0
  ): Animated.CompositeAnimation => {
    return Animated.timing(value, {
      toValue,
      duration,
      delay,
      useNativeDriver: true,
    });
  }, []);

  /**
   * Trigger success animation with scale and fade
   */
  const triggerSuccessAnimation = useCallback((
    config: QuizAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      duration = 800,
      delay = 0,
      useNativeDriver = true,
    } = config;

    // Reset first
    successAnimation.setValue(0);
    scaleAnimation.setValue(0.5);
    opacityAnimation.setValue(0);

    return Animated.sequence([
      Animated.timing(scaleAnimation, {
        toValue: 1,
        duration: duration * 0.6,
        delay,
        useNativeDriver,
      }),
      Animated.timing(opacityAnimation, {
        toValue: 1,
        duration: duration * 0.4,
        useNativeDriver,
      }),
    ]);
  }, [successAnimation, scaleAnimation, opacityAnimation]);

  /**
   * Trigger score counting animation
   */
  const triggerScoreAnimation = useCallback((
    config: ScoreAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      fromValue = 0,
      toValue = 100,
      duration = 1500,
      delay = 0,
    } = config;

    scoreAnimation.setValue(fromValue);

    return Animated.timing(scoreAnimation, {
      toValue,
      duration,
      delay,
      useNativeDriver: false, // Score animation needs exact values
    });
  }, [scoreAnimation]);

  /**
   * Trigger progress bar animation
   */
  const triggerProgressAnimation = useCallback((
    config: ProgressAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      fromValue = 0,
      toValue = 100,
      duration = 1000,
      delay = 0,
    } = config;

    progressAnimation.setValue(fromValue);

    return Animated.timing(progressAnimation, {
      toValue,
      duration,
      delay,
      useNativeDriver: false, // Progress animation needs width changes
    });
  }, [progressAnimation]);

  /**
   * Trigger scale animation for elements
   */
  const triggerScaleAnimation = useCallback((
    config: QuizAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      duration = 400,
      delay = 0,
      useNativeDriver = true,
    } = config;

    scaleAnimation.setValue(0.8);

    return Animated.spring(scaleAnimation, {
      toValue: 1,
      friction: 4,
      tension: 40,
      delay,
      useNativeDriver,
    });
  }, [scaleAnimation]);

  /**
   * Trigger rotation animation for celebration elements
   */
  const triggerRotationAnimation = useCallback((
    config: QuizAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      duration = 1000,
      delay = 0,
      useNativeDriver = true,
    } = config;

    rotationAnimation.setValue(0);

    return Animated.timing(rotationAnimation, {
      toValue: 1,
      duration,
      delay,
      useNativeDriver,
    });
  }, [rotationAnimation]);

  /**
   * Trigger fade in animation
   */
  const triggerFadeInAnimation = useCallback((
    config: QuizAnimationConfig = {}
  ): Animated.CompositeAnimation => {
    const {
      duration = 600,
      delay = 0,
      useNativeDriver = true,
    } = config;

    opacityAnimation.setValue(0);

    return Animated.timing(opacityAnimation, {
      toValue: 1,
      duration,
      delay,
      useNativeDriver,
    });
  }, [opacityAnimation]);

  /**
   * Trigger stagger animation for multiple elements
   */
  const triggerStaggerAnimation = useCallback((
    config?: StaggerAnimationConfig
  ): void => {
    const {
      staggerDelay = 100,
      itemAnimations = [],
    } = config || {};

    if (itemAnimations.length === 0) return;

    Animated.stagger(staggerDelay, itemAnimations).start();
  }, []);

  /**
   * Trigger full celebration animation sequence
   */
  const triggerCelebrationAnimation = useCallback((): Animated.CompositeAnimation => {
    // Reset all animations
    successAnimation.setValue(0);
    scaleAnimation.setValue(0.5);
    rotationAnimation.setValue(0);
    opacityAnimation.setValue(0);

    return Animated.sequence([
      // Phase 1: Scale up
      Animated.spring(scaleAnimation, {
        toValue: 1,
        friction: 3,
        tension: 50,
        useNativeDriver: true,
      }),
      // Phase 2: Rotate celebration
      Animated.timing(rotationAnimation, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      // Phase 3: Fade in success
      Animated.timing(opacityAnimation, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      // Phase 4: Set success animation complete
      Animated.timing(successAnimation, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]);
  }, [successAnimation, scaleAnimation, rotationAnimation, opacityAnimation]);

  /**
   * Reset all animations to initial state
   */
  const resetAnimations = useCallback(() => {
    successAnimation.setValue(0);
    scoreAnimation.setValue(0);
    progressAnimation.setValue(0);
    scaleAnimation.setValue(0);
    rotationAnimation.setValue(0);
    opacityAnimation.setValue(0);
  }, [successAnimation, scoreAnimation, progressAnimation, scaleAnimation, rotationAnimation, opacityAnimation]);

  return {
    // Animation controllers
    successAnimation,
    scoreAnimation,
    progressAnimation,
    scaleAnimation,
    rotationAnimation,
    opacityAnimation,

    // Animation methods
    triggerSuccessAnimation,
    triggerScoreAnimation,
    triggerProgressAnimation,
    triggerScaleAnimation,
    triggerRotationAnimation,
    triggerFadeInAnimation,
    triggerStaggerAnimation,
    triggerCelebrationAnimation,
    resetAnimations,
    animateValue,
  };
}
