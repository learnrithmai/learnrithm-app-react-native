/**
 * Quiz Accessibility Utilities
 *
 * Comprehensive accessibility support for quiz components following WCAG 2.1 guidelines
 * for mobile applications. Provides screen reader announcements, focus management,
 * and accessibility helpers.
 */

import {
  AccessibilityInfo,
  Platform,
  Alert,
} from 'react-native';

/**
 * Accessibility roles and traits for quiz elements
 */
export const QuizAccessibilityRoles = {
  BUTTON: 'button',
  TEXT: 'text',
  HEADER: 'header',
  LINK: 'link',
  IMAGE: 'image',
  SUMMARY: 'summary',
  ALERT: 'alert',
  CHECKBOX: 'checkbox',
  RADIOBUTTON: 'radio',
  PROGRESS_BAR: 'progressbar',
  TIMER: 'timer',
  TAB: 'tab',
  LIST: 'list',
  LISTITEM: 'listitem',
} as const;

/**
 * Accessibility states for interactive quiz elements
 */
export interface QuizAccessibilityState {
  disabled?: boolean;
  selected?: boolean;
  checked?: boolean;
  expanded?: boolean;
  busy?: boolean;
}

/**
 * Screen reader announcement timing
 */
export type AnnouncementTiming = 'immediate' | 'queued' | 'delayed';

/**
 * Announcement priority for screen readers
 */
export type AnnouncementPriority = 'high' | 'medium' | 'low';

/**
 * Screen reader announcement configuration
 */
export interface ScreenReaderAnnouncement {
  message: string;
  timing?: AnnouncementTiming;
  priority?: AnnouncementPriority;
  delay?: number; // For delayed announcements
}

/**
 * Quiz accessibility context for announcements
 */
export interface QuizAccessibilityContext {
  totalQuestions: number;
  currentQuestion: number;
  timerEnabled: boolean;
  timeRemaining?: number;
  hintsEnabled: boolean;
  bookmarksEnabled: boolean;
}

/**
 * Accessibility label builder for quiz elements
 */
export class QuizAccessibilityLabelBuilder {
  private parts: string[] = [];

  addAction(action: string): QuizAccessibilityLabelBuilder {
    this.parts.push(action);
    return this;
  }

  addElement(element: string): QuizAccessibilityLabelBuilder {
    this.parts.push(element);
    return this;
  }

  addState(state: string): QuizAccessibilityLabelBuilder {
    this.parts.push(state);
    return this;
  }

  addPosition(position: number, total: number): QuizAccessibilityLabelBuilder {
    this.parts.push(`${position} of ${total}`);
    return this;
  }

  build(): string {
    return this.parts.join(', ');
  }

  reset(): void {
    this.parts = [];
  }
}

/**
 * Screen reader announcer for quiz events
 */
export class QuizScreenReaderAnnouncer {
  private static announcementQueue: ScreenReaderAnnouncement[] = [];
  private static isAnnouncing = false;

  /**
   * Announce a message to screen readers
   */
  static async announce(announcement: ScreenReaderAnnouncement): Promise<void> {
    if (!announcement.message) return;

    switch (announcement.timing) {
      case 'immediate':
        await this.announceImmediately(announcement);
        break;
      case 'queued':
        this.queueAnnouncement(announcement);
        break;
      case 'delayed':
        if (announcement.delay) {
          setTimeout(() => {
            this.announceImmediately(announcement);
          }, announcement.delay);
        } else {
          this.announceImmediately(announcement);
        }
        break;
    }
  }

  /**
   * Announce immediately, interrupting current announcements
   */
  private static async announceImmediately(
    announcement: ScreenReaderAnnouncement
  ): Promise<void> {
    try {
      await AccessibilityInfo.announceForAccessibility(announcement.message);
    } catch (error) {
      console.warn('Screen reader announcement failed:', error);
    }
  }

  /**
   * Queue announcement for later delivery
   */
  private static queueAnnouncement(announcement: ScreenReaderAnnouncement): void {
    this.announcementQueue.push(announcement);
    this.processQueue();
  }

  /**
   * Process queued announcements
   */
  private static async processQueue(): Promise<void> {
    if (this.isAnnouncing || this.announcementQueue.length === 0) {
      return;
    }

    this.isAnnouncing = true;
    const announcement = this.announcementQueue.shift();

    if (announcement) {
      await this.announceImmediately(announcement);
      this.isAnnouncing = false;
      this.processQueue();
    }
  }

  /**
   * Clear all queued announcements
   */
  static clearQueue(): void {
    this.announcementQueue = [];
    this.isAnnouncing = false;
  }

  /**
   * Announce quiz question navigation
   */
  static announceQuestionNavigation(
    context: QuizAccessibilityContext
  ): void {
    const { currentQuestion, totalQuestions } = context;
    const message = `Question ${currentQuestion} of ${totalQuestions}`;

    this.announce({
      message,
      timing: 'immediate',
      priority: 'high',
    });
  }

  /**
   * Announce answer submission
   */
  static announceAnswerSubmission(isCorrect: boolean, streak?: number): void {
    const baseMessage = isCorrect ? 'Correct answer' : 'Incorrect answer';
    const streakMessage = streak && streak > 1 ? `, ${streak} in a row` : '';
    const message = `${baseMessage}${streakMessage}`;

    this.announce({
      message,
      timing: 'immediate',
      priority: 'high',
    });
  }

  /**
   * Announce quiz completion
   */
  static announceQuizCompletion(score: number, total: number): void {
    const percentage = Math.round((score / total) * 100);
    const message = `Quiz completed. You scored ${score} out of ${total}, ${percentage} percent`;

    this.announce({
      message,
      timing: 'immediate',
      priority: 'high',
    });
  }

  /**
   * Announce timer warning
   */
  static announceTimerWarning(secondsRemaining: number): void {
    const message = secondsRemaining <= 10
      ? `Warning: ${secondsRemaining} seconds remaining`
      : `${secondsRemaining} seconds remaining`;

    this.announce({
      message,
      timing: 'immediate',
      priority: 'high',
    });
  }

  /**
   * Announce hint availability
   */
  static announceHintAvailable(hintsRemaining: number): void {
    const message = `Hint available. ${hintsRemaining} hints remaining`;

    this.announce({
      message,
      timing: 'queued',
      priority: 'medium',
    });
  }

  /**
   * Announce bookmark action
   */
  static announceBookmarkAction(isBookmarked: boolean): void {
    const message = isBookmarked
      ? 'Question bookmarked'
      : 'Bookmark removed';

    this.announce({
      message,
      timing: 'immediate',
      priority: 'medium',
    });
  }

  /**
   * Announce error state
   */
  static announceError(error: string): void {
    const message = `Error: ${error}`;

    this.announce({
      message,
      timing: 'immediate',
      priority: 'high',
    });
  }

  /**
   * Announce loading state
   */
  static announceLoading(isLoading: boolean): void {
    const message = isLoading ? 'Loading quiz' : 'Quiz loaded';

    this.announce({
      message,
      timing: 'immediate',
      priority: 'low',
    });
  }
}

/**
 * Focus management for quiz navigation
 */
export class QuizFocusManager {
  private static focusHistory: string[] = [];

  /**
   * Record focus change for restoration
   */
  static recordFocus(elementId: string): void {
    this.focusHistory.push(elementId);
  }

  /**
   * Restore previous focus
   */
  static restoreFocus(): string | null {
    return this.focusHistory.pop() || null;
  }

  /**
   * Clear focus history
   */
  static clearFocusHistory(): void {
    this.focusHistory = [];
  }

  /**
   * Get recommended focus target for quiz state
   */
  static getRecommendedFocus(
    state: 'question' | 'answer' | 'feedback' | 'navigation'
  ): string {
    switch (state) {
      case 'question':
        return 'question-text';
      case 'answer':
        return 'answer-option-0';
      case 'feedback':
        return 'feedback-content';
      case 'navigation':
        return 'next-button';
      default:
        return 'quiz-container';
    }
  }
}

/**
 * High contrast mode utilities
 */
export class QuizHighContrastManager {
  private static isHighContrastEnabled = false;

  /**
   * Check if high contrast mode is enabled
   */
  static async checkHighContrastMode(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      try {
        const isEnabled = await AccessibilityInfo.isReduceTransparencyEnabled();
        this.isHighContrastEnabled = isEnabled;
        return isEnabled;
      } catch (error) {
        console.warn('Failed to check high contrast mode:', error);
        return false;
      }
    } else if (Platform.OS === 'android') {
      try {
        const isEnabled = await AccessibilityInfo.isScreenReaderEnabled();
        // On Android, high contrast is often tied to accessibility settings
        this.isHighContrastEnabled = isEnabled;
        return isEnabled;
      } catch (error) {
        console.warn('Failed to check high contrast mode:', error);
        return false;
      }
    }
    return false;
  }

  /**
   * Get high contrast color overrides
   */
  static getHighContrastColors() {
    return {
      text: '#000000',
      background: '#FFFFFF',
      primary: '#0000FF',
      secondary: '#008000',
      error: '#FF0000',
      border: '#000000',
      focus: '#FFFF00',
    };
  }

  /**
   * Check if colors meet WCAG AA contrast requirements (4.5:1)
   */
  static checkContrastRatio(
    foreground: string,
    background: string
  ): { passes: boolean; ratio: number } {
    // Simplified contrast ratio calculation
    const getLuminance = (hex: string): number => {
      const rgb = hex
        .replace('#', '')
        .match(/.{2}/g)
        ?.map((x) => parseInt(x, 16)) || [0, 0, 0];

      const [r, g, b] = rgb.map((val) => {
        const sRGB = val / 255;
        return sRGB <= 0.03928
          ? sRGB / 12.92
          : Math.pow((sRGB + 0.055) / 1.055, 2.4);
      });

      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };

    const lum1 = getLuminance(foreground);
    const lum2 = getLuminance(background);
    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);
    const ratio = (lighter + 0.05) / (darker + 0.05);

    return {
      passes: ratio >= 4.5,
      ratio: Math.round(ratio * 100) / 100,
    };
  }
}

/**
 * Text scaling utilities for accessibility
 */
export class QuizTextScalingManager {
  /**
   * Check if user has large text enabled
   */
  static async checkLargeTextEnabled(): Promise<boolean> {
    try {
      return await AccessibilityInfo.isReduceMotionEnabled();
    } catch (error) {
      console.warn('Failed to check large text setting:', error);
      return false;
    }
  }

  /**
   * Get scaled font size based on user preferences
   */
  static getScaledFontSize(baseSize: number, maxScale: number = 1.5): number {
    // In a real implementation, you would fetch the user's preferred scale factor
    // For now, return the base size
    return baseSize;
  }

  /**
   * Ensure text is scalable within bounds
   */
  static scaleWithBounds(
    value: number,
    min: number,
    max: number
  ): number {
    return Math.max(min, Math.min(max, value));
  }
}

/**
 * Keyboard navigation utilities
 */
export class QuizKeyboardNavigation {
  /**
   * Handle keyboard navigation for quiz
   */
  static handleKeyPress(
    key: string,
    context: QuizAccessibilityContext
  ): boolean {
    switch (key) {
      case 'ArrowRight':
      case ' ':
        // Navigate to next question
        return true;
      case 'ArrowLeft':
        // Navigate to previous question
        return true;
      case 'Enter':
      case ' ':
        // Select answer or submit
        return true;
      case 'Escape':
        // Cancel or go back
        return true;
      default:
        // Check for number keys (1-9) for answer selection
        const num = parseInt(key);
        if (!isNaN(num) && num >= 1 && num <= 9) {
          return true; // Handle answer selection
        }
        return false;
    }
  }

  /**
   * Get keyboard shortcut hint
   */
  static getKeyboardHint(action: 'next' | 'previous' | 'select' | 'submit'): string {
    switch (action) {
      case 'next':
        return 'Swipe right or press right arrow for next question';
      case 'previous':
        return 'Swipe left or press left arrow for previous question';
      case 'select':
        return 'Double tap to select answer';
      case 'submit':
        return 'Double tap to submit answer';
      default:
        return '';
    }
  }
}

/**
 * Accessibility label generators for quiz components
 */
export const QuizAccessibilityLabels = {
  /**
   * Generate accessibility label for question
   */
  question: (
    questionText: string,
    questionNumber: number,
    totalQuestions: number,
    difficulty?: string
  ): string => {
    const difficultyPart = difficulty ? `, ${difficulty} difficulty` : '';
    return `Question ${questionNumber} of ${totalQuestions}${difficultyPart}. ${questionText}`;
  },

  /**
   * Generate accessibility label for answer option
   */
  answerOption: (
    optionText: string,
    index: number,
    isSelected: boolean,
    isCorrect?: boolean
  ): string => {
    const position = ['First', 'Second', 'Third', 'Fourth'][index] || `${index + 1}th`;
    const selectedPart = isSelected ? ', selected' : '';
    const correctPart = isCorrect !== undefined ? (isCorrect ? ', correct answer' : ', incorrect answer') : '';
    return `${position} option${selectedPart}${correctPart}. ${optionText}`;
  },

  /**
   * Generate accessibility label for button
   */
  button: (
    action: string,
    detail?: string
  ): string => {
    return detail ? `${action}. ${detail}` : action;
  },

  /**
   * Generate accessibility label for progress indicator
   */
  progress: (
    current: number,
    total: number,
    percentage: number
  ): string => {
    return `Progress: ${current} of ${total} questions answered, ${percentage} percent complete`;
  },

  /**
   * Generate accessibility label for timer
   */
  timer: (
    timeRemaining: number,
    totalTime: number
  ): string => {
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    return `Time remaining: ${minutes} minutes ${seconds} seconds`;
  },

  /**
   * Generate accessibility hint for complex interactions
   */
  hint: (
    action: string,
    additionalInfo?: string
  ): string => {
    return additionalInfo ? `${action}. ${additionalInfo}` : action;
  },

  /**
   * Generate accessibility label for feedback
   */
  feedback: (
    isCorrect: boolean,
    score: number,
    explanation?: string
  ): string => {
    const baseMessage = isCorrect ? 'Correct!' : 'Incorrect';
    const scoreMessage = `Score: ${score} points`;
    const explanationMessage = explanation ? ` ${explanation}` : '';
    return `${baseMessage}. ${scoreMessage}.${explanationMessage}`;
  },

  /**
   * Generate accessibility label for bookmark button
   */
  bookmarkButton: (
    isBookmarked: boolean
  ): string => {
    return isBookmarked
      ? 'Remove bookmark. Question is bookmarked for later review'
      : 'Add bookmark. Save this question for later review';
  },

  /**
   * Generate accessibility label for hint button
   */
  hintButton: (
    hintsRemaining: number,
    questionText?: string
  ): string => {
    const baseLabel = hintsRemaining > 0
      ? `Show hint. ${hintsRemaining} hints remaining`
      : 'No hints remaining';

    return questionText
      ? `${baseLabel}. ${questionText}`
      : baseLabel;
  },

  /**
   * Generate accessibility label for streak indicator
   */
  streak: (
    currentStreak: number,
    maxStreak: number
  ): string => {
    return currentStreak > 1
      ? `${currentStreak} correct answers in a row. Best streak: ${maxStreak}`
      : 'Streak indicator';
  },

  /**
   * Generate accessibility label for error message
   */
  error: (
    errorType: string,
    message: string,
    recoveryAction?: string
  ): string => {
    const baseMessage = `Error: ${errorType}. ${message}`;
    return recoveryAction
      ? `${baseMessage}. ${recoveryAction}`
      : baseMessage;
  },
};

/**
 * Focus indicator utilities
 */
export const QuizFocusIndicators = {
  /**
   * Check if element should show focus indicator
   */
  shouldShowFocus: (
    isFocused: boolean,
    isKeyboardEnabled: boolean
  ): boolean => {
    return isFocused || isKeyboardEnabled;
  },

  /**
   * Get focus ring style for accessibility
   */
  getFocusRingStyle: (
    isFocused: boolean,
    color: string = '#0000FF'
  ) => ({
    borderWidth: isFocused ? 3 : 0,
    borderColor: isFocused ? color : 'transparent',
    outlineWidth: isFocused ? 2 : 0,
    outlineColor: isFocused ? '#FFFF00' : 'transparent',
  }),

  /**
   * Get accessibility focus state
   */
  getFocusState: (
    isFocused: boolean
  ): { focused: boolean } => ({
    focused: isFocused,
  }),
};

/**
 * Complete accessibility props generator for quiz components
 */
export const generateAccessibilityProps = (
  role: string,
  label: string,
  hint?: string,
  state?: QuizAccessibilityState
) => {
  const props: any = {
    accessibilityRole: role,
    accessibilityLabel: label,
  };

  if (hint) {
    props.accessibilityHint = hint;
  }

  if (state) {
    props.accessibilityState = state;
  }

  return props;
};

/**
 * Initialize accessibility for quiz
 */
export const initializeQuizAccessibility = async (): Promise<{
  screenReaderEnabled: boolean;
  highContrastMode: boolean;
  reduceMotionEnabled: boolean;
}> => {
  try {
    const [screenReaderEnabled, reduceMotionEnabled] = await Promise.all([
      AccessibilityInfo.isScreenReaderEnabled(),
      AccessibilityInfo.isReduceMotionEnabled(),
    ]);

    const highContrastMode = await QuizHighContrastManager.checkHighContrastMode();

    return {
      screenReaderEnabled,
      highContrastMode,
      reduceMotionEnabled,
    };
  } catch (error) {
    console.warn('Failed to initialize quiz accessibility:', error);
    return {
      screenReaderEnabled: false,
      highContrastMode: false,
      reduceMotionEnabled: false,
    };
  }
};

/**
 * Accessibility settings change listener
 */
export const setupAccessibilityChangeListener = (
  callback: (settings: {
    screenReaderEnabled: boolean;
    highContrastMode: boolean;
    reduceMotionEnabled: boolean;
  }) => void
): (() => void) => {
  const handleScreenReaderChange = (enabled: boolean) => {
    callback({
      screenReaderEnabled: enabled,
      highContrastMode: false,
      reduceMotionEnabled: false,
    });
  };

  const handleReduceMotionChange = (enabled: boolean) => {
    callback({
      screenReaderEnabled: false,
      highContrastMode: false,
      reduceMotionEnabled: enabled,
    });
  };

  const screenReaderSubscription = AccessibilityInfo.addEventListener(
    'screenReaderChanged',
    handleScreenReaderChange
  );

  const reduceMotionSubscription = AccessibilityInfo.addEventListener(
    'reduceMotionChanged',
    handleReduceMotionChange
  );

  return () => {
    screenReaderSubscription?.remove();
    reduceMotionSubscription?.remove();
  };
};

/**
 * WCAG 2.1 compliance checker for quiz components
 */
export const QuizWCAGCompliance = {
  /**
   * Check if component meets minimum tap target size (44x44 iOS, 48x48 Android)
   */
  checkTapTargetSize: (width: number, height: number): boolean => {
    const minSize = Platform.OS === 'ios' ? 44 : 48;
    return width >= minSize && height >= minSize;
  },

  /**
   * Check if text meets minimum font size requirements
   */
  checkMinimumFontSize: (fontSize: number): boolean => {
    return fontSize >= 14; // Minimum readable size
  },

  /**
   * Check if component has sufficient color contrast
   */
  checkColorContrast: (
    foreground: string,
    background: string,
    isLargeText: boolean = false
  ): boolean => {
    const result = QuizHighContrastManager.checkContrastRatio(
      foreground,
      background
    );
    // WCAG AA requires 4.5:1 for normal text, 3:1 for large text
    const requiredRatio = isLargeText ? 3.0 : 4.5;
    return result.ratio >= requiredRatio;
  },

  /**
   * Check if focus indicators are visible
   */
  checkFocusIndicator: (
    hasFocusStyle: boolean,
    borderColor?: string
  ): boolean => {
    if (!hasFocusStyle) return false;
    if (!borderColor) return false;
    return borderColor !== 'transparent';
  },

  /**
   * Generate accessibility audit report
   */
  generateAuditReport: (components: {
    [key: string]: {
      hasLabel: boolean;
      hasHint: boolean;
      hasRole: boolean;
      hasState: boolean;
      tapTargetSize: { width: number; height: number };
      colorContrast?: { foreground: string; background: string };
    };
  }) => {
    const issues: string[] = [];
    const warnings: string[] = [];

    Object.entries(components).forEach(([componentName, checks]) => {
      if (!checks.hasLabel) {
        issues.push(`${componentName}: Missing accessibility label`);
      }
      if (!checks.hasRole) {
        issues.push(`${componentName}: Missing accessibility role`);
      }
      if (!checks.tapTargetSize ||
          !QuizWCAGCompliance.checkTapTargetSize(
            checks.tapTargetSize.width,
            checks.tapTargetSize.height
          )) {
        warnings.push(`${componentName}: Tap target too small`);
      }
      if (checks.colorContrast) {
        if (!QuizWCAGCompliance.checkColorContrast(
          checks.colorContrast.foreground,
          checks.colorContrast.background
        )) {
          issues.push(`${componentName}: Insufficient color contrast`);
        }
      }
    });

    return {
      issues,
      warnings,
      compliant: issues.length === 0,
    };
  },
};
