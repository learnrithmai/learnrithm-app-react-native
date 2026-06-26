/**
 * Enhanced Accessible Quiz Feedback Component
 *
 * Features comprehensive accessibility support including:
 * - Screen reader announcements for correctness
 * - High contrast mode support
 * - Proper ARIA live regions
 * - Text scaling support
 * - WCAG 2.1 AA compliance
 */

import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuizAccessibility } from '@/hooks/useQuizAccessibility';
import {
  QuizAccessibilityLabels,
  QuizScreenReaderAnnouncer,
} from '@/utils/accessibility/quizAccessibility';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';

interface AccessibleQuizFeedbackEnhancedProps {
  isCorrect: boolean;
  score?: number;
  explanation?: string;
  streak?: number;
  style?: ViewStyle;
  accessibilityLevel?: 'A' | 'AA' | 'AAA';
  showIcon?: boolean;
  animated?: boolean;
}

export const AccessibleQuizFeedbackEnhanced: React.FC<AccessibleQuizFeedbackEnhancedProps> = ({
  isCorrect,
  score = 0,
  explanation,
  streak,
  style,
  accessibilityLevel = 'AA',
  showIcon = true,
  animated = true,
}) => {
  const {
    screenReaderEnabled,
    getColorScheme,
    shouldUseReducedMotion,
  } = useQuizAccessibility();

  const colors = getColorScheme();

  // Announce feedback when shown
  useEffect(() => {
    if (screenReaderEnabled) {
      // Small delay to avoid overwhelming screen reader
      const timer = setTimeout(() => {
        QuizScreenReaderAnnouncer.announceAnswerSubmission(isCorrect, streak);
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [isCorrect, streak, screenReaderEnabled]);

  // Generate accessibility label
  const accessibilityLabel = QuizAccessibilityLabels.feedback(
    isCorrect,
    score,
    explanation
  );

  const accessibilityHint = 'Swipe down to dismiss feedback and continue quiz';

  // Dynamic styling
  const containerStyle = [
    styles.container,
    {
      backgroundColor: isCorrect ? colors.success : colors.error,
      borderColor: isCorrect ? Colors.secondary : Colors.warning,
    },
    style,
  ];

  const titleStyle = [
    styles.title,
    {
      color: isCorrect ? Colors.secondary : Colors.warning,
    },
  ];

  const scoreStyle = [
    styles.score,
    {
      color: Colors.primary,
    },
  ];

  const explanationStyle = [
    styles.explanation,
    {
      color: colors.text,
      backgroundColor: colors.background,
    },
  ];

  const streakStyle = [
    styles.streakText,
    {
      color: Colors.warning,
    },
  ];

  return (
    <View
      style={containerStyle}
      accessible={true}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      testID="quiz-feedback"
    >
      {/* Header with icon and title */}
      <View style={styles.header}>
        {showIcon && (
          <Ionicons
            name={isCorrect ? 'checkmark-circle' : 'close-circle'}
            size={32}
            color={isCorrect ? Colors.secondary : Colors.warning}
            style={styles.icon}
          />
        )}
        <Text style={titleStyle}>
          {isCorrect ? 'Correct!' : 'Incorrect'}
        </Text>
        {score > 0 && (
          <View style={styles.scoreContainer}>
            <Text style={scoreStyle}>+{score} points</Text>
          </View>
        )}
      </View>

      {/* Explanation */}
      {explanation && (
        <View style={explanationStyle}>
          <Text style={styles.explanationLabel}>Explanation:</Text>
          <Text style={styles.explanationText}>{explanation}</Text>
        </View>
      )}

      {/* Streak indicator */}
      {streak && streak > 1 && (
        <View style={styles.streakContainer}>
          <Ionicons name="flame" size={20} color={Colors.warning} />
          <Text style={streakText}>
            {streak} correct answers in a row!
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    marginVertical: Spacing.md,
    borderWidth: 2,
    backgroundColor: Colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  icon: {
    marginRight: Spacing.xs,
  },
  title: {
    flex: 1,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
  },
  scoreContainer: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  score: {
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
  },
  explanation: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  explanationLabel: {
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  explanationText: {
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.4,
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  streakText: {
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
  },
});