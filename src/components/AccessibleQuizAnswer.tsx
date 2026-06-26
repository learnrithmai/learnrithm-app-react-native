/**
 * AccessibleQuizAnswer Component
 *
 * Accessibility-enhanced answer option for quiz components.
 * Features:
 * - Screen reader support with ARIA labels
 * - Keyboard navigation
 * - Focus management
 * - Semantic structure
 * - Reduced motion support
 * - High contrast mode support
 */

import React, { useRef, useEffect } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  AccessibilityInfo,
} from 'react-native';
import {
  accessibilityProperties,
  getAnswerAriaLabels,
  shouldReduceMotion,
  getHighContrastColors,
  type WCAGLevel,
} from '@/utils/quizAccessibility';

interface AccessibleQuizAnswerProps {
  optionText: string;
  optionIndex: number;
  isSelected: boolean;
  isCorrect?: boolean;
  showCorrectness?: boolean;
  onSelect: (index: number) => void;
  disabled?: boolean;
  accessibilityLevel?: WCAGLevel;
  focusOnMount?: boolean;
}

export const AccessibleQuizAnswer: React.FC<AccessibleQuizAnswerProps> = ({
  optionText,
  optionIndex,
  isSelected,
  isCorrect,
  showCorrectness = false,
  onSelect,
  disabled = false,
  accessibilityLevel = 'AA',
  focusOnMount = false,
}) => {
  const animatedRef = useRef(new Animated.Value(0));

  useEffect(() => {
    if (focusOnMount) {
      // Request focus on mount
      AccessibilityInfo.setAccessibilityFocus?.(ref.current);
    }
  }, [focusOnMount]);

  const ref = useRef<TouchableOpacity>(null);

  const handleSelect = () => {
    if (!disabled) {
      onSelect(optionIndex);
    }
  };

  // Animation for selection
  useEffect(() => {
    if (!shouldReduceMotion()) {
      Animated.timing(animatedRef.current, {
        toValue: isSelected ? 1 : 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isSelected]);

  const ariaLabels = getAnswerAriaLabels(
    [optionText],
    optionIndex,
    {
      selected: isSelected,
      correct: isCorrect && showCorrectness,
    }
  );

  const accessibleProps = accessibilityProperties({
    elementType: 'answer-option',
    level: accessibilityLevel,
    focusable: !disabled,
    disabled,
  });

  const colors = getHighContrastColors(accessibilityLevel);

  const containerStyle = [
    styles.container,
    {
      borderColor: isSelected
        ? colors.primary
        : colors.border,
      backgroundColor: isSelected
        ? colors.background
        : colors.background,
      borderWidth: isSelected ? 2 : 1,
    },
    disabled && styles.disabledContainer,
    isCorrect && showCorrectness && styles.correctContainer,
    !isCorrect && isSelected && showCorrectness && styles.incorrectContainer,
  ];

  const textStyle = [
    styles.text,
    {
      color: disabled ? colors.textSecondary : colors.text,
    },
    isCorrect && showCorrectness && styles.correctText,
    !isCorrect && isSelected && showCorrectness && styles.incorrectText,
  ];

  const accessibilityState = {
    selected: isSelected,
    disabled,
  };

  return (
    <TouchableOpacity
      ref={ref}
      onPress={handleSelect}
      style={containerStyle}
      accessible={true}
      accessibilityLabel={`${ariaLabels.accessibilityLabel}${isCorrect && showCorrectness ? '. Correct answer' : ''}`}
      accessibilityHint={ariaLabels.accessibilityHint}
      accessibilityRole={ariaLabels.accessibilityRole}
      accessibilityState={accessibilityState}
      accessibilityLiveRegion={isSelected ? 'polite' : 'none'}
      accessibilityValue={{ text: optionText }}
      focusable={!disabled}
      importantForAccessibility="yes"
      testID={`quiz-answer-${optionIndex}`}
    >
      <Animated.View
        style={[
          styles.indicator,
          {
            opacity: animatedRef.current,
            backgroundColor: colors.primary,
          },
        ]}
      />
      <Text style={textStyle}>{optionText}</Text>
      {showCorrectness && isCorrect && (
        <Text style={styles.statusIcon} accessibilityLabel="Correct answer">
          ✓
        </Text>
      )}
      {showCorrectness && !isCorrect && isSelected && (
        <Text style={styles.statusIcon} accessibilityLabel="Incorrect answer">
          ✗
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20, // Increased from 16 for better touch targets
    borderRadius: 8,
    marginVertical: 4,
    position: 'relative',
    minHeight: 44, // WCAG 2.1 AA minimum touch target
  },
  disabledContainer: {
    opacity: 0.6,
  },
  correctContainer: {
    backgroundColor: '#E8F5E9',
  },
  incorrectContainer: {
    backgroundColor: '#FFEBEE',
  },
  text: {
    fontSize: 16,
    flex: 1,
  },
  correctText: {
    color: '#2E7D32',
  },
  incorrectText: {
    color: '#C62828',
  },
  indicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  statusIcon: {
    fontSize: 18,
    marginLeft: 8,
    fontWeight: 'bold',
  },
});
