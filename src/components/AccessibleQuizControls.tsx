/**
 * AccessibleQuizControls Component
 *
 * Accessibility-enhanced control buttons for quiz components.
 * Features:
 * - Screen reader support
 * - Keyboard navigation
 * - Focus management
 * - Clear button labels
 * - Semantic button structure
 */

import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';
import {
  accessibilityProperties,
  type WCAGLevel,
} from '@/utils/quizAccessibility';

interface AccessibleQuizControlsProps {
  canSkip?: boolean;
  canSubmit?: boolean;
  canSubmitQuiz?: boolean;
  onSkip: () => void;
  onSubmit: () => void;
  onSubmitQuiz?: () => void;
  accessibilityLevel?: WCAGLevel;
  disabled?: boolean;
}

export const AccessibleQuizControls: React.FC<AccessibleQuizControlsProps> = ({
  canSkip = false,
  canSubmit = true,
  canSubmitQuiz = false,
  onSkip,
  onSubmit,
  onSubmitQuiz,
  accessibilityLevel = 'AA',
  disabled = false,
}) => {
  const baseButtonProps = accessibilityProperties({
    elementType: 'button',
    level: accessibilityLevel,
    focusable: !disabled,
    disabled,
  });

  const buttons: Array<{
    label: string;
    hint: string;
    onPress: () => void;
    disabled?: boolean;
    style: any;
  }> = [];

  if (canSkip && !canSubmitQuiz) {
    buttons.push({
      label: 'Skip this question',
      hint: 'Skip this question and move to the next one',
      onPress: onSkip,
      disabled,
      style: styles.skipButton,
    });
  }

  if (canSubmit && !canSubmitQuiz) {
    buttons.push({
      label: 'Submit answer',
      hint: 'Submit your answer to this question',
      onPress: onSubmit,
      disabled,
      style: styles.submitButton,
    });
  }

  if (canSubmitQuiz) {
    buttons.push({
      label: 'Submit quiz',
      hint: 'Submit all answers and finish the quiz',
      onPress: onSubmitQuiz || onSubmit,
      disabled,
      style: styles.submitButton,
    });
  }

  return (
    <View
      style={styles.container}
      accessible={true}
      accessibilityRole="region"
      accessibilityLabel="Quiz controls"
    >
      {buttons.map((button, index) => (
        <TouchableOpacity
          key={index}
          onPress={button.onPress}
          style={[button.style, disabled && styles.disabledButton]}
          accessible={true}
          accessibilityLabel={button.label}
          accessibilityHint={button.hint}
          accessibilityRole="button"
          accessibilityState={{
            disabled: button.disabled || disabled,
          }}
          focusable={!disabled}
          testID={`quiz-control-${index}`}
        >
          <Text
            style={[
              styles.buttonText,
              disabled && styles.disabledButtonText,
            ]}
          >
            {button.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    justifyContent: 'center',
  },
  skipButton: {
    backgroundColor: '#F5F5F5',
    padding: 16, // Increased from 12 for better touch targets
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flex: 1,
    minHeight: 44, // WCAG 2.1 AA minimum touch target
  },
  submitButton: {
    backgroundColor: '#2196F3',
    padding: 16, // Increased from 12 for better touch targets
    borderRadius: 8,
    flex: 1,
    minHeight: 44, // WCAG 2.1 AA minimum touch target
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  disabledButtonText: {
    color: '#757575',
  },
});
