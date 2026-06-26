/**
 * Quiz Accessibility Hook
 *
 * Custom hook for managing accessibility in quiz components.
 * Provides:
 * - Accessibility state management
 * - Screen reader announcements
 * - Focus management
 * - High contrast mode detection
 * - Reduced motion support
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import {
  announceProgress,
  announceAnswer,
  announceTimerWarning,
  shouldReduceMotion,
  getHighContrastColors,
  getKeyboardNavigationConfig,
  type WCAGLevel,
  type AnnouncementData,
  type AnswerAnnouncementData,
  type TimerWarningData,
  type HighContrastColorScheme,
  type KeyboardNavigationConfig,
} from '@/utils/quizAccessibility';

interface UseQuizAccessibilityProps {
  accessibilityLevel?: WCAGLevel;
  enableAnnouncements?: boolean;
  enableKeyboardNav?: boolean;
}

interface QuizAccessibilityState {
  screenReaderEnabled: boolean;
  reduceMotionEnabled: boolean;
  highContrastMode: boolean;
  colors: HighContrastColorScheme;
  keyboardConfig: KeyboardNavigationConfig;
}

export const useQuizAccessibility = (props: UseQuizAccessibilityProps = {}) => {
  const {
    accessibilityLevel = 'AA',
    enableAnnouncements = true,
    enableKeyboardNav = true,
  } = props;

  const [state, setState] = useState<QuizAccessibilityState>({
    screenReaderEnabled: false,
    reduceMotionEnabled: false,
    highContrastMode: false,
    colors: getHighContrastColors(accessibilityLevel),
    keyboardConfig: getKeyboardNavigationConfig(),
  });

  const announcementTimeoutRef = useRef<NodeJS.Timeout>();

  // Check accessibility settings on mount
  useEffect(() => {
    const checkAccessibilitySettings = async () => {
      try {
        const screenReaderEnabled = await AccessibilityInfo.isScreenReaderEnabled();
        const reduceMotionEnabled = shouldReduceMotion();
        const highContrastMode = await checkHighContrastMode();

        setState((prev) => ({
          ...prev,
          screenReaderEnabled,
          reduceMotionEnabled,
          highContrastMode,
          colors: highContrastMode
            ? getHighContrastColors(accessibilityLevel)
            : getHighContrastColors(accessibilityLevel),
        }));
      } catch (error) {
        console.warn('Error checking accessibility settings:', error);
      }
    };

    checkAccessibilitySettings();
  }, [accessibilityLevel]);

  // Listen for accessibility changes
  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener(
      'accessibilityAnnouncementDidFinish',
      () => {
        // Announcement finished
      }
    );

    return () => {
      subscription?.remove();
    };
  }, []);

  // Check high contrast mode
  const checkHighContrastMode = async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.matchMedia) {
        const mediaQuery = window.matchMedia('(prefers-contrast: high)');
        return mediaQuery.matches;
      }
    }
    return false;
  };

  // Announce progress updates
  const announceProgressUpdate = useCallback(
    (data: AnnouncementData) => {
      if (!enableAnnouncements || !state.screenReaderEnabled) return;

      const announcement = announceProgress(data);

      if (AccessibilityInfo.announceForAccessibility) {
        // Clear any pending announcement
        if (announcementTimeoutRef.current) {
          clearTimeout(announcementTimeoutRef.current);
        }

        // Add small delay to avoid overwhelming screen reader
        announcementTimeoutRef.current = setTimeout(() => {
          AccessibilityInfo.announceForAccessibility(announcement);
        }, 500);
      }
    },
    [enableAnnouncements, state.screenReaderEnabled]
  );

  // Announce answer selection
  const announceAnswerSelection = useCallback(
    (data: AnswerAnnouncementData) => {
      if (!enableAnnouncements || !state.screenReaderEnabled) return;

      const announcement = announceAnswer(data);

      if (AccessibilityInfo.announceForAccessibility) {
        if (announcementTimeoutRef.current) {
          clearTimeout(announcementTimeoutRef.current);
        }

        announcementTimeoutRef.current = setTimeout(() => {
          AccessibilityInfo.announceForAccessibility(announcement);
        }, 300);
      }
    },
    [enableAnnouncements, state.screenReaderEnabled]
  );

  // Announce timer warnings
  const announceTimerWarningUpdate = useCallback(
    (data: TimerWarningData) => {
      if (!enableAnnouncements || !state.screenReaderEnabled) return;

      const announcement = announceTimerWarning(data);

      if (AccessibilityInfo.announceForAccessibility) {
        if (announcementTimeoutRef.current) {
          clearTimeout(announcementTimeoutRef.current);
        }

        announcementTimeoutRef.current = setTimeout(() => {
          AccessibilityInfo.announceForAccessibility(announcement);
        }, 200);
      }
    },
    [enableAnnouncements, state.screenReaderEnabled]
  );

  // Get accessibility props for elements
  const getAccessibilityProps = useCallback(
    (elementType: 'question' | 'answer' | 'timer' | 'button' | 'progress') => {
      const baseProps = {
        accessible: true,
        accessibilityLiveRegion: state.screenReaderEnabled ? 'polite' : 'none',
      };

      switch (elementType) {
        case 'question':
          return {
            ...baseProps,
            accessibilityRole: 'text' as const,
            accessibilityLiveRegion: 'polite' as const,
          };

        case 'answer':
          return {
            ...baseProps,
            accessibilityRole: 'button' as const,
            accessibilityHint: 'Double tap to select this answer',
          };

        case 'timer':
          return {
            ...baseProps,
            accessibilityRole: 'timer' as const,
            accessibilityLiveRegion: 'assertive' as const,
          };

        case 'button':
          return {
            ...baseProps,
            accessibilityRole: 'button' as const,
            accessibilityHint: 'Double tap to activate',
          };

        case 'progress':
          return {
            ...baseProps,
            accessibilityRole: 'text' as const,
            accessibilityLiveRegion: 'polite' as const,
          };

        default:
          return baseProps;
      }
    },
    [state.screenReaderEnabled]
  );

  // Get current color scheme
  const getColorScheme = useCallback(() => {
    return state.colors;
  }, [state.colors]);

  // Check if animations should be reduced
  const shouldUseReducedMotion = useCallback(() => {
    return state.reduceMotionEnabled;
  }, [state.reduceMotionEnabled]);

  // Get keyboard navigation configuration
  const getKeyboardConfig = useCallback(() => {
    return enableKeyboardNav ? state.keyboardConfig : { enabled: false };
  }, [enableKeyboardNav, state.keyboardConfig]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (announcementTimeoutRef.current) {
        clearTimeout(announcementTimeoutRef.current);
      }
    };
  }, []);

  return {
    // State
    ...state,

    // Methods
    announceProgressUpdate,
    announceAnswerSelection,
    announceTimerWarningUpdate,
    getAccessibilityProps,
    getColorScheme,
    shouldUseReducedMotion,
    getKeyboardConfig,

    // Utilities
    isScreenReaderEnabled: state.screenReaderEnabled,
    isHighContrastMode: state.highContrastMode,
  };
};
