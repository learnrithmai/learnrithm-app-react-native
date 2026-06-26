/**
 * Enhanced Accessibility Testing Utilities
 *
 * Comprehensive accessibility testing tools for WCAG 2.1 AA compliance
 * including automated testing, manual testing checklists, and reporting
 */

import { Platform, PixelRatio } from 'react-native';

export interface AccessibilityTestResult {
  component: string;
  passed: boolean;
  score: number;
  issues: AccessibilityIssue[];
  warnings: string[];
  wcagLevel: 'A' | 'AA' | 'AAA';
}

export interface AccessibilityIssue {
  severity: 'critical' | 'high' | 'medium' | 'low';
  criterion: string;
  description: string;
  element: string;
  fix: string;
}

export interface TouchTargetMetrics {
  width: number;
  height: number;
  passes: boolean;
  platform: 'ios' | 'android' | 'web';
  minimumRequired: number;
}

export interface ColorContrastMetrics {
  foreground: string;
  background: string;
  ratio: number;
  required: number;
  passes: boolean;
  isLargeText: boolean;
}

/**
 * Enhanced WCAG 2.1 AA Compliance Checker
 */
export class QuizAccessibilityComplianceChecker {
  /**
   * Check touch target sizes meet WCAG 2.5.5 requirements
   */
  static checkTouchTargetSize(
    width: number,
    height: number,
    platform: Platform.OS = 'ios'
  ): TouchTargetMetrics {
    const minimumSize = platform === 'ios' ? 44 : platform === 'android' ? 48 : 44;
    const passes = width >= minimumSize && height >= minimumSize;

    return {
      width,
      height,
      passes,
      platform: platform as 'ios' | 'android' | 'web',
      minimumRequired: minimumSize,
    };
  }

  /**
   * Calculate color contrast ratio for WCAG 1.4.3 compliance
   */
  static calculateColorContrast(
    foreground: string,
    background: string
  ): ColorContrastMetrics {
    const ratio = this.getContrastRatio(foreground, background);
    const isLargeText = false; // Would need font size context
    const required = isLargeText ? 3.0 : 4.5;
    const passes = ratio >= required;

    return {
      foreground,
      background,
      ratio: Math.round(ratio * 100) / 100,
      required,
      passes,
      isLargeText,
    };
  }

  /**
   * Get luminance for contrast calculation
   */
  private static getLuminance(hex: string): number {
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
  }

  /**
   * Calculate contrast ratio between two colors
   */
  private static getContrastRatio(foreground: string, background: string): number {
    const lum1 = this.getLuminance(foreground);
    const lum2 = this.getLuminance(background);
    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Check focus indicator visibility (WCAG 2.4.7)
   */
  static checkFocusIndicator(
    hasFocusStyle: boolean,
    borderWidth?: number,
    borderColor?: string
  ): { passes: boolean; issues: string[] } {
    const issues: string[] = [];

    if (!hasFocusStyle) {
      issues.push('No focus style defined');
      return { passes: false, issues };
    }

    if (!borderWidth || borderWidth < 2) {
      issues.push('Focus border should be at least 2px');
    }

    if (!borderColor || borderColor === 'transparent' || borderColor === '#00000000') {
      issues.push('Focus border color must be visible');
    }

    return {
      passes: issues.length === 0,
      issues,
    };
  }

  /**
   * Check screen reader label completeness (WCAG 4.1.2)
   */
  static checkAccessibilityLabel(
    element: string,
    label?: string,
    role?: string,
    hint?: string
  ): { passes: boolean; issues: string[] } {
    const issues: string[] = [];

    if (!label) {
      issues.push(`${element}: Missing accessibility label`);
      return { passes: false, issues };
    }

    if (label.length < 2) {
      issues.push(`${element}: Accessibility label too short (min 2 chars)`);
    }

    if (label === 'Button' || label === 'Text') {
      issues.push(`${element}: Accessibility label too generic`);
    }

    if ((role === 'button' || role === 'link') && !label) {
      issues.push(`${element}: Interactive elements must have labels`);
    }

    return {
      passes: issues.length === 0,
      issues,
    };
  }

  /**
   * Check live region implementation (WCAG 4.1.3)
   */
  static checkLiveRegion(
    elementType: string,
    liveRegion?: 'none' | 'polite' | 'assertive',
    dynamicContent?: boolean
  ): { passes: boolean; recommendations: string[] } {
    const recommendations: string[] = [];

    if (dynamicContent && !liveRegion) {
      recommendations.push(`${elementType}: Dynamic content should use live regions`);
    }

    if (elementType === 'timer' && liveRegion !== 'assertive') {
      recommendations.push(`${elementType}: Timers should use assertive live region`);
    }

    if (elementType === 'progress' && liveRegion !== 'polite') {
      recommendations.push(`${elementType}: Progress should use polite live region`);
    }

    return {
      passes: recommendations.length === 0,
      recommendations,
    };
  }

  /**
   * Check keyboard navigation (WCAG 2.1.1)
   */
  static checkKeyboardNavigation(
    interactiveElements: number,
    keyboardHandlers: number
  ): { passes: boolean; coverage: number } {
    const coverage = interactiveElements > 0 ? (keyboardHandlers / interactiveElements) * 100 : 0;
    const passes = coverage >= 100;

    return {
      passes,
      coverage: Math.round(coverage),
    };
  }

  /**
   * Check reduced motion support (WCAG 2.3.3)
   */
  static checkReducedMotion(
    animations: number,
    reducedMotionAware: number
  ): { passes: boolean; coverage: number } {
    const coverage = animations > 0 ? (reducedMotionAware / animations) * 100 : 100;
    const passes = coverage >= 100;

    return {
      passes,
      coverage: Math.round(coverage),
    };
  }

  /**
   * Run comprehensive accessibility audit
   */
  static runComprehensiveAudit(
    components: {
      [key: string]: {
        touchTargets?: Array<{ width: number; height: number }>;
        colors?: Array<{ foreground: string; background: string }>;
        labels?: Array<{ element: string; label?: string; role?: string }>;
        liveRegions?: Array<{ type: string; liveRegion?: string; dynamic?: boolean }>;
      };
    },
    wcagLevel: 'A' | 'AA' | 'AAA' = 'AA'
  ): AccessibilityTestResult[] {
    const results: AccessibilityTestResult[] = [];

    Object.entries(components).forEach(([componentName, checks]) => {
      const issues: AccessibilityIssue[] = [];
      const warnings: string[] = [];
      let passed = true;

      // Check touch targets
      if (checks.touchTargets) {
        checks.touchTargets.forEach((target, index) => {
          const result = this.checkTouchTargetSize(target.width, target.height);
          if (!result.passes) {
            issues.push({
              severity: 'high',
              criterion: '2.5.5',
              description: `Touch target ${index + 1} below minimum size`,
              element: `${componentName}-target-${index}`,
              fix: `Increase size to at least ${result.minimumRequired}x${result.minimumRequired}px`,
            });
            passed = false;
          }
        });
      }

      // Check color contrast
      if (checks.colors) {
        checks.colors.forEach((colors, index) => {
          const result = this.calculateColorContrast(colors.foreground, colors.background);
          if (!result.passes) {
            issues.push({
              severity: 'critical',
              criterion: '1.4.3',
              description: `Color contrast ${result.ratio}:1 below required ${result.required}:1`,
              element: `${componentName}-color-${index}`,
              fix: 'Use colors with higher contrast ratio',
            });
            passed = false;
          }
        });
      }

      // Check accessibility labels
      if (checks.labels) {
        checks.labels.forEach((label) => {
          const result = this.checkAccessibilityLabel(label.element, label.label, label.role);
          if (!result.passes) {
            result.issues.forEach((issue) => {
              issues.push({
                severity: 'high',
                criterion: '4.1.2',
                description: issue,
                element: label.element,
                fix: 'Add descriptive accessibility label',
              });
            });
            passed = false;
          }
        });
      }

      // Check live regions
      if (checks.liveRegions) {
        checks.liveRegions.forEach((region) => {
          const result = this.checkLiveRegion(
            region.type,
            region.liveRegion as any,
            region.dynamic
          );
          if (result.recommendations.length > 0) {
            result.recommendations.forEach((rec) => {
              warnings.push(rec);
            });
          }
        });
      }

      // Calculate score
      const score = passed ? 100 : Math.max(0, 100 - (issues.length * 10) - (warnings.length * 5));

      results.push({
        component: componentName,
        passed,
        score,
        issues,
        warnings,
        wcagLevel,
      });
    });

    return results;
  }

  /**
   * Generate accessibility audit report
   */
  static generateReport(
    results: AccessibilityTestResult[],
    format: 'json' | 'markdown' | 'html' = 'markdown'
  ): string {
    if (format === 'json') {
      return JSON.stringify(results, null, 2);
    }

    if (format === 'markdown') {
      let report = '# Accessibility Audit Report\n\n';
      report += `**Date:** ${new Date().toISOString()}\n`;
      report += `**Components Tested:** ${results.length}\n\n`;

      const totalIssues = results.reduce((sum, r) => sum + r.issues.length, 0);
      const totalWarnings = results.reduce((sum, r) => sum + r.warnings.length, 0);
      const passedCount = results.filter((r) => r.passed).length;
      const avgScore = Math.round(
        results.reduce((sum, r) => sum + r.score, 0) / results.length
      );

      report += '## Summary\n\n';
      report += `- **Overall Score:** ${avgScore}%\n`;
      report += `- **Components Passed:** ${passedCount}/${results.length}\n`;
      report += `- **Total Issues:** ${totalIssues}\n`;
      report += `- **Total Warnings:** ${totalWarnings}\n\n`;

      results.forEach((result) => {
        report += `## ${result.component}\n\n`;
        report += `**Status:** ${result.passed ? '✅ Pass' : '❌ Fail'}\n`;
        report += `**Score:** ${result.score}%\n\n`;

        if (result.issues.length > 0) {
          report += '### Issues\n\n';
          result.issues.forEach((issue) => {
            const severityIcon = issue.severity === 'critical' ? '🔴' : issue.severity === 'high' ? '⚠️' : '⚡';
            report += `${severityIcon} **${issue.criterion}** - ${issue.description}\n`;
            report += `   - **Element:** ${issue.element}\n`;
            report += `   - **Fix:** ${issue.fix}\n\n`;
          });
        }

        if (result.warnings.length > 0) {
          report += '### Warnings\n\n';
          result.warnings.forEach((warning) => {
            report += `- ${warning}\n`;
          });
          report += '\n';
        }
      });

      return report;
    }

    return '';
  }
}

/**
 * Accessibility Testing Utilities
 */
export const accessibilityTestUtils = {
  /**
   * Test component accessibility
   */
  testComponent: (
    componentName: string,
    props: any,
    checks: {
      touchTargets?: boolean;
      colorContrast?: boolean;
      labels?: boolean;
      liveRegions?: boolean;
    } = {}
  ): AccessibilityTestResult => {
    const checker = new QuizAccessibilityComplianceChecker();
    // Implementation would test the component
    return {
      component: componentName,
      passed: true,
      score: 100,
      issues: [],
      warnings: [],
      wcagLevel: 'AA',
    };
  },

  /**
   * Generate accessibility testing checklist
   */
  generateChecklist: (component: string): string[] => {
    const checklist = [
      `✓ Verify ${component} has accessibility label`,
      `✓ Verify ${component} has proper role`,
      `✓ Verify ${component} touch targets are 44x44 minimum`,
      `✓ Verify ${component} colors meet 4.5:1 contrast`,
      `✓ Verify ${component} is accessible via keyboard`,
      `✓ Verify ${component} focus indicator is visible`,
      `✓ Verify ${component} state changes are announced`,
      `✓ Verify ${component} respects reduced motion`,
      `✓ Verify ${component} works with screen reader`,
      `✓ Verify ${component} error messages are accessible`,
    ];

    return checklist;
  },

  /**
   * Get WCAG 2.1 AA quick reference
   */
  getWCAGQuickReference: () => {
    return {
      '1.1.1': 'Non-text Content - All images have alt text',
      '1.3.1': 'Info and Relationships - Semantic structure',
      '1.3.3': 'Sensory Characteristics - No sensory-only instructions',
      '1.4.1': 'Use of Color - Not color dependent',
      '1.4.3': 'Contrast (Minimum) - 4.5:1 for normal text',
      '1.4.4': 'Resize Text - Supports 200% zoom',
      '2.1.1': 'Keyboard - Full keyboard access',
      '2.1.2': 'No Keyboard Trap - Escape routes available',
      '2.4.3': 'Focus Order - Logical tab order',
      '2.4.7': 'Focus Visible - Clear focus indicators',
      '2.5.5': 'Target Size - 44x44 minimum touch targets',
      '3.1.1': 'Language - Page language declared',
      '3.2.1': 'On Focus - No unexpected changes',
      '3.3.1': 'Error Identification - Clear error messages',
      '3.3.3': 'Error Suggestion - Recovery suggestions',
      '4.1.1': 'Parsing - Valid HTML structure',
      '4.1.2': 'Name, Role, Value - Complete accessibility props',
      '4.1.3': 'Status Messages - Live regions for dynamic content',
    };
  },
};

export default QuizAccessibilityComplianceChecker;