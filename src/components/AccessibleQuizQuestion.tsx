/**
 * AccessibleQuizQuestion Component
 *
 * Accessibility-enhanced question display for quiz components.
 * Features:
 * - Screen reader support
 * - Semantic structure
 * - Proper heading hierarchy
 * - Live region updates
 * - Keyboard navigation support
 */

import React from 'react';
import { View, Text, StyleSheet, AccessibilityInfo } from 'react-native';
import {
  generateAccessibleLabels,
  accessibilityProperties,
  type WCAGLevel,
} from '@/utils/quizAccessibility';

interface AccessibleQuizQuestionProps {
  questionNumber: number;
  totalQuestions: number;
  questionText: string;
  timerDisplay?: string;
  accessibilityLevel?: WCAGLevel;
}

export const AccessibleQuizQuestion: React.FC<AccessibleQuizQuestionProps> = ({
  questionNumber,
  totalQuestions,
  questionText,
  timerDisplay,
  accessibilityLevel = 'AA',
}) => {
  const questionLabel = generateAccessibleLabels({
    type: 'question',
    questionNumber,
    totalQuestions,
    questionText,
  });

  const progressLabel = generateAccessibleLabels({
    type: 'progress',
    currentQuestion: questionNumber,
    totalQuestions,
  });

  const accessibleProps = accessibilityProperties({
    elementType: 'question-text',
    level: accessibilityLevel,
  });

  return (
    <View
      style={styles.container}
      accessible={true}
      accessibilityRole="region"
      accessibilityLabel={`Question ${questionNumber} of ${totalQuestions}`}
    >
      {/* Progress indicator */}
      <View
        style={styles.progressContainer}
        accessible={true}
        accessibilityLabel={progressLabel.label}
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <Text style={styles.progressText}>
          Question {questionNumber} of {totalQuestions}
        </Text>
        {timerDisplay && (
          <Text
            style={styles.timerText}
            accessibilityLabel={`${timerDisplay} remaining`}
            accessibilityRole="timer"
          >
            {timerDisplay}
          </Text>
        )}
      </View>

      {/* Question text */}
      <Text
        style={styles.questionText}
        accessible={true}
        accessibilityLabel={questionLabel.label}
        accessibilityHint={questionLabel.hint}
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        importantForAccessibility="yes"
      >
        {questionText}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#FFFFFF',
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  timerText: {
    fontSize: 14,
    color: '#2196F3',
    fontWeight: '600',
  },
  questionText: {
    fontSize: 18,
    color: '#212121',
    lineHeight: 26,
  },
});
