/**
 * Tests for Enhanced Quiz Accessibility Utilities
 *
 * Tests comprehensive accessibility features including:
 * - Screen reader announcements
 * - Focus management
 * - Touch target validation
 * - Color contrast validation
 * - Keyboard navigation
 */

import {
  EnhancedScreenReaderAnnouncer,
  QuizFocusManager,
  getAccessibleTouchTargetSize,
  validateTouchTargetSize,
  calculateLuminance,
  calculateContrastRatio,
  validateColorContrast,
  performAccessibilityAudit,
  getQuizFocusOrder,
  handleQuizKeyboardNavigation,
  isReduceMotionEnabled,
  isScreenReaderEnabled,
} from '../quizAccessibilityEnhanced';

// Mock React Native's AccessibilityInfo
jest.mock('react-native', () => ({
  AccessibilityInfo: {
    announceForAccessibility: jest.fn(),
    setAccessibilityFocus: jest.fn(),
    isReduceMotionEnabled: jest.fn(),
    isScreenReaderEnabled: jest.fn(),
    addEventListener: jest.fn(),
  },
  Platform: {
    OS: 'ios',
  },
  StyleSheet: {},
  Dimensions: {
    get: jest.fn(() => ({ width: 375, height: 667 })),
  },
}));

describe('EnhancedScreenReaderAnnouncer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('announce', () => {
    it('should announce critical messages immediately', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.announceForAccessibility.mockResolvedValue(undefined);

      await EnhancedScreenReaderAnnouncer.announce('Critical message', 'critical');

      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Critical message');
    });

    it('should queue non-critical messages', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.announceForAccessibility.mockResolvedValue(undefined);

      await EnhancedScreenReaderAnnouncer.announce('Normal message', 'medium');
      await EnhancedScreenReaderAnnouncer.announce('Another message', 'low');

      expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalled();
    });

    it('should handle empty messages gracefully', async () => {
      await expect(
        EnhancedScreenReaderAnnouncer.announce('', 'medium')
      ).resolves.not.toThrow();
    });
  });

  describe('announceQuizProgress', () => {
    it('should announce basic quiz progress', () => {
      EnhancedScreenReaderAnnouncer.announceQuizProgress({
        currentQuestion: 3,
        totalQuestions: 10,
      });

      // Should not throw and queue announcement
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceQuizProgress({
          currentQuestion: 5,
          totalQuestions: 10,
          score: 40,
          accuracy: 80,
        });
      }).not.toThrow();
    });

    it('should announce streak when threshold reached', () => {
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceQuizProgress({
          currentQuestion: 5,
          totalQuestions: 10,
          streak: 5,
        });
      }).not.toThrow();
    });

    it('should announce time warning when low', () => {
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceQuizProgress({
          currentQuestion: 8,
          totalQuestions: 10,
          timeRemaining: 30,
        });
      }).not.toThrow();
    });
  });

  describe('announceAnswerFeedback', () => {
    it('should announce correct answer with points', () => {
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceAnswerFeedback({
          isCorrect: true,
          optionText: 'Paris',
          correctAnswer: 'Paris',
          points: 10,
        });
      }).not.toThrow();
    });

    it('should announce incorrect answer with explanation', () => {
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceAnswerFeedback({
          isCorrect: false,
          optionText: 'London',
          correctAnswer: 'Paris',
          explanation: 'Paris is the capital of France',
        });
      }).not.toThrow();
    });

    it('should announce streak in feedback', () => {
      expect(() => {
        EnhancedScreenReaderAnnouncer.announceAnswerFeedback({
          isCorrect: true,
          optionText: 'Paris',
          correctAnswer: 'Paris',
          streak: 4,
          points: 15,
        });
      }).not.toThrow();
    });
  });
});

describe('QuizFocusManager', () => {
  beforeEach(() => {
    QuizFocusManager.clearFocusStack();
  });

  describe('setFocus', () => {
    it('should set focus to element', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.setAccessibilityFocus.mockResolvedValue(undefined);

      const result = await QuizFocusManager.setFocus('question-1');

      expect(AccessibilityInfo.setAccessibilityFocus).toHaveBeenCalledWith('question-1');
      expect(result).toBe(true);
    });

    it('should track focus in stack', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.setAccessibilityFocus.mockResolvedValue(undefined);

      await QuizFocusManager.setFocus('element-1');
      await QuizFocusManager.setFocus('element-2');

      expect(QuizFocusManager.getCurrentFocus()).toBe('element-2');
    });
  });

  describe('moveFocusNext', () => {
    it('should move to next element in order', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.setAccessibilityFocus.mockResolvedValue(undefined);

      const elementOrder = ['element-1', 'element-2', 'element-3'];
      await QuizFocusManager.setFocus('element-1');

      const result = await QuizFocusManager.moveFocusNext(elementOrder);

      expect(QuizFocusManager.getCurrentFocus()).toBe('element-2');
      expect(result).toBe(true);
    });

    it('should return false at end of list', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.setAccessibilityFocus.mockResolvedValue(undefined);

      const elementOrder = ['element-1', 'element-2'];
      await QuizFocusManager.setFocus('element-2');

      const result = await QuizFocusManager.moveFocusNext(elementOrder);

      expect(result).toBe(false);
    });
  });

  describe('moveFocusPrevious', () => {
    it('should move to previous element', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.setAccessibilityFocus.mockResolvedValue(undefined);

      const elementOrder = ['element-1', 'element-2', 'element-3'];
      await QuizFocusManager.setFocus('element-2');

      const result = await QuizFocusManager.moveFocusPrevious(elementOrder);

      expect(QuizFocusManager.getCurrentFocus()).toBe('element-1');
      expect(result).toBe(true);
    });
  });
});

describe('Touch Target Utilities', () => {
  describe('getAccessibleTouchTargetSize', () => {
    it('should return minimum sizes for buttons', () => {
      const size = getAccessibleTouchTargetSize('button');

      expect(size.width).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(size.minHeight).toBe(44);
    });

    it('should return appropriate sizes for icons', () => {
      const size = getAccessibleTouchTargetSize('icon');

      expect(size.width).toBeGreaterThanOrEqual(48);
      expect(size.height).toBeGreaterThanOrEqual(48);
    });

    it('should return minimum sizes for small elements', () => {
      const size = getAccessibleTouchTargetSize('small');

      expect(size.width).toBeGreaterThanOrEqual(40);
      expect(size.height).toBeGreaterThanOrEqual(40);
    });
  });

  describe('validateTouchTargetSize', () => {
    it('should validate adequate touch targets', () => {
      const result = validateTouchTargetSize(48, 48);

      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should reject inadequate touch targets', () => {
      const result = validateTouchTargetSize(30, 40);

      expect(result.valid).toBe(false);
      expect(result.issues).toContain('Width 30px is below minimum 44px');
    });

    it('should report multiple issues', () => {
      const result = validateTouchTargetSize(32, 38);

      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(1);
    });
  });
});

describe('Color Contrast Utilities', () => {
  describe('calculateLuminance', () => {
    it('should calculate luminance for white color', () => {
      const luminance = calculateLuminance('#FFFFFF');
      expect(luminance).toBeCloseTo(1.0, 1);
    });

    it('should calculate luminance for black color', () => {
      const luminance = calculateLuminance('#000000');
      expect(luminance).toBeCloseTo(0.0, 1);
    });

    it('should calculate luminance for gray color', () => {
      const luminance = calculateLuminance('#808080');
      expect(luminance).toBeGreaterThan(0.2);
      expect(luminance).toBeLessThan(0.3);
    });
  });

  describe('calculateContrastRatio', () => {
    it('should calculate high contrast for black and white', () => {
      const ratio = calculateContrastRatio('#FFFFFF', '#000000');
      expect(ratio).toBeCloseTo(21.0, 0);
    });

    it('should calculate lower contrast for similar colors', () => {
      const ratio = calculateContrastRatio('#CCCCCC', '#BBBBBB');
      expect(ratio).toBeLessThan(2.0);
    });
  });

  describe('validateColorContrast', () => {
    it('should validate AA compliance for normal text', () => {
      const result = validateColorContrast('#000000', '#FFFFFF', 'AA', 16, 'normal');

      expect(result.valid).toBe(true);
      expect(result.ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('should validate AAA compliance for large text', () => {
      const result = validateColorContrast('#000000', '#FFFFFF', 'AAA', 18, 'normal');

      expect(result.valid).toBe(true);
      expect(result.ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('should fail for low contrast combinations', () => {
      const result = validateColorContrast('#CCCCCC', '#DDDDDD', 'AA', 16, 'normal');

      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });
  });
});

describe('Accessibility Audit', () => {
  it('should pass audit for accessible component', () => {
    const result = performAccessibilityAudit({
      componentName: 'AccessibleButton',
      hasAccessibleLabels: true,
      hasAccessibleHints: true,
      hasAccessibleRoles: true,
      touchTargets: [
        { width: 48, height: 48, id: 'button-1' },
      ],
    });

    expect(result.passed).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('should fail audit for missing labels', () => {
    const result = performAccessibilityAudit({
      componentName: 'InaccessibleButton',
      hasAccessibleLabels: false,
      hasAccessibleHints: false,
      hasAccessibleRoles: false,
      touchTargets: [],
    });

    expect(result.passed).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('should detect touch target issues', () => {
    const result = performAccessibilityAudit({
      componentName: 'SmallButton',
      hasAccessibleLabels: true,
      hasAccessibleHints: true,
      hasAccessibleRoles: true,
      touchTargets: [
        { width: 30, height: 40, id: 'small-button' },
      ],
    });

    expect(result.passed).toBe(false);
    expect(result.issues).toContain(
      expect.stringContaining('small-button')
    );
  });

  it('should warn about color contrast issues', () => {
    const result = performAccessibilityAudit({
      componentName: 'LowContrastText',
      hasAccessibleLabels: true,
      hasAccessibleHints: true,
      hasAccessibleRoles: true,
      touchTargets: [
        { width: 44, height: 44, id: 'text-1' },
      ],
      colorContrasts: [
        { foreground: '#CCCCCC', background: '#DDDDDD', id: 'text-1' },
      ],
    });

    expect(result.passed).toBe(true); // Warnings don't fail audit
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('should provide recommendations', () => {
    const result = performAccessibilityAudit({
      componentName: 'BasicButton',
      hasAccessibleLabels: true,
      hasAccessibleHints: false,
      hasAccessibleRoles: true,
      touchTargets: [],
    });

    expect(result.recommendations).toContain(
      expect.stringContaining('VoiceOver')
    );
    expect(result.recommendations).toContain(
      expect.stringContaining('keyboard')
    );
  });
});

describe('Keyboard Navigation', () => {
  describe('getQuizFocusOrder', () => {
    it('should generate focus order for quiz', () => {
      const order = getQuizFocusOrder(5);

      expect(order).toContain('quiz-progress');
      expect(order).toContain('question-0-text');
      expect(order).toContain('question-4-options');
      expect(order).toContain('quiz-submit-button');
    });

    it('should handle empty quiz', () => {
      const order = getQuizFocusOrder(0);

      expect(order).toContain('quiz-progress');
      expect(order).toContain('quiz-submit-button');
    });
  });

  describe('handleQuizKeyboardNavigation', () => {
    const focusOrder = ['element-1', 'element-2', 'element-3'];

    it('should handle Tab key navigation', () => {
      const result = handleQuizKeyboardNavigation('Tab', 'element-1', focusOrder);

      expect(result?.action).toBe('focus-next');
      expect(result?.nextFocus).toBe('element-2');
    });

    it('should handle Shift+Tab key navigation', () => {
      const result = handleQuizKeyboardNavigation('Shift+Tab', 'element-2', focusOrder);

      expect(result?.action).toBe('focus-previous');
      expect(result?.nextFocus).toBe('element-1');
    });

    it('should handle Arrow Down navigation', () => {
      const result = handleQuizKeyboardNavigation('ArrowDown', 'element-1', focusOrder);

      expect(result?.action).toBe('focus-next');
    });

    it('should handle Arrow Up navigation', () => {
      const result = handleQuizKeyboardNavigation('ArrowUp', 'element-2', focusOrder);

      expect(result?.action).toBe('focus-previous');
    });

    it('should return null for unrecognized keys', () => {
      const result = handleQuizKeyboardNavigation('Enter', 'element-1', focusOrder);

      expect(result).toBeNull();
    });

    it('should handle first focus when current not in order', () => {
      const result = handleQuizKeyboardNavigation('Tab', 'unknown', focusOrder);

      expect(result?.action).toBe('focus-first');
      expect(result?.nextFocus).toBe('element-1');
    });
  });
});

describe('Accessibility Preference Detection', () => {
  describe('isReduceMotionEnabled', () => {
    it('should detect reduced motion preference', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(true);

      const result = await isReduceMotionEnabled();

      expect(result).toBe(true);
    });

    it('should handle detection errors gracefully', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.isReduceMotionEnabled.mockRejectedValue(new Error('Error'));

      const result = await isReduceMotionEnabled();

      expect(result).toBe(false);
    });
  });

  describe('isScreenReaderEnabled', () => {
    it('should detect screen reader enabled', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.isScreenReaderEnabled.mockResolvedValue(true);

      const result = await isScreenReaderEnabled();

      expect(result).toBe(true);
    });

    it('should handle detection errors gracefully', async () => {
      const { AccessibilityInfo } = require('react-native');
      AccessibilityInfo.isScreenReaderEnabled.mockRejectedValue(new Error('Error'));

      const result = await isScreenReaderEnabled();

      expect(result).toBe(false);
    });
  });
});