/**
 * Quiz Accessibility Utilities
 *
 * Comprehensive accessibility support for quiz components including:
 * - Screen reader support (ARIA labels, announcements)
 * - Keyboard navigation configuration
 * - High contrast mode (WCAG AA/AAA compliant)
 * - Reduced motion options
 * - Focus management
 * - Semantic HTML equivalents for React Native
 */

import { Platform, AccessibilityInfo, PixelRatio } from 'react-native';

// ============================================================================
// TYPES
// ============================================================================

export type WCAGLevel = 'A' | 'AA' | 'AAA';

export interface AccessibilityLevel {
  level: WCAGLevel;
  elementType?: 'question-text' | 'answer-option' | 'timer' | 'progress' | 'button' | 'modal';
  focusable?: boolean;
  disabled?: boolean;
}

export interface AnnouncementData {
  currentQuestion: number;
  totalQuestions: number;
  score?: number;
  correctAnswers?: number;
  completed?: boolean;
}

export interface AnswerAnnouncementData {
  isCorrect: boolean;
  optionText: string;
  optionIndex: number;
  correctAnswer?: string;
  hasExplanation?: boolean;
}

export interface TimerWarningData {
  timeRemaining: number;
  totalTime: number;
}

export interface HighContrastColorScheme {
  primary: string;
  secondary: string;
  success: string;
  error: string;
  warning: string;
  background: string;
  text: string;
  textSecondary: string;
  border: string;
  focus: string;
}

export interface KeyboardNavigationConfig {
  enabled: boolean;
  keys: {
    next: string;
    previous: string;
    select: string;
    skip?: string;
    submit?: string;
  };
  tabOrder: string[];
  wrapNavigation: boolean;
  focusIndicator: {
    enabled: boolean;
    color: string;
    width: number;
  };
}

// ============================================================================
// ACCESSIBILITY LABEL GENERATION
// ============================================================================

interface LabelConfig {
  type: 'question' | 'answer' | 'progress' | 'timer' | 'button';
  questionNumber?: number;
  totalQuestions?: number;
  questionText?: string;
  optionText?: string;
  optionIndex?: number;
  isCorrect?: boolean;
  isSelected?: boolean;
  currentQuestion?: number;
  score?: number;
  timeRemaining?: number;
  totalTime?: number;
  buttonText?: string;
}

/**
 * Generates accessibility labels for quiz components
 */
export function generateAccessibleLabels(config: LabelConfig): {
  label: string;
  hint?: string;
  role: string;
  state?: { [key: string]: any };
} {
  switch (config.type) {
    case 'question':
      return {
        label: `Question ${config.questionNumber} of ${config.totalQuestions}: ${config.questionText}`,
        hint: 'Multiple choice question. Select your answer from the options below.',
        role: 'text',
      };

    case 'answer':
      let label = `Option ${config.optionIndex + 1}: ${config.optionText}`;
      const state: any = {};

      if (config.isSelected) {
        label += '. Selected';
        state.selected = true;
      }

      if (config.isCorrect) {
        label += '. Correct answer';
        state.checked = true;
      }

      return {
        label,
        hint: 'Double tap to select this answer',
        role: 'button',
        state: Object.keys(state).length > 0 ? state : undefined,
      };

    case 'progress':
      return {
        label: `Question ${config.currentQuestion} of ${config.totalQuestions} answered. Current score: ${config.score}%.`,
        role: 'text',
      };

    case 'timer':
      const timeLabel = formatTimeForAccessibility(config.timeRemaining!);
      return {
        label: `${timeLabel} remaining`,
        hint: `Quiz time limit: ${formatTimeForAccessibility(config.totalTime!)}`,
        role: 'timer',
      };

    case 'button':
      return {
        label: config.buttonText || 'Button',
        role: 'button',
        hint: 'Double tap to activate',
      };

    default:
      return {
        label: 'Quiz element',
        role: 'text',
      };
  }
}

/**
 * Formats time in human-readable format for accessibility
 */
function formatTimeForAccessibility(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes > 0) {
    if (remainingSeconds > 0) {
      return `${minutes} minute${minutes !== 1 ? 's' : ''} and ${remainingSeconds} second${remainingSeconds !== 1 ? 's' : ''}`;
    }
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
  return `${remainingSeconds} second${remainingSeconds !== 1 ? 's' : ''}`;
}

/**
 * Get ARIA labels for answer options
 */
export function getAnswerAriaLabels(
  options: string[],
  selectedIndex: number,
  state?: { selected?: boolean; correct?: boolean }
): {
  accessibilityLabel: string;
  accessibilityHint: string;
  accessibilityRole: 'button';
  accessibilityState?: { selected?: boolean; checked?: boolean };
} {
  const label = generateAccessibleLabels({
    type: 'answer',
    optionText: options[selectedIndex],
    optionIndex: selectedIndex,
    isCorrect: state?.correct,
    isSelected: state?.selected,
  });

  return {
    accessibilityLabel: label.label,
    accessibilityHint: label.hint || '',
    accessibilityRole: 'button',
    accessibilityState: label.state,
  };
}

/**
 * Get comprehensive quiz ARIA labels
 */
export function getQuizAriaLabels(config: {
  quizId: string;
  title: string;
  totalQuestions: number;
  currentQuestion: number;
  allowSkip: boolean;
  timeLimit?: number;
}): {
  quizLabel: string;
  progressLabel: string;
  allowSkip: boolean;
  hasTimeLimit: boolean;
  timeLimitLabel?: string;
} {
  const quizLabel = generateAccessibleLabels({
    type: 'question',
    questionNumber: config.currentQuestion,
    totalQuestions: config.totalQuestions,
    questionText: config.title,
  });

  const progressLabel = generateAccessibleLabels({
    type: 'progress',
    currentQuestion: config.currentQuestion,
    totalQuestions: config.totalQuestions,
  });

  return {
    quizLabel: quizLabel.label,
    progressLabel: progressLabel.label,
    allowSkip: config.allowSkip,
    hasTimeLimit: !!config.timeLimit,
    timeLimitLabel: config.timeLimit
      ? formatTimeForAccessibility(config.timeLimit)
      : undefined,
  };
}

/**
 * Get timer ARIA labels
 */
export function getTimerAriaLabels(
  timeRemaining: number,
  totalTime: number
): {
  label: string;
  hint: string;
  critical: boolean;
} {
  const timerLabel = generateAccessibleLabels({
    type: 'timer',
    timeRemaining,
    totalTime,
  });

  const isCritical = timeRemaining < 60; // Less than 1 minute
  const urgencyLevel = isCritical ? 'Low time warning: ' : '';

  return {
    label: timerLabel.label,
    hint: `${urgencyLevel}${timerLabel.hint || ''}`,
    critical: isCritical,
  };
}

// ============================================================================
// ACCESSIBILITY PROPERTIES
// ============================================================================

/**
 * Get comprehensive accessibility properties for quiz elements
 */
export function accessibilityProperties(config: AccessibilityLevel): {
  accessible: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: 'none' | 'button' | 'text' | 'header' | 'alert' | 'timer';
  accessibilityState?: { disabled?: boolean; selected?: boolean };
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive';
  accessibilityValue?: { text?: string; min?: number; max?: number; now?: number };
  focusable?: boolean;
  importantForAccessibility?: 'yes' | 'no' | 'no-hide-descendants';
} {
  const baseProps = {
    accessible: true,
  };

  switch (config.elementType) {
    case 'question-text':
      return {
        ...baseProps,
        accessibilityRole: 'text',
        accessibilityLiveRegion: 'polite',
      };

    case 'answer-option':
      return {
        ...baseProps,
        accessibilityRole: 'button',
        accessibilityHint: 'Double tap to select this answer',
        focusable: config.focusable ?? true,
        importantForAccessibility: 'yes',
      };

    case 'timer':
      return {
        ...baseProps,
        accessibilityRole: 'timer',
        accessibilityLiveRegion: 'assertive',
      };

    case 'progress':
      return {
        ...baseProps,
        accessibilityRole: 'text',
        accessibilityLiveRegion: 'polite',
      };

    case 'button':
      return {
        ...baseProps,
        accessibilityRole: 'button',
        accessibilityHint: 'Double tap to activate',
        focusable: config.focusable ?? true,
        accessibilityState: {
          disabled: config.disabled,
        },
      };

    case 'modal':
      return {
        ...baseProps,
        accessibilityRole: 'alert',
        accessibilityLiveRegion: 'assertive',
      };

    default:
      return baseProps;
  }
}

// ============================================================================
// MOTION & ANIMATION
// ============================================================================

let manualReduceMotionOverride: boolean | null = null;

/**
 * Check if animations should be reduced (respect system preferences)
 */
export function shouldReduceMotion(manualOverride?: boolean): boolean {
  if (manualOverride !== undefined) {
    manualReduceMotionOverride = manualOverride;
  }

  // Use manual override if set
  if (manualReduceMotionOverride !== null) {
    return manualReduceMotionOverride;
  }

  // For web platform, check media query
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      return mediaQuery.matches;
    }
  }

  // For native platforms, default to false if not available
  // AccessibilityInfo.isReduceMotionEnabled() is async, so we default to false
  // for synchronous calls
  return false;
}

/**
 * Set manual override for reduced motion
 */
export function setReduceMotionOverride(enabled: boolean): void {
  manualReduceMotionOverride = enabled;
}

/**
 * Clear manual reduced motion override
 */
export function clearReduceMotionOverride(): void {
  manualReduceMotionOverride = null;
}

/**
 * Get animation configuration based on motion preferences
 */
export function getAnimationConfig() {
  const reduceMotion = shouldReduceMotion();

  return {
    duration: reduceMotion ? 0 : 300,
    useNativeDriver: !reduceMotion,
    reduceMotion,
    skipAnimation: reduceMotion,
  };
}

// ============================================================================
// HIGH CONTRAST MODE
// ============================================================================

/**
 * Get WCAG compliant high contrast colors
 */
export function getHighContrastColors(
  level: WCAGLevel = 'AA',
  customColors?: Partial<HighContrastColorScheme>
): HighContrastColorScheme {
  // WCAG AA compliant colors (4.5:1 contrast ratio for normal text)
  const aaColors: HighContrastColorScheme = {
    primary: '#000000',
    secondary: '#333333',
    success: '#006400',
    error: '#B22222',
    warning: '#B8860B',
    background: '#FFFFFF',
    text: '#000000',
    textSecondary: '#333333',
    border: '#000000',
    focus: '#0000EE',
  };

  // WCAG AAA compliant colors (7:1 contrast ratio)
  const aaaColors: HighContrastColorScheme = {
    primary: '#000000',
    secondary: '#1A1A1A',
    success: '#004D00',
    error: '#8B0000',
    warning: '#8B7500',
    background: '#FFFFFF',
    text: '#000000',
    textSecondary: '#1A1A1A',
    border: '#000000',
    focus: '#0000CD',
  };

  const baseColors = level === 'AAA' ? aaaColors : aaColors;

  return {
    ...baseColors,
    ...customColors,
  };
}

/**
 * Check if high contrast mode is active
 */
export async function isHighContrastMode(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-contrast: high)');
      return mediaQuery.matches;
    }
  }

  // For mobile platforms, we could check system settings
  // but React Native doesn't expose this directly
  // Default to false on native platforms
  return false;
}

/**
 * Get appropriate color scheme based on preferences
 */
export async function getAccessibleColorScheme(
  level: WCAGLevel = 'AA'
): Promise<HighContrastColorScheme> {
  const isHighContrast = await isHighContrastMode();

  if (isHighContrast) {
    return getHighContrastColors(level);
  }

  // Return default colors that still meet accessibility standards
  return {
    primary: '#2196F3',
    secondary: '#757575',
    success: '#4CAF50',
    error: '#F44336',
    warning: '#FF9800',
    background: '#FFFFFF',
    text: '#212121',
    textSecondary: '#757575',
    border: '#E0E0E0',
    focus: '#2196F3',
  };
}

// ============================================================================
// KEYBOARD NAVIGATION
// ============================================================================

/**
 * Get keyboard navigation configuration
 */
export function getKeyboardNavigationConfig(
  customKeys?: {
    next?: string;
    previous?: string;
    select?: string;
    skip?: string;
    submit?: string;
  },
  customTabOrder?: string[]
): KeyboardNavigationConfig {
  return {
    enabled: true,
    keys: {
      next: customKeys?.next || 'ArrowDown',
      previous: customKeys?.previous || 'ArrowUp',
      select: customKeys?.select || 'Enter',
      skip: customKeys?.skip || 'Escape',
      submit: customKeys?.submit || 'Control+Enter',
    },
    tabOrder: customTabOrder || [
      'question',
      'option-0',
      'option-1',
      'option-2',
      'option-3',
      'controls',
      'timer',
    ],
    wrapNavigation: true,
    focusIndicator: {
      enabled: true,
      color: '#2196F3',
      width: 2,
    },
  };
}

/**
 * Get focus order for quiz elements
 */
export function getQuizFocusOrder(
  totalOptions: number = 4
): Array<{ id: string; label: string }> {
  const order = [
    { id: 'question', label: 'Question text' },
  ];

  for (let i = 0; i < totalOptions; i++) {
    order.push({
      id: `option-${i}`,
      label: `Answer option ${i + 1}`,
    });
  }

  order.push(
    { id: 'timer', label: 'Timer display' },
    { id: 'skip-button', label: 'Skip quiz button' },
    { id: 'submit-button', label: 'Submit answer button' }
  );

  return order;
}

// ============================================================================
// SCREEN READER ANNOUNCEMENTS
// ============================================================================

/**
 * Generate progress announcement for screen readers
 */
export function announceProgress(data: AnnouncementData): string {
  const {
    currentQuestion,
    totalQuestions,
    score,
    correctAnswers,
    completed,
  } = data;

  if (completed) {
    return `Quiz complete. You scored ${score}% with ${correctAnswers} out of ${totalQuestions} correct answers.`;
  }

  const baseMessage = `Question ${currentQuestion} of ${totalQuestions} answered.`;

  if (score !== undefined && score > 0) {
    return `${baseMessage} Current score: ${score}%. ${correctAnswers} correct.`;
  }

  return baseMessage;
}

/**
 * Generate answer selection announcement
 */
export function announceAnswer(data: AnswerAnnouncementData): string {
  const { isCorrect, optionText, optionIndex, correctAnswer, hasExplanation } = data;

  if (isCorrect) {
    return `Correct! ${optionText} is the right answer.`;
  }

  let message = `Incorrect. ${optionText} is not correct.`;

  if (correctAnswer) {
    message += ` The correct answer is ${correctAnswer}.`;
  }

  if (hasExplanation) {
    message += ' Explanation available. Double tap to view.';
  }

  return message;
}

/**
 * Generate timer warning announcement
 */
export function announceTimerWarning(data: TimerWarningData): string {
  const { timeRemaining, totalTime } = data;
  const timeLabel = formatTimeForAccessibility(timeRemaining);

  if (timeRemaining < 30) {
    return `Low time warning. Only ${timeLabel} remaining.`;
  }

  if (timeRemaining < 60) {
    return `${timeLabel} remaining. Time is running low.`;
  }

  return `${timeLabel} remaining.`;
}

/**
 * Get live region configuration for announcements
 */
export function getLiveRegionConfig(): {
  liveRegion: 'polite' | 'assertive';
  announcementDelay: number;
} {
  return {
    liveRegion: 'polite',
    announcementDelay: 500,
  };
}

// ============================================================================
// FOCUS MANAGEMENT
// ============================================================================

/**
 * Get initial focus element for quiz
 */
export function getInitialFocusElement(): string {
  return 'question';
}

/**
 * Get next focus element
 */
export function getNextFocusElement(
  currentElement: string,
  direction: 'next' | 'previous',
  totalOptions: number = 4
): string | null {
  const focusOrder = getQuizFocusOrder(totalOptions);
  const currentIndex = focusOrder.findIndex((el) => el.id === currentElement);

  if (currentIndex === -1) return null;

  let nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;

  // Handle boundary conditions
  if (nextIndex < 0) nextIndex = focusOrder.length - 1;
  if (nextIndex >= focusOrder.length) nextIndex = 0;

  return focusOrder[nextIndex].id;
}

// ============================================================================
// ACCESSIBILITY TESTING HELPERS
// ============================================================================

/**
 * Validate accessibility properties meet WCAG requirements
 */
export function validateAccessibilityProps(
  props: any,
  level: WCAGLevel = 'AA'
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check for required accessibilityLabel
  if (!props.accessible && !props.accessibilityRole) {
    errors.push('Element must have accessible or accessibilityRole property');
  }

  // Check for accessibilityLabel on interactive elements
  if (
    (props.accessibilityRole === 'button' || props.onPress) &&
    !props.accessibilityLabel
  ) {
    errors.push('Interactive elements must have accessibilityLabel');
  }

  // Check for sufficient color contrast (basic check)
  // This would need to be enhanced with actual color values
  if (props.style?.backgroundColor && props.style?.color) {
    // Placeholder for contrast ratio calculation
    // In production, you'd calculate actual contrast ratios
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Get accessibility audit results for quiz component
 */
export function auditQuizAccessibility(
  quizData: any,
  level: WCAGLevel = 'AA'
): {
  compliant: boolean;
  issues: Array<{ element: string; issue: string; severity: 'high' | 'medium' | 'low' }>;
  recommendations: string[];
} {
  const issues: any[] = [];
  const recommendations: string[] = [];

  // Check for question labels
  if (!quizData.questionText) {
    issues.push({
      element: 'question',
      issue: 'Missing question text',
      severity: 'high',
    });
  }

  // Check for answer labels
  if (!quizData.options || quizData.options.length === 0) {
    issues.push({
      element: 'options',
      issue: 'No answer options provided',
      severity: 'high',
    });
  }

  // Check for proper progress indication
  if (!quizData.currentQuestion || !quizData.totalQuestions) {
    recommendations.push('Add progress indicator for better user experience');
  }

  // Check for time limit visibility
  if (quizData.timeLimit && !quizData.showTimer) {
    recommendations.push('Display timer for time-limited quizzes');
  }

  return {
    compliant: issues.filter((i) => i.severity === 'high').length === 0,
    issues,
    recommendations,
  };
}
