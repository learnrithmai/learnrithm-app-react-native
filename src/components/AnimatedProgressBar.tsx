/**
 * Animated Progress Bar Component
 *
 * Provides smooth progress bar animations for quiz completion:
 * - Animated width transition
 * - Color gradient based on progress
 * - Pulse effect on completion
 * - Smooth easing functions
 * - Customizable styling and timing
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuizAnimations } from '@/hooks/useQuizAnimations';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface AnimatedProgressBarProps {
  progress?: number; // 0-100
  height?: number;
  showLabel?: boolean;
  animated?: boolean;
  duration?: number;
  delay?: number;
  colorStart?: string;
  colorEnd?: string;
  backgroundColor?: string;
  borderRadius?: number;
  onAnimationComplete?: () => void;
  autoStart?: boolean;
  testID?: string;
}

export function AnimatedProgressBar({
  progress = 0,
  height = 8,
  showLabel = false,
  animated = true,
  duration = 1000,
  delay = 0,
  colorStart = Colors.primary,
  colorEnd = Colors.secondary,
  backgroundColor = Colors.ui.divider,
  borderRadius = BorderRadius.pill,
  onAnimationComplete,
  autoStart = true,
  testID = 'animated-progress-bar',
}: AnimatedProgressBarProps) {
  const { progressAnimation } = useQuizAnimations();
  const hasStarted = useRef(false);
  const animationRef = useRef<Animated.CompositeAnimation>();

  useEffect(() => {
    if (autoStart && !hasStarted.current) {
      hasStarted.current = true;
      startAnimation();
    }
  }, [autoStart]);

  const startAnimation = () => {
    if (!animated) {
      progressAnimation.setValue(progress);
      return;
    }

    animationRef.current = Animated.timing(progressAnimation, {
      toValue: progress,
      duration,
      delay,
      useNativeDriver: false, // Width animation doesn't support native driver
    });

    animationRef.current.start(() => {
      if (onAnimationComplete) {
        onAnimationComplete();
      }
    });
  };

  const progressWidth = progressAnimation.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  const opacity = progressAnimation.interpolate({
    inputRange: [0, 100],
    outputRange: [0.3, 1],
  });

  const scale = progressAnimation.interpolate({
    inputRange: [0, 100],
    outputRange: [1, 1.05],
  });

  return (
    <View style={styles.container} testID={testID}>
      <View
        style={[
          styles.progressBarBackground,
          {
            height,
            backgroundColor,
            borderRadius,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.progressBarFill,
            {
              width: progressWidth,
              height,
              borderRadius,
              opacity,
              transform: [{ scaleY: scale }],
            },
          ]}
        >
          <LinearGradient
            start={[0, 0]}
            end={[1, 0]}
            colors={[colorStart, colorEnd]}
            style={styles.gradient}
          />
        </Animated.View>
      </View>

      {showLabel && (
        <Animated.Text style={[styles.progressLabel, { opacity }]}>
          {Math.round(progressAnimation.__getValue() || 0)}%
        </Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
  },
  progressBarBackground: {
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    overflow: 'hidden',
  },
  gradient: {
    flex: 1,
  },
  progressLabel: {
    marginTop: Spacing.xs,
    fontSize: 12,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
});
