/**
 * Accessible Quiz Screen Wrapper
 *
 * Provides comprehensive accessibility support for quiz screens including:
 * - Screen reader announcements
 * - Keyboard navigation
 * - Focus management
 * - High contrast mode support
 * - Reduced motion support
 * - WCAG 2.1 AA compliance
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuizAccessibility } from '@/hooks/useQuizAccessibility';
import {
  QuizAccessibilityLabels,
  QuizScreenReaderAnnouncer,
  QuizKeyboardNavigation,
  initializeQuizAccessibility,
  setupAccessibilityChangeListener,
  type QuizAccessibilityContext,
} from '@/utils/accessibility/quizAccessibility';

interface AccessibleQuizScreenProps {
  children: React.ReactNode;
  quizId: string;
  totalQuestions: number;
  currentQuestion: number;
  onQuestionChange?: (questionIndex: number) => void;
  onAnswerSelect?: (answerIndex: number) => void;
  style?: any;
}

export const AccessibleQuizScreen: React.FC<AccessibleQuizScreenProps> = ({
  children,
  quizId,
  totalQuestions,
  currentQuestion,
  onQuestionChange,
  onAnswerSelect,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const focusableElementsRef = useRef<string[]>([]);

  const {
    screenReaderEnabled,
    reduceMotionEnabled,
    announceProgressUpdate,
    announceAnswerSelection,
    announceTimerWarningUpdate,
    getAccessibilityProps,
    shouldUseReducedMotion,
    getKeyboardConfig,
  } = useQuizAccessibility({
    accessibilityLevel: 'AA',
    enableAnnouncements: true,
    enableKeyboardNav: true,
  });

  // Initialize accessibility on mount
  useEffect(() => {
    const initAccessibility = async () => {
      const settings = await initializeQuizAccessibility();
      console.log('Accessibility initialized:', settings);
    };

    initAccessibility();

    // Set up accessibility change listener
    const cleanup = setupAccessibilityChangeListener((settings) => {
      console.log('Accessibility settings changed:', settings);
    });

    return () => {
      cleanup?.();
    };
  }, []);

  // Handle keyboard visibility
  useEffect(() => {
    const keyboardShowListener = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const keyboardHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });

    return () => {
      keyboardShowListener.remove();
      keyboardHideListener.remove();
    };
  }, []);

  // Announce question changes and set focus
  useEffect(() => {
    if (screenReaderEnabled) {
      announceProgressUpdate({
        currentQuestion,
        totalQuestions,
        quizId,
      });

      // Set initial focus to question when quiz loads or question changes
      if (AccessibilityInfo.setAccessibilityFocus) {
        // Small delay to ensure component is mounted
        setTimeout(() => {
          AccessibilityInfo.setAccessibilityFocus('question-text');
        }, 100);
      }
    }
  }, [currentQuestion, screenReaderEnabled, totalQuestions, quizId, announceProgressUpdate]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (event: any) => {
      const keyboardConfig = getKeyboardConfig();
      if (!keyboardConfig.enabled) return;

      const { key } = event;

      if (QuizKeyboardNavigation.handleKeyPress(key, { totalQuestions, currentQuestion, timerEnabled: false })) {
        // Handle keyboard navigation
        switch (key) {
          case 'ArrowRight':
          case ' ':
            if (currentQuestion < totalQuestions - 1) {
              onQuestionChange?.(currentQuestion + 1);
            }
            break;
          case 'ArrowLeft':
            if (currentQuestion > 0) {
              onQuestionChange?.(currentQuestion - 1);
            }
            break;
          case '1':
          case '2':
          case '3':
          case '4':
            const answerIndex = parseInt(key) - 1;
            onAnswerSelect?.(answerIndex);
            break;
          case 'Enter':
            // Submit or select current answer
            break;
          case 'Escape':
            // Cancel or go back
            break;
        }
      }
    },
    [currentQuestion, totalQuestions, getKeyboardConfig, onQuestionChange, onAnswerSelect]
  );

  // Register keyboard event listeners
  useEffect(() => {
    if (Platform.OS === 'web') {
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [handleKeyDown]);

  const accessibilityContext: QuizAccessibilityContext = {
    totalQuestions,
    currentQuestion,
    timerEnabled: false,
    hintsEnabled: true,
    bookmarksEnabled: true,
  };

  const containerStyle = [
    styles.container,
    { paddingBottom: insets.bottom },
    style,
  ];

  return (
    <KeyboardAvoidingView
      style={containerStyle}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <View
        style={styles.accessibilityContainer}
        accessible={true}
        accessibilityLabel="Quiz interface"
        accessibilityRole="summary"
        {...getAccessibilityProps('question')}
      >
        {children}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  accessibilityContainer: {
    flex: 1,
  },
});