/**
 * Enhanced Accessible Quiz Question Component
 *
 * Features comprehensive accessibility support including:
 * - Semantic structure with proper headers
 * - Screen reader friendly question text
 * - High contrast mode support
 * - Text scaling support
 * - WCAG 2.1 AA compliance
 */

import React, { memo } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useQuizAccessibility } from '@/hooks/useQuizAccessibility';
import {
  QuizAccessibilityLabels,
} from '@/utils/accessibility/quizAccessibility';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';

interface AccessibleQuizQuestionEnhancedProps {
  questionText: string;
  questionNumber: number;
  totalQuestions: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  style?: ViewStyle;
  accessibilityLevel?: 'A' | 'AA' | 'AAA';
  showQuestionNumber?: boolean;
}

const AccessibleQuizQuestionEnhancedComponent: React.FC<AccessibleQuizQuestionEnhancedProps> = ({
  questionText,
  questionNumber,
  totalQuestions,
  difficulty,
  style,
  accessibilityLevel = 'AA',
  showQuestionNumber = true,
}) => {
  const {
    getColorScheme,
  } = useQuizAccessibility();

  const colors = getColorScheme();

  // Generate accessibility label
  const accessibilityLabel = QuizAccessibilityLabels.question(
    questionText,
    questionNumber,
    totalQuestions,
    difficulty
  );

  const accessibilityHint = 'Swipe right to proceed to answer options';

  // Get difficulty color
  const getDifficultyColor = () => {
    switch (difficulty) {
      case 'easy':
        return Colors.secondary;
      case 'medium':
        return Colors.warning;
      case 'hard':
        return Colors.error;
      default:
        return Colors.text.secondary;
    }
  };

  // Container style
  const containerStyle = [
    styles.container,
    {
      backgroundColor: colors.background,
      borderBottomColor: colors.border,
    },
    style,
  ];

  const questionNumberStyle = [
    styles.questionNumber,
    { color: colors.textSecondary },
  ];

  const questionTextStyle = [
    styles.questionText,
    { color: colors.text },
  ];

  const difficultyBadgeStyle = [
    styles.difficultyBadge,
    { backgroundColor: getDifficultyColor() },
  ];

  const progressTextStyle = [
    styles.progressText,
    { color: colors.textSecondary },
  ];

  return (
    <View
      style={containerStyle}
      accessible={true}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole="header"
      accessibilityLiveRegion="polite"
      testID="quiz-question"
    >
      {/* Progress indicator */}
      <View style={styles.progressContainer}>
        <Text style={progressTextStyle}>
          Question {questionNumber} of {totalQuestions}
        </Text>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${(questionNumber / totalQuestions) * 100}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
      </View>

      {/* Question text */}
      <Text style={questionTextStyle}>
        {questionText}
      </Text>

      {/* Difficulty badge */}
      {difficulty && (
        <View style={styles.difficultyContainer}>
          <View style={difficultyBadgeStyle}>
            <Text style={styles.difficultyText}>
              {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
            </Text>
          </View>
        </View>
      )}

      {/* Additional context for screen readers */}
      {showQuestionNumber && (
        <Text style={styles.hiddenText} accessible={true}>
          {accessibilityLabel}
        </Text>
      )}
    </View>
  );
};

// Memoized component with custom comparison for question props
export const AccessibleQuizQuestionEnhanced = memo(AccessibleQuizQuestionEnhancedComponent, (prevProps, nextProps) => {
  return (
    prevProps.questionText === nextProps.questionText &&
    prevProps.questionNumber === nextProps.questionNumber &&
    prevProps.totalQuestions === nextProps.totalQuestions &&
    prevProps.difficulty === nextProps.difficulty &&
    prevProps.accessibilityLevel === nextProps.accessibilityLevel &&
    prevProps.showQuestionNumber === nextProps.showQuestionNumber
    // Note: we exclude style as it should be stable or changes should trigger re-render
  );
});

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    backgroundColor: Colors.background.secondary,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  progressText: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.ui.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  questionNumber: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  questionText: {
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.3,
    marginBottom: Spacing.sm,
  },
  difficultyContainer: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
  },
  difficultyBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  difficultyText: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  hiddenText: {
    position: 'absolute',
    left: -9999,
    opacity: 0,
  },
});