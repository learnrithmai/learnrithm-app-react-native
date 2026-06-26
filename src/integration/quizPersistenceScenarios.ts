/**
 * Quiz Progress Persistence Test Scenarios
 *
 * Comprehensive test scenarios for verifying quiz progress persistence functionality.
 * These scenarios can be used for manual testing or automated integration testing.
 */

import { QuizProgressStorage, QuizState } from '@/services/quizProgressStorage';

// ============================================================================
// TEST SCENARIOS
// ============================================================================

export interface PersistenceTestScenario {
  name: string;
  description: string;
  setup: () => Promise<void>;
  execute: () => Promise<void>;
  verify: () => Promise<boolean>;
  cleanup: () => Promise<void>;
}

export const PERSISTENCE_TEST_SCENARIOS: PersistenceTestScenario[] = [
  {
    name: 'Basic Save and Restore',
    description: 'Save a quiz state and restore it after simulated app restart',
    setup: async () => {
      console.log('[Test] Setting up basic save/restore scenario');
    },
    execute: async () => {
      const quizState: QuizState = {
        quizId: 'test-basic-save',
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 1 },
        score: 250,
        streak: 2,
        maxStreak: 3,
        skipped: [4],
        startTime: Date.now() - 120000,
        lastUpdated: Date.now(),
        isCompleted: false,
        timeLimit: 600000,
        metadata: {
          totalQuestions: 10,
          topic: 'Mathematics',
          difficulty: 'medium',
        },
      };

      await QuizProgressStorage.saveQuizProgress(quizState);
      console.log('[Test] Quiz state saved');
    },
    verify: async () => {
      const restored = await QuizProgressStorage.getQuizProgress('test-basic-save');
      const isValid = restored !== null &&
                     restored.currentQuestionIndex === 3 &&
                     restored.score === 250 &&
                     Object.keys(restored.answers).length === 3;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-basic-save');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Answer Submission Persistence',
    description: 'Verify that individual answer submissions are persisted correctly',
    setup: async () => {
      console.log('[Test] Setting up answer submission scenario');
    },
    execute: async () => {
      // Simulate answering 5 questions one by one
      for (let i = 0; i < 5; i++) {
        const state: QuizState = {
          quizId: 'test-answer-submission',
          currentQuestionIndex: i,
          answers: { [i]: i % 4 },
          score: i * 100,
          streak: i % 3,
          maxStreak: Math.max(2, i % 3),
          skipped: [],
          startTime: Date.now() - (i * 30000),
          lastUpdated: Date.now(),
          isCompleted: false,
          metadata: { totalQuestions: 10 },
        };

        await QuizProgressStorage.saveQuizProgress(state);
        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate delay
      }

      console.log('[Test] 5 answer submissions completed');
    },
    verify: async () => {
      const finalState = await QuizProgressStorage.getQuizProgress('test-answer-submission');
      const isValid = finalState !== null &&
                     finalState.currentQuestionIndex === 4 &&
                     finalState.score === 400 &&
                     Object.keys(finalState.answers).length === 5;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-answer-submission');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Question Navigation Persistence',
    description: 'Test that question navigation is properly tracked and restored',
    setup: async () => {
      console.log('[Test] Setting up navigation scenario');
    },
    execute: async () => {
      // Simulate navigating back and forth
      const navigationPath = [0, 1, 2, 1, 3, 2, 4, 3, 5];

      for (const index of navigationPath) {
        const state: QuizState = {
          quizId: 'test-navigation',
          currentQuestionIndex: index,
          answers: { 0: 1, 1: 2, 2: 1 },
          score: 200,
          streak: 1,
          maxStreak: 2,
          skipped: [],
          startTime: Date.now() - 60000,
          lastUpdated: Date.now(),
          isCompleted: false,
          metadata: { totalQuestions: 10 },
        };

        await QuizProgressStorage.saveQuizProgress(state);
      }

      console.log('[Test] Navigation path completed');
    },
    verify: async () => {
      const finalState = await QuizProgressStorage.getQuizProgress('test-navigation');
      const isValid = finalState !== null &&
                     finalState.currentQuestionIndex === 5;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-navigation');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Skip Question Persistence',
    description: 'Verify that skipped questions are properly tracked',
    setup: async () => {
      console.log('[Test] Setting up skip scenario');
    },
    execute: async () => {
      const state: QuizState = {
        quizId: 'test-skipped',
        currentQuestionIndex: 5,
        answers: { 0: 1, 1: 2, 3: 1 },
        score: 200,
        streak: 1,
        maxStreak: 2,
        skipped: [2, 4],
        startTime: Date.now() - 120000,
        lastUpdated: Date.now(),
        isCompleted: false,
        metadata: { totalQuestions: 10 },
      };

      await QuizProgressStorage.saveQuizProgress(state);
      console.log('[Test] Skipped questions saved');
    },
    verify: async () => {
      const restored = await QuizProgressStorage.getQuizProgress('test-skipped');
      const isValid = restored !== null &&
                     restored.skipped.length === 2 &&
                     restored.skipped.includes(2) &&
                     restored.skipped.includes(4);

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-skipped');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Quiz Completion and Cleanup',
    description: 'Test that completed quizzes are properly handled and cleaned up',
    setup: async () => {
      console.log('[Test] Setting up completion scenario');
    },
    execute: async () => {
      const completedState: QuizState = {
        quizId: 'test-completion',
        currentQuestionIndex: 10,
        answers: { 0: 1, 1: 2, 2: 1, 3: 0, 4: 3, 5: 2, 6: 1, 7: 0, 8: 2, 9: 1 },
        score: 850,
        streak: 3,
        maxStreak: 5,
        skipped: [],
        startTime: Date.now() - 600000,
        lastUpdated: Date.now(),
        isCompleted: true,
        metadata: { totalQuestions: 10 },
      };

      await QuizProgressStorage.saveQuizProgress(completedState);
      await QuizProgressStorage.clearQuizProgress('test-completion');
      console.log('[Test] Quiz completed and cleaned up');
    },
    verify: async () => {
      const restored = await QuizProgressStorage.getQuizProgress('test-completion');
      const isValid = restored === null;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      // Already cleaned up in execute
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Time Limit Persistence',
    description: 'Verify that time limits and elapsed time are properly preserved',
    setup: async () => {
      console.log('[Test] Setting up time limit scenario');
    },
    execute: async () => {
      const startTime = Date.now() - 180000; // Started 3 minutes ago
      const state: QuizState = {
        quizId: 'test-time-limit',
        currentQuestionIndex: 3,
        answers: { 0: 1, 1: 2, 2: 1 },
        score: 250,
        streak: 2,
        maxStreak: 3,
        skipped: [],
        startTime: startTime,
        lastUpdated: Date.now(),
        isCompleted: false,
        timeLimit: 600000, // 10 minutes
        metadata: { totalQuestions: 10 },
      };

      await QuizProgressStorage.saveQuizProgress(state);
      console.log('[Test] Time limit state saved');
    },
    verify: async () => {
      const restored = await QuizProgressStorage.getQuizProgress('test-time-limit');
      const isValid = restored !== null &&
                     restored.timeLimit === 600000 &&
                     restored.startTime === startTime;

      if (isValid) {
        const elapsedTime = Date.now() - restored.startTime;
        const remainingTime = restored.timeLimit - elapsedTime;
        console.log('[Test] Elapsed time:', Math.floor(elapsedTime / 1000), 'seconds');
        console.log('[Test] Remaining time:', Math.floor(remainingTime / 1000), 'seconds');
      }

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-time-limit');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Progress Summary Generation',
    description: 'Test that progress summaries are correctly calculated',
    setup: async () => {
      console.log('[Test] Setting up progress summary scenario');
    },
    execute: async () => {
      const state: QuizState = {
        quizId: 'test-summary',
        currentQuestionIndex: 4,
        answers: { 0: 1, 1: 2, 2: 1, 3: 0 },
        score: 350,
        streak: 2,
        maxStreak: 3,
        skipped: [2],
        startTime: Date.now() - 240000, // 4 minutes ago
        lastUpdated: Date.now(),
        isCompleted: false,
        metadata: { totalQuestions: 10 },
      };

      await QuizProgressStorage.saveQuizProgress(state);
      console.log('[Test] Quiz state saved for summary');
    },
    verify: async () => {
      const summary = await QuizProgressStorage.getQuizProgressSummary('test-summary');
      const isValid = summary !== null &&
                     summary.exists === true &&
                     summary.currentQuestion === 4 &&
                     summary.totalAnswered === 4 &&
                     summary.score === 350 &&
                     summary.timeElapsed > 0 &&
                     summary.completionPercentage === 40;

      if (isValid) {
        console.log('[Test] Progress Summary:');
        console.log('[Test] - Current Question:', summary?.currentQuestion);
        console.log('[Test] - Answered:', summary?.totalAnswered);
        console.log('[Test] - Score:', summary?.score);
        console.log('[Test] - Completion:', summary?.completionPercentage + '%');
        console.log('[Test] - Time Elapsed:', Math.floor(summary!.timeElapsed / 1000), 'seconds');
      }

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-summary');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Expired Progress Detection',
    description: 'Test that expired progress is properly detected and handled',
    setup: async () => {
      console.log('[Test] Setting up expiration scenario');
    },
    execute: async () => {
      const expiredState: QuizState = {
        quizId: 'test-expired',
        currentQuestionIndex: 5,
        answers: { 0: 1, 1: 2, 2: 1, 3: 0, 4: 3 },
        score: 400,
        streak: 2,
        maxStreak: 3,
        skipped: [],
        startTime: Date.now() - 25 * 60 * 60 * 1000, // 25 hours ago
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000,
        isCompleted: false,
        metadata: { totalQuestions: 10 },
      };

      await QuizProgressStorage.saveQuizProgress(expiredState);
      console.log('[Test] Expired state saved');
    },
    verify: async () => {
      const isExpired = QuizProgressStorage.isQuizExpired(
        await QuizProgressStorage.getQuizProgress('test-expired')!
      );

      if (isExpired) {
        await QuizProgressStorage.clearQuizProgress('test-expired');
      }

      const restored = await QuizProgressStorage.getQuizProgress('test-expired');
      const isValid = isExpired && restored === null;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-expired');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Error Handling - Invalid State',
    description: 'Test that invalid quiz states are properly rejected',
    setup: async () => {
      console.log('[Test] Setting up error handling scenario');
    },
    execute: async () => {
      // Try to save an invalid state
      const invalidState = {
        quizId: 'test-invalid',
        currentQuestionIndex: -1, // Invalid: negative
        answers: 'not-an-object', // Invalid: wrong type
        score: -100, // Invalid: negative
        streak: 5,
        maxStreak: 3, // Invalid: max < current
        skipped: 'not-an-array',
        startTime: Date.now(),
        lastUpdated: Date.now(),
        isCompleted: 'not-a-boolean',
      };

      try {
        await QuizProgressStorage.saveQuizProgress(invalidState as any);
        console.log('[Test] Invalid state rejected');
      } catch (error) {
        console.log('[Test] Invalid state caused error (expected):', error);
      }
    },
    verify: async () => {
      const restored = await QuizProgressStorage.getQuizProgress('test-invalid');
      const isValid = restored === null;

      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-invalid');
      console.log('[Test] Cleanup completed');
    },
  },

  {
    name: 'Multiple Quizzes Management',
    description: 'Test handling multiple incomplete quizzes',
    setup: async () => {
      console.log('[Test] Setting up multiple quizzes scenario');
    },
    execute: async () => {
      // Create 3 incomplete quizzes
      const quizIds = ['test-quiz-1', 'test-quiz-2', 'test-quiz-3'];

      for (const quizId of quizIds) {
        const state: QuizState = {
          quizId,
          currentQuestionIndex: 2,
          answers: { 0: 1, 1: 2 },
          score: 150,
          streak: 1,
          maxStreak: 2,
          skipped: [],
          startTime: Date.now(),
          lastUpdated: Date.now(),
          isCompleted: false,
          metadata: { totalQuestions: 10 },
        };

        await QuizProgressStorage.saveQuizProgress(state);
      }

      console.log('[Test] 3 incomplete quizzes created');
    },
    verify: async () => {
      const incompleteQuizzes = await QuizProgressStorage.getAllIncompleteQuizzes();
      const isValid = incompleteQuizzes.length === 3 &&
                     incompleteQuizzes.includes('test-quiz-1') &&
                     incompleteQuizzes.includes('test-quiz-2') &&
                     incompleteQuizzes.includes('test-quiz-3');

      console.log('[Test] Incomplete quizzes:', incompleteQuizzes);
      console.log('[Test] Verification:', isValid ? 'PASSED' : 'FAILED');
      return isValid;
    },
    cleanup: async () => {
      await QuizProgressStorage.clearQuizProgress('test-quiz-1');
      await QuizProgressStorage.clearQuizProgress('test-quiz-2');
      await QuizProgressStorage.clearQuizProgress('test-quiz-3');
      console.log('[Test] Cleanup completed');
    },
  },
];

// ============================================================================
// TEST EXECUTION
// ============================================================================

/**
 * Run all persistence test scenarios
 */
export async function runAllPersistenceTests(): Promise<void> {
  console.log('========================================');
  console.log('Quiz Progress Persistence Test Suite');
  console.log('========================================\n');

  let passed = 0;
  let failed = 0;

  for (const scenario of PERSISTENCE_TEST_SCENARIOS) {
    console.log(`\n[Scenario] ${scenario.name}`);
    console.log(`[Description] ${scenario.description}`);

    try {
      await scenario.setup();
      await scenario.execute();
      const result = await scenario.verify();
      await scenario.cleanup();

      if (result) {
        passed++;
        console.log(`[Result] ✅ PASSED`);
      } else {
        failed++;
        console.log(`[Result] ❌ FAILED`);
      }
    } catch (error) {
      failed++;
      console.error(`[Result] ❌ ERROR:`, error);
      try {
        await scenario.cleanup();
      } catch (cleanupError) {
        console.error('[Cleanup Error]', cleanupError);
      }
    }
  }

  console.log('\n========================================');
  console.log('Test Summary');
  console.log('========================================');
  console.log(`Total: ${PERSISTENCE_TEST_SCENARIOS.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Success Rate: ${Math.round((passed / PERSISTENCE_TEST_SCENARIOS.length) * 100)}%`);
}

/**
 * Run a specific test scenario by name
 */
export async function runSpecificTest(scenarioName: string): Promise<void> {
  const scenario = PERSISTENCE_TEST_SCENARIOS.find(s => s.name === scenarioName);

  if (!scenario) {
    console.error(`Scenario not found: ${scenarioName}`);
    return;
  }

  console.log(`[Scenario] ${scenario.name}`);
  console.log(`[Description] ${scenario.description}\n`);

  try {
    await scenario.setup();
    await scenario.execute();
    const result = await scenario.verify();
    await scenario.cleanup();

    console.log(`\n[Result] ${result ? '✅ PASSED' : '❌ FAILED'}`);
  } catch (error) {
    console.error(`[Result] ❌ ERROR:`, error);
    try {
      await scenario.cleanup();
    } catch (cleanupError) {
      console.error('[Cleanup Error]', cleanupError);
    }
  }
}

export default PERSISTENCE_TEST_SCENARIOS;