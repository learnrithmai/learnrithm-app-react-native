/**
 * Accessible Quiz Components
 *
 * Enhanced quiz components with comprehensive accessibility support:
 * - Screen reader announcements
 * - Focus management
 * - High contrast mode support
 * - Text scaling
 * - Keyboard navigation
 * - WCAG 2.1 compliance
 */

import React, { useState, useEffect, useRef, memo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  AccessibilityState,
} from 'react-native';
import {
  QuizAccessibilityRoles,
  QuizAccessibilityState,
  QuizScreenReaderAnnouncer,
  QuizAccessibilityLabels,
  QuizFocusIndicators,
  generateAccessibilityProps,
  initializeQuizAccessibility,
  QuizAccessibilityContext,
  type ScreenReaderAnnouncement,
} from '@/utils/accessibility/quizAccessibility';

interface AccessibleQuizButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'correct' | 'incorrect';
  size?: 'small' | 'medium' | 'large';
  accessibilityHint?: string;
  announcement?: string; // Screen reader announcement on press
  style?: any;
  testID?: string;
}

/**
 * Accessible button component for quiz interactions
 */
const AccessibleQuizButtonComponent: React.FC<AccessibleQuizButtonProps> = ({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
  size = 'medium',
  accessibilityHint,
  announcement,
  style,
  testID = 'quiz-button',
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const handlePress = () => {
    if (!disabled) {
      onPress();

      // Announce action to screen readers
      if (announcement) {
        QuizScreenReaderAnnouncer.announce({
          message: announcement,
          timing: 'immediate',
          priority: 'medium',
        });
      }
    }
  };

  const accessibilityState: AccessibilityState = {
    disabled,
  };

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.BUTTON,
    title,
    accessibilityHint,
    accessibilityState
  );

  const buttonStyle = [
    styles.button,
    styles[`${variant}Button`],
    styles[`${size}Button`],
    isFocused && styles.focusedButton,
    disabled && styles.disabledButton,
    style,
  ];

  const focusStyle = QuizFocusIndicators.getFocusRingStyle(isFocused);

  return (
    <TouchableOpacity
      testID={testID}
      style={[buttonStyle, focusStyle]}
      onPress={handlePress}
      disabled={disabled}
      accessible={true}
      {...accessibilityProps}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      accessibilityValue={{ text: title }}
    >
      <Text style={[styles.buttonText, styles[`${size}Text`]]}>{title}</Text>
    </TouchableOpacity>
  );
};

export const AccessibleQuizButton = memo(AccessibleQuizButtonComponent, (prevProps, nextProps) => {
  return (
    prevProps.title === nextProps.title &&
    prevProps.disabled === nextProps.disabled &&
    prevProps.variant === nextProps.variant &&
    prevProps.size === nextProps.size &&
    prevProps.accessibilityHint === nextProps.accessibilityHint &&
    prevProps.announcement === nextProps.announcement &&
    prevProps.testID === nextProps.testID
    // Note: we exclude onPress and style as they should be stable references
  );
});

interface AccessibleQuizOptionProps {
  text: string;
  index: number;
  isSelected: boolean;
  isCorrect?: boolean;
  showCorrect?: boolean;
  onPress: () => void;
  disabled?: boolean;
  style?: any;
  testID?: string;
}

/**
 * Accessible answer option component with proper labeling
 */
const AccessibleQuizOptionComponent: React.FC<AccessibleQuizOptionProps> = ({
  text,
  index,
  isSelected,
  isCorrect,
  showCorrect = false,
  onPress,
  disabled = false,
  style,
  testID = 'quiz-option',
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const accessibilityLabel = QuizAccessibilityLabels.answerOption(
    text,
    index,
    isSelected,
    showCorrect ? isCorrect : undefined
  );

  const accessibilityHint = 'Double tap to select this answer';
  const accessibilityState: AccessibilityState = {
    disabled,
    selected: isSelected,
  };

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.RADIOBUTTON,
    accessibilityLabel,
    accessibilityHint,
    accessibilityState
  );

  const handlePress = () => {
    if (!disabled) {
      onPress();

      // Announce selection
      const announcement = isSelected ? `Selected option ${index + 1}` : `Deselected option ${index + 1}`;
      QuizScreenReaderAnnouncer.announce({
        message: announcement,
        timing: 'immediate',
        priority: 'medium',
      });
    }
  };

  const optionStyle = [
    styles.option,
    isSelected && styles.selectedOption,
    showCorrect && isCorrect && styles.correctOption,
    showCorrect && !isCorrect && isSelected && styles.incorrectOption,
    isFocused && styles.focusedOption,
    disabled && styles.disabledOption,
    style,
  ];

  const focusStyle = QuizFocusIndicators.getFocusRingStyle(isFocused);

  return (
    <TouchableOpacity
      testID={`${testID}-${index}`}
      style={[optionStyle, focusStyle]}
      onPress={handlePress}
      disabled={disabled}
      accessible={true}
      {...accessibilityProps}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      <View style={styles.optionContent}>
        <View
          style={[
            styles.optionIndicator,
            isSelected && styles.selectedIndicator,
            showCorrect && isCorrect && styles.correctIndicator,
          ]}
          accessible={false}
        >
          <Text style={styles.optionNumber}>{index + 1}</Text>
        </View>
        <Text style={[styles.optionText, disabled && styles.disabledText]}>
          {text}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export const AccessibleQuizOption = memo(AccessibleQuizOptionComponent, (prevProps, nextProps) => {
  return (
    prevProps.text === nextProps.text &&
    prevProps.index === nextProps.index &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.isCorrect === nextProps.isCorrect &&
    prevProps.showCorrect === nextProps.showCorrect &&
    prevProps.disabled === nextProps.disabled &&
    prevProps.testID === nextProps.testID
    // Note: we exclude onPress and style as they should be stable references
  );
});

interface AccessibleQuizProgressProps {
  current: number;
  total: number;
  style?: any;
  testID?: string;
}

/**
 * Accessible progress indicator for quiz completion
 */
const AccessibleQuizProgressComponent: React.FC<AccessibleQuizProgressProps> = ({
  current,
  total,
  style,
  testID = 'quiz-progress',
}) => {
  const percentage = Math.round((current / total) * 100);

  const accessibilityLabel = QuizAccessibilityLabels.progress(
    current,
    total,
    percentage
  );

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.PROGRESS_BAR,
    accessibilityLabel,
    undefined,
    {}
  );

  return (
    <View
      testID={testID}
      style={[styles.progressContainer, style]}
      accessible={true}
      {...accessibilityProps}
    >
      <View style={styles.progressBar}>
        <View
          style={[styles.progressFill, { width: `${percentage}%` }]}
          accessible={false}
        />
      </View>
      <Text style={styles.progressText} accessible={false}>
        {current}/{total}
      </Text>
    </View>
  );
};

export const AccessibleQuizProgress = memo(AccessibleQuizProgressComponent, (prevProps, nextProps) => {
  return (
    prevProps.current === nextProps.current &&
    prevProps.total === nextProps.total &&
    prevProps.testID === nextProps.testID
    // Note: we exclude style as it should be stable
  );
});

interface AccessibleQuizTimerProps {
  timeRemaining: number;
  totalTime: number;
  onWarning?: (seconds: number) => void;
  style?: any;
  testID?: string;
}

/**
 * Accessible timer component with screen reader announcements
 */
const AccessibleQuizTimerComponent: React.FC<AccessibleQuizTimerProps> = ({
  timeRemaining,
  totalTime,
  onWarning,
  style,
  testID = 'quiz-timer',
}) => {
  const [lastWarning, setLastWarning] = useState<number | null>(null);

  useEffect(() => {
    // Announce timer warnings at specific intervals
    const warningThresholds = [60, 30, 10, 5];

    if (warningThresholds.includes(timeRemaining) && lastWarning !== timeRemaining) {
      QuizScreenReaderAnnouncer.announceTimerWarning(timeRemaining);
      setLastWarning(timeRemaining);
      onWarning?.(timeRemaining);
    }
  }, [timeRemaining, lastWarning, onWarning]);

  const accessibilityLabel = QuizAccessibilityLabels.timer(
    timeRemaining,
    totalTime
  );

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.TIMER,
    accessibilityLabel,
    undefined,
    {}
  );

  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;

  const isCritical = timeRemaining <= 10;

  return (
    <View
      testID={testID}
      style={[styles.timerContainer, isCritical && styles.criticalTimer, style]}
      accessible={true}
      {...accessibilityProps}
    >
      <Text style={[styles.timerText, isCritical && styles.criticalTimerText]}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </Text>
    </View>
  );
};

export const AccessibleQuizTimer = memo(AccessibleQuizTimerComponent, (prevProps, nextProps) => {
  return (
    prevProps.timeRemaining === nextProps.timeRemaining &&
    prevProps.totalTime === nextProps.totalTime &&
    prevProps.testID === nextProps.testID
    // Note: we exclude onWarning and style as they should be stable references
  );
});

interface AccessibleQuizQuestionProps {
  questionText: string;
  questionNumber: number;
  totalQuestions: number;
  difficulty?: string;
  style?: any;
  testID?: string;
}

/**
 * Accessible question text component with proper header role
 */
const AccessibleQuizQuestionComponent: React.FC<AccessibleQuizQuestionProps> = ({
  questionText,
  questionNumber,
  totalQuestions,
  difficulty,
  style,
  testID = 'quiz-question',
}) => {
  const accessibilityLabel = QuizAccessibilityLabels.question(
    questionText,
    questionNumber,
    totalQuestions,
    difficulty
  );

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.HEADER,
    accessibilityLabel,
    undefined,
    {}
  );

  return (
    <View
      testID={testID}
      style={[styles.questionContainer, style]}
      accessible={true}
      {...accessibilityProps}
    >
      <Text style={styles.questionNumber}>
        Question {questionNumber} of {totalQuestions}
      </Text>
      <Text style={styles.questionText}>{questionText}</Text>
      {difficulty && (
        <Text style={styles.difficultyBadge}>{difficulty}</Text>
      )}
    </View>
  );
};

export const AccessibleQuizQuestion = memo(AccessibleQuizQuestionComponent, (prevProps, nextProps) => {
  return (
    prevProps.questionText === nextProps.questionText &&
    prevProps.questionNumber === nextProps.questionNumber &&
    prevProps.totalQuestions === nextProps.totalQuestions &&
    prevProps.difficulty === nextProps.difficulty &&
    prevProps.testID === nextProps.testID
    // Note: we exclude style as it should be stable
  );
});

interface AccessibleQuizFeedbackProps {
  isCorrect: boolean;
  score: number;
  explanation?: string;
  streak?: number;
  onClose?: () => void;
  style?: any;
  testID?: string;
}

/**
 * Accessible feedback component for answer results
 */
const AccessibleQuizFeedbackComponent: React.FC<AccessibleQuizFeedbackProps> = ({
  isCorrect,
  score,
  explanation,
  streak,
  onClose,
  style,
  testID = 'quiz-feedback',
}) => {
  useEffect(() => {
    // Announce feedback when shown
    QuizScreenReaderAnnouncer.announceAnswerSubmission(isCorrect, streak);
  }, [isCorrect, streak]);

  const accessibilityLabel = QuizAccessibilityLabels.feedback(
    isCorrect,
    score,
    explanation
  );

  const accessibilityProps = generateAccessibilityProps(
    QuizAccessibilityRoles.ALERT,
    accessibilityLabel,
    'Swipe down to dismiss',
    {}
  );

  return (
    <View
      testID={testID}
      style={[styles.feedbackContainer, isCorrect ? styles.correctFeedback : styles.incorrectFeedback, style]}
      accessible={true}
      accessibilityLiveRegion="assertive"
      {...accessibilityProps}
    >
      <View style={styles.feedbackHeader}>
        <Text style={[styles.feedbackTitle, isCorrect ? styles.correctTitle : styles.incorrectTitle]}>
          {isCorrect ? 'Correct!' : 'Incorrect'}
        </Text>
        <Text style={styles.feedbackScore}>+{score} points</Text>
      </View>

      {explanation && (
        <View style={styles.explanationContainer}>
          <Text style={styles.explanationTitle}>Explanation</Text>
          <Text style={styles.explanationText}>{explanation}</Text>
        </View>
      )}

      {streak && streak > 1 && (
        <View style={styles.streakContainer}>
          <Text style={styles.streakText}>{streak} in a row!</Text>
        </View>
      )}

      {onClose && (
        <AccessibleQuizButton
          title="Continue"
          onPress={onClose}
          variant="primary"
          size="medium"
          accessibilityHint="Dismiss feedback and continue quiz"
          testID="feedback-continue-button"
        />
      )}
    </View>
  );
};

export const AccessibleQuizFeedback = memo(AccessibleQuizFeedbackComponent, (prevProps, nextProps) => {
  return (
    prevProps.isCorrect === nextProps.isCorrect &&
    prevProps.score === nextProps.score &&
    prevProps.explanation === nextProps.explanation &&
    prevProps.streak === nextProps.streak &&
    prevProps.testID === nextProps.testID
    // Note: we exclude onClose and style as they should be stable references
  );
});

interface AccessibilityWrapperProps {
  children: React.ReactNode;
  onAccessibilityChange?: (settings: {
    screenReaderEnabled: boolean;
    highContrastMode: boolean;
    reduceMotionEnabled: boolean;
  }) => void;
  style?: any;
  testID?: string;
}

/**
 * Wrapper component that initializes accessibility settings and responds to changes
 */
export const AccessibilityWrapper: React.FC<AccessibilityWrapperProps> = ({
  children,
  onAccessibilityChange,
  style,
  testID = 'accessibility-wrapper',
}) => {
  const [accessibilitySettings, setAccessibilitySettings] = useState({
    screenReaderEnabled: false,
    highContrastMode: false,
    reduceMotionEnabled: false,
  });

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    const initAccessibility = async () => {
      const settings = await initializeQuizAccessibility();
      setAccessibilitySettings(settings);
      onAccessibilityChange?.(settings);

      // Set up accessibility change listener
      cleanup = setupAccessibilityChangeListener((newSettings) => {
        setAccessibilitySettings(newSettings);
        onAccessibilityChange?.(newSettings);
      });
    };

    initAccessibility();

    return () => {
      cleanup?.();
    };
  }, [onAccessibilityChange]);

  const wrapperStyle = [
    styles.accessibilityWrapper,
    accessibilitySettings.highContrastMode && styles.highContrastWrapper,
    style,
  ];

  return (
    <View
      testID={testID}
      style={wrapperStyle}
      accessibilityLabel="Quiz interface"
      accessibilityRole={QuizAccessibilityRoles.SUMMARY}
    >
      {children}
    </View>
  );
};

// Styles
const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    borderColor: '#0051D5',
  },
  secondaryButton: {
    backgroundColor: '#8E8E93',
    borderColor: '#636366',
  },
  correctButton: {
    backgroundColor: '#34C759',
    borderColor: '#248A3D',
  },
  incorrectButton: {
    backgroundColor: '#FF3B30',
    borderColor: '#D70015',
  },
  smallButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    minHeight: 36,
  },
  mediumButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    minHeight: 44,
  },
  largeButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    minHeight: 48,
  },
  focusedButton: {
    borderColor: '#FFD60A',
    borderWidth: 3,
  },
  disabledButton: {
    opacity: 0.5,
    backgroundColor: '#C7C7CC',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
  },
  smallText: {
    fontSize: 14,
  },
  mediumText: {
    fontSize: 16,
  },
  largeText: {
    fontSize: 18,
  },

  // Option styles
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#C7C7CC',
    backgroundColor: '#FFFFFF',
  },
  selectedOption: {
    borderColor: '#007AFF',
    backgroundColor: '#F0F8FF',
  },
  correctOption: {
    borderColor: '#34C759',
    backgroundColor: '#E8F5E9',
  },
  incorrectOption: {
    borderColor: '#FF3B30',
    backgroundColor: '#FFEBEE',
  },
  focusedOption: {
    borderWidth: 3,
    borderColor: '#FFD60A',
  },
  disabledOption: {
    opacity: 0.5,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E5E5EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  selectedIndicator: {
    backgroundColor: '#007AFF',
  },
  correctIndicator: {
    backgroundColor: '#34C759',
  },
  optionNumber: {
    color: '#000000',
    fontWeight: '600',
    fontSize: 14,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    color: '#000000',
  },
  disabledText: {
    color: '#8E8E93',
  },

  // Progress styles
  progressContainer: {
    marginVertical: 16,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E5E5EA',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  progressText: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    color: '#8E8E93',
  },

  // Timer styles
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#E5E5EA',
  },
  criticalTimer: {
    backgroundColor: '#FF3B30',
  },
  timerText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000000',
  },
  criticalTimerText: {
    color: '#FFFFFF',
  },

  // Question styles
  questionContainer: {
    padding: 16,
    marginVertical: 16,
  },
  questionNumber: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 8,
  },
  questionText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
    lineHeight: 24,
  },
  difficultyBadge: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#E5E5EA',
    fontSize: 12,
    color: '#8E8E93',
  },

  // Feedback styles
  feedbackContainer: {
    padding: 16,
    borderRadius: 12,
    marginVertical: 16,
  },
  correctFeedback: {
    backgroundColor: '#E8F5E9',
    borderWidth: 2,
    borderColor: '#34C759',
  },
  incorrectFeedback: {
    backgroundColor: '#FFEBEE',
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  feedbackHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  feedbackTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  correctTitle: {
    color: '#34C759',
  },
  incorrectTitle: {
    color: '#FF3B30',
  },
  feedbackScore: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  explanationContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 8,
  },
  explanationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 4,
  },
  explanationText: {
    fontSize: 14,
    color: '#000000',
    lineHeight: 20,
  },
  streakContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  streakText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF9500',
  },

  // Accessibility wrapper
  accessibilityWrapper: {
    flex: 1,
  },
  highContrastWrapper: {
    backgroundColor: '#FFFFFF',
  },
});
