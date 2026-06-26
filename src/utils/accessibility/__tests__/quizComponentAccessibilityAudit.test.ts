/**
 * Quiz Component Accessibility Audit Tests
 *
 * Comprehensive WCAG 2.1 AA accessibility testing for all quiz components.
 * Tests screen reader support, keyboard navigation, color contrast, touch targets,
 * focus indicators, and live regions.
 */

import { render, fireEvent } from '@testing-library/react-native';
import {
  QuizComponentAccessibilityAuditor,
  auditQuizTimer,
  auditQuizHint,
  auditAccessibleQuizAnswer,
  auditQuizScreen,
} from '../quizComponentAccessibilityAudit';

// Mock component code samples for testing
const quizTimerComponentCode = `
<View
  testID="timer-container"
  style={styles.container}
  accessible={true}
  accessibilityLabel={\`\${formatTime(remainingSeconds)} remaining\`}
  accessibilityHint="Quiz timer. Time remaining."
  accessibilityRole="timer"
  accessibilityLiveRegion="polite"
  accessibilityValue={{
    min: 0,
    max: duration,
    now: remainingSeconds,
  }}
>
  <Text style={styles.timeText}>{formatTime(remainingSeconds)}</Text>
</View>
`;

const quizHintComponentCode = `
<TouchableOpacity
  style={styles.hintButton}
  onPress={handleButtonPress}
  accessible={true}
  accessibilityLabel="Show hints. 3 hints remaining"
  accessibilityHint="Double tap to view available hints"
  accessibilityRole="button"
>
  <Ionicons name="bulb-outline" size={20} color={Colors.warning} />
  <View style={styles.hintCount}>
    <Text style={styles.hintCountText}>{remainingHints}</Text>
  </View>
</TouchableOpacity>
`;

const accessibleQuizAnswerCode = `
<TouchableOpacity
  onPress={handleSelect}
  style={styles.container}
  accessible={true}
  accessibilityLabel="Option A: Answer text here"
  accessibilityHint="Double tap to select this answer"
  accessibilityRole="button"
  accessibilityState={{
    selected: isSelected,
    disabled: disabled,
  }}
  accessibilityLiveRegion="polite"
  focusable={!disabled}
  importantForAccessibility="yes"
  testID="quiz-answer-0"
>
  <Text style={styles.text}>{optionText}</Text>
</TouchableOpacity>
`;

const quizScreenCode = `
<ScrollView
  style={styles.container}
  contentContainerStyle={styles.contentContainer}
  accessible={true}
  accessibilityLabel="Quiz question 1 of 10"
>
  <Text style={styles.questionText} accessibilityRole="text">
    {question.question}
  </Text>
  <View style={styles.answersContainer}>
    {answers.map((answer, index) => (
      <QuizAnswerOption
        key={index}
        option={answer}
        index={index}
        isSelected={selectedAnswer === index}
        isCorrectAnswer={correctAnswer === index}
        showCorrect={showFeedback}
        showIncorrect={showFeedback && selectedAnswer === index && !isCorrect}
        handleAnswerSelect={handleAnswerSelect}
        isDisabled={showFeedback}
        styles={styles}
      />
    ))}
  </View>
</ScrollView>
`;

describe('QuizComponentAccessibilityAuditor', () => {
  beforeEach(() => {
    QuizComponentAccessibilityAuditor.clearAuditResults();
  });

  describe('auditQuizTimer', () => {
    it('should pass accessibility audit with comprehensive labels', () => {
      const audit = auditQuizTimer(quizTimerComponentCode);

      expect(audit.componentName).toBe('QuizTimer');
      expect(audit.wcagCompliant).toBe(true);
      expect(audit.issues.filter(i => i.severity === 'critical')).toHaveLength(0);
    });

    it('should have proper accessibility labels', () => {
      const audit = auditQuizTimer(quizTimerComponentCode);

      expect(audit.passedChecks).toContain('Accessibility labels present');
      expect(audit.passedChecks).toContain('Accessibility roles defined');
    });

    it('should have live regions for timer updates', () => {
      const audit = auditQuizTimer(quizTimerComponentCode);

      expect(audit.passedChecks).toContain('Live regions properly implemented');
    });
  });

  describe('auditQuizHint', () => {
    it('should pass accessibility audit', () => {
      const audit = auditQuizHint(quizHintComponentCode);

      expect(audit.componentName).toBe('QuizHint');
      expect(audit.wcagCompliant).toBe(true);
      expect(audit.issues.filter(i => i.severity === 'critical')).toHaveLength(0);
    });

    it('should have proper button roles and labels', () => {
      const audit = auditQuizHint(quizHintComponentCode);

      expect(audit.passedChecks).toContain('Accessibility labels present');
      expect(audit.passedChecks).toContain('Accessibility roles defined');
    });
  });

  describe('auditAccessibleQuizAnswer', () => {
    it('should pass accessibility audit with full support', () => {
      const audit = auditAccessibleQuizAnswer(accessibleQuizAnswerCode);

      expect(audit.componentName).toBe('AccessibleQuizAnswer');
      expect(audit.wcagCompliant).toBe(true);
      expect(audit.issues.filter(i => i.severity === 'critical')).toHaveLength(0);
    });

    it('should have accessibility state for selected/disabled', () => {
      const audit = auditAccessibleQuizAnswer(accessibleQuizAnswerCode);

      expect(audit.passedChecks).toContain('Accessibility roles defined');
      expect(audit.issues).toHaveLength(0);
    });

    it('should have proper focus management', () => {
      const audit = auditAccessibleQuizAnswer(accessibleQuizAnswerCode);

      expect(audit.passedChecks).toContain('Focus indicators visible');
    });
  });

  describe('auditQuizScreen', () => {
    it('should pass accessibility audit for main quiz screen', () => {
      const audit = auditQuizScreen(quizScreenCode);

      expect(audit.componentName).toBe('QuizScreen');
      expect(audit.issues.filter(i => i.severity === 'critical')).toHaveLength(0);
    });

    it('should have proper structure and labels', () => {
      const audit = auditQuizScreen(quizScreenCode);

      expect(audit.passedChecks).toContain('Accessibility labels present');
    });
  });

  describe('generateAuditReport', () => {
    it('should generate comprehensive audit report', () => {
      // Audit all components
      auditQuizTimer(quizTimerComponentCode);
      auditQuizHint(quizHintComponentCode);
      auditAccessibleQuizAnswer(accessibleQuizAnswerCode);
      auditQuizScreen(quizScreenCode);

      const report = QuizComponentAccessibilityAuditor.generateAuditReport();

      expect(report).toContain('QUIZ COMPONENT ACCESSIBILITY AUDIT REPORT');
      expect(report).toContain('WCAG 2.1 AA Compliance');
      expect(report).toContain('SUMMARY');
      expect(report).toContain('COMPONENT DETAILS');
      expect(report).toContain('RECOMMENDATIONS');
    });

    it('should show compliant components as passing', () => {
      auditQuizTimer(quizTimerComponentCode);
      auditQuizHint(quizHintComponentCode);

      const report = QuizComponentAccessibilityAuditor.generateAuditReport();
      const stats = QuizComponentAccessibilityAuditor.getSummaryStats();

      expect(stats.totalComponents).toBe(2);
      expect(stats.wcagCompliant).toBe(true);
      expect(report).toContain('COMPLIANT ✓');
    });
  });

  describe('getSummaryStats', () => {
    it('should provide accurate summary statistics', () => {
      auditQuizTimer(quizTimerComponentCode);
      auditQuizHint(quizHintComponentCode);
      auditAccessibleQuizAnswer(accessibleQuizAnswerCode);

      const stats = QuizComponentAccessibilityAuditor.getSummaryStats();

      expect(stats.totalComponents).toBe(3);
      expect(stats.compliantComponents).toBe(3);
      expect(stats.criticalIssues).toBe(0);
      expect(stats.wcagCompliant).toBe(true);
    });

    it('should track issues correctly', () => {
      // Component with missing accessibility
      const badComponentCode = `
        <TouchableOpacity onPress={handlePress}>
          <Text>Click me</Text>
        </TouchableOpacity>
      `;

      QuizComponentAccessibilityAuditor.auditComponent(
        'BadComponent',
        'test/path',
        badComponentCode
      );

      const stats = QuizComponentAccessibilityAuditor.getSummaryStats();

      expect(stats.criticalIssues).toBeGreaterThan(0);
      expect(stats.wcagCompliant).toBe(false);
    });
  });

  describe('getComponentAudit', () => {
    it('should retrieve specific component audit', () => {
      auditQuizTimer(quizTimerComponentCode);

      const audit = QuizComponentAccessibilityAuditor.getComponentAudit('QuizTimer');

      expect(audit).toBeDefined();
      expect(audit?.componentName).toBe('QuizTimer');
      expect(audit?.filePath).toBe('src/components/QuizTimer.tsx');
    });

    it('should return undefined for non-existent component', () => {
      const audit = QuizComponentAccessibilityAuditor.getComponentAudit('NonExistent');

      expect(audit).toBeUndefined();
    });
  });
});

describe('WCAG 2.1 AA Compliance Tests', () => {
  describe('2.4.4 Link Purpose (In Context)', () => {
    it('should require accessibility labels on interactive elements', () => {
      const badCode = '<TouchableOpacity onPress={handlePress} />';

      const audit = QuizComponentAccessibilityAuditor.auditComponent(
        'TestComponent',
        'test.tsx',
        badCode
      );

      const labelIssue = audit.issues.find(
        (issue) => issue.wcagCriterion === '2.4.4 Link Purpose (In Context)'
      );

      expect(labelIssue).toBeDefined();
      expect(labelIssue?.severity).toBe('critical');
    });
  });

  describe('4.1.2 Name, Role, Value', () => {
    it('should require accessibility roles for interactive elements', () => {
      const badCode = '<TouchableOpacity onPress={handlePress} />';

      const audit = QuizComponentAccessibilityAuditor.auditComponent(
        'TestComponent',
        'test.tsx',
        badCode
      );

      const roleIssue = audit.issues.find(
        (issue) => issue.wcagCriterion === '4.1.2 Name, Role, Value'
      );

      expect(roleIssue).toBeDefined();
    });
  });

  describe('2.5.5 Target Size', () => {
    it('should check for minimum touch target size', () => {
      const badCode = `
        <TouchableOpacity style={{ padding: 8, height: 32 }}>
          <Text>Too small</Text>
        </TouchableOpacity>
      `;

      const audit = QuizComponentAccessibilityAuditor.auditComponent(
        'TestComponent',
        'test.tsx',
        badCode
      );

      const sizeIssue = audit.issues.find(
        (issue) => issue.wcagCriterion === '2.5.5 Target Size'
      );

      expect(sizeIssue).toBeDefined();
      expect(sizeIssue?.severity).toBe('serious');
    });
  });

  describe('1.4.3 Contrast (Minimum)', () => {
    it('should warn about missing high contrast support', () => {
      const badCode = `
        <View style={{ backgroundColor: '#FFFFFF' }}>
          <Text style={{ color: '#CCCCCC' }}>Low contrast text</Text>
        </View>
      `;

      const audit = QuizComponentAccessibilityAuditor.auditComponent(
        'TestComponent',
        'test.tsx',
        badCode
      );

      const contrastIssue = audit.issues.find(
        (issue) => issue.wcagCriterion === '1.4.3 Contrast (Minimum)'
      );

      expect(contrastIssue).toBeDefined();
    });
  });

  describe('2.4.7 Focus Visible', () => {
    it('should require visible focus indicators', () => {
      const badCode = '<TouchableOpacity onPress={handlePress} />';

      const audit = QuizComponentAccessibilityAuditor.auditComponent(
        'TestComponent',
        'test.tsx',
        badCode
      );

      const focusIssue = audit.issues.find(
        (issue) => issue.wcagCriterion === '2.4.7 Focus Visible'
      );

      expect(focusIssue).toBeDefined();
      expect(focusIssue?.severity).toBe('serious');
    });
  });
});

describe('Screen Reader Support Tests', () => {
  it('should detect screen reader announcements', () => {
    const codeWithAnnouncements = `
      const handleSuccess = () => {
        AccessibilityInfo.announceForAccessibility('Correct answer!');
      };
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithAnnouncements
    );

    expect(audit.passedChecks).toContain('Screen reader announcements implemented');
  });

  it('should require announcements for important actions', () => {
    const codeWithoutAnnouncements = `
      <TouchableOpacity onPress={handleSubmit}>
        <Text>Submit</Text>
      </TouchableOpacity>
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithoutAnnouncements
    );

    expect(audit.warnings).toHaveLength(1);
    expect(audit.warnings[0].description).toContain('screen reader announcements');
  });
});

describe('Keyboard Navigation Tests', () => {
  it('should detect keyboard support', () => {
    const codeWithKeyboard = `
      useEffect(() => {
        const keyboardListener = Keyboard.addListener('keyboardDidShow', handleKeyboardShow);
        return () => keyboardListener.remove();
      }, []);
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithKeyboard
    );

    expect(audit.passedChecks).toContain('Keyboard navigation supported');
  });

  it('should require focus management for keyboard navigation', () => {
    const codeWithoutFocus = `
      <TouchableOpacity onPress={handlePress}>
        <Text>No focus management</Text>
      </TouchableOpacity>
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithoutFocus
    );

    expect(audit.warnings).toHaveLength(1);
  });
});

describe('Live Region Tests', () => {
  it('should detect proper live region implementation', () => {
    const codeWithLiveRegions = `
      <View
        accessibilityLiveRegion="polite"
        accessibilityLabel="Loading quiz"
      >
        <ActivityIndicator />
      </View>
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithLiveRegions
    );

    expect(audit.passedChecks).toContain('Live regions properly implemented');
  });

  it('should require live regions for dynamic content', () => {
    const codeWithDynamicContent = `
      const [loading, setLoading] = useState(true);
      <View>
        {loading && <ActivityIndicator />}
      </View>
    `;

    const audit = QuizComponentAccessibilityAuditor.auditComponent(
      'TestComponent',
      'test.tsx',
      codeWithDynamicContent
    );

    expect(audit.warnings).toHaveLength(1);
    expect(audit.warnings[0].description).toContain('live regions');
  });
});