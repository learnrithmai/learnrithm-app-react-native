/**
 * Enhanced Quiz Accessibility Utilities
 *
 * Comprehensive accessibility support for quiz components including:
 * - Advanced screen reader announcements
 * - Focus management system
 * - Keyboard navigation helpers
 * - Touch target optimization
 * - Color contrast validation
 * - High contrast mode support
 */

import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Dimensions,
} from 'react-native';

// ============================================================================
// SCREEN READER MANAGEMENT
// ============================================================================

/**
 * Advanced screen reader announcer with priority queuing
 */
export class EnhancedScreenReaderAnnouncer {
  private static announcementQueue: Array<{
    message: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    timestamp: number;
  }> = [];
  private static isAnnouncing = false;
  private static minAnnouncementInterval = 1000; // 1 second between announcements

  /**
   * Announce with priority queuing
   */
  static async announce(
    message: string,
    priority: 'critical' | 'high' | 'medium' | 'low' = 'medium',
    interrupt = false
  ): Promise<void> {
    if (!message?.trim()) return;

    const announcement = {
      message: message.trim(),
      priority,
      timestamp: Date.now(),
    };

    // Critical announcements interrupt immediately
    if (priority === 'critical' || interrupt) {
      await this.announceImmediately(announcement.message);
      this.announcementQueue = []; // Clear queue on critical announcement
      return;
    }

    // Add to queue based on priority
    this.insertByPriority(announcement);
    this.processQueue();
  }

  /**
   * Insert announcement into queue based on priority
   */
  private static insertByPriority(announcement: {
    message: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    timestamp: number;
  }): void {
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    let inserted = false;

    for (let i = 0; i < this.announcementQueue.length; i++) {
      if (priorityOrder[announcement.priority] < priorityOrder[this.announcementQueue[i].priority]) {
        this.announcementQueue.splice(i, 0, announcement);
        inserted = true;
        break;
      }
    }

    if (!inserted) {
      this.announcementQueue.push(announcement);
    }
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
      await this.announceImmediately(announcement.message);

      // Wait before next announcement
      setTimeout(() => {
        this.isAnnouncing = false;
        this.processQueue();
      }, this.minAnnouncementInterval);
    } else {
      this.isAnnouncing = false;
    }
  }

  /**
   * Announce immediately
   */
  private static async announceImmediately(message: string): Promise<void> {
    try {
      await AccessibilityInfo.announceForAccessibility(message);
    } catch (error) {
      console.warn('[Accessibility] Screen reader announcement failed:', error);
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
   * Announce quiz progress with detailed context
   */
  static announceQuizProgress(context: {
    currentQuestion: number;
    totalQuestions: number;
    score?: number;
    accuracy?: number;
    streak?: number;
    timeRemaining?: number;
  }): void {
    const parts: string[] = [];

    // Question progress
    parts.push(`Question ${context.currentQuestion} of ${context.totalQuestions}`);

    // Score and accuracy if provided
    if (context.score !== undefined) {
      parts.push(`Current score: ${context.score}`);
    }

    if (context.accuracy !== undefined) {
      parts.push(`Accuracy: ${context.accuracy}%`);
    }

    // Streak announcement
    if (context.streak !== undefined && context.streak >= 3) {
      parts.push(`${context.streak} answer streak!`);
    }

    // Time warning
    if (context.timeRemaining !== undefined && context.timeRemaining < 60) {
      parts.push(`Warning: ${context.timeRemaining} seconds remaining`);
    }

    this.announce(parts.join('. '), 'high');
  }

  /**
   * Announce answer feedback with detailed explanation
   */
  static announceAnswerFeedback(context: {
    isCorrect: boolean;
    optionText: string;
    correctAnswer: string;
    explanation?: string;
    streak?: number;
    points?: number;
  }): void {
    const parts: string[] = [];

    if (context.isCorrect) {
      parts.push('Correct answer!');
      if (context.points) {
        parts.push(`You earned ${context.points} points`);
      }
      if (context.streak !== undefined && context.streak >= 3) {
        parts.push(`${context.streak} answer streak!`);
      }
    } else {
      parts.push('Incorrect answer');
      parts.push(`You selected: ${context.optionText}`);
      parts.push(`Correct answer: ${context.correctAnswer}`);

      if (context.explanation) {
        parts.push(`Explanation: ${context.explanation.substring(0, 100)}...`);
      }
    }

    this.announce(parts.join('. '), context.isCorrect ? 'high' : 'critical');
  }
}

// ============================================================================
// FOCUS MANAGEMENT
// ============================================================================

/**
 * Focus management system for quiz navigation
 */
export class QuizFocusManager {
  private static focusStack: Array<{ elementId: string; timestamp: number }> = [];
  private static currentFocus: string | null = null;

  /**
   * Set focus to an element
   */
  static async setFocus(elementId: string): Promise<boolean> {
    try {
      // @ts-ignore - setAccessibilityFocus is available in React Native
      await AccessibilityInfo.setAccessibilityFocus?.(elementId);

      this.currentFocus = elementId;
      this.focusStack.push({ elementId, timestamp: Date.now() });

      console.log('[Accessibility] Focus set to:', elementId);
      return true;
    } catch (error) {
      console.warn('[Accessibility] Failed to set focus:', error);
      return false;
    }
  }

  /**
   * Move to next focusable element
   */
  static async moveFocusNext(elementOrder: string[]): Promise<boolean> {
    if (!this.currentFocus) {
      return this.setFocus(elementOrder[0]);
    }

    const currentIndex = elementOrder.indexOf(this.currentFocus);
    if (currentIndex < elementOrder.length - 1) {
      return this.setFocus(elementOrder[currentIndex + 1]);
    }

    return false;
  }

  /**
   * Move to previous focusable element
   */
  static async moveFocusPrevious(elementOrder: string[]): Promise<boolean> {
    if (!this.currentFocus) {
      return this.setFocus(elementOrder[0]);
    }

    const currentIndex = elementOrder.indexOf(this.currentFocus);
    if (currentIndex > 0) {
      return this.setFocus(elementOrder[currentIndex - 1]);
    }

    return false;
  }

  /**
   * Get current focused element
   */
  static getCurrentFocus(): string | null {
    return this.currentFocus;
  }

  /**
   * Clear focus stack
   */
  static clearFocusStack(): void {
    this.focusStack = [];
    this.currentFocus = null;
  }

  /**
   * Restore focus from stack
   */
  static async restoreFocus(): Promise<boolean> {
    if (this.focusStack.length > 1) {
      // Remove current focus
      this.focusStack.pop();

      // Get previous focus
      const previousFocus = this.focusStack[this.focusStack.length - 1];
      if (previousFocus) {
        return this.setFocus(previousFocus.elementId);
      }
    }

    return false;
  }
}

// ============================================================================
// TOUCH TARGET OPTIMIZATION
// ============================================================================

/**
 * Get optimized touch target size for accessibility
 */
export function getAccessibleTouchTargetSize(
  elementType: 'button' | 'touchable' | 'icon' | 'small'
): { width: number; height: number; minHeight: number } {
  const minTouchTarget = 44; // WCAG 2.1 Level AAA recommendation

  switch (elementType) {
    case 'button':
      return {
        width: Math.max(120, minTouchTarget),
        height: Math.max(48, minTouchTarget),
        minHeight: minTouchTarget,
      };

    case 'touchable':
      return {
        width: Math.max(minTouchTarget, 44),
        height: Math.max(minTouchTarget, 44),
        minHeight: minTouchTarget,
      };

    case 'icon':
      return {
        width: Math.max(48, minTouchTarget),
        height: Math.max(48, minTouchTarget),
        minHeight: minTouchTarget,
      };

    case 'small':
      return {
        width: Math.max(40, minTouchTarget),
        height: Math.max(40, minTouchTarget),
        minHeight: minTouchTarget,
      };

    default:
      return {
        width: minTouchTarget,
        height: minTouchTarget,
        minHeight: minTouchTarget,
      };
  }
}

/**
 * Validate if touch target meets accessibility requirements
 */
export function validateTouchTargetSize(
  width: number,
  height: number
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  const minSize = 44;

  if (width < minSize) {
    issues.push(`Width ${width}px is below minimum ${minSize}px`);
  }

  if (height < minSize) {
    issues.push(`Height ${height}px is below minimum ${minSize}px`);
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

// ============================================================================
// COLOR CONTRAST VALIDATION
// ============================================================================

/**
 * Calculate relative luminance of a color (for contrast calculations)
 */
export function calculateLuminance(hexColor: string): number {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16) / 255;
  const g = parseInt(hex.substr(2, 2), 16) / 255;
  const b = parseInt(hex.substr(4, 2), 16) / 255;

  const sRGB = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  const R = sRGB(r);
  const G = sRGB(g);
  const B = sRGB(b);

  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Calculate contrast ratio between two colors
 */
export function calculateContrastRatio(
  foreground: string,
  background: string
): number {
  const lum1 = calculateLuminance(foreground);
  const lum2 = calculateLuminance(background);

  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Validate color contrast against WCAG standards
 */
export function validateColorContrast(
  foreground: string,
  background: string,
  level: 'AA' | 'AAA' = 'AA',
  fontSize: number = 16,
  fontWeight: 'normal' | 'bold' = 'normal'
): { valid: boolean; ratio: number; required: number; issues: string[] } {
  const contrast = calculateContrastRatio(foreground, background);
  const issues: string[] = [];

  // Determine if large text (18pt or 14pt bold)
  const isLargeText = fontSize >= 18 || (fontSize >= 14 && fontWeight === 'bold');

  // WCAG requirements
  const requirements = {
    AA: isLargeText ? 3.0 : 4.5,
    AAA: isLargeText ? 4.5 : 7.0,
  };

  const required = requirements[level];

  if (contrast < required) {
    issues.push(
      `Contrast ratio ${contrast.toFixed(2)}:1 is below ${level} requirement of ${required}:1`
    );
  }

  return {
    valid: issues.length === 0,
    ratio: contrast,
    required,
    issues,
  };
}

// ============================================================================
// ACCESSIBILITY TESTING UTILITIES
// ============================================================================

/**
 * Comprehensive accessibility check for quiz components
 */
export function performAccessibilityAudit(componentConfig: {
  componentName: string;
  hasAccessibleLabels: boolean;
  hasAccessibleHints: boolean;
  hasAccessibleRoles: boolean;
  touchTargets: { width: number; height: number; id: string }[];
  colorContrasts?: { foreground: string; background: string; id: string }[];
}): {
  passed: boolean;
  issues: string[];
  warnings: string[];
  recommendations: string[];
} {
  const issues: string[] = [];
  const warnings: string[] = [];
  const recommendations: string[] = [];

  // Check accessibility labels
  if (!componentConfig.hasAccessibleLabels) {
    issues.push('Missing accessibility labels on interactive elements');
  }

  // Check accessibility hints
  if (!componentConfig.hasAccessibleHints) {
    recommendations.push('Consider adding accessibility hints for complex interactions');
  }

  // Check accessibility roles
  if (!componentConfig.hasAccessibleRoles) {
    warnings.push('Some elements may be missing accessibility roles');
  }

  // Validate touch targets
  componentConfig.touchTargets.forEach((target) => {
    const validation = validateTouchTargetSize(target.width, target.height);
    if (!validation.valid) {
      issues.push(
        `Touch target "${target.id}": ${validation.issues.join(', ')}`
      );
    }
  });

  // Validate color contrast if provided
  if (componentConfig.colorContrasts) {
    componentConfig.colorContrasts.forEach((contrast) => {
      const validation = validateColorContrast(
        contrast.foreground,
        contrast.background
      );
      if (!validation.valid) {
        warnings.push(
          `Color contrast "${contrast.id}": ${validation.issues.join(', ')}`
        );
      }
    });
  }

  // General recommendations
  recommendations.push('Test with VoiceOver (iOS) and TalkBack (Android)');
  recommendations.push('Verify keyboard navigation works properly');
  recommendations.push('Test with screen reader at reduced speech rate');

  return {
    passed: issues.length === 0,
    issues,
    warnings,
    recommendations,
  };
}

// ============================================================================
// KEYBOARD NAVIGATION HELPERS
// ============================================================================

/**
 * Get focus order for quiz elements
 */
export function getQuizFocusOrder(questionCount: number): string[] {
  const focusOrder: string[] = [];

  // Add progress indicator
  focusOrder.push('quiz-progress');

  // Add question elements for each question
  for (let i = 0; i < questionCount; i++) {
    focusOrder.push(`question-${i}-text`);
    focusOrder.push(`question-${i}-options`);
  }

  // Add navigation buttons
  focusOrder.push('quiz-submit-button');
  focusOrder.push('quiz-skip-button');

  return focusOrder;
}

/**
 * Handle keyboard navigation for quiz
 */
export function handleQuizKeyboardNavigation(
  key: string,
  currentFocus: string,
  focusOrder: string[]
): { action: string; nextFocus?: string } | null {
  const currentIndex = focusOrder.indexOf(currentFocus);

  if (currentIndex === -1) {
    return { action: 'focus-first', nextFocus: focusOrder[0] };
  }

  switch (key) {
    case 'Tab':
      if (currentIndex < focusOrder.length - 1) {
        return {
          action: 'focus-next',
          nextFocus: focusOrder[currentIndex + 1],
        };
      }
      break;

    case 'Shift+Tab':
      if (currentIndex > 0) {
        return {
          action: 'focus-previous',
          nextFocus: focusOrder[currentIndex - 1],
        };
      }
      break;

    case 'ArrowDown':
      if (currentIndex < focusOrder.length - 1) {
        return {
          action: 'focus-next',
          nextFocus: focusOrder[currentIndex + 1],
        };
      }
      break;

    case 'ArrowUp':
      if (currentIndex > 0) {
        return {
          action: 'focus-previous',
          nextFocus: focusOrder[currentIndex - 1],
        };
      }
      break;
  }

  return null;
}

// ============================================================================
// REDUCED MOTION SUPPORT
// ============================================================================

/**
 * Check if reduced motion is preferred
 */
export async function isReduceMotionEnabled(): Promise<boolean> {
  try {
    return await AccessibilityInfo.isReduceMotionEnabled();
  } catch (error) {
    console.warn('[Accessibility] Could not check reduce motion preference:', error);
    return false;
  }
}

/**
 * Get animation duration based on motion preferences
 */
export async function getAnimationDuration(
  normalDuration: number
): Promise<number> {
  const reduceMotion = await isReduceMotionEnabled();
  return reduceMotion ? 0 : normalDuration;
}

// ============================================================================
// SCREEN READER STATUS
// ============================================================================

/**
 * Check if screen reader is enabled
 */
export async function isScreenReaderEnabled(): Promise<boolean> {
  try {
    return await AccessibilityInfo.isScreenReaderEnabled();
  } catch (error) {
    console.warn('[Accessibility] Could not check screen reader status:', error);
    return false;
  }
}

/**
 * Listen for screen reader state changes
 */
export function addScreenReaderChangeListener(
  callback: (isEnabled: boolean) => void
): { remove: () => void } | null {
  try {
    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      callback
    );

    return {
      remove: () => subscription?.remove(),
    };
  } catch (error) {
    console.warn('[Accessibility] Could not add screen reader listener:', error);
    return null;
  }
}