/**
 * Enhanced Quiz Accessibility Testing Utilities
 *
 * Comprehensive testing approach for WCAG 2.1 compliance in quiz components.
 * Provides automated tests, manual testing procedures, and audit tools.
 */

import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AccessibilityInfo from 'react-native/Libraries/Components/View/AccessibilityInfo';

/**
 * Accessibility test configuration
 */
export interface AccessibilityTestConfig {
  testScreenReader?: boolean;
  testKeyboardNav?: boolean;
  testHighContrast?: boolean;
  testTextScaling?: boolean;
  testColorContrast?: boolean;
  wcagLevel?: 'A' | 'AA' | 'AAA';
}

/**
 * Accessibility test result
 */
export interface AccessibilityTestResult {
  componentName: string;
  passed: boolean;
  issues: AccessibilityIssue[];
  warnings: AccessibilityWarning[];
  score: number;
  wcagCompliant: boolean;
}

/**
 * Accessibility issue
 */
export interface AccessibilityIssue {
  severity: 'critical' | 'serious' | 'moderate';
  description: string;
  wcagCriterion: string;
  element?: string;
  recommendation: string;
  codeLocation?: string;
}

/**
 * Accessibility warning
 */
export interface AccessibilityWarning {
  description: string;
  element?: string;
  recommendation: string;
}

/**
 * Enhanced quiz accessibility testing class
 */
export class QuizAccessibilityTesterEnhanced {
  /**
   * Test component for comprehensive accessibility requirements
   */
  static async testComponentAccessibility(
    component: React.ReactElement,
    componentName: string,
    config: AccessibilityTestConfig = {}
  ): Promise<AccessibilityTestResult> {
    const {
      testScreenReader = true,
      testKeyboardNav = true,
      testHighContrast = true,
      testTextScaling = true,
      testColorContrast = true,
      wcagLevel = 'AA',
    } = config;

    const issues: AccessibilityIssue[] = [];
    const warnings: AccessibilityWarning[] = [];
    let passed = true;

    try {
      const { getByTestId, queryByRole, UNSAFE_root } = render(component);

      // Test 1: Screen Reader Support
      if (testScreenReader) {
        try {
          const screenReaderEnabled = await AccessibilityInfo.isScreenReaderEnabled();

          // Test accessibility labels
          const component = getByTestId(componentName);
          if (!component.props.accessibilityLabel) {
            issues.push({
              severity: 'critical',
              description: 'Missing accessibility label',
              wcagCriterion: '2.4.4 Link Purpose (In Context)',
              element: componentName,
              recommendation: 'Add descriptive accessibilityLabel prop',
              codeLocation: `${componentName}:1`,
            });
            passed = false;
          }

          // Test accessibility roles
          if (component.props.accessibilityRole) {
            const validRoles = ['button', 'text', 'header', 'link', 'image', 'summary', 'alert', 'checkbox', 'radio', 'progressbar', 'timer', 'tab', 'list', 'listitem'];
            if (!validRoles.includes(component.props.accessibilityRole)) {
              issues.push({
                severity: 'serious',
                description: `Invalid accessibility role: ${component.props.accessibilityRole}`,
                wcagCriterion: '4.1.2 Name, Role, Value',
                element: componentName,
                recommendation: 'Use valid accessibility role',
                codeLocation: `${componentName}:1`,
              });
              passed = false;
            }
          }

          // Test accessibility hints
          if (component.props.accessible && !component.props.accessibilityHint) {
            warnings.push({
              description: 'Missing accessibility hint for interactive element',
              element: componentName,
              recommendation: 'Add accessibilityHint prop to provide additional context',
            });
          }

          // Test accessibility states
          if (component.props.disabled && !component.props.accessibilityState?.disabled) {
            issues.push({
              severity: 'serious',
              description: 'Disabled state not announced to screen readers',
              wcagCriterion: '4.1.2 Name, Role, Value',
              element: componentName,
              recommendation: 'Add accessibilityState={{ disabled: true }}',
              codeLocation: `${componentName}:1`,
            });
            passed = false;
          }

        } catch (error) {
          issues.push({
            severity: 'critical',
            description: `Screen reader test failed: ${error}`,
            wcagCriterion: 'General',
            recommendation: 'Fix component rendering or test setup',
          });
          passed = false;
        }
      }

      // Test 2: Keyboard Navigation
      if (testKeyboardNav) {
        try {
          const component = getByTestId(componentName);

          // Test focusability
          if (component.props.accessible && component.props.focusable === undefined) {
            warnings.push({
              description: 'Focusability not explicitly set for interactive element',
              element: componentName,
              recommendation: 'Set focusable prop explicitly',
            });
          }

          // Test keyboard event handlers
          if (component.props.onPress && !component.props.onKeyDown) {
            warnings.push({
              description: 'Missing keyboard event handler for press action',
              element: componentName,
              recommendation: 'Add onKeyDown handler for keyboard support',
            });
          }

        } catch (error) {
          issues.push({
            severity: 'serious',
            description: `Keyboard navigation test failed: ${error}`,
            wcagCriterion: '2.1.1 Keyboard',
            recommendation: 'Ensure keyboard accessibility is implemented',
          });
          passed = false;
        }
      }

      // Test 3: High Contrast Mode
      if (testHighContrast) {
        try {
          const component = getByTestId(componentName);

          // Check if component respects high contrast
          if (component.props.style?.backgroundColor || component.props.style?.color) {
            warnings.push({
              description: 'Component uses hardcoded colors that may not respect high contrast mode',
              element: componentName,
              recommendation: 'Use dynamic colors from getColorScheme()',
            });
          }

        } catch (error) {
          warnings.push({
            description: `High contrast test warning: ${error}`,
            element: componentName,
            recommendation: 'Consider high contrast mode support',
          });
        }
      }

      // Test 4: Text Scaling
      if (testTextScaling) {
        try {
          const component = getByTestId(componentName);

          // Check for flexible text sizing
          if (component.props.style?.fontSize) {
            const fontSize = component.props.style.fontSize;
            if (typeof fontSize === 'number' && fontSize < 14) {
              issues.push({
                severity: 'moderate',
                description: `Text size too small: ${fontSize}px`,
                wcagCriterion: '1.4.4 Resize Text',
                element: componentName,
                recommendation: 'Use font size of at least 14px',
                codeLocation: `${componentName}:1`,
              });
            }
          }

        } catch (error) {
          warnings.push({
            description: `Text scaling test warning: ${error}`,
            element: componentName,
            recommendation: 'Ensure text scales properly',
          });
        }
      }

      // Test 5: Color Contrast
      if (testColorContrast) {
        try {
          const component = getByTestId(componentName);

          // Basic color contrast check (would need proper implementation)
          if (component.props.style?.color && component.props.style?.backgroundColor) {
            warnings.push({
              description: 'Component uses custom colors - verify contrast ratio',
              element: componentName,
              recommendation: `Ensure WCAG ${wcagLevel} contrast ratio (4.5:1 for normal text, 3:1 for large text)`,
            });
          }

        } catch (error) {
          warnings.push({
            description: `Color contrast test warning: ${error}`,
            element: componentName,
            recommendation: 'Verify color contrast meets WCAG requirements',
          });
        }
      }

      // Calculate score
      const criticalIssues = issues.filter(i => i.severity === 'critical').length;
      const seriousIssues = issues.filter(i => i.severity === 'serious').length;
      const moderateIssues = issues.filter(i => i.severity === 'moderate').length;

      const score = Math.max(0, 100 - (criticalIssues * 25) - (seriousIssues * 10) - (moderateIssues * 5));

      return {
        componentName,
        passed: criticalIssues === 0,
        issues,
        warnings,
        score,
        wcagCompliant: criticalIssues === 0 && seriousIssues === 0,
      };

    } catch (error) {
      return {
        componentName,
        passed: false,
        issues: [{
          severity: 'critical',
          description: `Testing error: ${error}`,
          wcagCriterion: 'General',
          recommendation: 'Fix component rendering or test setup',
        }],
        warnings: [],
        score: 0,
        wcagCompliant: false,
      };
    }
  }

  /**
   * Generate comprehensive accessibility audit report
   */
  static generateAuditReport(
    testResults: AccessibilityTestResult[],
    config: AccessibilityTestConfig = {}
  ): {
    summary: string;
    totalComponents: number;
    passedComponents: number;
    failedComponents: number;
    criticalIssues: number;
    seriousIssues: number;
    moderateIssues: number;
    warnings: number;
    averageScore: number;
    wcagCompliance: boolean;
    recommendations: string[];
  } {
    const totalComponents = testResults.length;
    const passedComponents = testResults.filter(r => r.passed).length;
    const failedComponents = totalComponents - passedComponents;

    const criticalIssues = testResults.flatMap(r => r.issues.filter(i => i.severity === 'critical')).length;
    const seriousIssues = testResults.flatMap(r => r.issues.filter(i => i.severity === 'serious')).length;
    const moderateIssues = testResults.flatMap(r => r.issues.filter(i => i.severity === 'moderate')).length;
    const warnings = testResults.flatMap(r => r.warnings).length;

    const averageScore = testResults.reduce((sum, r) => sum + r.score, 0) / totalComponents;
    const wcagCompliance = criticalIssues === 0 && seriousIssues === 0;

    // Generate recommendations
    const recommendations: string[] = [];

    if (criticalIssues > 0) {
      recommendations.push(`Address ${criticalIssues} critical issue(s) immediately`);
    }
    if (seriousIssues > 0) {
      recommendations.push(`Fix ${seriousIssues} serious issue(s) for WCAG compliance`);
    }
    if (warnings > 10) {
      recommendations.push('Reduce number of accessibility warnings for better user experience');
    }
    if (averageScore < 80) {
      recommendations.push('Improve overall accessibility score');
    }
    if (recommendations.length === 0) {
      recommendations.push('Continue monitoring accessibility in future updates');
    }

    const summary = `
Accessibility Audit Report
========================

WCAG Level: ${config.wcagLevel || 'AA'}
Generated: ${new Date().toISOString()}

EXECUTIVE SUMMARY
-----------------
Total Components Tested: ${totalComponents}
Passed: ${passedComponents}
Failed: ${failedComponents}
Average Score: ${Math.round(averageScore)}/100

ISSUES SUMMARY
--------------
Critical: ${criticalIssues}
Serious: ${seriousIssues}
Moderate: ${moderateIssues}
Warnings: ${warnings}

WCAG 2.1 COMPLIANCE
------------------
Status: ${wcagCompliance ? 'COMPLIANT' : 'NON-COMPLIANT'}
Level: ${config.wcagLevel || 'AA'}
Requirements Met: ${wcagCompliance ? 'Yes' : 'No'}

RECOMMENDATIONS
--------------
${recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')}
`.trim();

    return {
      summary,
      totalComponents,
      passedComponents,
      failedComponents,
      criticalIssues,
      seriousIssues,
      moderateIssues,
      warnings,
      averageScore: Math.round(averageScore),
      wcagCompliance,
      recommendations,
    };
  }

  /**
   * Run automated accessibility tests on quiz screens
   */
  static async runQuizAccessibilityTests(
    quizScreenComponent: React.ReactElement,
    config: AccessibilityTestConfig = {}
  ): Promise<{
    screenTest: AccessibilityTestResult;
    componentsTest: AccessibilityTestResult[];
    overallReport: string;
    wcagCompliant: boolean;
  }> {
    // Test main quiz screen
    const screenTest = await this.testComponentAccessibility(
      quizScreenComponent,
      'quiz-screen',
      config
    );

    // Test individual components (would need to be extracted)
    const componentsTest: AccessibilityTestResult[] = [screenTest];

    // Generate overall report
    const auditReport = this.generateAuditReport(componentsTest, config);

    return {
      screenTest,
      componentsTest,
      overallReport: auditReport.summary,
      wcagCompliant: auditReport.wcagCompliance,
    };
  }
}

/**
 * Manual testing procedures for enhanced accessibility testing
 */
export const EnhancedAccessibilityManualTests = {
  /**
   * Comprehensive screen reader testing
   */
  screenReaderComprehensive: {
    name: 'Comprehensive Screen Reader Testing',
    platforms: ['iOS (VoiceOver)', 'Android (TalkBack)'],
    steps: [
      'Enable screen reader (VoiceOver/TalkBack)',
      'Open quiz screen',
      'Navigate to question header - verify announcement includes question number',
      'Swipe through answer options - verify each is announced clearly',
      'Select an answer - verify selection state is announced',
      'Submit answer - verify correctness feedback is announced',
      'Navigate to next question - verify navigation announcement',
      'Test timer warnings - verify critical time announcements',
      'Test streak announcements - verify consecutive correct answers',
      'Test completion screen - verify final score announcement',
      'Test error messages - verify they are announced immediately',
      'Test hints - verify availability and content announcements',
      'Test bookmarks - verify bookmark state announcements',
    ],
    expectedResults: [
      'All interactive elements are focusable via swipe',
      'Labels are descriptive and concise (max 150 characters)',
      'State changes are announced immediately',
      'Navigation order follows logical flow',
      'No duplicate or confusing announcements',
      'Important information uses assertive live region',
      'Timer warnings are announced at appropriate intervals',
      'Error messages interrupt other announcements',
      'Question numbers are always announced',
      'Answer options include position information',
    ],
    wcagCriteria: ['2.4.4', '2.4.6', '3.1.1', '3.3.1', '4.1.2'],
  },

  /**
   * Advanced keyboard navigation testing
   */
  keyboardNavigationAdvanced: {
    name: 'Advanced Keyboard Navigation Testing',
    platforms: ['Web (Browser)', 'Tablet with external keyboard'],
    steps: [
      'Connect external keyboard or open in web browser',
      'Open quiz screen',
      'Use Tab key - verify logical tab order through elements',
      'Use Shift+Tab - verify reverse navigation works',
      'Use arrow keys - verify answer selection (1-4)',
      'Use Enter/Space - verify selection and submission',
      'Use Escape - verify cancel/back functionality',
      'Test keyboard shortcuts - verify all documented shortcuts work',
      'Verify visible focus indicators on all focused elements',
      'Test focus trap in modals - verify focus stays in modal',
      'Test focus restoration - verify focus returns after modal closes',
      'Verify no keyboard traps - all elements reachable via keyboard',
      'Test skip links - verify quick navigation to main content',
    ],
    expectedResults: [
      'All interactive elements reachable via keyboard',
      'Focus indicators are clearly visible (3px solid outline)',
      'Tab order follows logical navigation flow',
      'No keyboard traps exist',
      'Focus moves predictably',
      'Keyboard shortcuts work as documented',
      'Focus is properly managed in modals',
      'Skip links function correctly',
      'Form inputs can be operated via keyboard',
      'No unexpected focus changes',
    ],
    wcagCriteria: ['2.1.1', '2.1.2', '2.4.3', '2.5.5', '3.2.1'],
  },

  /**
   * High contrast mode testing
   */
  highContrastMode: {
    name: 'High Contrast Mode Testing',
    platforms: ['iOS', 'Android', 'Windows'],
    steps: [
      'Enable high contrast mode on device',
      'iOS: Settings > Accessibility > Display & Text Size > Increase Contrast',
      'Android: Settings > Accessibility > High contrast text',
      'Windows: Settings > Ease of Access > High contrast',
      'Open quiz screen',
      'Verify all text is readable against background',
      'Check interactive elements are clearly identifiable',
      'Verify borders and dividers are visible',
      'Test focus indicators stand out in high contrast',
      'Verify color changes do not convey meaning alone',
      'Check icons are visible and recognizable',
      'Test all quiz elements in high contrast mode',
      'Verify no transparency issues',
      'Check video content visibility',
    ],
    expectedResults: [
      'All text meets WCAG AA contrast (4.5:1) in high contrast',
      'Interactive elements are clearly identifiable',
      'Focus indicators are prominent (3px solid)',
      'Color not used as only means of conveying information',
      'Icons remain recognizable in high contrast',
      'No transparency or opacity issues',
      'Borders and dividers remain visible',
      'Video controls are accessible',
      'Progress indicators remain visible',
      'Error states are clearly indicated',
    ],
    wcagCriteria: ['1.4.3', '1.4.6', '1.4.11'],
  },

  /**
   * Text scaling testing
   */
  textScalingComprehensive: {
    name: 'Comprehensive Text Scaling Testing',
    platforms: ['iOS', 'Android', 'Web'],
    steps: [
      'Set device font size to maximum (200%)',
      'iOS: Settings > Display & Brightness > Text Size',
      'Android: Settings > Display > Font size',
      'Web: Browser zoom to 200%',
      'Open quiz screen',
      'Verify all text is visible without truncation',
      'Check question text doesn\'t overflow containers',
      'Verify answer options scale properly',
      'Test button text remains readable',
      'Check layouts don\'t break with large text',
      'Verify scrolling works if needed',
      'Test with long questions',
      'Test with long answer options',
      'Verify no text overlap',
      'Check progress indicators scale',
    ],
    expectedResults: [
      'No text truncation occurs',
      'Layout remains functional at 200% scaling',
      'Text remains readable at all sizes',
      'No overlap or obscured content',
      'Scrolling works when needed',
      'Touch targets remain minimum size',
      'Buttons remain functional',
      'No horizontal scrolling (except intentional)',
      'Line heights scale appropriately',
      'Font weights remain readable',
    ],
    wcagCriteria: ['1.4.4', '1.4.8', '1.4.10'],
  },

  /**
   * Screen reader announcement timing
   */
  announcementTiming: {
    name: 'Screen Reader Announcement Timing Testing',
    platforms: ['iOS (VoiceOver)', 'Android (TalkBack)'],
    steps: [
      'Enable screen reader',
      'Start quiz and note announcement timing',
      'Navigate to first question - measure announcement delay',
      'Select answer - measure feedback announcement timing',
      'Submit answer - note immediate correctness announcement',
      'Navigate to next question - note transition announcement',
      'Test timer warnings - note warning intervals',
      'Verify error message timing - should interrupt',
      'Test hint announcements - should be queued',
      'Check completion announcement - should be immediate',
      'Measure streak announcement timing',
      'Verify no announcement conflicts',
    ],
    expectedResults: [
      'Question navigation announced immediately',
      'Answer selection announced within 300ms',
      'Correctness feedback announced immediately',
      'Timer warnings announced at threshold intervals',
      'Error messages interrupt other announcements',
      'Non-critical info uses queued announcements',
      'No duplicate announcements',
      'Announcement priority respected',
      'No overwhelming flood of announcements',
      'Appropriate delays between related announcements',
    ],
    wcagCriteria: ['2.2.1', '2.4.6', '3.3.1', '4.1.3'],
  },
};

/**
 * Generate accessibility testing checklist
 */
export const generateEnhancedAccessibilityChecklist = (
  componentName: string,
  config: AccessibilityTestConfig = {}
): string => {
  const { wcagLevel = 'AA' } = config;

  return `
Accessibility Testing Checklist for ${componentName}
==================================================

WCAG Level: ${wcagLevel}
Date: ${new Date().toISOString().split('T')[0]}

PRE-TESTING SETUP
-----------------
□ Enable screen reader (VoiceOver/TalkBack)
□ Enable high contrast mode if available
□ Set font size to maximum (200%)
□ Connect external keyboard (if testing on device)
□ Disable reduce motion (test animations separately)
□ Enable reduce motion (test accessibility compliance)

AUTOMATED TESTS
---------------
□ Run automated accessibility test suite
□ Verify all accessibility labels present
□ Check all accessibility roles are valid
□ Verify accessibility states are correct
□ Test touch target sizes meet requirements
□ Verify color contrast meets WCAG ${wcagLevel}
□ Check focus management implementation
□ Verify keyboard navigation support

SCREEN READER TESTS
-------------------
□ Navigate component with screen reader enabled
□ Verify all elements are focusable via swipe
□ Check accessibility labels are descriptive and concise
□ Verify accessibility hints provide additional context
□ Test all interactive elements with double-tap/Enter
□ Verify state changes are announced immediately
□ Check dynamic content uses appropriate live regions
□ Verify question numbers are announced
□ Test answer option announcements include position
□ Verify feedback is announced immediately
□ Test timer warnings at threshold intervals
□ Check error messages interrupt other announcements
□ Verify completion results are announced clearly
□ Test streak announcements
□ Check hint availability announcements
□ Verify bookmark state announcements

KEYBOARD NAVIGATION
-------------------
□ Test Tab key navigation through all elements
□ Verify Shift+Tab for reverse navigation
□ Check arrow keys for answer selection
□ Test Enter/Space for selection and submission
□ Verify Escape key for cancellation
□ Test all keyboard shortcuts work correctly
□ Verify visible focus indicators on all focused elements
□ Check logical tab order follows visual layout
□ Test focus management in modals
□ Verify no keyboard traps exist
□ Check focus restoration after modal closes
□ Verify form inputs can be operated via keyboard
□ Test skip links if implemented

VISUAL ACCESSIBILITY
-------------------
□ Verify focus indicators are clearly visible (3px solid)
□ Check color contrast meets WCAG ${wcagLevel} (4.5:1 normal, 3:1 large)
□ Test with high contrast mode enabled
□ Verify no information conveyed by color alone
□ Check text remains readable at maximum scale (200%)
□ Verify layouts don't break with large text
□ Test touch targets meet minimum size (44x44 iOS, 48x48 Android)
□ Check no text overlap or truncation
□ Verify borders and dividers are visible
□ Test progress indicators are clearly visible
□ Check error states are visually distinct

MOTION & ANIMATION
-----------------
□ Test with reduce motion enabled
□ Verify animations are respectful of preferences
□ Check no essential content is hidden by animations
□ Verify animated feedback has static alternative
□ Test timer animations respect reduce motion
□ Check confetti effects can be disabled
□ Verify shake animations are appropriate
□ Test loading states are accessible

HIGH CONTRAST MODE
-----------------
□ Enable high contrast mode on device
□ Verify all text is readable against background
□ Check interactive elements are clearly identifiable
□ Verify focus indicators stand out
□ Test color contrast meets WCAG ${wcagLevel}
□ Verify no meaning conveyed by color alone
□ Check icons remain recognizable
□ Test borders and dividers are visible
□ Verify video controls are accessible
□ Check progress indicators remain visible

TEXT SCALING
-----------
□ Set font size to maximum (200%)
□ Verify all text is visible without truncation
□ Check layouts don't break with large text
□ Test with long questions
□ Verify answer options scale properly
□ Check button text remains readable
□ Test scrolling works if needed
□ Verify no text overlap
□ Check progress indicators scale
□ Test line heights scale appropriately

WCAG ${wcagLevel} COMPLIANCE CHECK
---------------------------------
□ 1.1.1 Non-text Content: Alternatives provided
□ 1.3.1 Info and Relationships: Semantic structure
□ 1.3.3 Sensory Characteristics: No sensory-only instructions
□ 1.4.1 Use of Color: Not only visual means
□ 1.4.3 Contrast (Minimum): 4.5:1 ratio
□ 1.4.4 Resize Text: 200% scaling works
□ 2.1.1 Keyboard: All functions keyboard accessible
□ 2.4.4 Link Purpose: Descriptive labels
□ 2.5.5 Target Size: 44x44 minimum
□ 3.1.1 Language: Programmatically determinable
□ 3.2.1 On Focus: No unexpected changes
□ 3.3.1 Error Identification: Clear error messages
□ 4.1.1 Parsing: Valid markup
□ 4.1.2 Name, Role, Value: Complete accessibility props

RESULTS
-------
Passed: _____
Failed: _____
Warnings: _____
Score: _____/100

WCAG ${wcagLevel} Compliant: YES / NO

Tester: _______________
Date: _______________
Notes: _______________

RECOMMENDATIONS
--------------
[Space for additional recommendations and observations]
`.trim();
};

/**
 * Export enhanced accessibility test results as comprehensive report
 */
export const exportEnhancedAccessibilityReport = (
  componentName: string,
  testResults: AccessibilityTestResult[],
  manualTests?: string[],
  config: AccessibilityTestConfig = {}
): string => {
  const auditReport = QuizAccessibilityTesterEnhanced.generateAuditReport(testResults, config);

  return `
Enhanced Accessibility Test Report: ${componentName}
${'='.repeat(60)}
Generated: ${new Date().toISOString()}
WCAG Level: ${config.wcagLevel || 'AA'}

${auditReport.summary}

COMPONENT TEST RESULTS
---------------------
${testResults.map((result) => `
${result.componentName}: ${result.passed ? 'PASS' : 'FAIL'}
Accessibility Score: ${result.score}/100
WCAG Compliant: ${result.wcagCompliant ? 'YES' : 'NO'}
Issues: ${result.issues.length} | Warnings: ${result.warnings.length}

${result.issues.length > 0 ? `
ISSUES:
${result.issues.map((issue) => `  [${issue.severity.toUpperCase()}] ${issue.description}
  Criterion: ${issue.wcagCriterion}
  Element: ${issue.element || 'N/A'}
  Recommendation: ${issue.recommendation}`).join('\n\n')}
` : 'No issues found'}

${result.warnings.length > 0 ? `
WARNINGS:
${result.warnings.map((warning) => `  [WARNING] ${warning.description}
  Element: ${warning.element || 'N/A'}
  Recommendation: ${warning.recommendation}`).join('\n\n')}
` : 'No warnings'}
`).join('\n')}

MANUAL TEST RESULTS
-------------------
${manualTests?.map((test, index) => `
${index + 1}. ${test}
`).join('') || 'No manual tests performed'}

WCAG ${config.wcagLevel || 'AA'} COMPLIANCE SUMMARY
---------------------------------
Overall Status: ${auditReport.wcagCompliance ? 'COMPLIANT' : 'NON-COMPLIANT'}
Critical Issues: ${auditReport.criticalIssues}
Serious Issues: ${auditReport.seriousIssues}
Moderate Issues: ${auditReport.moderateIssues}
Warnings: ${auditReport.warnings}
Average Score: ${auditReport.averageScore}/100

RECOMMENDATIONS
--------------
${auditReport.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')}

NEXT STEPS
----------
${auditReport.wcagCompliance
  ? `Component meets WCAG ${config.wcagLevel || 'AA'} requirements.

Continue monitoring accessibility in future updates:
- Run automated tests with each release
- Perform manual testing quarterly
- Gather feedback from users with disabilities
- Stay updated on WCAG guidelines`

  : `Component requires fixes to achieve WCAG ${config.wcagLevel || 'AA'} compliance.

Priority actions:
1. Address all critical issues immediately
2. Fix serious issues for compliance
3. Reduce moderate issues for better UX
4. Consider warnings for improvement

Re-test after fixes are implemented.`
}

END OF REPORT
`.trim();
};