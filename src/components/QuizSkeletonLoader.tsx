/**
 * Quiz Skeleton Loader Component
 *
 * Main skeleton loader wrapper for quiz loading screens.
 * Provides a complete loading experience with fade-in animations
 * and smooth transitions.
 *
 * Features:
 * - Full-screen loading layout
 * - Fade-in animation on mount
 * - Configurable loading message
 * - Progress indicator
 * - All quiz elements skeleton
 * - Smooth transitions
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, ViewStyle, Text } from 'react-native';
import { QuizProgressSkeleton } from './QuizProgressSkeleton';
import { QuizQuestionSkeleton } from './QuizQuestionSkeleton';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface QuizSkeletonLoaderProps {
  message?: string;
  showProgress?: boolean;
  style?: ViewStyle;
  animationDuration?: number;
}

export const QuizSkeletonLoader: React.FC<QuizSkeletonLoaderProps> = ({
  message = 'Loading quiz...',
  showProgress = true,
  style,
  animationDuration = 300,
}) => {
  const [opacity] = useState(new Animated.Value(0));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Fade-in animation
    Animated.timing(opacity, {
      toValue: 1,
      duration: animationDuration,
      useNativeDriver: true,
    }).start();

    return () => {
      opacity.setValue(0);
    };
  }, [opacity, animationDuration]);

  return (
    <Animated.View
      testID="quiz-skeleton-loader"
      style={[
        styles.container,
        {
          opacity,
        },
        style,
      ]}
      accessible={true}
      accessibilityLabel="Quiz loading screen"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: isLoading }}
    >
      {/* Loading Message */}
      <View style={styles.messageContainer}>
        <Text style={styles.messageText}>{message}</Text>
      </View>

      {/* Progress Skeleton */}
      {showProgress && <QuizProgressSkeleton />}

      {/* Question Skeleton */}
      <View style={styles.questionWrapper}>
        <QuizQuestionSkeleton />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  messageText: {
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
  questionWrapper: {
    flex: 1,
  },
});
