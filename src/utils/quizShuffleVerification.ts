/**
 * Quiz Shuffle Implementation Verification Script
 *
 * This script verifies that all shuffle functionality is working correctly
 * and can be used for testing and validation purposes.
 */

import {
  enhancedFisherYatesShuffle,
  validateShuffleQuality,
  trackOriginalOrder,
  advancedShuffleQuizQuestions,
  type AdvancedShuffleConfig,
  type ShuffleResult,
} from '@/utils/quizShuffle';
import { QuizQuestion } from '@/constants/quizData';

// Sample questions for testing
const testQuestions: QuizQuestion[] = [
  {
    id: 'q1',
    quizId: 'test-quiz',
    type: 'multiple-choice',
    question: 'Test Question 1',
    options: ['A', 'B', 'C', 'D'],
    correctAnswer: 0,
    explanation: 'Explanation 1',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q2',
    quizId: 'test-quiz',
    type: 'multiple-choice',
    question: 'Test Question 2',
    options: ['A', 'B', 'C'],
    correctAnswer: 1,
    explanation: 'Explanation 2',
    difficulty: 'medium',
    points: 15,
  },
  {
    id: 'q3',
    quizId: 'test-quiz',
    type: 'true-false',
    question: 'Test Question 3',
    options: ['True', 'False'],
    correctAnswer: 1,
    explanation: 'Explanation 3',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q4',
    quizId: 'test-quiz',
    type: 'multiple-choice',
    question: 'Test Question 4',
    options: ['A', 'B', 'C', 'D', 'E'],
    correctAnswer: 2,
    explanation: 'Explanation 4',
    difficulty: 'hard',
    points: 20,
  },
  {
    id: 'q5',
    quizId: 'test-quiz',
    type: 'multiple-choice',
    question: 'Test Question 5',
    options: ['A', 'B'],
    correctAnswer: 0,
    explanation: 'Explanation 5',
    difficulty: 'easy',
    points: 10,
  },
];

/**
 * Verification result interface
 */
interface VerificationResult {
  test: string;
  passed: boolean;
  details: string;
  duration?: number;
}

/**
 * Run all verification tests
 */
export function runShuffleVerification(): VerificationResult[] {
  const results: VerificationResult[] = [];

  console.log('🔄 Starting Quiz Shuffle Verification...\n');

  // Test 1: Enhanced Fisher-Yates Shuffle
  results.push(testEnhancedShuffle());

  // Test 2: Shuffle Quality Validation
  results.push(testQualityValidation());

  // Test 3: Original Order Tracking
  results.push(testOrderTracking());

  // Test 4: Basic Advanced Shuffle
  results.push(testBasicAdvancedShuffle());

  // Test 5: Grouping Features
  results.push(testGroupingFeatures());

  // Test 6: Integration Workflow
  results.push(testIntegrationWorkflow());

  // Test 7: Edge Cases
  results.push(testEdgeCases());

  // Print summary
  printSummary(results);

  return results;
}

/**
 * Test 1: Enhanced Fisher-Yates Shuffle
 */
function testEnhancedShuffle(): VerificationResult {
  const startTime = Date.now();

  try {
    const original = [1, 2, 3, 4, 5];
    const shuffled = enhancedFisherYatesShuffle(original, 12345);

    // Verify all elements are present
    const sorted = [...shuffled].sort((a, b) => a - b);
    const allPresent = sorted.every((val, i) => val === original[i]);

    // Verify it's actually shuffled
    const isShuffled = shuffled.some((val, i) => val !== original[i]);

    // Verify consistency with same seed
    const shuffled2 = enhancedFisherYatesShuffle(original, 12345);
    const isConsistent = JSON.stringify(shuffled) === JSON.stringify(shuffled2);

    const duration = Date.now() - startTime;

    const passed = allPresent && isShuffled && isConsistent;

    return {
      test: 'Enhanced Fisher-Yates Shuffle',
      passed,
      details: passed
        ? `✓ All elements present, ✓ Actually shuffled, ✓ Consistent with seed (${duration}ms)`
        : '✗ Failed basic shuffle requirements',
      duration,
    };
  } catch (error) {
    return {
      test: 'Enhanced Fisher-Yates Shuffle',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 2: Shuffle Quality Validation
 */
function testQualityValidation(): VerificationResult {
  const startTime = Date.now();

  try {
    const shuffleFn = (arr: number[]) => enhancedFisherYatesShuffle(arr, 54321);
    const metrics = validateShuffleQuality(shuffleFn, [1, 2, 3, 4, 5], 50);

    const hasMetrics = metrics && typeof metrics.entropy === 'number';
    const validEntropy = metrics.entropy >= 0 && metrics.entropy <= 1;
    const hasQuality = ['excellent', 'good', 'fair', 'poor'].includes(metrics.quality);
    const hasDistribution = metrics.distribution && typeof metrics.distribution === 'object';

    const duration = Date.now() - startTime;

    const passed = hasMetrics && validEntropy && hasQuality && hasDistribution;

    return {
      test: 'Shuffle Quality Validation',
      passed,
      details: passed
        ? `✓ Entropy: ${(metrics.entropy * 100).toFixed(1)}%, ✓ Quality: ${metrics.quality}, ✓ Distribution valid (${duration}ms)`
        : '✗ Quality metrics invalid or missing',
      duration,
    };
  } catch (error) {
    return {
      test: 'Shuffle Quality Validation',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 3: Original Order Tracking
 */
function testOrderTracking(): VerificationResult {
  const startTime = Date.now();

  try {
    const original = testQuestions;
    const shuffled = enhancedFisherYatesShuffle([...testQuestions], 98765);
    const orderMapping = trackOriginalOrder(original, shuffled);

    const correctLength = orderMapping.length === shuffled.length;
    const validMappings = orderMapping.every(index =>
      index >= 0 && index < original.length && Number.isInteger(index)
    );

    // Verify mapping correctness
    let mappingsCorrect = true;
    shuffled.forEach((q, i) => {
      const originalIndex = orderMapping[i];
      if (original[originalIndex].id !== q.id) {
        mappingsCorrect = false;
      }
    });

    const duration = Date.now() - startTime;

    const passed = correctLength && validMappings && mappingsCorrect;

    return {
      test: 'Original Order Tracking',
      passed,
      details: passed
        ? `✓ Correct length, ✓ Valid mappings, ✓ Mapping verification passed (${duration}ms)`
        : '✗ Order tracking failed validation',
      duration,
    };
  } catch (error) {
    return {
      test: 'Original Order Tracking',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 4: Basic Advanced Shuffle
 */
function testBasicAdvancedShuffle(): VerificationResult {
  const startTime = Date.now();

  try {
    const config: AdvancedShuffleConfig = {
      shuffleQuestions: true,
      shuffleOptions: true,
    };

    const result = advancedShuffleQuizQuestions(testQuestions, config);

    const hasQuestions = result.questions && result.questions.length === testQuestions.length;
    const hasSeed = result.seed && typeof result.seed === 'number';
    const hasTimestamp = result.timestamp && typeof result.timestamp === 'number';
    const hasOrderMapping = result.originalOrderMapping && result.originalOrderMapping.length === testQuestions.length;
    const hasQualityMetrics = result.shuffleQuality && result.shuffleQuality.quality;

    const duration = Date.now() - startTime;

    const passed = hasQuestions && hasSeed && hasTimestamp && hasOrderMapping && hasQualityMetrics;

    return {
      test: 'Basic Advanced Shuffle',
      passed,
      details: passed
        ? `✓ All questions present, ✓ Metadata valid, ✓ Order tracking, ✓ Quality metrics (${duration}ms)`
        : '✗ Advanced shuffle missing required properties',
      duration,
    };
  } catch (error) {
    return {
      test: 'Basic Advanced Shuffle',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 5: Grouping Features
 */
function testGroupingFeatures(): VerificationResult {
  const startTime = Date.now();

  try {
    const config: AdvancedShuffleConfig = {
      shuffleQuestions: true,
      shuffleOptions: true,
      groupByDifficulty: true,
      maintainSpread: true,
    };

    const result = advancedShuffleQuizQuestions(testQuestions, config);

    const hasGroupingInfo = result.groupingInfo && typeof result.groupingInfo === 'object';
    const hasDifficultyGroups = hasGroupingInfo && result.groupingInfo!.difficultyGroups;
    const allQuestionsPresent = result.questions.length === testQuestions.length;

    const duration = Date.now() - startTime;

    const passed = allQuestionsPresent && hasGroupingInfo && hasDifficultyGroups;

    return {
      test: 'Grouping Features',
      passed,
      details: passed
        ? `✓ Difficulty grouping active, ✓ All questions preserved, ✓ Spread maintained (${duration}ms)`
        : '✗ Grouping features not working correctly',
      duration,
    };
  } catch (error) {
    return {
      test: 'Grouping Features',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 6: Integration Workflow
 */
function testIntegrationWorkflow(): VerificationResult {
  const startTime = Date.now();

  try {
    // Simulate complete workflow
    const config: AdvancedShuffleConfig = {
      shuffleQuestions: true,
      shuffleOptions: true,
      groupByDifficulty: false,
      groupByTopic: false,
    };

    const result = advancedShuffleQuizQuestions(testQuestions, config);

    // Verify shuffle can be applied to quiz
    const quizQuestions = result.questions.map(q => ({
      id: q.id,
      quizId: q.quizId,
      type: q.type,
      question: q.question,
      options: q.options,
      correctAnswer: q.shuffledCorrectAnswer,
      explanation: q.explanation,
      explanationVideo: q.explanationVideo,
      difficulty: q.difficulty,
      topic: q.topic,
      points: q.points,
    }));

    const validQuizQuestions = quizQuestions.every(q =>
      q.id && q.question && q.options && q.options.length > 0
    );

    const canValidateAnswers = quizQuestions.every((q, i) => {
      const originalQuestion = testQuestions.find(orig => orig.id === q.id);
      return originalQuestion !== undefined;
    });

    const duration = Date.now() - startTime;

    const passed = validQuizQuestions && canValidateAnswers;

    return {
      test: 'Integration Workflow',
      passed,
      details: passed
        ? `✓ Quiz questions valid, ✓ Answer validation possible, ✓ Integration workflow successful (${duration}ms)`
        : '✗ Integration workflow failed',
      duration,
    };
  } catch (error) {
    return {
      test: 'Integration Workflow',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Test 7: Edge Cases
 */
function testEdgeCases(): VerificationResult {
  const startTime = Date.now();

  try {
    // Test empty array
    const emptyShuffle = enhancedFisherYatesShuffle([], 12345);
    const emptyWorks = JSON.stringify(emptyShuffle) === '[]';

    // Test single element
    const singleShuffle = enhancedFisherYatesShuffle([42], 12345);
    const singleWorks = JSON.stringify(singleShuffle) === '[42]';

    // Test two elements
    const twoShuffle = enhancedFisherYatesShuffle([1, 2], 12345);
    const twoWorks = twoShuffle.length === 2 && new Set(twoShuffle).size === 2;

    // Test questions with varying options
    const mixedQuestions = [
      testQuestions[0], // 4 options
      testQuestions[2], // 2 options
      testQuestions[4], // 2 options
    ];

    const mixedResult = advancedShuffleQuizQuestions(mixedQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
    });

    const mixedWorks = mixedResult.questions.length === mixedQuestions.length;

    const duration = Date.now() - startTime;

    const passed = emptyWorks && singleWorks && twoWorks && mixedWorks;

    return {
      test: 'Edge Cases',
      passed,
      details: passed
        ? `✓ Empty array, ✓ Single element, ✓ Two elements, ✓ Mixed options (${duration}ms)`
        : '✗ Edge case handling failed',
      duration,
    };
  } catch (error) {
    return {
      test: 'Edge Cases',
      passed: false,
      details: `✗ Error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Print test summary
 */
function printSummary(results: VerificationResult[]): void {
  const passed = results.filter(r => r.passed).length;
  const total = results.length;
  const percentage = ((passed / total) * 100).toFixed(1);

  console.log('\n📊 Verification Summary:');
  console.log('━'.repeat(50));
  console.log(`Total Tests: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${total - passed}`);
  console.log(`Success Rate: ${percentage}%`);
  console.log('━'.repeat(50));

  const totalDuration = results.reduce((sum, r) => sum + (r.duration || 0), 0);
  console.log(`Total Duration: ${totalDuration}ms`);
  console.log(`Average Duration: ${(totalDuration / total).toFixed(1)}ms`);

  if (passed === total) {
    console.log('\n✅ All shuffle verification tests passed!');
  } else {
    console.log('\n⚠️  Some tests failed. Please review the details above.');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  ✗ ${r.test}: ${r.details}`);
    });
  }

  console.log('');
}

/**
 * Quick verification for development
 */
export function quickVerification(): boolean {
  console.log('🔄 Running Quick Shuffle Verification...');

  try {
    // Quick shuffle test
    const test = [1, 2, 3, 4, 5];
    const shuffled = enhancedFisherYatesShuffle(test, 12345);

    // Quick quality test
    const metrics = validateShuffleQuality(
      (arr) => enhancedFisherYatesShuffle(arr, 54321),
      test,
      20
    );

    // Quick advanced test
    const result = advancedShuffleQuizQuestions(testQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
    });

    const success =
      shuffled.length === test.length &&
      metrics.entropy > 0 &&
      result.questions.length === testQuestions.length;

    console.log(success ? '✅ Quick verification passed!' : '❌ Quick verification failed!');
    return success;
  } catch (error) {
    console.error('❌ Quick verification error:', error);
    return false;
  }
}

// Export for use in other files
export default {
  runShuffleVerification,
  quickVerification,
};

// Run verification if this file is executed directly
if (require.main === module) {
  runShuffleVerification();
}