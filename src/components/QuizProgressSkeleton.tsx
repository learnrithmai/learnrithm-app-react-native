/**
 * Quiz Progress Skeleton Component
 *
 * Skeleton loader for quiz progress indicators including:
 * - Progress bar
 * - Question counter
 * - Timer placeholder
 *
 * Features:
 * - Shimmer animation
 * - Realistic progress indicator layout
 * - Proper spacing
 * - Matches actual progress component dimensions
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { ShimmerEffect } from './ShimmerEffect';
import { Spacing, BorderRadius } from '@/styles/theme';

interface QuizProgressSkeletonProps {
  style?: ViewStyle;
  showTimer?: boolean;
}

export const QuizProgressSkeleton: React.FC<QuizProgressSkeletonProps> = ({
  style,
  showTimer = true,
}) => {
  return (
    <View testID="quiz-progress-skeleton" style={[styles.container, style]}>
      {/* Question Counter */}
      <View style={styles.counterContainer}>
        <ShimmerEffect
          width={80}
          height={20}
          borderRadius={BorderRadius.sm}
        />
        <ShimmerEffect
          width={60}
          height={20}
          borderRadius={BorderRadius.sm}
        />
      </View>

      {/* Progress Bar */}
      <View testID="quiz-progress-skeleton-bar" style={styles.progressBarContainer}>
        <ShimmerEffect
          width="100%"
          height={8}
          borderRadius={BorderRadius.pill}
        />
      </View>

      {/* Timer */}
      {showTimer && (
        <View testID="quiz-progress-skeleton-indicator" style={styles.timerContainer}>
          <ShimmerEffect
            width={50}
            height={20}
            borderRadius={BorderRadius.sm}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  counterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressBarContainer: {
    width: '100%',
  },
  timerContainer: {
    alignItems: 'flex-end',
  },
});
