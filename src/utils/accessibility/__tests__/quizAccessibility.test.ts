/**
 * Quiz Accessibility Utilities Tests
 *
 * Comprehensive test suite for quiz accessibility features including:
 * - Screen reader announcements
 * - Focus management
 * - High contrast mode support
 * - Text scaling
 * - Keyboard navigation
 * - WCAG compliance checking
 */

import {
  QuizAccessibilityRoles,
  QuizAccessibilityLabelBuilder,
  QuizScreenReaderAnnouncer,
  QuizFocusManager,
  QuizHighContrastManager,
  QuizTextScalingManager,
  QuizKeyboardNavigation,
  QuizAccessibilityLabels,
  QuizFocusIndicators,
  generateAccessibilityProps,
  initializeQuizAccessibility,
  QuizWCAGCompliance,
} from '../quizAccessibility';
import { AccessibilityInfo, Platform } from 'react-native';

// Mock AccessibilityInfo
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  AccessibilityInfo: {
    isScreenReaderEnabled: jest.fn(),
    isReduceTransparencyEnabled: jest.fn(),
    isReduceMotionEnabled: jest.fn(),
    announceForAccessibility: jest.fn(),
    addEventListener: jest.fn(),
  },
  Platform: {
    OS: 'ios',
  },
}));

describe('QuizAccessibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    QuizScreenReaderAnnouncer.clearQueue();
    QuizFocusManager.clearFocusHistory();
  });

  describe('QuizAccessibilityRoles', () => {
    it('should have all required accessibility roles defined', () => {
      expect(QuizAccessibilityRoles.BUTTON).toBe('button');
      expect(QuizAccessibilityRoles.TEXT).toBe('text');
      expect(QuizAccessibilityRoles.HEADER).toBe('header');
      expect(QuizAccessibilityRoles.LINK).toBe('link');
      expect(QuizAccessibilityRoles.IMAGE).toBe('image');
      expect(QuizAccessibilityRoles.SUMMARY).toBe('summary');
      expect(QuizAccessibilityRoles.ALERT).toBe('alert');
      expect(QuizAccessibilityRoles.CHECKBOX).toBe('checkbox');
      expect(QuizAccessibilityRoles.RADIOBUTTON).toBe('radio');
      expect(QuizAccessibilityRoles.PROGRESS_BAR).toBe('progressbar');
      expect(QuizAccessibilityRoles.TIMER).toBe('timer');
      expect(QuizAccessibilityRoles.TAB).toBe('tab');
      expect(QuizAccessibilityRoles.LIST).toBe('list');
      expect(QuizAccessibilityRoles.LISTITEM).toBe('listitem');
    });
  });

  describe('QuizAccessibilityLabelBuilder', () => {
    let builder: QuizAccessibilityLabelBuilder;

    beforeEach(() => {
      builder = new QuizAccessibilityLabelBuilder();
    });

    it('should build simple label', () => {
      builder.addAction('Tap').addElement('button');
      expect(builder.build()).toBe('Tap, button');
    });

    it('should build complex label with state', () => {
      builder
        .addAction('Tap')
        .addElement('button')
        .addState('selected')
        .addPosition(1, 10);
      expect(builder.build()).toBe('Tap, button, selected, 1 of 10');
    });

    it('should reset builder', () => {
      builder.addAction('Tap').addElement('button');
      builder.reset();
      expect(builder.build()).toBe('');
    });

    it('should handle empty builder', () => {
      expect(builder.build()).toBe('');
    });
  });

  describe('QuizScreenReaderAnnouncer', () => {
    it('should announce immediately', async () => {
      await QuizScreenReaderAnnouncer.announce({
        message: 'Test announcement',
        timing: 'immediate',
        priority: 'high',
      });

      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Test announcement'
      );
    });

    it('should queue announcements', async () => {
      QuizScreenReaderAnnouncer.announce({
        message: 'Queued message',
        timing: 'queued',
        priority: 'medium',
      });

      await QuizScreenReaderAnnouncer.announce({
        message: 'Immediate message',
        timing: 'immediate',
        priority: 'high',
      });

      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenNthCalledWith(
        1,
        'Immediate message'
      );
    });

    it('should announce question navigation', () => {
      QuizScreenReaderAnnouncer.announceQuestionNavigation({
        totalQuestions: 10,
        currentQuestion: 5,
        timerEnabled: false,
        hintsEnabled: true,
        bookmarksEnabled: true,
      });

      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Question 5 of 10'
      );
    });

    it('should announce answer submission', () => {
      QuizScreenReaderAnnouncer.announceAnswerSubmission(true, 3);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Correct answer, 3 in a row'
      );
    });

    it('should announce quiz completion', () => {
      QuizScreenReaderAnnouncer.announceQuizCompletion(8, 10);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Quiz completed. You scored 8 out of 10, 80 percent'
      );
    });

    it('should announce timer warning', () => {
      QuizScreenReaderAnnouncer.announceTimerWarning(5);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Warning: 5 seconds remaining'
      );
    });

    it('should announce hint availability', () => {
      QuizScreenReaderAnnouncer.announceHintAvailable(2);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Hint available. 2 hints remaining'
      );
    });

    it('should announce bookmark action', () => {
      QuizScreenReaderAnnouncer.announceBookmarkAction(true);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Question bookmarked'
      );
    });

    it('should announce error', () => {
      QuizScreenReaderAnnouncer.announceError('Network connection failed');
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Error: Network connection failed'
      );
    });

    it('should announce loading state', () => {
      QuizScreenReaderAnnouncer.announceLoading(true);
      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
        'Loading quiz'
      );
    });

    it('should clear queued announcements', () => {
      QuizScreenReaderAnnouncer.announce({
        message: 'Test',
        timing: 'queued',
      });

      QuizScreenReaderAnnouncer.clearQueue();
      // Queue should be empty
    });
  });

  describe('QuizFocusManager', () => {
    it('should record and restore focus', () => {
      QuizFocusManager.recordFocus('question-text');
      QuizFocusManager.recordFocus('answer-option-1');

      const restored = QuizFocusManager.restoreFocus();
      expect(restored).toBe('answer-option-1');

      const nextRestored = QuizFocusManager.restoreFocus();
      expect(nextRestored).toBe('question-text');
    });

    it('should return null when no focus history', () => {
      const restored = QuizFocusManager.restoreFocus();
      expect(restored).toBeNull();
    });

    it('should get recommended focus target', () => {
      expect(QuizFocusManager.getRecommendedFocus('question')).toBe(
        'question-text'
      );
      expect(QuizFocusManager.getRecommendedFocus('answer')).toBe(
        'answer-option-0'
      );
      expect(QuizFocusManager.getRecommendedFocus('feedback')).toBe(
        'feedback-content'
      );
      expect(QuizFocusManager.getRecommendedFocus('navigation')).toBe(
        'next-button'
      );
    });

    it('should clear focus history', () => {
      QuizFocusManager.recordFocus('element-1');
      QuizFocusManager.recordFocus('element-2');
      QuizFocusManager.clearFocusHistory();

      const restored = QuizFocusManager.restoreFocus();
      expect(restored).toBeNull();
    });
  });

  describe('QuizHighContrastManager', () => {
    it('should check high contrast mode on iOS', async () => {
      (AccessibilityInfo.isReduceTransparencyEnabled as jest.Mock).mockResolvedValue(
        true
      );

      const isEnabled = await QuizHighContrastManager.checkHighContrastMode();
      expect(isEnabled).toBe(true);
    });

    it('should return high contrast colors', () => {
      const colors = QuizHighContrastManager.getHighContrastColors();

      expect(colors).toEqual({
        text: '#000000',
        background: '#FFFFFF',
        primary: '#0000FF',
        secondary: '#008000',
        error: '#FF0000',
        border: '#000000',
        focus: '#FFFF00',
      });
    });

    it('should check contrast ratio for WCAG compliance', () => {
      const result = QuizHighContrastManager.checkContrastRatio(
        '#000000',
        '#FFFFFF'
      );

      expect(result.passes).toBe(true);
      expect(result.ratio).toBe(21); // Maximum contrast
    });

    it('should fail low contrast combinations', () => {
      const result = QuizHighContrastManager.checkContrastRatio(
        '#CCCCCC',
        '#DDDDDD'
      );

      expect(result.passes).toBe(false);
      expect(result.ratio).toBeLessThan(4.5);
    });
  });

  describe('QuizTextScalingManager', () => {
    it('should check large text setting', async () => {
      (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(
        true
      );

      const isEnabled = await QuizTextScalingManager.checkLargeTextEnabled();
      expect(isEnabled).toBe(true);
    });

    it('should return scaled font size', () => {
      const size = QuizTextScalingManager.getScaledFontSize(16, 1.5);
      expect(size).toBe(16);
    });

    it('should scale with bounds', () => {
      const scaled = QuizTextScalingManager.scaleWithBounds(1.8, 1.0, 1.5);
      expect(scaled).toBe(1.5);
    });
  });

  describe('QuizKeyboardNavigation', () => {
    const context = {
      totalQuestions: 10,
      currentQuestion: 5,
      timerEnabled: false,
      hintsEnabled: true,
      bookmarksEnabled: true,
    };

    it('should handle right arrow for navigation', () => {
      const handled = QuizKeyboardNavigation.handleKeyPress('ArrowRight', context);
      expect(handled).toBe(true);
    });

    it('should handle left arrow for navigation', () => {
      const handled = QuizKeyboardNavigation.handleKeyPress('ArrowLeft', context);
      expect(handled).toBe(true);
    });

    it('should handle enter for selection', () => {
      const handled = QuizKeyboardNavigation.handleKeyPress('Enter', context);
      expect(handled).toBe(true);
    });

    it('should handle escape for cancellation', () => {
      const handled = QuizKeyboardNavigation.handleKeyPress('Escape', context);
      expect(handled).toBe(true);
    });

    it('should handle number keys for answers', () => {
      const handled1 = QuizKeyboardNavigation.handleKeyPress('1', context);
      const handled5 = QuizKeyboardNavigation.handleKeyPress('5', context);
      const handled9 = QuizKeyboardNavigation.handleKeyPress('9', context);

      expect(handled1).toBe(true);
      expect(handled5).toBe(true);
      expect(handled9).toBe(true);
    });

    it('should ignore invalid keys', () => {
      const handled = QuizKeyboardNavigation.handleKeyPress('a', context);
      expect(handled).toBe(false);
    });

    it('should provide keyboard hints', () => {
      expect(QuizKeyboardNavigation.getKeyboardHint('next')).toContain('next');
      expect(QuizKeyboardNavigation.getKeyboardHint('previous')).toContain(
        'previous'
      );
      expect(QuizKeyboardNavigation.getKeyboardHint('select')).toContain(
        'select'
      );
      expect(QuizKeyboardNavigation.getKeyboardHint('submit')).toContain(
        'submit'
      );
    });
  });

  describe('QuizAccessibilityLabels', () => {
    it('should generate question label', () => {
      const label = QuizAccessibilityLabels.question(
        'What is 2 + 2?',
        1,
        10,
        'medium'
      );

      expect(label).toBe(
        'Question 1 of 10, medium difficulty. What is 2 + 2?'
      );
    });

    it('should generate answer option label', () => {
      const label = QuizAccessibilityLabels.answerOption(
        '4',
        0,
        true,
        true
      );

      expect(label).toBe('First option, selected, correct answer. 4');
    });

    it('should generate button label', () => {
      const label = QuizAccessibilityLabels.button('Submit answer');
      expect(label).toBe('Submit answer');

      const labelWithDetail = QuizAccessibilityLabels.button(
        'Submit',
        'Answer will be graded'
      );
      expect(labelWithDetail).toBe('Submit. Answer will be graded');
    });

    it('should generate progress label', () => {
      const label = QuizAccessibilityLabels.progress(5, 10, 50);
      expect(label).toBe(
        'Progress: 5 of 10 questions answered, 50 percent complete'
      );
    });

    it('should generate timer label', () => {
      const label = QuizAccessibilityLabels.timer(90, 300);
      expect(label).toBe('Time remaining: 1 minutes 30 seconds');
    });

    it('should generate feedback label', () => {
      const label = QuizAccessibilityLabels.feedback(true, 10, 'Great job!');
      expect(label).toBe('Correct!. Score: 10 points. Great job!');
    });

    it('should generate bookmark button label', () => {
      const label = QuizAccessibilityLabels.bookmarkButton(true);
      expect(label).toBe(
        'Remove bookmark. Question is bookmarked for later review'
      );
    });

    it('should generate hint button label', () => {
      const label = QuizAccessibilityLabels.hintButton(3, 'Try multiplication');
      expect(label).toBe(
        'Show hint. 3 hints remaining. Try multiplication'
      );
    });

    it('should generate streak label', () => {
      const label = QuizAccessibilityLabels.streak(5, 8);
      expect(label).toBe('5 correct answers in a row. Best streak: 8');
    });

    it('should generate error label', () => {
      const label = QuizAccessibilityLabels.error(
        'Network Error',
        'Unable to connect',
        'Please check your internet connection'
      );
      expect(label).toBe(
        'Error: Network Error. Unable to connect. Please check your internet connection'
      );
    });
  });

  describe('QuizFocusIndicators', () => {
    it('should determine when to show focus', () => {
      expect(
        QuizFocusIndicators.shouldShowFocus(true, true)
      ).toBe(true);
      expect(
        QuizFocusIndicators.shouldShowFocus(true, false)
      ).toBe(true);
      expect(
        QuizFocusIndicators.shouldShowFocus(false, true)
      ).toBe(false);
    });

    it('should get focus ring style', () => {
      const focusedStyle = QuizFocusIndicators.getFocusRingStyle(true);
      expect(focusedStyle.borderWidth).toBe(3);
      expect(focusedStyle.borderColor).toBe('#0000FF');

      const unfocusedStyle = QuizFocusIndicators.getFocusRingStyle(false);
      expect(unfocusedStyle.borderWidth).toBe(0);
    });

    it('should get focus state', () => {
      const focusState = QuizFocusIndicators.getFocusState(true);
      expect(focusState.focused).toBe(true);
    });
  });

  describe('generateAccessibilityProps', () => {
    it('should generate basic accessibility props', () => {
      const props = generateAccessibilityProps('button', 'Submit');

      expect(props).toEqual({
        accessibilityRole: 'button',
        accessibilityLabel: 'Submit',
      });
    });

    it('should generate props with hint', () => {
      const props = generateAccessibilityProps(
        'button',
        'Submit',
        'Submit your answer for grading'
      );

      expect(props.accessibilityHint).toBe('Submit your answer for grading');
    });

    it('should generate props with state', () => {
      const props = generateAccessibilityProps(
        'button',
        'Submit',
        undefined,
        { disabled: true }
      );

      expect(props.accessibilityState).toEqual({ disabled: true });
    });

    it('should generate complete accessibility props', () => {
      const props = generateAccessibilityProps(
        'button',
        'Submit answer',
        'Double tap to submit',
        { disabled: false, selected: true }
      );

      expect(props).toEqual({
        accessibilityRole: 'button',
        accessibilityLabel: 'Submit answer',
        accessibilityHint: 'Double tap to submit',
        accessibilityState: { disabled: false, selected: true },
      });
    });
  });

  describe('QuizWCAGCompliance', () => {
    it('should check tap target size for iOS', () => {
      Platform.OS = 'ios';
      const result = QuizWCAGCompliance.checkTapTargetSize(44, 44);
      expect(result).toBe(true);

      const tooSmall = QuizWCAGCompliance.checkTapTargetSize(30, 30);
      expect(tooSmall).toBe(false);
    });

    it('should check tap target size for Android', () => {
      Platform.OS = 'android';
      const result = QuizWCAGCompliance.checkTapTargetSize(48, 48);
      expect(result).toBe(true);

      const tooSmall = QuizWCAGCompliance.checkTapTargetSize(40, 40);
      expect(tooSmall).toBe(false);
    });

    it('should check minimum font size', () => {
      expect(QuizWCAGCompliance.checkMinimumFontSize(16)).toBe(true);
      expect(QuizWCAGCompliance.checkMinimumFontSize(12)).toBe(false);
    });

    it('should check color contrast for normal text', () => {
      const goodContrast = QuizWCAGCompliance.checkColorContrast(
        '#000000',
        '#FFFFFF',
        false
      );
      expect(goodContrast).toBe(true);

      const badContrast = QuizWCAGCompliance.checkColorContrast(
        '#888888',
        '#AAAAAA',
        false
      );
      expect(badContrast).toBe(false);
    });

    it('should check color contrast for large text', () => {
      // Large text has lower contrast requirement (3:1)
      const result = QuizWCAGCompliance.checkColorContrast(
        '#000000',
        '#FFFFFF',
        true
      );
      expect(result).toBe(true);
    });

    it('should check focus indicators', () => {
      const goodFocus = QuizWCAGCompliance.checkFocusIndicator(true, '#0000FF');
      expect(goodFocus).toBe(true);

      const noFocusStyle = QuizWCAGCompliance.checkFocusIndicator(false);
      expect(noFocusStyle).toBe(false);

      const transparentBorder = QuizWCAGCompliance.checkFocusIndicator(
        true,
        'transparent'
      );
      expect(transparentBorder).toBe(false);
    });

    it('should generate accessibility audit report', () => {
      const components = {
        submitButton: {
          hasLabel: true,
          hasHint: true,
          hasRole: true,
          hasState: true,
          tapTargetSize: { width: 48, height: 48 },
          colorContrast: { foreground: '#000000', background: '#FFFFFF' },
        },
        smallButton: {
          hasLabel: true,
          hasHint: false,
          hasRole: true,
          hasState: true,
          tapTargetSize: { width: 30, height: 30 },
        },
        noLabelButton: {
          hasLabel: false,
          hasHint: false,
          hasRole: true,
          hasState: false,
          tapTargetSize: { width: 48, height: 48 },
        },
      };

      const report = QuizWCAGCompliance.generateAuditReport(components);

      expect(report.issues).toContain('noLabelButton: Missing accessibility label');
      expect(report.warnings).toContain('smallButton: Tap target too small');
      expect(report.compliant).toBe(false);
    });

    it('should pass audit with compliant components', () => {
      const components = {
        submitButton: {
          hasLabel: true,
          hasHint: true,
          hasRole: true,
          hasState: true,
          tapTargetSize: { width: 48, height: 48 },
          colorContrast: { foreground: '#000000', background: '#FFFFFF' },
        },
      };

      const report = QuizWCAGCompliance.generateAuditReport(components);
      expect(report.compliant).toBe(true);
      expect(report.issues.length).toBe(0);
    });
  });

  describe('initializeQuizAccessibility', () => {
    it('should initialize accessibility settings', async () => {
      (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(
        true
      );
      (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(
        false
      );
      (AccessibilityInfo.isReduceTransparencyEnabled as jest.Mock).mockResolvedValue(
        false
      );

      const settings = await initializeQuizAccessibility();

      expect(settings).toEqual({
        screenReaderEnabled: true,
        highContrastMode: false,
        reduceMotionEnabled: false,
      });
    });

    it('should handle initialization errors', async () => {
      (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockRejectedValue(
        new Error('Accessibility check failed')
      );

      const settings = await initializeQuizAccessibility();

      expect(settings.screenReaderEnabled).toBe(false);
      expect(settings.highContrastMode).toBe(false);
      expect(settings.reduceMotionEnabled).toBe(false);
    });
  });
});
