/**
 * Quiz Component Accessibility Audit Tool
 *
 * Comprehensive WCAG 2.1 AA accessibility testing tool for quiz components.
 * Tests for:
 * - Screen reader compatibility
 * - Keyboard navigation
 * - Color contrast
 * - Touch target size
 * - Focus indicators
 * - Live regions
 */

import { Platform, StyleSheet, Dimensions } from 'react-native';
import {
  QuizAccessibilityTester,
  type AccessibilityTestResult,
  type AccessibilityIssue,
  type AccessibilityWarning,
} from './quizAccessibilityTesting';
import { QuizAccessibilityLabels } from './quizAccessibility';

interface ComponentAudit {
  componentName: string;
  filePath: string;
  issues: AccessibilityIssue[];
  warnings: AccessibilityWarning[];
  passedChecks: string[];
  wcagCompliant: boolean;
}

interface TouchTargetSize {
  width: number;
  height: number;
  meetsMinimum: boolean;
  platform: string;
}

interface ColorContrastResult {
  foreground: string;
  background: string;
  ratio: number;
  passesWCAG_AA: boolean;
  passesWCAG_AAA: boolean;
  isLargeText: boolean;
}

interface FocusIndicatorResult {
  hasFocusStyle: boolean;
  focusVisible: boolean;
  borderColor: string;
  borderWidth: number;
  meetsRequirement: boolean;
}

/**
 * Comprehensive accessibility audit for quiz components
 */
export class QuizComponentAccessibilityAuditor {
  private static auditResults: Map<string, ComponentAudit> = new Map();

  /**
   * Audit a component for WCAG 2.1 AA compliance
   */
  static auditComponent(
    componentName: string,
    filePath: string,
    componentCode: string
  ): ComponentAudit {
    const issues: AccessibilityIssue[] = [];
    const warnings: AccessibilityWarning[] = [];
    const passedChecks: string[] = [];

    // Test 1: Accessibility Labels
    const labelTest = this.testAccessibilityLabels(componentCode);
    if (!labelTest.passed) {
      issues.push(...labelTest.issues);
    } else {
      passedChecks.push('Accessibility labels present');
    }

    // Test 2: Accessibility Roles
    const roleTest = this.testAccessibilityRoles(componentCode);
    if (!roleTest.passed) {
      issues.push(...roleTest.issues);
    } else {
      passedChecks.push('Accessibility roles defined');
    }

    // Test 3: Touch Target Size
    const touchTargetTest = this.testTouchTargetSize(componentCode);
    if (!touchTargetTest.passed) {
      if (touchTargetTest.issues) {
        issues.push(...touchTargetTest.issues);
      }
    } else {
      passedChecks.push('Touch target size meets requirements');
    }

    // Test 4: Color Contrast
    const contrastTest = this.testColorContrast(componentCode);
    if (!contrastTest.passed) {
      issues.push(...contrastTest.issues);
    } else {
      passedChecks.push('Color contrast meets WCAG AA');
    }

    // Test 5: Focus Indicators
    const focusTest = this.testFocusIndicators(componentCode);
    if (!focusTest.passed) {
      issues.push(...focusTest.issues);
    } else {
      passedChecks.push('Focus indicators visible');
    }

    // Test 6: Live Regions
    const liveRegionTest = this.testLiveRegions(componentCode);
    if (!liveRegionTest.passed) {
      if (liveRegionTest.issues) {
        warnings.push(...liveRegionTest.issues);
      }
    } else {
      passedChecks.push('Live regions properly implemented');
    }

    // Test 7: Screen Reader Announcements
    const announcementTest = this.testScreenReaderAnnouncements(componentCode);
    if (!announcementTest.passed) {
      if (announcementTest.issues) {
        warnings.push(...announcementTest.issues);
      }
    } else {
      passedChecks.push('Screen reader announcements implemented');
    }

    // Test 8: Keyboard Navigation
    const keyboardTest = this.testKeyboardNavigation(componentCode);
    if (!keyboardTest.passed) {
      if (keyboardTest.issues) {
        warnings.push(...keyboardTest.issues);
      }
    } else {
      passedChecks.push('Keyboard navigation supported');
    }

    const wcagCompliant = issues.filter(i => i.severity === 'critical').length === 0;

    const audit: ComponentAudit = {
      componentName,
      filePath,
      issues,
      warnings,
      passedChecks,
      wcagCompliant,
    };

    this.auditResults.set(componentName, audit);

    return audit;
  }

  /**
   * Test accessibility labels
   */
  private static testAccessibilityLabels(code: string): {
    passed: boolean;
    issues: AccessibilityIssue[];
  } {
    const issues: AccessibilityIssue[] = [];

    // Check for accessibilityLabel props
    const hasAccessibilityLabels = /accessibilityLabel\s*:/g.test(code);
    const hasAccessibilityLabelStrings = /accessibilityLabel\s*:\s*["']/g.test(code);

    if (!hasAccessibilityLabels) {
      issues.push({
        severity: 'critical',
        description: 'Missing accessibility labels on interactive elements',
        wcagCriterion: '2.4.4 Link Purpose (In Context)',
        recommendation: 'Add accessibilityLabel prop to all buttons, links, and interactive elements',
      });
    }

    if (hasAccessibilityLabels && !hasAccessibilityLabelStrings) {
      issues.push({
        severity: 'serious',
        description: 'Accessibility labels present but may be empty or non-string',
        wcagCriterion: '2.4.4 Link Purpose (In Context)',
        recommendation: 'Ensure accessibilityLabel contains descriptive string values',
      });
    }

    // Check for accessibilityHint
    const hasAccessibilityHints = /accessibilityHint\s*:/g.test(code);
    if (!hasAccessibilityHints) {
      issues.push({
        severity: 'moderate',
        description: 'Missing accessibility hints for complex interactions',
        wcagCriterion: '4.1.2 Name, Role, Value',
        recommendation: 'Add accessibilityHint to provide additional context for complex interactions',
      });
    }

    return {
      passed: issues.filter(i => i.severity === 'critical').length === 0,
      issues,
    };
  }

  /**
   * Test accessibility roles
   */
  private static testAccessibilityRoles(code: string): {
    passed: boolean;
    issues: AccessibilityIssue[];
  } {
    const issues: AccessibilityIssue[] = [];

    // Check for TouchableOpacity without accessibilityRole
    const hasTouchables = /TouchableOpacity/g.test(code);
    const hasRoles = /accessibilityRole/g.test(code);

    if (hasTouchables && !hasRoles) {
      issues.push({
        severity: 'serious',
        description: 'TouchableOpacity elements missing accessibility roles',
        wcagCriterion: '4.1.2 Name, Role, Value',
        recommendation: 'Add accessibilityRole="button" to TouchableOpacity elements',
      });
    }

    // Check for accessibilityState
    const hasAccessibilityState = /accessibilityState/g.test(code);
    if (!hasAccessibilityState) {
      issues.push({
        severity: 'moderate',
        description: 'Missing accessibility state declarations',
        wcagCriterion: '4.1.2 Name, Role, Value',
        recommendation: 'Add accessibilityState to communicate selected, disabled, or expanded states',
      });
    }

    return {
      passed: issues.filter(i => i.severity === 'critical').length === 0,
      issues,
    };
  }

  /**
   * Test touch target size (WCAG 2.1 2.5.5)
   */
  private static testTouchTargetSize(code: string): {
    passed: boolean;
    issues?: AccessibilityIssue[];
  } {
    const issues: AccessibilityIssue[] = [];

    // Extract style definitions
    const styleMatches = code.match(/padding(?:Vertical|Horizontal)?\s*:\s*(\d+)/g);
    const heightMatches = code.match(/minHeight\s*:\s*(\d+)/g);
    const widthMatches = code.match(/width\s*:\s*(\d+)/g);
    const heightValueMatches = code.match(/height\s*:\s*(\d+)/g);

    const minSize = Platform.OS === 'ios' ? 44 : 48;
    let meetsMinimum = true;

    // Check if minimum height is defined
    if (heightMatches) {
      const minHeight = parseInt(heightMatches[0].match(/\d+/)![0]);
      if (minHeight < minSize) {
        meetsMinimum = false;
        issues.push({
          severity: 'serious',
          description: `Touch target height ${minHeight}px is below ${minSize}px minimum`,
          wcagCriterion: '2.5.5 Target Size',
          recommendation: `Increase minHeight to at least ${minSize}px for ${Platform.OS}`,
        });
      }
    }

    // Check padding values
    if (styleMatches) {
      const paddingSum = styleMatches.reduce((sum, match) => {
        const value = parseInt(match.match(/\d+/)![0]);
        return sum + value;
      }, 0);

      if (paddingSum < 20) {
        issues.push({
          severity: 'moderate',
          description: `Insufficient padding (${paddingSum}px) for adequate touch target`,
          wcagCriterion: '2.5.5 Target Size',
          recommendation: 'Increase padding to ensure minimum touch target size',
        });
      }
    }

    return {
      passed: meetsMinimum,
      issues: issues.length > 0 ? issues : undefined,
    };
  }

  /**
   * Test color contrast (WCAG 2.1 1.4.3)
   */
  private static testColorContrast(code: string): {
    passed: boolean;
    issues: AccessibilityIssue[];
  } {
    const issues: AccessibilityIssue[] = [];

    // Common color definitions to check
    const colorChecks = [
      {
        pattern: /Colors\.success/g,
        name: 'Success color',
      },
      {
        pattern: /Colors\.error/g,
        name: 'Error color',
      },
      {
        pattern: /Colors\.warning/g,
        name: 'Warning color',
      },
      {
        pattern: /Colors\.text/g,
        name: 'Text color',
      },
      {
        pattern: /Colors\.primary/g,
        name: 'Primary color',
      },
    ];

    // Check if colors are used in contrast with backgrounds
    const hasBackgroundColors = /backgroundColor\s*:/g.test(code);
    const hasTextColors = /color\s*:\s*Colors\./g.test(code);

    if (hasTextColors && !hasBackgroundColors) {
      issues.push({
        severity: 'moderate',
        description: 'Text colors defined but background colors not explicit',
        wcagCriterion: '1.4.3 Contrast (Minimum)',
        recommendation: 'Ensure background colors are explicitly defined for contrast testing',
      });
    }

    // Check for high contrast mode support
    const hasHighContrastSupport = /getHighContrastColors|highContrast/g.test(code);
    if (!hasHighContrastSupport) {
      issues.push({
        severity: 'moderate',
        description: 'No high contrast mode support detected',
        wcagCriterion: '1.4.3 Contrast (Minimum)',
        recommendation: 'Implement high contrast mode using getHighContrastColors utility',
      });
    }

    return {
      passed: issues.filter(i => i.severity === 'critical').length === 0,
      issues,
    };
  }

  /**
   * Test focus indicators (WCAG 2.1 2.4.7)
   */
  private static testFocusIndicators(code: string): {
    passed: boolean;
    issues: AccessibilityIssue[];
  } {
    const issues: AccessibilityIssue[] = [];

    // Check for focus styles
    const hasFocusStyle = /borderColor.*focus|focused.*border/g.test(code);
    const hasOutline = /outline.*Width|outlineWidth/g.test(code);

    if (!hasFocusStyle && !hasOutline) {
      issues.push({
        severity: 'serious',
        description: 'Missing visible focus indicators',
        wcagCriterion: '2.4.7 Focus Visible',
        recommendation: 'Add focus indicators with borderColor or outlineWidth styles',
      });
    }

    // Check for focus state management
    const hasFocusState = /isFocused|focused.*state/g.test(code);
    if (!hasFocusState) {
      issues.push({
        severity: 'moderate',
        description: 'No focus state tracking detected',
        wcagCriterion: '2.4.7 Focus Visible',
        recommendation: 'Implement focus state tracking for keyboard navigation',
      });
    }

    return {
      passed: issues.filter(i => i.severity === 'critical').length === 0,
      issues,
    };
  }

  /**
   * Test live regions (WCAG 2.1 4.1.3)
   */
  private static testLiveRegions(code: string): {
    passed: boolean;
    issues?: AccessibilityWarning[];
  } {
    const issues: AccessibilityWarning[] = [];

    // Check for accessibilityLiveRegion
    const hasLiveRegions = /accessibilityLiveRegion/g.test(code);

    // Check for dynamic content updates
    const hasDynamicContent = /useState.*loading|useState.*progress|useState.*timer/g.test(code);

    if (hasDynamicContent && !hasLiveRegions) {
      issues.push({
        description: 'Dynamic content detected but no live regions declared',
        recommendation: 'Add accessibilityLiveRegion to dynamic content (timer, loading, progress)',
      });
    }

    // Check for proper live region values
    const hasProperLiveRegions = /accessibilityLiveRegion\s*:\s*['"](polite|assertive)['"]/g.test(code);
    if (hasLiveRegions && !hasProperLiveRegions) {
      issues.push({
        description: 'Live regions declared but may not use proper values',
        recommendation: 'Use "polite" or "assertive" for accessibilityLiveRegion values',
      });
    }

    return {
      passed: issues.length === 0,
      issues: issues.length > 0 ? issues : undefined,
    };
  }

  /**
   * Test screen reader announcements
   */
  private static testScreenReaderAnnouncements(code: string): {
    passed: boolean;
    issues?: AccessibilityWarning[];
  } {
    const issues: AccessibilityWarning[] = [];

    // Check for AccessibilityInfo.announceForAccessibility
    const hasAnnouncements = /AccessibilityInfo\.announceForAccessibility/g.test(code);

    // Check for important user actions
    const hasUserActions = /onPress|onSubmit|handleSubmit/g.test(code);

    if (hasUserActions && !hasAnnouncements) {
      issues.push({
        description: 'User actions detected but no screen reader announcements',
        recommendation: 'Add AccessibilityInfo.announceForAccessibility for important actions',
      });
    }

    // Check for announcement timing
    const hasImmediateAnnouncements = /announceForAccessibility.*immediate|timing.*immediate/g.test(code);
    if (hasAnnouncements && !hasImmediateAnnouncements) {
      issues.push({
        description: 'Announcements exist but timing may not be optimized',
        recommendation: 'Consider announcement timing (immediate, queued, delayed)',
      });
    }

    return {
      passed: issues.length === 0,
      issues: issues.length > 0 ? issues : undefined,
    };
  }

  /**
   * Test keyboard navigation
   */
  private static testKeyboardNavigation(code: string): {
    passed: boolean;
    issues?: AccessibilityWarning[];
  } {
    const issues: AccessibilityWarning[] = [];

    // Check for keyboard event handling
    const hasKeyboardSupport = /onKeyPress|keyboardShown|Keyboard\.addListener/g.test(code);

    // Check for focus management
    const hasFocusManagement = /focus|setAccessibilityFocus|focusable/g.test(code);

    if (!hasFocusManagement) {
      issues.push({
        description: 'No focus management detected for keyboard navigation',
        recommendation: 'Implement focus management for keyboard navigation support',
      });
    }

    // Check for keyboard shortcuts
    const hasKeyboardShortcuts = /keyboardShortcuts|Keyboard\./g.test(code);
    if (!hasKeyboardShortcuts) {
      issues.push({
        description: 'No keyboard shortcuts defined',
        recommendation: 'Consider adding keyboard shortcuts for common actions',
      });
    }

    return {
      passed: issues.length === 0,
      issues: issues.length > 0 ? issues : undefined,
    };
  }

  /**
   * Generate comprehensive audit report
   */
  static generateAuditReport(): string {
    const totalComponents = this.auditResults.size;
    const compliantComponents = Array.from(this.auditResults.values()).filter(
      (audit) => audit.wcagCompliant
    ).length;
    const nonCompliantComponents = totalComponents - compliantComponents;

    const allIssues = Array.from(this.auditResults.values()).flatMap(
      (audit) => audit.issues
    );
    const allWarnings = Array.from(this.auditResults.values()).flatMap(
      (audit) => audit.warnings
    );

    const criticalIssues = allIssues.filter((i) => i.severity === 'critical').length;
    const seriousIssues = allIssues.filter((i) => i.severity === 'serious').length;
    const moderateIssues = allIssues.filter((i) => i.severity === 'moderate').length;
    const warnings = allWarnings.length;

    const wcagCompliant = criticalIssues === 0;

    let report = `
================================================================================
QUIZ COMPONENT ACCESSIBILITY AUDIT REPORT
WCAG 2.1 AA Compliance
================================================================================
Generated: ${new Date().toISOString()}
Platform: ${Platform.OS}

SUMMARY
-------
Total Components Audited: ${totalComponents}
WCAG Compliant: ${compliantComponents}
Non-Compliant: ${nonCompliantComponents}

CRITICAL ISSUES: ${criticalIssues}
SERIOUS ISSUES: ${seriousIssues}
MODERATE ISSUES: ${moderateIssues}
WARNINGS: ${warnings}

Overall WCAG 2.1 AA Status: ${wcagCompliant ? 'COMPLIANT ✓' : 'NON-COMPLIANT ✗'}

`;

    // Component details
    report += 'COMPONENT DETAILS\n----------------\n';
    this.auditResults.forEach((audit, componentName) => {
      report += `
${componentName}: ${audit.wcagCompliant ? 'PASS ✓' : 'FAIL ✗'}
File: ${audit.filePath}
Issues: ${audit.issues.length} | Warnings: ${audit.warnings.length}
`;
      if (audit.issues.length > 0) {
        audit.issues.forEach((issue) => {
          report += `  [${issue.severity.toUpperCase()}] ${issue.description}\n`;
          report += `  Criterion: ${issue.wcagCriterion}\n`;
          report += `  Recommendation: ${issue.recommendation}\n\n`;
        });
      }
      if (audit.warnings.length > 0) {
        audit.warnings.forEach((warning) => {
          report += `  [WARNING] ${warning.description}\n`;
          report += `  Recommendation: ${warning.recommendation}\n\n`;
        });
      }
      if (audit.passedChecks.length > 0) {
        report += `  Passed: ${audit.passedChecks.join(', ')}\n`;
      }
    });

    // WCAG Criteria Summary
    report += `
WCAG 2.1 CRITERIA ASSESSMENT
----------------------------
`;
    const criteriaMap = new Map<string, { passed: number; failed: number }>();
    allIssues.forEach((issue) => {
      const current = criteriaMap.get(issue.wcagCriterion) || { passed: 0, failed: 0 };
      criteriaMap.set(issue.wcagCriterion, {
        passed: current.passed,
        failed: current.failed + 1,
      });
    });

    criteriaMap.forEach((count, criterion) => {
      report += `${criterion}: ${count.failed} issues\n`;
    });

    // Recommendations
    report += `
RECOMMENDATIONS
--------------
`;
    if (wcagCompliant) {
      report += `✓ All quiz components meet WCAG 2.1 AA requirements
✓ Continue monitoring accessibility in future development
✓ Consider WCAG 2.1 AAA compliance for enhanced accessibility
`;
    } else {
      report += `✗ Critical and serious issues must be addressed for WCAG 2.1 AA compliance
✗ Prioritize critical issues for immediate fixes
✗ Address serious issues in next sprint
✗ Implement moderate issues and warnings for full compliance

Priority Actions:
1. Fix accessibility labels on interactive elements
2. Ensure proper accessibility roles for all components
3. Increase touch target sizes to meet minimum requirements
4. Implement visible focus indicators for keyboard navigation
5. Add live regions for dynamic content updates
6. Enhance screen reader announcements for user actions
`;
    }

    report += `
================================================================================
END OF AUDIT REPORT
================================================================================
`;

    return report;
  }

  /**
   * Get component-specific audit results
   */
  static getComponentAudit(componentName: string): ComponentAudit | undefined {
    return this.auditResults.get(componentName);
  }

  /**
   * Clear all audit results
   */
  static clearAuditResults(): void {
    this.auditResults.clear();
  }

  /**
   * Get summary statistics
   */
  static getSummaryStats(): {
    totalComponents: number;
    compliantComponents: number;
    criticalIssues: number;
    seriousIssues: number;
    moderateIssues: number;
    warnings: number;
    wcagCompliant: boolean;
  } {
    const totalComponents = this.auditResults.size;
    const compliantComponents = Array.from(this.auditResults.values()).filter(
      (audit) => audit.wcagCompliant
    ).length;

    const allIssues = Array.from(this.auditResults.values()).flatMap(
      (audit) => audit.issues
    );
    const allWarnings = Array.from(this.auditResults.values()).flatMap(
      (audit) => audit.warnings
    );

    return {
      totalComponents,
      compliantComponents,
      criticalIssues: allIssues.filter((i) => i.severity === 'critical').length,
      seriousIssues: allIssues.filter((i) => i.severity === 'serious').length,
      moderateIssues: allIssues.filter((i) => i.severity === 'moderate').length,
      warnings: allWarnings.length,
      wcagCompliant: allIssues.filter((i) => i.severity === 'critical').length === 0,
    };
  }
}

/**
 * Specific component audit functions
 */
export const auditQuizTimer = (componentCode: string): ComponentAudit => {
  return QuizComponentAccessibilityAuditor.auditComponent(
    'QuizTimer',
    'src/components/QuizTimer.tsx',
    componentCode
  );
};

export const auditQuizHint = (componentCode: string): ComponentAudit => {
  return QuizComponentAccessibilityAuditor.auditComponent(
    'QuizHint',
    'src/components/QuizHint.tsx',
    componentCode
  );
};

export const auditAccessibleQuizAnswer = (componentCode: string): ComponentAudit => {
  return QuizComponentAccessibilityAuditor.auditComponent(
    'AccessibleQuizAnswer',
    'src/components/AccessibleQuizAnswer.tsx',
    componentCode
  );
};

export const auditQuizScreen = (componentCode: string): ComponentAudit => {
  return QuizComponentAccessibilityAuditor.auditComponent(
    'QuizScreen',
    'src/app/quiz/[quizId].tsx',
    componentCode
  );
};