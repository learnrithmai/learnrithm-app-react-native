/**
 * Quiz Score Celebration Component
 *
 * Animated score counter and celebration effects:
 * - Counting number animation
 * - Floating particles
 * - Progress ring animation
 * - Color transitions based on performance
 * - Multi-stage animation sequence
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuizAnimations } from '@/hooks/useQuizAnimations';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';
import { haptic } from '@/lib/haptics';

interface QuizScoreCelebrationProps {
  score?: number;
  totalQuestions?: number;
  showIcon?: boolean;
  showProgress?: boolean;
  onAnimationComplete?: () => void;
  autoStart?: boolean;
  testID?: string;
}

export function QuizScoreCelebration({
  score = 0,
  totalQuestions = 0,
  showIcon = true,
  showProgress = true,
  onAnimationComplete,
  autoStart = true,
  testID = 'quiz-score-celebration',
}: QuizScoreCelebrationProps) {
  const {
    scoreAnimation,
    progressAnimation,
    scaleAnimation,
    opacityAnimation,
    triggerScoreAnimation,
    triggerProgressAnimation,
  } = useQuizAnimations();

  const [displayScore, setDisplayScore] = useState(0);
  const hasStarted = useRef(false);
  const scoreAnimationRef = useRef<Animated.CompositeAnimation>();
  const progressAnimationRef = useRef<Animated.CompositeAnimation>();

  useEffect(() => {
    if (autoStart && !hasStarted.current) {
      hasStarted.current = true;
      startAnimation();
    }
  }, [autoStart]);

  const startAnimation = () => {
    // Start score counting animation
    scoreAnimationRef.current = triggerScoreAnimation({
      fromValue: 0,
      toValue: score,
      duration: 2000,
    });

    // Start progress animation
    progressAnimationRef.current = triggerProgressAnimation({
      fromValue: 0,
      toValue: totalQuestions > 0 ? (score / totalQuestions) * 100 : 0,
      duration: 1500,
    });

    // Listen for score animation updates
    const listenerId = scoreAnimation.addListener(({ value }) => {
      setDisplayScore(Math.round(value));
      haptic.tick(); // throttled inside — a few ticks as the score counts up
    });

    // Cleanup when animations complete
    const timeoutId = setTimeout(() => {
      scoreAnimation.removeListener(listenerId);
      if (onAnimationComplete) {
        onAnimationComplete();
      }
    }, 2000);

    scoreAnimationRef.current.start();
    progressAnimationRef.current.start();

    return () => {
      clearTimeout(timeoutId);
      scoreAnimation.removeListener(listenerId);
    };
  };

  const getPerformanceColor = () => {
    const percentage = totalQuestions > 0 ? (score / totalQuestions) * 100 : 0;
    if (percentage >= 90) return Colors.secondary;
    if (percentage >= 75) return Colors.primary;
    if (percentage >= 60) return Colors.warning;
    return Colors.error;
  };

  const getPerformanceIcon = () => {
    const percentage = totalQuestions > 0 ? (score / totalQuestions) * 100 : 0;
    if (percentage >= 90) return 'trophy';
    if (percentage >= 75) return 'star';
    if (percentage >= 60) return 'checkmark-circle';
    return 'trending-up';
  };

  const scale = scaleAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1],
  });

  const opacity = opacityAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const progressWidth = progressAnimation.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  const performanceColor = getPerformanceColor();
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  return (
    <View style={styles.container} testID={testID}>
      {/* Icon Animation */}
      {showIcon && (
        <Animated.View
          style={[
            styles.iconContainer,
            {
              transform: [{ scale }],
              opacity,
            },
          ]}
        >
          <Ionicons name={getPerformanceIcon()} size={60} color={performanceColor} />
        </Animated.View>
      )}

      {/* Score Display */}
      <Animated.View
        style={[
          styles.scoreContainer,
          {
            transform: [{ scale }],
            opacity,
          },
        ]}
      >
        <Text style={[styles.scoreNumber, { color: performanceColor }]}>
          {displayScore}
        </Text>
        <Text style={styles.scoreDivider}>/</Text>
        <Text style={styles.scoreTotal}>{totalQuestions}</Text>
      </Animated.View>

      {/* Percentage Badge */}
      <Animated.View
        style={[
          styles.percentageBadge,
          {
            backgroundColor: performanceColor + '20',
            borderColor: performanceColor,
            opacity,
          },
        ]}
      >
        <Text style={[styles.percentageText, { color: performanceColor }]}>
          {percentage}%
        </Text>
      </Animated.View>

      {/* Progress Bar */}
      {showProgress && (
        <Animated.View
          style={[
            styles.progressContainer,
            {
              opacity,
            },
          ]}
        >
          <View style={styles.progressBarBackground}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: progressWidth,
                  backgroundColor: performanceColor,
                },
              ]}
            />
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  iconContainer: {
    marginBottom: Spacing.md,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  scoreNumber: {
    ...Typography.display,
    fontSize: 56,
    fontWeight: '700',
  },
  scoreDivider: {
    ...Typography.body,
    fontSize: 32,
    color: Colors.text.secondary,
    marginHorizontal: Spacing.xs,
  },
  scoreTotal: {
    ...Typography.body,
    fontSize: 40,
    color: Colors.text.secondary,
  },
  percentageBadge: {
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 2,
    marginBottom: Spacing.lg,
  },
  percentageText: {
    ...Typography.display,
    fontSize: 24,
    fontWeight: '700',
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
  },
  progressBarBackground: {
    width: 200,
    height: 12,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
});
