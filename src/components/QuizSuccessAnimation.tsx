/**
 * Quiz Success Animation Component
 *
 * Provides animated success feedback for quiz completion:
 * - Trophy/achievement celebration animation
 * - Scale and rotation effects
 * - Pulsing glow effects
 * - Multi-phase animation sequence
 * - Customizable colors and timing
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuizAnimations } from '@/hooks/useQuizAnimations';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';

interface QuizSuccessAnimationProps {
  score?: number;
  totalQuestions?: number;
  accuracy?: number;
  showTrophy?: boolean;
  showMessage?: boolean;
  customMessage?: string;
  onAnimationComplete?: () => void;
  autoStart?: boolean;
  testID?: string;
}

export function QuizSuccessAnimation({
  score = 0,
  totalQuestions = 0,
  accuracy = 0,
  showTrophy = true,
  showMessage = true,
  customMessage,
  onAnimationComplete,
  autoStart = true,
  testID = 'quiz-success-animation',
}: QuizSuccessAnimationProps) {
  const {
    successAnimation,
    scaleAnimation,
    rotationAnimation,
    opacityAnimation,
    triggerSuccessAnimation,
    triggerCelebrationAnimation,
  } = useQuizAnimations();

  const hasStarted = useRef(false);
  const animationRef = useRef<Animated.CompositeAnimation>();

  useEffect(() => {
    if (autoStart && !hasStarted.current) {
      hasStarted.current = true;
      startAnimation();
    }
  }, [autoStart]);

  const startAnimation = () => {
    animationRef.current = triggerCelebrationAnimation();
    animationRef.current.start(() => {
      if (onAnimationComplete) {
        onAnimationComplete();
      }
    });
  };

  const getSuccessMessage = () => {
    if (customMessage) return customMessage;
    if (accuracy >= 90) return 'Excellent!';
    if (accuracy >= 75) return 'Great Job!';
    if (accuracy >= 60) return 'Well Done!';
    return 'Good Effort!';
  };

  const trophyScale = scaleAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const trophyRotation = rotationAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const trophyOpacity = opacityAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const messageOpacity = opacityAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const glowScale = successAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1.2],
  });

  return (
    <View style={styles.container} testID={testID}>
      {/* Glow Effect */}
      <Animated.View
        style={[
          styles.glowContainer,
          {
            transform: [{ scale: glowScale }],
            opacity: trophyOpacity,
          },
        ]}
      >
        <View style={styles.glowEffect} />
      </Animated.View>

      {/* Trophy Icon */}
      {showTrophy && (
        <Animated.View
          style={[
            styles.trophyContainer,
            {
              transform: [
                { scale: trophyScale },
                { rotate: trophyRotation },
              ],
              opacity: trophyOpacity,
            },
          ]}
        >
          <Ionicons name="trophy" size={80} color={Colors.secondary} />
        </Animated.View>
      )}

      {/* Success Message */}
      {showMessage && (
        <Animated.Text
          style={[
            styles.successMessage,
            {
              opacity: messageOpacity,
              transform: [
                { scale: scaleAnimation },
              ],
            },
          ]}
        >
          {getSuccessMessage()}
        </Animated.Text>
      )}

      {/* Score Display */}
      <Animated.View
        style={[
          styles.scoreContainer,
          {
            opacity: messageOpacity,
            transform: [
              { scale: scaleAnimation },
            ],
          },
        ]}
      >
        <Text style={styles.scoreNumber}>{score}</Text>
        <Text style={styles.scoreDivider}>/</Text>
        <Text style={styles.scoreTotal}>{totalQuestions}</Text>
      </Animated.View>

      {/* Accuracy Badge */}
      <Animated.View
        style={[
          styles.accuracyBadge,
          {
            opacity: messageOpacity,
          },
        ]}
      >
        <Text style={styles.accuracyText}>{accuracy}%</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  glowContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowEffect: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: Colors.secondary + '30',
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  trophyContainer: {
    marginBottom: Spacing.lg,
  },
  successMessage: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  scoreNumber: {
    ...Typography.display,
    fontSize: 48,
    color: Colors.primary,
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
    fontSize: 36,
    color: Colors.text.secondary,
  },
  accuracyBadge: {
    backgroundColor: Colors.secondaryLight + '40',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  accuracyText: {
    ...Typography.display,
    fontSize: 24,
    color: Colors.secondary,
    fontWeight: '700',
  },
});
