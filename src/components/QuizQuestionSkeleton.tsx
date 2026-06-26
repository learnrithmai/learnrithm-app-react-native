/**
 * Quiz Question Skeleton Component
 *
 * Comprehensive skeleton loader for quiz question screens including:
 * - Progress indicator skeleton
 * - Question text skeleton
 * - Answer options skeleton
 * - Navigation buttons skeleton
 *
 * Features:
 * - Complete question layout simulation
 * - Shimmer animations throughout
 * - Configurable sections
 * - Smooth loading transitions
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { QuizProgressSkeleton } from './QuizProgressSkeleton';
import { ShimmerEffect } from './ShimmerEffect';
import { QuizAnswerSkeleton } from './QuizAnswerSkeleton';
import { Spacing, BorderRadius } from '@/styles/theme';

interface QuizQuestionSkeletonProps {
  showProgress?: boolean;
  answerCount?: number;
  showNavigation?: boolean;
  style?: ViewStyle;
}

export const QuizQuestionSkeleton: React.FC<QuizQuestionSkeletonProps> = ({
  showProgress = true,
  answerCount = 4,
  showNavigation = true,
  style,
}) => {
  return (
    <View testID="quiz-question-skeleton" style={[styles.container, style]}>
      {/* Progress Indicator */}
      {showProgress && <QuizProgressSkeleton />}

      {/* Question Text */}
      <View testID="quiz-question-skeleton-text" style={styles.questionContainer}>
        <ShimmerEffect
          width="100%"
          height={60}
          borderRadius={BorderRadius.md}
        />
        <ShimmerEffect
          width="80%"
          height={24}
          borderRadius={BorderRadius.sm}
          style={{ marginTop: Spacing.sm }}
        />
      </View>

      {/* Answer Options */}
      <QuizAnswerSkeleton count={answerCount} />

      {/* Navigation Buttons */}
      {showNavigation && (
        <View style={styles.navigationContainer}>
          <ShimmerEffect
            width={120}
            height={48}
            borderRadius={BorderRadius.pill}
          />
          <ShimmerEffect
            width={120}
            height={48}
            borderRadius={BorderRadius.pill}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    gap: Spacing.lg,
  },
  questionContainer: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
});
