/**
 * Quiz Answer Skeleton Component
 *
 * Skeleton loader for quiz answer options with shimmer effect.
 * Mimics the layout of actual answer buttons for seamless loading transitions.
 *
 * Features:
 * - Multiple answer option skeletons
 * - Shimmer loading animation
 * - Proper spacing and layout
 * - Matches answer button dimensions
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { ShimmerEffect } from './ShimmerEffect';
import { Spacing, BorderRadius } from '@/styles/theme';

interface QuizAnswerSkeletonProps {
  count?: number;
  style?: ViewStyle;
}

export const QuizAnswerSkeleton: React.FC<QuizAnswerSkeletonProps> = ({
  count = 4,
  style,
}) => {
  const renderAnswerSkeletons = () => {
    return Array.from({ length: count }, (_, index) => (
      <View
        key={index}
        testID="quiz-answer-skeleton-item"
        style={styles.answerItem}
      >
        <ShimmerEffect
          width={40}
          height={40}
          borderRadius={BorderRadius.md}
        />
        <ShimmerEffect
          width={'80%'}
          height={24}
          borderRadius={BorderRadius.sm}
        />
      </View>
    ));
  };

  return (
    <View testID="quiz-answer-skeleton" style={[styles.container, style]}>
      {renderAnswerSkeletons()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Spacing.md,
  },
  answerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
