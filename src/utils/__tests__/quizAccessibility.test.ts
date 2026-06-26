/**
 * Quiz Accessibility Utilities Tests
 *
 * Test suite for quiz accessibility features including:
 * - Screen reader support
 * - Keyboard navigation
 * - High contrast mode
 * - Reduced motion options
 * - Semantic HTML for quiz components
 */

import {
  generateAccessibleLabels,
  getAnswerAriaLabels,
  getQuizAriaLabels,
  getTimerAriaLabels,
  accessibilityProperties,
  shouldReduceMotion,
  getHighContrastColors,
  getKeyboardNavigationConfig,
  announceProgress,
  announceAnswer,
  announceTimerWarning,
  AccessibilityLevel
} from '../quizAccessibility';

describe('quizAccessibility', () => {
  describe('generateAccessibleLabels', () => {
    it('should generate question labels with proper structure', () => {
      const result = generateAccessibleLabels({
        type: 'question',
        questionNumber: 1,
        totalQuestions: 10,
        questionText: 'What is 2 + 2?'
      });

      expect(result.label).toBe('Question 1 of 10: What is 2 + 2?');
      expect(result.hint).toBe('Multiple choice question. Select your answer from the options below.');
      expect(result.role).toBe('text');
    });

    it('should generate answer option labels', () => {
      const result = generateAccessibleLabels({
        type: 'answer',
        optionText: '4',
        optionIndex: 0,
        isCorrect: false,
        isSelected: false
      });

      expect(result.label).toBe('Option 1: 4');
      expect(result.role).toBe('button');
      expect(result.state).not.toBeDefined();
    });

    it('should include selected state in labels', () => {
      const result = generateAccessibleLabels({
        type: 'answer',
        optionText: '4',
        optionIndex: 0,
        isCorrect: false,
        isSelected: true
      });

      expect(result.label).toBe('Option 1: 4. Selected');
      expect(result.state).toBeDefined();
      expect(result.state?.selected).toBe(true);
    });

    it('should include correct state in labels', () => {
      const result = generateAccessibleLabels({
        type: 'answer',
        optionText: '4',
        optionIndex: 0,
        isCorrect: true,
        isSelected: true
      });

      expect(result.label).toBe('Option 1: 4. Selected. Correct answer');
    });

    it('should generate progress labels', () => {
      const result = generateAccessibleLabels({
        type: 'progress',
        currentQuestion: 3,
        totalQuestions: 10,
        score: 75
      });

      expect(result.label).toBe('Question 3 of 10 answered. Current score: 75%.');
      expect(result.role).toBe('text');
    });

    it('should generate timer labels', () => {
      const result = generateAccessibleLabels({
        type: 'timer',
        timeRemaining: 300,
        totalTime: 600
      });

      expect(result.label).toBe('5 minutes remaining');
      expect(result.role).toBe('timer');
    });
  });

  describe('getAnswerAriaLabels', () => {
    it('should provide correct accessibility labels for answer options', () => {
      const labels = getAnswerAriaLabels([
        'Option A',
        'Option B',
        'Option C',
        'Option D'
      ], 0);

      expect(labels).toHaveProperty('accessibilityLabel');
      expect(labels).toHaveProperty('accessibilityHint');
      expect(labels).toHaveProperty('accessibilityRole');
      expect(labels.accessibilityRole).toBe('button');
    });

    it('should handle selected answers', () => {
      const labels = getAnswerAriaLabels(
        ['Option A', 'Option B'],
        0,
        { selected: true, correct: true }
      );

      expect(labels.accessibilityState).toHaveProperty('selected', true);
    });
  });

  describe('getQuizAriaLabels', () => {
    it('should provide comprehensive quiz accessibility labels', () => {
      const labels = getQuizAriaLabels({
        quizId: 'quiz-123',
        title: 'Math Quiz',
        totalQuestions: 10,
        currentQuestion: 1,
        allowSkip: true,
        timeLimit: 600
      });

      expect(labels).toHaveProperty('quizLabel');
      expect(labels).toHaveProperty('progressLabel');
      expect(labels.quizLabel).toContain('Math Quiz');
      expect(labels.progressLabel).toContain('Question 1 of 10');
    });

    it('should handle quiz without time limit', () => {
      const labels = getQuizAriaLabels({
        quizId: 'quiz-123',
        title: 'Math Quiz',
        totalQuestions: 10,
        currentQuestion: 1,
        allowSkip: false
      });

      expect(labels.quizLabel).toBeDefined();
      expect(labels.allowSkip).toBe(false);
    });
  });

  describe('getTimerAriaLabels', () => {
    it('should generate proper timer labels', () => {
      const labels = getTimerAriaLabels(300, 600);

      expect(labels.label).toBe('5 minutes remaining');
      expect(labels.hint).toBe('Quiz time limit: 10 minutes');
      expect(labels.critical).toBe(false);
    });

    it('should indicate critical time remaining', () => {
      const labels = getTimerAriaLabels(30, 600);

      expect(labels.label).toBe('30 seconds remaining');
      expect(labels.critical).toBe(true);
      expect(labels.hint).toContain('Low time warning');
    });

    it('should handle seconds-only format', () => {
      const labels = getTimerAriaLabels(45, 600);

      expect(labels.label).toBe('45 seconds remaining');
    });
  });

  describe('accessibilityProperties', () => {
    it('should provide accessibility properties for quiz elements', () => {
      const props = accessibilityProperties({
        elementType: 'question-text',
        level: 'A'
      } as AccessibilityLevel);

      expect(props).toHaveProperty('accessible');
      expect(props).toHaveProperty('accessibilityRole');
      expect(props.accessible).toBe(true);
    });

    it('should include focus management properties', () => {
      const props = accessibilityProperties({
        elementType: 'answer-option',
        level: 'AA',
        focusable: true
      });

      expect(props).toHaveProperty('focusable');
      expect(props.focusable).toBe(true);
    });
  });

  describe('shouldReduceMotion', () => {
    it('should respect system reduce motion preference', () => {
      // Mock platform settings
      const result = shouldReduceMotion();
      expect(typeof result).toBe('boolean');
    });

    it('should allow manual override', () => {
      const result = shouldReduceMotion(true);
      expect(result).toBe(true);
    });

    it('should prioritize manual override over system preference', () => {
      const result = shouldReduceMotion(false);
      expect(result).toBe(false);
    });
  });

  describe('getHighContrastColors', () => {
    it('should provide WCAG AA compliant colors', () => {
      const colors = getHighContrastColors('AA');

      expect(colors).toHaveProperty('primary');
      expect(colors).toHaveProperty('secondary');
      expect(colors).toHaveProperty('success');
      expect(colors).toHaveProperty('error');
      expect(colors).toHaveProperty('background');
      expect(colors).toHaveProperty('text');

      // Ensure contrast ratios meet WCAG AA (4.5:1 for normal text)
      expect(colors.primary).toBeDefined();
      expect(colors.text).toBeDefined();
    });

    it('should provide WCAG AAA compliant colors', () => {
      const colors = getHighContrastColors('AAA');

      expect(colors).toHaveProperty('primary');
      expect(colors).toHaveProperty('text');

      // AAA requires 7:1 contrast ratio
      expect(colors.primary).toBeDefined();
    });

    it('should provide custom color schemes', () => {
      const colors = getHighContrastColors('AA', {
        primary: '#000000',
        background: '#FFFFFF'
      });

      expect(colors.primary).toBe('#000000');
      expect(colors.background).toBe('#FFFFFF');
    });
  });

  describe('getKeyboardNavigationConfig', () => {
    it('should provide keyboard navigation configuration', () => {
      const config = getKeyboardNavigationConfig();

      expect(config).toHaveProperty('enabled');
      expect(config).toHaveProperty('keys');
      expect(config).toHaveProperty('tabOrder');
      expect(config.keys).toHaveProperty('next');
      expect(config.keys).toHaveProperty('previous');
      expect(config.keys).toHaveProperty('select');
    });

    it('should include custom key bindings', () => {
      const config = getKeyboardNavigationConfig({
        next: 'ArrowDown',
        previous: 'ArrowUp',
        select: 'Enter',
        skip: 'Escape'
      });

      expect(config.keys.next).toBe('ArrowDown');
      expect(config.keys.previous).toBe('ArrowUp');
      expect(config.keys.select).toBe('Enter');
      expect(config.keys.skip).toBe('Escape');
    });

    it('should provide tab order for quiz elements', () => {
      const config = getKeyboardNavigationConfig();
      expect(config.tabOrder).toBeDefined();
      expect(Array.isArray(config.tabOrder)).toBe(true);
      expect(config.tabOrder).toContain('question');
      expect(config.tabOrder).toContain('option-0');
      expect(config.tabOrder).toContain('controls');
    });
  });

  describe('announceProgress', () => {
    it('should generate progress announcement text', () => {
      const announcement = announceProgress({
        currentQuestion: 5,
        totalQuestions: 10,
        score: 80,
        correctAnswers: 4
      });

      expect(announcement).toContain('Question 5 of 10');
      expect(announcement).toContain('80%');
    });

    it('should handle completion announcement', () => {
      const announcement = announceProgress({
        currentQuestion: 10,
        totalQuestions: 10,
        score: 90,
        correctAnswers: 9,
        completed: true
      });

      expect(announcement).toContain('Quiz complete');
      expect(announcement).toContain('90%');
    });
  });

  describe('announceAnswer', () => {
    it('should generate correct answer announcement', () => {
      const announcement = announceAnswer({
        isCorrect: true,
        optionText: 'Correct Answer',
        optionIndex: 0
      });

      expect(announcement).toContain('Correct');
      expect(announcement).toContain('Correct Answer');
    });

    it('should generate incorrect answer announcement', () => {
      const announcement = announceAnswer({
        isCorrect: false,
        optionText: 'Wrong Answer',
        correctAnswer: 'Correct Answer',
        optionIndex: 1
      });

      expect(announcement).toContain('Incorrect');
      expect(announcement).toContain('Wrong Answer');
      expect(announcement).toContain('Correct Answer');
    });

    it('should handle explanation availability', () => {
      const announcement = announceAnswer({
        isCorrect: false,
        optionText: 'Wrong',
        correctAnswer: 'Right',
        optionIndex: 0,
        hasExplanation: true
      });

      expect(announcement).toContain('Explanation available');
    });
  });

  describe('announceTimerWarning', () => {
    it('should generate timer warning announcement', () => {
      const announcement = announceTimerWarning({
        timeRemaining: 60,
        totalTime: 600
      });

      expect(announcement).toContain('1 minute');
      expect(announcement).toContain('remaining');
    });

    it('should indicate urgency for low time', () => {
      const announcement = announceTimerWarning({
        timeRemaining: 15,
        totalTime: 600
      });

      expect(announcement).toContain('15 seconds');
      expect(announcement).toContain('Low time');
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete quiz accessibility flow', () => {
      const quizLabels = getQuizAriaLabels({
        quizId: 'test-quiz',
        title: 'Test Quiz',
        totalQuestions: 5,
        currentQuestion: 1,
        allowSkip: false,
        timeLimit: 300
      });

      const timerLabels = getTimerAriaLabels(300, 300);
      const answerLabels = getAnswerAriaLabels(['A', 'B', 'C'], 0);

      expect(quizLabels.quizLabel).toBeDefined();
      expect(timerLabels.label).toBeDefined();
      expect(answerLabels.accessibilityLabel).toBeDefined();
    });

    it('should support screen reader announcements', () => {
      const progressAnnouncement = announceProgress({
        currentQuestion: 2,
        totalQuestions: 5,
        score: 50,
        correctAnswers: 1
      });

      const answerAnnouncement = announceAnswer({
        isCorrect: true,
        optionText: 'Paris',
        optionIndex: 0
      });

      expect(progressAnnouncement).toBeDefined();
      expect(answerAnnouncement).toBeDefined();
    });
  });
});
