/**
 * Analytics Accuracy Testing Utility
 *
 * Provides comprehensive testing utilities to validate analytics accuracy:
 * - Data consistency checks
 * - Metric calculation validation
 * - Performance regression detection
 * - Statistical accuracy verification
 */

import {
  QuizResultForAnalytics,
  QuizPerformanceAnalytics,
  TimeRange,
  CompletionMetrics,
  AnswerPatternMetrics,
  AdvancedPerformanceMetrics,
} from '@/types/analytics.types';
import {
  getCompletionMetrics,
  getAnswerPatternMetrics,
  getAdvancedPerformanceMetrics,
} from '@/services/quizAnalyticsService';
import { generateQuizAnalytics } from '@/utils/analyticsCalculator';

// ============================================================================
// ACCURACY TEST RESULT TYPES
// ============================================================================

export interface AccuracyTestResult {
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
  tolerance?: number;
  error?: string;
  timestamp: string;
}

export interface AccuracyReport {
  userId: string;
  testDate: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  accuracyScore: number; // 0-100
  results: AccuracyTestResult[];
  recommendations: string[];
}

export interface DataConsistencyCheck {
  consistent: boolean;
  inconsistencies: Array<{
    type: string;
    description: string;
    severity: 'low' | 'medium' | 'high';
    affectedMetrics: string[];
  }>;
}

// ============================================================================
// ACCURACY VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate completion metrics accuracy
 */
export async function validateCompletionMetricsAccuracy(
  userId: string,
  expectedData: {
    totalStarted: number;
    totalCompleted: number;
    averageCompletionTime: number;
  }
): Promise<AccuracyTestResult> {
  try {
    const actualMetrics = await getCompletionMetrics(userId);

    const tolerance = 0.1; // 10% tolerance

    const checks = [
      {
        name: 'Total Started',
        expected: expectedData.totalStarted,
        actual: actualMetrics.totalStarted,
        passed: Math.abs(actualMetrics.totalStarted - expectedData.totalStarted) <=
          (expectedData.totalStarted * tolerance),
      },
      {
        name: 'Total Completed',
        expected: expectedData.totalCompleted,
        actual: actualMetrics.totalCompleted,
        passed: Math.abs(actualMetrics.totalCompleted - expectedData.totalCompleted) <=
          (expectedData.totalCompleted * tolerance),
      },
      {
        name: 'Average Completion Time',
        expected: expectedData.averageCompletionTime,
        actual: actualMetrics.averageCompletionTime,
        passed: Math.abs(actualMetrics.averageCompletionTime - expectedData.averageCompletionTime) <=
          (expectedData.averageCompletionTime * tolerance),
      },
    ];

    const allPassed = checks.every(check => check.passed);

    return {
      testName: 'Completion Metrics Accuracy',
      passed: allPassed,
      expected: checks,
      actual: checks,
      tolerance: tolerance * 100,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      testName: 'Completion Metrics Accuracy',
      passed: false,
      expected: expectedData,
      actual: error,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Validate answer pattern metrics accuracy
 */
export async function validateAnswerPatternAccuracy(
  userId: string,
  expectedData: {
    totalAnswers: number;
    correctAnswers: number;
    incorrectAnswers: number;
    averageTime: number;
  }
): Promise<AccuracyTestResult> {
  try {
    const actualMetrics = await getAnswerPatternMetrics(userId);

    const tolerance = 0.05; // 5% tolerance

    const checks = [
      {
        name: 'Total Answers',
        expected: expectedData.totalAnswers,
        actual: actualMetrics.totalAnswersTracked,
        passed: Math.abs(actualMetrics.totalAnswersTracked - expectedData.totalAnswers) <=
          (expectedData.totalAnswers * tolerance),
      },
      {
        name: 'Correct Answers',
        expected: expectedData.correctAnswers,
        actual: actualMetrics.correctAnswers,
        passed: Math.abs(actualMetrics.correctAnswers - expectedData.correctAnswers) <=
          (expectedData.correctAnswers * tolerance),
      },
      {
        name: 'Incorrect Answers',
        expected: expectedData.incorrectAnswers,
        actual: actualMetrics.incorrectAnswers,
        passed: Math.abs(actualMetrics.incorrectAnswers - expectedData.incorrectAnswers) <=
          (expectedData.incorrectAnswers * tolerance),
      },
      {
        name: 'Average Time',
        expected: expectedData.averageTime,
        actual: actualMetrics.averageTimeToFirstAnswer,
        passed: Math.abs(actualMetrics.averageTimeToFirstAnswer - expectedData.averageTime) <=
          (expectedData.averageTime * tolerance),
      },
    ];

    const allPassed = checks.every(check => check.passed);

    return {
      testName: 'Answer Pattern Accuracy',
      passed: allPassed,
      expected: checks,
      actual: checks,
      tolerance: tolerance * 100,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      testName: 'Answer Pattern Accuracy',
      passed: false,
      expected: expectedData,
      actual: error,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Validate advanced metrics calculations
 */
export async function validateAdvancedMetricsAccuracy(
  userId: string,
  quizResults: QuizResultForAnalytics[]
): Promise<AccuracyTestResult> {
  try {
    const actualMetrics = await getAdvancedPerformanceMetrics(userId, quizResults);

    // Calculate expected values manually
    const expectedLearningVelocity = calculateExpectedLearningVelocity(quizResults);
    const expectedConsistency = calculateExpectedConsistency(quizResults);

    const tolerance = 0.15; // 15% tolerance for complex metrics

    const checks = [
      {
        name: 'Learning Velocity',
        expected: expectedLearningVelocity,
        actual: actualMetrics.learningVelocity,
        passed: Math.abs(actualMetrics.learningVelocity - expectedLearningVelocity) <=
          (Math.abs(expectedLearningVelocity) * tolerance) || expectedLearningVelocity === 0,
      },
      {
        name: 'Consistency Score',
        expected: expectedConsistency,
        actual: actualMetrics.consistencyScore,
        passed: Math.abs(actualMetrics.consistencyScore - expectedConsistency) <=
          (expectedConsistency * tolerance),
      },
    ];

    const allPassed = checks.every(check => check.passed);

    return {
      testName: 'Advanced Metrics Accuracy',
      passed: allPassed,
      expected: checks,
      actual: checks,
      tolerance: tolerance * 100,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      testName: 'Advanced Metrics Accuracy',
      passed: false,
      expected: {},
      actual: error,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check data consistency across different metrics
 */
export function checkDataConsistency(
  completionMetrics: CompletionMetrics,
  answerMetrics: AnswerPatternMetrics
): DataConsistencyCheck {
  const inconsistencies: Array<{
    type: string;
    description: string;
    severity: 'low' | 'medium' | 'high';
    affectedMetrics: string[];
  }> = [];

  // Check 1: Total completed quizzes should have corresponding answer data
  if (completionMetrics.totalCompleted > 0 && answerMetrics.totalAnswersTracked === 0) {
    inconsistencies.push({
      type: 'Missing Answer Data',
      description: 'Completed quizzes found but no answer patterns tracked',
      severity: 'high',
      affectedMetrics: ['completionMetrics', 'answerPatternMetrics'],
    });
  }

  // Check 2: Answer counts should be reasonable for completed quizzes
  const avgAnswersPerQuiz = answerMetrics.totalAnswersTracked /
    (completionMetrics.totalCompleted || 1);
  if (avgAnswersPerQuiz < 1 && completionMetrics.totalCompleted > 0) {
    inconsistencies.push({
      type: 'Low Answer Count',
      description: 'Average answers per quiz seems too low',
      severity: 'medium',
      affectedMetrics: ['answerPatternMetrics'],
    });
  }

  // Check 3: Completion rate should match actual completion ratio
  const calculatedCompletionRate = completionMetrics.totalStarted > 0
    ? (completionMetrics.totalCompleted / completionMetrics.totalStarted) * 100
    : 0;
  if (Math.abs(calculatedCompletionRate - completionMetrics.overallCompletionRate) > 1) {
    inconsistencies.push({
      type: 'Completion Rate Mismatch',
      description: 'Calculated completion rate doesn\'t match stored rate',
      severity: 'low',
      affectedMetrics: ['completionMetrics'],
    });
  }

  // Check 4: Correct answer ratio should be consistent
  const totalAnswers = answerMetrics.correctAnswers + answerMetrics.incorrectAnswers;
  const correctRatio = totalAnswers > 0 ? (answerMetrics.correctAnswers / totalAnswers) * 100 : 0;
  const expectedAccuracyRange = [0, 100];
  if (correctRatio < expectedAccuracyRange[0] || correctRatio > expectedAccuracyRange[1]) {
    inconsistencies.push({
      type: 'Invalid Accuracy Range',
      description: 'Correct answer ratio is outside valid range',
      severity: 'high',
      affectedMetrics: ['answerPatternMetrics'],
    });
  }

  return {
    consistent: inconsistencies.length === 0,
    inconsistencies,
  };
}

/**
 * Run comprehensive accuracy test suite
 */
export async function runComprehensiveAccuracyTest(
  userId: string,
  quizResults: QuizResultForAnalytics[],
  testData?: {
    completionData?: any;
    answerData?: any;
  }
): Promise<AccuracyReport> {
  const results: AccuracyTestResult[] = [];
  const recommendations: string[] = [];

  // Test 1: Completion Metrics Accuracy
  if (testData?.completionData) {
    const completionTest = await validateCompletionMetricsAccuracy(
      userId,
      testData.completionData
    );
    results.push(completionTest);

    if (!completionTest.passed) {
      recommendations.push('Review completion tracking logic for potential calculation errors');
    }
  }

  // Test 2: Answer Pattern Accuracy
  if (testData?.answerData) {
    const answerTest = await validateAnswerPatternAccuracy(userId, testData.answerData);
    results.push(answerTest);

    if (!answerTest.passed) {
      recommendations.push('Verify answer pattern tracking and aggregation logic');
    }
  }

  // Test 3: Advanced Metrics Accuracy
  const advancedTest = await validateAdvancedMetricsAccuracy(userId, quizResults);
  results.push(advancedTest);

  if (!advancedTest.passed) {
    recommendations.push('Review advanced metric calculation algorithms');
  }

  // Test 4: Data Consistency Check
  const completionMetrics = await getCompletionMetrics(userId);
  const answerMetrics = await getAnswerPatternMetrics(userId);
  const consistencyCheck = checkDataConsistency(completionMetrics, answerMetrics);

  results.push({
    testName: 'Data Consistency Check',
    passed: consistencyCheck.consistent,
    expected: 'No inconsistencies',
    actual: consistencyCheck.inconsistencies,
    timestamp: new Date().toISOString(),
  });

  if (!consistencyCheck.consistent) {
    recommendations.push('Address data consistency issues across metrics');
    consistencyCheck.inconsistencies.forEach(issue => {
      if (issue.severity === 'high') {
        recommendations.push(`URGENT: Fix ${issue.type} - ${issue.description}`);
      }
    });
  }

  // Test 5: Statistical Validation
  const statisticalTest = validateStatisticalAccuracy(quizResults);
  results.push(statisticalTest);

  if (!statisticalTest.passed) {
    recommendations.push('Review statistical calculation methods');
  }

  // Calculate overall accuracy score
  const passedTests = results.filter(r => r.passed).length;
  const accuracyScore = (passedTests / results.length) * 100;

  return {
    userId,
    testDate: new Date().toISOString(),
    totalTests: results.length,
    passedTests,
    failedTests: results.length - passedTests,
    accuracyScore: Math.round(accuracyScore),
    results,
    recommendations,
  };
}

/**
 * Validate statistical accuracy of calculations
 */
export function validateStatisticalAccuracy(
  quizResults: QuizResultForAnalytics[]
): AccuracyTestResult {
  const inconsistencies: string[] = [];

  if (quizResults.length === 0) {
    return {
      testName: 'Statistical Accuracy',
      passed: true,
      expected: 'No data to validate',
      actual: 'No data to validate',
      timestamp: new Date().toISOString(),
    };
  }

  // Check 1: Verify accuracy calculations
  quizResults.forEach(result => {
    const totalAnswers = result.correctAnswers + result.incorrectAnswers + result.skippedAnswers;
    const calculatedAccuracy = totalAnswers > 0
      ? (result.correctAnswers / totalAnswers) * 100
      : 0;

    if (Math.abs(calculatedAccuracy - result.percentage) > 0.1) {
      inconsistencies.push(
        `Quiz ${result.quizId}: Accuracy mismatch (${calculatedAccuracy}% vs ${result.percentage}%)`
      );
    }

    // Check 2: Verify score calculations
    const calculatedScore = result.correctAnswers; // Assuming 1 point per question
    if (Math.abs(calculatedScore - result.score) > 0.1) {
      inconsistencies.push(
        `Quiz ${result.quizId}: Score mismatch (${calculatedScore} vs ${result.score})`
      );
    }
  });

  // Check 3: Verify time calculations are reasonable
  quizResults.forEach(result => {
    const avgTimePerQuestion = result.timeTaken /
      (result.correctAnswers + result.incorrectAnswers + result.skippedAnswers);

    if (avgTimePerQuestion < 0 || avgTimePerQuestion > 3600) {
      // More than 1 hour per question is suspicious
      inconsistencies.push(
        `Quiz ${result.quizId}: Unusual time per question (${avgTimePerQuestion}s)`
      );
    }
  });

  return {
    testName: 'Statistical Accuracy',
    passed: inconsistencies.length === 0,
    expected: 'No statistical inconsistencies',
    actual: inconsistencies.length > 0 ? inconsistencies : 'All calculations accurate',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Generate expected learning velocity for testing
 */
function calculateExpectedLearningVelocity(quizResults: QuizResultForAnalytics[]): number {
  if (quizResults.length < 2) return 0;

  const sortedResults = [...quizResults].sort((a, b) =>
    new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  const firstHalf = sortedResults.slice(0, Math.floor(sortedResults.length / 2));
  const secondHalf = sortedResults.slice(Math.floor(sortedResults.length / 2));

  const firstAvgAccuracy = firstHalf.reduce((sum, r) => sum + r.percentage, 0) / firstHalf.length;
  const secondAvgAccuracy = secondHalf.reduce((sum, r) => sum + r.percentage, 0) / secondHalf.length;

  const timeSpan = new Date(sortedResults[sortedResults.length - 1].completedAt).getTime() -
                  new Date(sortedResults[0].completedAt).getTime();

  const daysSpan = timeSpan / (1000 * 60 * 60 * 24);

  if (daysSpan === 0) return 0;

  const accuracyImprovement = secondAvgAccuracy - firstAvgAccuracy;
  return (accuracyImprovement / daysSpan) * 10;
}

/**
 * Generate expected consistency score for testing
 */
function calculateExpectedConsistency(quizResults: QuizResultForAnalytics[]): number {
  if (quizResults.length < 3) return 50;

  const accuracies = quizResults.map(r => r.percentage);
  const mean = accuracies.reduce((sum, acc) => sum + acc, 0) / accuracies.length;

  const variance = accuracies.reduce((sum, acc) => sum + Math.pow(acc - mean, 2), 0) / accuracies.length;
  const standardDeviation = Math.sqrt(variance);

  return Math.max(0, 100 - (standardDeviation * 2));
}

/**
 * Performance regression detection
 */
export function detectPerformanceRegression(
  currentMetrics: AdvancedPerformanceMetrics,
  historicalMetrics: AdvancedPerformanceMetrics[],
  threshold: number = 10
): Array<{
  metric: string;
  currentValue: number;
  historicalValue: number;
  change: number;
  significant: boolean;
}> {
  const regressions: Array<{
    metric: string;
    currentValue: number;
    historicalValue: number;
    change: number;
    significant: boolean;
  }> = [];

  if (historicalMetrics.length === 0) {
    return regressions;
  }

  const avgHistorical = {
    learningVelocity: historicalMetrics.reduce((sum, m) => sum + m.learningVelocity, 0) /
                       historicalMetrics.length,
    consistencyScore: historicalMetrics.reduce((sum, m) => sum + m.consistencyScore, 0) /
                       historicalMetrics.length,
  };

  // Check learning velocity
  const velocityChange = currentMetrics.learningVelocity - avgHistorical.learningVelocity;
  regressions.push({
    metric: 'Learning Velocity',
    currentValue: currentMetrics.learningVelocity,
    historicalValue: avgHistorical.learningVelocity,
    change: velocityChange,
    significant: Math.abs(velocityChange) > threshold,
  });

  // Check consistency score
  const consistencyChange = currentMetrics.consistencyScore - avgHistorical.consistencyScore;
  regressions.push({
    metric: 'Consistency Score',
    currentValue: currentMetrics.consistencyScore,
    historicalValue: avgHistorical.consistencyScore,
    change: consistencyChange,
    significant: Math.abs(consistencyChange) > threshold,
  });

  return regressions;
}

/**
 * Generate analytics accuracy report
 */
export function generateAccuracyReport(
  accuracyReport: AccuracyReport
): string {
  const lines: string[] = [];

  lines.push('=== ANALYTICS ACCURACY REPORT ===');
  lines.push(`User ID: ${accuracyReport.userId}`);
  lines.push(`Test Date: ${accuracyReport.testDate}`);
  lines.push(`Total Tests: ${accuracyReport.totalTests}`);
  lines.push(`Passed: ${accuracyReport.passedTests}`);
  lines.push(`Failed: ${accuracyReport.failedTests}`);
  lines.push(`Accuracy Score: ${accuracyReport.accuracyScore}%`);
  lines.push('');

  lines.push('=== TEST RESULTS ===');
  accuracyReport.results.forEach((result, index) => {
    lines.push(`${index + 1}. ${result.testName}`);
    lines.push(`   Status: ${result.passed ? 'PASSED' : 'FAILED'}`);
    if (!result.passed && result.error) {
      lines.push(`   Error: ${result.error}`);
    }
    lines.push('');
  });

  if (accuracyReport.recommendations.length > 0) {
    lines.push('=== RECOMMENDATIONS ===');
    accuracyReport.recommendations.forEach((rec, index) => {
      lines.push(`${index + 1}. ${rec}`);
    });
    lines.push('');
  }

  lines.push('=== END OF REPORT ===');

  return lines.join('\n');
}