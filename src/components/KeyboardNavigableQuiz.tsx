/**
 * KeyboardNavigableQuiz Component
 *
 * Enhanced quiz component with comprehensive keyboard navigation support.
 * Features:
 * - Keyboard shortcuts for quiz navigation
 * - Arrow key navigation between answers
 * - Number keys for quick answer selection
 * - Tab navigation between quiz elements
 * - Focus management and trapping
 * - Screen reader announcements
 * - Visual focus indicators
 * - Progress tracking
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  AccessibilityInfo,
} from 'react-native';
import {
  useKeyboardNavigation,
  useKeyboardShortcuts,
  type KeyboardShortcut,
  type FocusableElement,
} from '@/hooks/useKeyboardNavigation';
import { useKeyboardNavigationContext } from '@/context/KeyboardNavigationContext';
import { AccessibleQuizQuestion } from '@/components/AccessibleQuizQuestion';
import { AccessibleQuizAnswer } from '@/components/AccessibleQuizAnswer';
import { AccessibleQuizControls } from '@/components/AccessibleQuizControls';
import { AccessibleQuizTimer } from '@/components/AccessibleQuizTimer';

interface KeyboardNavigableQuizProps {
  quizId: string;
  questions: Array<{
    id: string;
    questionText: string;
    options: string[];
    correctAnswer: number;
    timeLimit?: number;
  }>;
  currentQuestionIndex: number;
  selectedAnswer: number | null;
  onAnswerSelect: (answerIndex: number) => void;
  onNextQuestion: () => void;
  onPreviousQuestion: () => void;
  onSkipQuestion: () => void;
  onSubmitQuiz: () => void;
  allowSkip?: boolean;
  showTimer?: boolean;
  timeRemaining?: number;
  totalTime?: number;
  accessibilityLevel?: 'A' | 'AA' | 'AAA';
  style?: any;
  testID?: string;
}

export const KeyboardNavigableQuiz: React.FC<KeyboardNavigableQuizProps> = ({
  quizId,
  questions,
  currentQuestionIndex,
  selectedAnswer,
  onAnswerSelect,
  onNextQuestion,
  onPreviousQuestion,
  onSkipQuestion,
  onSubmitQuiz,
  allowSkip = true,
  showTimer = false,
  timeRemaining = 0,
  totalTime = 0,
  accessibilityLevel = 'AA',
  style,
  testID = 'keyboard-navigable-quiz',
}) => {
  const [focusedElement, setFocusedElement] = useState<string | null>(null);
  const [isQuizFocused, setIsQuizFocused] = useState(false);
  const quizRef = useRef<View>(null);

  const currentQuestion = questions[currentQuestionIndex];
  const totalQuestions = questions.length;

  // Global keyboard navigation context
  const { state, registerScreenShortcut, setCurrentScreen } = useKeyboardNavigationContext();

  // Register screen shortcuts on mount
  useEffect(() => {
    setCurrentScreen('quiz');

    const shortcuts: KeyboardShortcut[] = [
      {
        key: '1',
        description: 'Select answer option 1',
        action: () => handleQuickAnswerSelect(0),
        scope: 'local',
      },
      {
        key: '2',
        description: 'Select answer option 2',
        action: () => handleQuickAnswerSelect(1),
        scope: 'local',
      },
      {
        key: '3',
        description: 'Select answer option 3',
        action: () => handleQuickAnswerSelect(2),
        scope: 'local',
      },
      {
        key: '4',
        description: 'Select answer option 4',
        action: () => handleQuickAnswerSelect(3),
        scope: 'local',
      },
      {
        key: 'n',
        ctrlKey: false,
        shiftKey: false,
        description: 'Next question',
        action: () => {
          if (currentQuestionIndex < totalQuestions - 1) {
            onNextQuestion();
          }
        },
        scope: 'local',
      },
      {
        key: 'p',
        ctrlKey: false,
        shiftKey: false,
        description: 'Previous question',
        action: () => {
          if (currentQuestionIndex > 0) {
            onPreviousQuestion();
          }
        },
        scope: 'local',
      },
      {
        key: 's',
        ctrlKey: false,
        shiftKey: false,
        description: 'Skip question',
        action: onSkipQuestion,
        scope: 'local',
      },
      {
        key: 'Enter',
        ctrlKey: false,
        shiftKey: false,
        description: 'Submit current answer or submit quiz',
        action: handleSubmit,
        scope: 'local',
      },
      {
        key: 'Escape',
        ctrlKey: false,
        shiftKey: false,
        description: 'Exit quiz',
        action: () => {
          console.log('Exit quiz');
        },
        scope: 'local',
      },
    ];

    shortcuts.forEach((shortcut) => {
      registerScreenShortcut('quiz', shortcut);
    });

    return () => {
      // Cleanup shortcuts when component unmounts
      shortcuts.forEach((shortcut) => {
        // Would need to implement unregister in context
      });
    };
  }, [
    currentQuestionIndex,
    totalQuestions,
    onNextQuestion,
    onPreviousQuestion,
    onSkipQuestion,
    registerScreenShortcut,
    setCurrentScreen,
  ]);

  // Focusable elements for keyboard navigation
  const focusableElements: FocusableElement[] = [
    {
      id: 'question',
      focusable: true,
      disabled: false,
    },
    ...currentQuestion.options.map((option, index) => ({
      id: `option-${index}`,
      focusable: true,
      disabled: false,
      onPress: () => onAnswerSelect(index),
    })),
    {
      id: 'timer',
      focusable: showTimer,
      disabled: false,
    },
    {
      id: 'controls',
      focusable: true,
      disabled: false,
    },
  ];

  // Keyboard navigation hook
  const keyboardNav = useKeyboardNavigation(focusableElements, {
    enabled: true,
    enableArrowKeys: true,
    enableTabNavigation: true,
    enableHomeEndKeys: true,
    enableEscapeKey: true,
    wrapNavigation: true,
    trapFocus: true,
    focusIndicator: {
      enabled: true,
      color: '#2196F3',
      width: 2,
    },
    shortcuts: [
      {
        key: '?',
        description: 'Show keyboard shortcuts',
        action: () => {
          console.log('Show keyboard shortcuts help');
        },
        scope: 'local',
      },
    ],
  });

  // Handle quick answer selection with number keys
  const handleQuickAnswerSelect = useCallback((index: number) => {
    if (index >= 0 && index < currentQuestion.options.length) {
      onAnswerSelect(index);

      // Announce selection
      if (AccessibilityInfo.announceForAccessibility) {
        const announcement = `Selected option ${index + 1}: ${currentQuestion.options[index]}`;
        AccessibilityInfo.announceForAccessibility(announcement);
      }
    }
  }, [currentQuestion.options, onAnswerSelect]);

  // Handle submit
  const handleSubmit = useCallback(() => {
    if (selectedAnswer !== null) {
      if (currentQuestionIndex === totalQuestions - 1) {
        onSubmitQuiz();
      } else {
        onNextQuestion();
      }
    }
  }, [selectedAnswer, currentQuestionIndex, totalQuestions, onNextQuestion, onSubmitQuiz]);

  // Handle focus changes
  const handleFocusChange = useCallback((focusedIndex: number) => {
    if (focusedIndex >= 0 && focusedIndex < focusableElements.length) {
      const element = focusableElements[focusedIndex];
      setFocusedElement(element.id);

      // Announce focus change for screen readers
      if (AccessibilityInfo.announceForAccessibility) {
        const announcement = `Focused on ${element.id}`;
        AccessibilityInfo.announceForAccessibility(announcement);
      }
    }
  }, [focusableElements]);

  // Set initial focus on mount
  useEffect(() => {
    keyboardNav.focusFirst();
  }, [currentQuestionIndex, keyboardNav]);

  // Focus quiz when it becomes active
  useEffect(() => {
    if (isQuizFocused && quizRef.current) {
      try {
        AccessibilityInfo.setAccessibilityFocus(quizRef.current);
      } catch (error) {
        console.warn('Failed to set accessibility focus on quiz:', error);
      }
    }
  }, [isQuizFocused]);

  const canSubmit = selectedAnswer !== null;
  const canSubmitQuiz = currentQuestionIndex === totalQuestions - 1 && canSubmit;

  return (
    <View
      ref={quizRef}
      style={[styles.container, style]}
      accessible={true}
      accessibilityRole="region"
      accessibilityLabel={`Quiz question ${currentQuestionIndex + 1} of ${totalQuestions}`}
      accessibilityHint="Use arrow keys or tab to navigate. Press number keys 1-4 to select answers. Press Enter to submit."
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {/* Progress and timer */}
      <View style={styles.header}>
        <AccessibleQuizQuestion
          questionNumber={currentQuestionIndex + 1}
          totalQuestions={totalQuestions}
          questionText={currentQuestion.questionText}
          timerDisplay={showTimer ? formatTime(timeRemaining) : undefined}
          accessibilityLevel={accessibilityLevel}
        />

        {showTimer && (
          <View style={styles.timerContainer}>
            <AccessibleQuizTimer
              timeRemaining={timeRemaining}
              totalTime={totalTime}
              onWarning={(percentage) => {
                if (percentage < 20 && AccessibilityInfo.announceForAccessibility) {
                  AccessibilityInfo.announceForAccessibility(
                    `Time warning: ${formatTime(timeRemaining)} remaining`
                  );
                }
              }}
              accessibilityLevel={accessibilityLevel}
            />
          </View>
        )}
      </View>

      {/* Answer options */}
      <ScrollView
        style={styles.answersContainer}
        keyboardShouldPersistTaps="handled"
        accessible={true}
        accessibilityRole="region"
        accessibilityLabel="Answer options"
      >
        {currentQuestion.options.map((option, index) => (
          <AccessibleQuizAnswer
            key={index}
            optionText={option}
            optionIndex={index}
            isSelected={selectedAnswer === index}
            onSelect={onAnswerSelect}
            disabled={false}
            accessibilityLevel={accessibilityLevel}
            focusOnMount={index === 0 && selectedAnswer === null}
            testID={`quiz-answer-${index}`}
          />
        ))}
      </ScrollView>

      {/* Controls */}
      <View style={styles.controlsContainer}>
        <AccessibleQuizControls
          canSkip={allowSkip && selectedAnswer === null}
          canSubmit={canSubmit}
          canSubmitQuiz={canSubmitQuiz}
          onSkip={onSkipQuestion}
          onSubmit={handleSubmit}
          onSubmitQuiz={onSubmitQuiz}
          accessibilityLevel={accessibilityLevel}
          disabled={false}
          testID="quiz-controls"
        />
      </View>

      {/* Keyboard shortcuts hint */}
      {state.isEnabled && (
        <View style={styles.shortcutsHint}>
          <Text style={styles.shortcutsHintText}>
            Keyboard shortcuts: 1-4 = Select answer, N = Next, P = Previous, S = Skip, Enter = Submit, ? = Help
          </Text>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0) {
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  }
  return `${remainingSeconds}s`;
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  timerContainer: {
    marginTop: 12,
  },
  answersContainer: {
    flex: 1,
    marginBottom: 16,
  },
  controlsContainer: {
    paddingVertical: 16,
  },
  shortcutsHint: {
    backgroundColor: '#F5F5F5',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  shortcutsHintText: {
    fontSize: 12,
    color: '#757575',
    textAlign: 'center',
  },
});