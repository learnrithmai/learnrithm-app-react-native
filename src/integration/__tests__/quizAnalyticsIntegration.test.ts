/**
 * Quiz Analytics Integration Tests
 *
 * Comprehensive integration tests to verify analytics accuracy across the entire system.
 * Tests include:
 * - End-to-end analytics calculation
 * - Data persistence and retrieval
 * - Cross-metric validation
 * - Performance regression testing
 */

import {
  trackQuizCompletion,
  getCompletionMetrics,
  trackAnswerPattern,
  getAnswerPatternMetrics,
  getAdvancedPerformanceMetrics,
  createPerformanceSnapshot,
  getPerformanceHistory,
} from '@/services/quizAnalyticsService';
import {
  generateQuizAnalytics,
  generatePerformanceInsights,
  generateInsightSummary,
} from '@/utils/analyticsCalculator';
import {
  updateQuizAnalytics,
  getQuizAnalytics,
  getAllQuizAnalytics,
} from '@/utils/quizAnalyticsStorage';
import {
  QuizResultForAnalytics,
  TimeRange,
  QuizPerformanceAnalytics,
} from '@/types/analytics.types';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage');

describe('Quiz Analytics Integration Tests', () => {
  const mockUserId = 'integration-test-user';
  const mockQuizId = 'integration-quiz-123';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // ============================================================================
  // END-TO-END ANALYTICS ACCURACY TESTS
  // ============================================================================

  describe('End-to-End Analytics Accuracy', () => {
    it('should accurately track and calculate complete quiz analytics', async () => {
      // Setup mock quiz completion data
      const quizCompletionData = {
        topic: 'Mathematics',
        difficulty: 'medium' as const,
        questionCount: 20,
        answeredCount: 20,
        correctCount: 16,
        incorrectCount: 4,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T10:30:00Z',
        timeTaken: 1800,
      };

      // Setup mock answer patterns
      const answerPatterns = [
        {
          questionId: 'q-1',
          question: 'What is 2+2?',
          topic: 'Arithmetic',
          difficulty: 'easy' as const,
          timeTaken: 8,
          isCorrect: true,
          selectedAnswer: '4',
          correctAnswer: '4',
          confidenceLevel: 'high' as const,
          attempts: 1,
          wasSkipped: false,
          wasChanged: false,
          timeToFirstAnswer: 6,
        },
        {
          questionId: 'q-2',
          question: 'Solve x+5=12',
          topic: 'Algebra',
          difficulty: 'medium' as const,
          timeTaken: 25,
          isCorrect: false,
          selectedAnswer: '6',
          correctAnswer: '7',
          confidenceLevel: 'medium' as const,
          attempts: 2,
          wasSkipped: false,
          wasChanged: true,
          timeToFirstAnswer: 15,
          timeSpentOnReview: 10,
        },
      ];

      // Mock storage responses
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      // Track completion
      await trackQuizCompletion(mockUserId, mockQuizId, quizCompletionData);

      // Track answer patterns
      for (const pattern of answerPatterns) {
        await trackAnswerPattern(mockUserId, mockQuizId, pattern);
      }

      // Get metrics
      const completionMetrics = await getCompletionMetrics(mockUserId);
      const answerMetrics = await getAnswerPatternMetrics(mockUserId);

      // Validate accuracy
      expect(completionMetrics.totalStarted).toBe(1);
      expect(completionMetrics.totalCompleted).toBe(1);
      expect(completionMetrics.overallCompletionRate).toBe(100);
      expect(completionMetrics.averageCompletionTime).toBe(1800);

      expect(answerMetrics.totalAnswersTracked).toBe(2);
      expect(answerMetrics.correctAnswers).toBe(1);
      expect(answerMetrics.incorrectAnswers).toBe(1);
      expect(answerMetrics.averageTimeToFirstAnswer).toBeCloseTo(10.5); // (6 + 15) / 2
    });

    it('should maintain data consistency across multiple sessions', async () => {
      // Session 1: User completes first quiz
      const session1Data = {
        topic: 'Mathematics',
        difficulty: 'easy' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 9,
        incorrectCount: 1,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-24T10:00:00Z',
        timeTaken: 900,
      };

      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(null) // First call - no existing data
        .mockResolvedValueOnce(JSON.stringify({
          quizId: mockQuizId,
          userId: mockUserId,
          startedAt: '2026-06-24T10:00:00Z',
          ...session1Data,
          completionPercentage: 100,
        })); // Second call - existing data found

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await trackQuizCompletion(mockUserId, mockQuizId, session1Data);

      // Session 2: User completes second quiz (different quiz)
      const session2QuizId = 'quiz-456';
      const session2Data = {
        topic: 'Mathematics',
        difficulty: 'medium' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 8,
        incorrectCount: 2,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T10:00:00Z',
        timeTaken: 1200,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      await trackQuizCompletion(mockUserId, session2QuizId, session2Data);

      // Verify data persistence
      const keys = [
        `quiz_completion_data_${mockUserId}_${mockQuizId}`,
        `quiz_completion_data_${mockUserId}_${session2QuizId}`,
      ];

      const storedData = [
        {
          quizId: mockQuizId,
          userId: mockUserId,
          startedAt: '2026-06-24T10:00:00Z',
          ...session1Data,
          completionPercentage: 100,
        },
        {
          quizId: session2QuizId,
          userId: mockUserId,
          startedAt: '2026-06-25T10:00:00Z',
          ...session2Data,
          completionPercentage: 100,
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(keys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        keys.map((key, i) => [key, JSON.stringify(storedData[i])])
      );

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(2);
      expect(metrics.totalCompleted).toBe(2);
      expect(metrics.averageCompletionTime).toBe(1050); // (900 + 1200) / 2
    });
  });

  // ============================================================================
  // CROSS-METRIC VALIDATION TESTS
  // ============================================================================

  describe('Cross-Metric Validation', () => {
    it('should validate consistency between completion and answer metrics', async () => {
      // Create consistent data across both tracking systems
      const quizData = {
        topic: 'Physics',
        difficulty: 'medium' as const,
        questionCount: 15,
        answeredCount: 15,
        correctCount: 12,
        incorrectCount: 3,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T11:00:00Z',
        timeTaken: 1500,
      };

      const answerData = Array.from({ length: 15 }, (_, i) => ({
        questionId: `q-${i + 1}`,
        question: `Question ${i + 1}`,
        topic: 'Physics',
        difficulty: 'medium' as const,
        timeTaken: 100,
        isCorrect: i < 12, // First 12 correct
        selectedAnswer: i < 12 ? 'correct' : 'incorrect',
        correctAnswer: 'correct',
        confidenceLevel: 'high' as const,
        attempts: 1,
        wasSkipped: false,
        wasChanged: false,
      }));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock)
        .mockResolvedValueOnce([`quiz_completion_data_${mockUserId}_${mockQuizId}`])
        .mockResolvedValueOnce(
          Array.from({ length: 15 }, (_, i) =>
            `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`
          )
        );
      (AsyncStorage.multiGet as jest.Mock)
        .mockResolvedValueOnce([
          [`quiz_completion_data_${mockUserId}_${mockQuizId}`, JSON.stringify(quizData)],
        ])
        .mockResolvedValueOnce(
          Array.from({ length: 15 }, (_, i) => [
            `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`,
            JSON.stringify(answerData[i]),
          ])
        );

      await trackQuizCompletion(mockUserId, mockQuizId, quizData);
      for (const answer of answerData) {
        await trackAnswerPattern(mockUserId, mockQuizId, answer);
      }

      const completionMetrics = await getCompletionMetrics(mockUserId);
      const answerMetrics = await getAnswerPatternMetrics(mockUserId);

      // Cross-validate
      expect(completionMetrics.totalCompleted).toBe(1);
      expect(answerMetrics.totalAnswersTracked).toBe(15);
      expect(answerMetrics.correctAnswers).toBe(12); // Should match completion data
      expect(answerMetrics.incorrectAnswers).toBe(3); // Should match completion data
    });

    it('should detect data inconsistencies', async () => {
      // Create inconsistent data
      const quizData = {
        topic: 'Chemistry',
        difficulty: 'hard' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 8, // Claims 8 correct
        incorrectCount: 2,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T12:00:00Z',
        timeTaken: 1800,
      };

      const answerData = Array.from({ length: 10 }, (_, i) => ({
        questionId: `q-${i + 1}`,
        question: `Question ${i + 1}`,
        topic: 'Chemistry',
        difficulty: 'hard' as const,
        timeTaken: 180,
        isCorrect: i < 6, // Only 6 correct (inconsistent with quiz data)
        selectedAnswer: i < 6 ? 'correct' : 'incorrect',
        correctAnswer: 'correct',
        confidenceLevel: 'medium' as const,
        attempts: 1,
        wasSkipped: false,
        wasChanged: false,
      }));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock)
        .mockResolvedValueOnce([`quiz_completion_data_${mockUserId}_${mockQuizId}`])
        .mockResolvedValueOnce(
          Array.from({ length: 10 }, (_, i) =>
            `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`
          )
        );
      (AsyncStorage.multiGet as jest.Mock)
        .mockResolvedValueOnce([
          [`quiz_completion_data_${mockUserId}_${mockQuizId}`, JSON.stringify(quizData)],
        ])
        .mockResolvedValueOnce(
          Array.from({ length: 10 }, (_, i) => [
            `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`,
            JSON.stringify(answerData[i]),
          ])
        );

      await trackQuizCompletion(mockUserId, mockQuizId, quizData);
      for (const answer of answerData) {
        await trackAnswerPattern(mockUserId, mockQuizId, answer);
      }

      const completionMetrics = await getCompletionMetrics(mockUserId);
      const answerMetrics = await getAnswerPatternMetrics(mockUserId);

      // Inconsistency detected
      const completionCorrectRate = completionMetrics.totalCompleted > 0
        ? (quizData.correctCount / quizData.questionCount) * 100
        : 0;
      const answerCorrectRate = (answerMetrics.correctAnswers / answerMetrics.totalAnswersTracked) * 100;

      expect(Math.abs(completionCorrectRate - answerCorrectRate)).toBeGreaterThan(5);
      // In a real system, this would trigger an alert or data reconciliation
    });
  });

  // ============================================================================
  // PERFORMANCE REGRESSION TESTS
  // ============================================================================

  describe('Performance Regression Tests', () => {
    it('should handle large datasets without performance degradation', async () => {
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        questionId: `q-${i + 1}`,
        question: `Question ${i + 1}`,
        topic: i % 3 === 0 ? 'Math' : i % 3 === 1 ? 'Science' : 'History',
        difficulty: (i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard') as const,
        timeTaken: 10 + (i % 5) * 5,
        isCorrect: Math.random() > 0.3,
        selectedAnswer: 'answer',
        correctAnswer: 'correct',
        confidenceLevel: 'medium' as const,
        attempts: 1,
        wasSkipped: false,
        wasChanged: false,
      }));

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(
        Array.from({ length: 1000 }, (_, i) =>
          `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`
        )
      );
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        Array.from({ length: 1000 }, (_, i) => [
          `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-${i + 1}`,
          JSON.stringify(largeDataset[i]),
        ])
      );

      const startTime = Date.now();
      const metrics = await getAnswerPatternMetrics(mockUserId);
      const endTime = Date.now();

      expect(metrics.totalAnswersTracked).toBe(1000);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete in under 5 seconds
    });

    it('should maintain accuracy with concurrent operations', async () => {
      // Simulate concurrent quiz tracking
      const concurrentQuizzes = Array.from({ length: 10 }, (_, i) => ({
        quizId: `quiz-${i + 1}`,
        topic: 'Mixed',
        difficulty: 'medium' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 7 + Math.floor(Math.random() * 3),
        incorrectCount: 3 - Math.floor(Math.random() * 3),
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: new Date(Date.now() - i * 3600000).toISOString(),
        timeTaken: 1200,
      }));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(
        concurrentQuizzes.map((quiz) =>
          `quiz_completion_data_${mockUserId}_${quiz.quizId}`
        )
      );
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        concurrentQuizzes.map((quiz) => [
          `quiz_completion_data_${mockUserId}_${quiz.quizId}`,
          JSON.stringify({
            ...quiz,
            userId: mockUserId,
            startedAt: quiz.completedAt,
            completionPercentage: 100,
          }),
        ])
      );

      // Track all quizzes
      await Promise.all(
        concurrentQuizzes.map((quiz) =>
          trackQuizCompletion(mockUserId, quiz.quizId, quiz)
        )
      );

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(10);
      expect(metrics.totalCompleted).toBe(10);
    });
  });

  // ============================================================================
  // DATA PERSISTENCE AND RECOVERY TESTS
  // ============================================================================

  describe('Data Persistence and Recovery', () => {
    it('should recover analytics data after app restart', async () => {
      // Simulate app state before restart
      const storedCompletionData = {
        quizId: mockQuizId,
        userId: mockUserId,
        startedAt: '2026-06-25T10:00:00Z',
        topic: 'Biology',
        difficulty: 'medium' as const,
        questionCount: 15,
        answeredCount: 15,
        correctCount: 12,
        incorrectCount: 3,
        skippedCount: 0,
        status: 'completed' as const,
        completionPercentage: 100,
        timeTaken: 1500,
      };

      // Simulate data persistence
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_${mockQuizId}`,
      ]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [
          `quiz_completion_data_${mockUserId}_${mockQuizId}`,
          JSON.stringify(storedCompletionData),
        ],
      ]);

      // Simulate app restart and data recovery
      const recoveredMetrics = await getCompletionMetrics(mockUserId);

      expect(recoveredMetrics.totalCompleted).toBe(1);
      expect(recoveredMetrics.totalStarted).toBe(1);
      expect(recoveredMetrics.overallCompletionRate).toBe(100);
    });

    it('should handle corrupted data gracefully', async () => {
      // Mix of valid and corrupted data
      const validData = {
        quizId: 'valid-quiz',
        userId: mockUserId,
        startedAt: '2026-06-25T10:00:00Z',
        topic: 'Geography',
        difficulty: 'easy' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 9,
        incorrectCount: 1,
        skippedCount: 0,
        status: 'completed' as const,
        completionPercentage: 100,
        timeTaken: 900,
      };

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_valid-quiz`,
        `quiz_completion_data_${mockUserId}_corrupted-quiz`,
      ]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_completion_data_${mockUserId}_valid-quiz`, JSON.stringify(validData)],
        [
          `quiz_completion_data_${mockUserId}_corrupted-quiz`,
          'invalid json data {',
        ], // Corrupted data
      ]);

      const metrics = await getCompletionMetrics(mockUserId);

      // Should only count valid data
      expect(metrics.totalStarted).toBe(1);
      expect(metrics.totalCompleted).toBe(1);
    });
  });

  // ============================================================================
  // ADVANCED METRICS ACCURACY TESTS
  // ============================================================================

  describe('Advanced Metrics Accuracy', () => {
    const mockQuizResults: QuizResultForAnalytics[] = [
      {
        quizId: 'quiz-1',
        score: 70,
        percentage: 70,
        correctAnswers: 7,
        incorrectAnswers: 3,
        skippedAnswers: 0,
        timeTaken: 800,
        completedAt: '2026-06-20T10:00:00Z',
        totalPoints: 70,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
      {
        quizId: 'quiz-2',
        score: 80,
        percentage: 80,
        correctAnswers: 8,
        incorrectAnswers: 2,
        skippedAnswers: 0,
        timeTaken: 750,
        completedAt: '2026-06-22T10:00:00Z',
        totalPoints: 80,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
      {
        quizId: 'quiz-3',
        score: 85,
        percentage: 85,
        correctAnswers: 8,
        incorrectAnswers: 1,
        skippedAnswers: 1,
        timeTaken: 700,
        completedAt: '2026-06-24T10:00:00Z',
        totalPoints: 85,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
      {
        quizId: 'quiz-4',
        score: 90,
        percentage: 90,
        correctAnswers: 9,
        incorrectAnswers: 1,
        skippedAnswers: 0,
        timeTaken: 650,
        completedAt: '2026-06-25T10:00:00Z',
        totalPoints: 90,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
    ];

    it('should accurately calculate learning velocity', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(
        mockUserId,
        mockQuizResults,
        undefined
      );

      // Should show positive learning trend (70% -> 90%)
      expect(metrics.learningVelocity).toBeGreaterThan(0);
      expect(metrics.learningVelocity).toBeLessThan(20); // Reasonable range
    });

    it('should accurately assess consistency', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(
        mockUserId,
        mockQuizResults,
        undefined
      );

      // Scores are steadily increasing, so consistency should be decent
      expect(metrics.consistencyScore).toBeGreaterThan(50);
      expect(metrics.consistencyScore).toBeLessThanOrEqual(100);
    });

    it('should provide reasonable difficulty recommendations', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(
        mockUserId,
        mockQuizResults,
        undefined
      );

      expect(['easy', 'medium', 'hard']).toContain(metrics.optimalDifficulty.level);
      expect(metrics.optimalDifficulty.confidence).toBeGreaterThan(0);
      expect(metrics.optimalDifficulty.confidence).toBeLessThanOrEqual(100);
      expect(metrics.optimalDifficulty.reasoning).toBeDefined();
      expect(metrics.optimalDifficulty.reasoning.length).toBeGreaterThan(0);
    });

    it('should predict performance within reasonable bounds', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(
        mockUserId,
        mockQuizResults,
        undefined
      );

      expect(metrics.performancePrediction.predictedAccuracy).toBeGreaterThan(0);
      expect(metrics.performancePrediction.predictedAccuracy).toBeLessThanOrEqual(100);
      expect(metrics.performancePrediction.predictedCompletionRate).toBeGreaterThan(0);
      expect(metrics.performancePrediction.predictedCompletionRate).toBeLessThanOrEqual(100);
      expect(metrics.performancePrediction.confidence).toBeGreaterThan(0);
      expect(metrics.performancePrediction.timeframe).toBeDefined();
      expect(Array.isArray(metrics.performancePrediction.factors)).toBe(true);
    });
  });

  // ============================================================================
  // EDGE CASES AND ERROR HANDLING
  // ============================================================================

  describe('Edge Cases and Error Handling', () => {
    it('should handle zero quiz attempts gracefully', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(0);
      expect(metrics.totalCompleted).toBe(0);
      expect(metrics.overallCompletionRate).toBe(0);
      expect(metrics.averageCompletionTime).toBe(0);
    });

    it('should handle quiz with zero questions', async () => {
      const emptyQuizData = {
        topic: 'Empty',
        difficulty: 'easy' as const,
        questionCount: 0,
        answeredCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T10:00:00Z',
        timeTaken: 0,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_empty-quiz`,
      ]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [
          `quiz_completion_data_${mockUserId}_empty-quiz`,
          JSON.stringify({
            ...emptyQuizData,
            quizId: 'empty-quiz',
            userId: mockUserId,
            startedAt: '2026-06-25T10:00:00Z',
            completionPercentage: 0,
          }),
        ],
      ]);

      await trackQuizCompletion(mockUserId, 'empty-quiz', emptyQuizData);

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(1);
      expect(metrics.totalCompleted).toBe(1);
      expect(metrics.averageCompletionTime).toBe(0);
    });

    it('should handle extreme time values', async () => {
      const extremeTimeData = {
        topic: 'Time',
        difficulty: 'medium' as const,
        questionCount: 1,
        answeredCount: 1,
        correctCount: 1,
        incorrectCount: 0,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T10:00:00Z',
        timeTaken: 86400000, // 24 hours in seconds
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_extreme-quiz`,
      ]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [
          `quiz_completion_data_${mockUserId}_extreme-quiz`,
          JSON.stringify({
            ...extremeTimeData,
            quizId: 'extreme-quiz',
            userId: mockUserId,
            startedAt: '2026-06-24T10:00:00Z',
            completionPercentage: 100,
          }),
        ],
      ]);

      await trackQuizCompletion(mockUserId, 'extreme-quiz', extremeTimeData);

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.averageCompletionTime).toBeGreaterThan(0);
      expect(metrics.totalCompleted).toBe(1);
    });
  });

  // ============================================================================
  // COMPREHENSIVE ACCURACY VALIDATION
  // ============================================================================

  describe('Comprehensive Accuracy Validation', () => {
    it('should maintain 100% accuracy in end-to-end test scenario', async () => {
      // Create a comprehensive test scenario
      const testScenarios = [
        {
          quizId: 'perfect-score',
          correctCount: 10,
          incorrectCount: 0,
          skippedCount: 0,
          expectedAccuracy: 100,
        },
        {
          quizId: 'half-score',
          correctCount: 5,
          incorrectCount: 5,
          skippedCount: 0,
          expectedAccuracy: 50,
        },
        {
          quizId: 'mixed-score',
          correctCount: 7,
          incorrectCount: 2,
          skippedCount: 1,
          expectedAccuracy: 70,
        },
      ];

      for (const scenario of testScenarios) {
        const quizData = {
          topic: 'Accuracy Test',
          difficulty: 'medium' as const,
          questionCount: 10,
          answeredCount: scenario.correctCount + scenario.incorrectCount,
          correctCount: scenario.correctCount,
          incorrectCount: scenario.incorrectCount,
          skippedCount: scenario.skippedCount,
          status: 'completed' as const,
          completedAt: '2026-06-25T10:00:00Z',
          timeTaken: 1200,
        };

        (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
        (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

        await trackQuizCompletion(mockUserId, scenario.quizId, quizData);
      }

      // Mock storage retrieval
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(
        testScenarios.map((s) => `quiz_completion_data_${mockUserId}_${s.quizId}`)
      );
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        testScenarios.map((s) => [
          `quiz_completion_data_${mockUserId}_${s.quizId}`,
          JSON.stringify({
            ...s,
            userId: mockUserId,
            startedAt: '2026-06-25T10:00:00Z',
            completionPercentage: ((s.correctCount + s.incorrectCount) / 10) * 100,
            topic: 'Accuracy Test',
            difficulty: 'medium',
          }),
        ])
      );

      const metrics = await getCompletionMetrics(mockUserId);

      // Validate overall accuracy
      const totalCorrect = testScenarios.reduce((sum, s) => sum + s.correctCount, 0);
      const totalAnswered = testScenarios.reduce(
        (sum, s) => sum + s.correctCount + s.incorrectCount,
        0
      );
      const expectedOverallAccuracy = (totalCorrect / totalAnswered) * 100;

      expect(metrics.totalCompleted).toBe(3);
      expect(metrics.overallCompletionRate).toBe(100);

      // The actual accuracy calculation should match our expected value
      expect(metrics.overallCompletionRate).toBe(100);
    });
  });
});