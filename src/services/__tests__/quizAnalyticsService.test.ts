/**
 * Tests for Quiz Analytics Service
 * Tests comprehensive performance analytics including:
 * - Completion rate tracking
 * - Answer pattern monitoring
 * - Advanced performance metrics
 */

import {
  trackQuizCompletion,
  getCompletionMetrics,
  trackAnswerPattern,
  getAnswerPatternMetrics,
  getAdvancedPerformanceMetrics,
  createPerformanceSnapshot,
  getPerformanceHistory,
  cleanupOldAnalyticsData,
} from '../quizAnalyticsService';
import { QuizResultForAnalytics, TimeRange } from '@/types/analytics.types';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage');

describe('Quiz Analytics Service', () => {
  const mockUserId = 'test-user-123';
  const mockQuizId = 'quiz-456';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // ============================================================================
  // COMPLETION RATE TRACKING
  // ============================================================================

  describe('Completion Rate Tracking', () => {
    it('should track quiz completion start', async () => {
      const completionData = {
        topic: 'Mathematics',
        difficulty: 'medium' as const,
        questionCount: 10,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await trackQuizCompletion(mockUserId, mockQuizId, completionData);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_completion_data_${mockUserId}_${mockQuizId}`,
        expect.stringContaining('"status":"started"')
      );
    });

    it('should update existing completion data', async () => {
      const existingData = {
        quizId: mockQuizId,
        userId: mockUserId,
        startedAt: '2026-06-20T10:00:00Z',
        questionCount: 10,
        answeredCount: 5,
        skippedCount: 0,
        correctCount: 4,
        incorrectCount: 1,
        status: 'started' as const,
        completionPercentage: 50,
      };

      const updateData = {
        answeredCount: 10,
        correctCount: 8,
        incorrectCount: 2,
        status: 'completed' as const,
        completedAt: '2026-06-20T10:30:00Z',
        timeTaken: 1800,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(existingData));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await trackQuizCompletion(mockUserId, mockQuizId, updateData);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_completion_data_${mockUserId}_${mockQuizId}`,
        expect.stringContaining('"status":"completed"')
      );
    });

    it('should calculate completion metrics correctly', async () => {
      const mockCompletions = [
        {
          quizId: 'quiz-1',
          userId: mockUserId,
          startedAt: '2026-06-20T10:00:00Z',
          questionCount: 10,
          answeredCount: 10,
          skippedCount: 0,
          correctCount: 8,
          incorrectCount: 2,
          status: 'completed' as const,
          completionPercentage: 100,
          timeTaken: 1200,
          topic: 'Math',
          difficulty: 'medium' as const,
        },
        {
          quizId: 'quiz-2',
          userId: mockUserId,
          startedAt: '2026-06-21T14:00:00Z',
          questionCount: 10,
          answeredCount: 5,
          skippedCount: 5,
          correctCount: 4,
          incorrectCount: 1,
          status: 'abandoned' as const,
          completionPercentage: 50,
          topic: 'Science',
          difficulty: 'easy' as const,
        },
        {
          quizId: 'quiz-3',
          userId: mockUserId,
          startedAt: '2026-06-22T16:00:00Z',
          questionCount: 10,
          answeredCount: 10,
          skippedCount: 0,
          correctCount: 9,
          incorrectCount: 1,
          status: 'completed' as const,
          completionPercentage: 100,
          timeTaken: 900,
          topic: 'Math',
          difficulty: 'hard' as const,
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_quiz-1`,
        `quiz_completion_data_${mockUserId}_quiz-2`,
        `quiz_completion_data_${mockUserId}_quiz-3`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_completion_data_${mockUserId}_quiz-1`, JSON.stringify(mockCompletions[0])],
        [`quiz_completion_data_${mockUserId}_quiz-2`, JSON.stringify(mockCompletions[1])],
        [`quiz_completion_data_${mockUserId}_quiz-3`, JSON.stringify(mockCompletions[2])],
      ]);

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(3);
      expect(metrics.totalCompleted).toBe(2);
      expect(metrics.totalAbandoned).toBe(1);
      expect(metrics.overallCompletionRate).toBeCloseTo(66.7, 1);
      expect(metrics.averageCompletionTime).toBe(1050); // (1200 + 900) / 2
      expect(metrics.averageCompletionPercentage).toBeCloseTo(83.3, 1);
      expect(metrics.completionByTopic).toHaveProperty('Math');
      expect(metrics.completionByTopic).toHaveProperty('Science');
    });

    it('should handle empty completion data', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const metrics = await getCompletionMetrics(mockUserId);

      expect(metrics.totalStarted).toBe(0);
      expect(metrics.totalCompleted).toBe(0);
      expect(metrics.overallCompletionRate).toBe(0);
    });

    it('should filter by time range', async () => {
      const mockCompletions = [
        {
          quizId: 'quiz-1',
          userId: mockUserId,
          startedAt: '2026-06-01T10:00:00Z',
          questionCount: 10,
          answeredCount: 10,
          skippedCount: 0,
          correctCount: 8,
          incorrectCount: 2,
          status: 'completed' as const,
          completionPercentage: 100,
          topic: 'Math',
          difficulty: 'medium' as const,
        },
        {
          quizId: 'quiz-2',
          userId: mockUserId,
          startedAt: '2026-06-25T10:00:00Z',
          questionCount: 10,
          answeredCount: 10,
          skippedCount: 0,
          correctCount: 9,
          incorrectCount: 1,
          status: 'completed' as const,
          completionPercentage: 100,
          topic: 'Science',
          difficulty: 'easy' as const,
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_quiz-1`,
        `quiz_completion_data_${mockUserId}_quiz-2`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_completion_data_${mockUserId}_quiz-1`, JSON.stringify(mockCompletions[0])],
        [`quiz_completion_data_${mockUserId}_quiz-2`, JSON.stringify(mockCompletions[1])],
      ]);

      const timeRange: TimeRange = {
        start: '2026-06-20T00:00:00Z',
        end: '2026-06-30T23:59:59Z',
        type: 'week',
      };

      const metrics = await getCompletionMetrics(mockUserId, timeRange);

      expect(metrics.totalStarted).toBe(1); // Only quiz-2 falls in range
      expect(metrics.totalCompleted).toBe(1);
    });
  });

  // ============================================================================
  // ANSWER PATTERN TRACKING
  // ============================================================================

  describe('Answer Pattern Tracking', () => {
    it('should track individual answer patterns', async () => {
      const answerData = {
        questionId: 'q-1',
        question: 'What is 2+2?',
        topic: 'Arithmetic',
        difficulty: 'easy' as const,
        timeTaken: 10,
        isCorrect: true,
        selectedAnswer: '4',
        correctAnswer: '4',
        confidenceLevel: 'high' as const,
        attempts: 1,
        wasSkipped: false,
        wasChanged: false,
        timeToFirstAnswer: 8,
      };

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await trackAnswerPattern(mockUserId, mockQuizId, answerData);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-1`,
        expect.stringContaining('"isCorrect":true')
      );
    });

    it('should calculate answer pattern metrics', async () => {
      const mockPatterns = [
        {
          questionId: 'q-1',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'What is 2+2?',
          topic: 'Arithmetic',
          difficulty: 'easy' as const,
          answeredAt: '2026-06-20T10:00:00Z',
          timeTaken: 10,
          isCorrect: true,
          selectedAnswer: '4',
          correctAnswer: '4',
          confidenceLevel: 'high' as const,
          attempts: 1,
          wasSkipped: false,
          wasChanged: false,
          timeToFirstAnswer: 8,
        },
        {
          questionId: 'q-2',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'What is 5*3?',
          topic: 'Arithmetic',
          difficulty: 'easy' as const,
          answeredAt: '2026-06-20T10:01:00Z',
          timeTaken: 15,
          isCorrect: true,
          selectedAnswer: '15',
          correctAnswer: '15',
          confidenceLevel: 'medium' as const,
          attempts: 1,
          wasSkipped: false,
          wasChanged: true,
          timeToFirstAnswer: 10,
        },
        {
          questionId: 'q-3',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'Solve x+2=5',
          topic: 'Algebra',
          difficulty: 'medium' as const,
          answeredAt: '2026-06-20T10:02:00Z',
          timeTaken: 30,
          isCorrect: false,
          selectedAnswer: '4',
          correctAnswer: '3',
          confidenceLevel: 'low' as const,
          attempts: 2,
          wasSkipped: false,
          wasChanged: false,
          timeToFirstAnswer: 12,
          timeSpentOnReview: 18,
        },
        {
          questionId: 'q-4',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'What is 10/2?',
          topic: 'Arithmetic',
          difficulty: 'easy' as const,
          answeredAt: '2026-06-20T10:03:00Z',
          timeTaken: 0,
          isCorrect: false,
          confidenceLevel: 'low' as const,
          attempts: 0,
          wasSkipped: true,
          wasChanged: false,
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-1`,
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-2`,
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-3`,
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-4`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-1`, JSON.stringify(mockPatterns[0])],
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-2`, JSON.stringify(mockPatterns[1])],
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-3`, JSON.stringify(mockPatterns[2])],
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-4`, JSON.stringify(mockPatterns[3])],
      ]);

      const metrics = await getAnswerPatternMetrics(mockUserId);

      expect(metrics.totalAnswersTracked).toBe(4);
      expect(metrics.correctAnswers).toBe(2);
      expect(metrics.incorrectAnswers).toBe(1);
      expect(metrics.skippedAnswers).toBe(1);
      expect(metrics.changedAnswers).toBe(1);
      expect(metrics.averageTimeToFirstAnswer).toBe(10); // (8 + 10 + 12) / 3
      expect(metrics.averageTimeSpentOnReview).toBe(18);
      expect(metrics.patternsByTopic).toHaveProperty('Arithmetic');
      expect(metrics.patternsByTopic).toHaveProperty('Algebra');
      expect(metrics.commonMistakes).toHaveLength(1);
      expect(metrics.commonMistakes[0].topic).toBe('Algebra');
    });

    it('should identify improvement areas', async () => {
      const mockPatterns = [
        {
          questionId: 'q-1',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'Hard algebra question',
          topic: 'Algebra',
          difficulty: 'hard' as const,
          answeredAt: '2026-06-20T10:00:00Z',
          timeTaken: 45,
          isCorrect: false,
          selectedAnswer: 'wrong',
          correctAnswer: 'correct',
          confidenceLevel: 'low' as const,
          attempts: 2,
          wasSkipped: false,
          wasChanged: false,
        },
        {
          questionId: 'q-2',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'Another algebra problem',
          topic: 'Algebra',
          difficulty: 'hard' as const,
          answeredAt: '2026-06-20T10:01:00Z',
          timeTaken: 50,
          isCorrect: false,
          selectedAnswer: 'wrong2',
          correctAnswer: 'correct2',
          confidenceLevel: 'low' as const,
          attempts: 3,
          wasSkipped: false,
          wasChanged: true,
        },
        {
          questionId: 'q-3',
          userId: mockUserId,
          quizId: mockQuizId,
          question: 'Easy arithmetic',
          topic: 'Arithmetic',
          difficulty: 'easy' as const,
          answeredAt: '2026-06-20T10:02:00Z',
          timeTaken: 10,
          isCorrect: true,
          selectedAnswer: '4',
          correctAnswer: '4',
          confidenceLevel: 'high' as const,
          attempts: 1,
          wasSkipped: false,
          wasChanged: false,
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-1`,
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-2`,
        `quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-3`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-1`, JSON.stringify(mockPatterns[0])],
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-2`, JSON.stringify(mockPatterns[1])],
        [`quiz_answer_patterns_${mockUserId}_${mockQuizId}_q-3`, JSON.stringify(mockPatterns[2])],
      ]);

      const metrics = await getAnswerPatternMetrics(mockUserId);

      expect(metrics.improvementAreas).toBeDefined();
      expect(metrics.improvementAreas.length).toBeGreaterThan(0);
      expect(metrics.improvementAreas[0].topic).toBe('Algebra');
      expect(metrics.improvementAreas[0].priority).toBe('high');
    });

    it('should handle empty answer patterns', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const metrics = await getAnswerPatternMetrics(mockUserId);

      expect(metrics.totalAnswersTracked).toBe(0);
      expect(metrics.correctAnswers).toBe(0);
      expect(metrics.incorrectAnswers).toBe(0);
    });
  });

  // ============================================================================
  // ADVANCED PERFORMANCE METRICS
  // ============================================================================

  describe('Advanced Performance Metrics', () => {
    const mockQuizResults: QuizResultForAnalytics[] = [
      {
        quizId: 'quiz-1',
        score: 80,
        percentage: 80,
        correctAnswers: 8,
        incorrectAnswers: 2,
        skippedAnswers: 0,
        timeTaken: 600,
        completedAt: '2026-06-15T10:00:00Z',
        totalPoints: 80,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
      {
        quizId: 'quiz-2',
        score: 85,
        percentage: 85,
        correctAnswers: 8,
        incorrectAnswers: 1,
        skippedAnswers: 1,
        timeTaken: 580,
        completedAt: '2026-06-18T10:00:00Z',
        totalPoints: 85,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
      {
        quizId: 'quiz-3',
        score: 90,
        percentage: 90,
        correctAnswers: 9,
        incorrectAnswers: 1,
        skippedAnswers: 0,
        timeTaken: 550,
        completedAt: '2026-06-22T10:00:00Z',
        totalPoints: 90,
        topic: 'Math',
        difficulty: 'medium',
        answers: [],
      },
    ];

    it('should calculate learning velocity', async () => {
      // Mock the dependencies
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, mockQuizResults);

      expect(metrics.learningVelocity).toBeGreaterThan(0); // Should show positive trend
    });

    it('should calculate consistency score', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, mockQuizResults);

      expect(metrics.consistencyScore).toBeGreaterThanOrEqual(0);
      expect(metrics.consistencyScore).toBeLessThanOrEqual(100);
    });

    it('should recommend optimal difficulty', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, mockQuizResults);

      expect(metrics.optimalDifficulty).toBeDefined();
      expect(['easy', 'medium', 'hard']).toContain(metrics.optimalDifficulty.level);
      expect(metrics.optimalDifficulty.confidence).toBeGreaterThanOrEqual(0);
      expect(metrics.optimalDifficulty.confidence).toBeLessThanOrEqual(100);
      expect(metrics.optimalDifficulty.reasoning).toBeDefined();
    });

    it('should identify mastery levels', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, mockQuizResults);

      expect(metrics.masteryIndicators).toBeDefined();
      expect(Array.isArray(metrics.masteryIndicators.masteredTopics)).toBe(true);
      expect(Array.isArray(metrics.masteryIndicators.learningTopics)).toBe(true);
      expect(Array.isArray(metrics.masteryIndicators.strugglingTopics)).toBe(true);
      expect(metrics.masteryIndicators.overallMasteryLevel).toBeGreaterThanOrEqual(0);
      expect(metrics.masteryIndicators.overallMasteryLevel).toBeLessThanOrEqual(100);
    });

    it('should predict future performance', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, mockQuizResults);

      expect(metrics.performancePrediction).toBeDefined();
      expect(metrics.performancePrediction.predictedAccuracy).toBeGreaterThanOrEqual(0);
      expect(metrics.performancePrediction.predictedAccuracy).toBeLessThanOrEqual(100);
      expect(metrics.performancePrediction.predictedCompletionRate).toBeGreaterThanOrEqual(0);
      expect(metrics.performancePrediction.predictedCompletionRate).toBeLessThanOrEqual(100);
      expect(metrics.performancePrediction.confidence).toBeGreaterThanOrEqual(0);
      expect(metrics.performancePrediction.timeframe).toBeDefined();
      expect(Array.isArray(metrics.performancePrediction.factors)).toBe(true);
    });

    it('should handle insufficient data for prediction', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([]);

      const insufficientResults = [mockQuizResults[0]]; // Only one result

      const metrics = await getAdvancedPerformanceMetrics(mockUserId, insufficientResults);

      expect(metrics.performancePrediction.confidence).toBeLessThan(50);
      expect(metrics.performancePrediction.factors).toContain('Insufficient historical data for accurate prediction');
    });
  });

  // ============================================================================
  // PERFORMANCE SNAPSHOTS
  // ============================================================================

  describe('Performance Snapshots', () => {
    it('should create performance snapshot', async () => {
      const mockAnalytics = {
        userId: mockUserId,
        timeRange: { start: '2026-06-01', end: '2026-06-30', type: 'month' as const },
        generatedAt: '2026-06-25T10:00:00Z',
        summary: {
          totalQuizzesTaken: 10,
          totalQuestionsAnswered: 100,
          overallAccuracy: 85,
          averageTimePerQuestion: 15,
          totalPointsEarned: 850,
          currentLevel: 2,
          improvementRate: 5,
          strengthsCount: 3,
          weaknessesCount: 2,
        },
        accuracyTrends: {
          daily: [],
          weekly: [],
          monthly: [],
          overall: 1,
        },
        topicAnalysis: [
          {
            topic: 'Math',
            totalQuestions: 50,
            correctAnswers: 45,
            accuracy: 90,
            averageTime: 12,
            difficulty: 'medium',
            strength: 'strong',
            trend: 'improving',
            lastQuizDate: '2026-06-25',
          },
        ],
        performanceCharts: {
          accuracyOverTime: { type: 'line' as const, labels: [], datasets: [] },
          topicDistribution: { type: 'bar' as const, labels: [], datasets: [] },
          difficultyBreakdown: { type: 'bar' as const, labels: [], datasets: [] },
          timeVsAccuracy: { type: 'scatter' as const, labels: [], datasets: [] },
        },
        recommendations: [],
      };

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      await createPerformanceSnapshot(mockUserId, mockAnalytics);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining(`quiz_performance_snapshots_${mockUserId}_`),
        expect.stringContaining('"totalQuizzesTaken":10')
      );
    });

    it('should retrieve performance history', async () => {
      const mockSnapshots = [
        {
          userId: mockUserId,
          timestamp: '2026-06-25T10:00:00Z',
          totalQuizzesTaken: 10,
          totalQuestionsAnswered: 100,
          overallAccuracy: 85,
          currentStreak: 5,
          averageTimePerQuestion: 15,
          totalPoints: 850,
          currentLevel: 2,
          strongTopics: ['Math'],
          weakTopics: ['Science'],
        },
        {
          userId: mockUserId,
          timestamp: '2026-06-24T10:00:00Z',
          totalQuizzesTaken: 8,
          totalQuestionsAnswered: 80,
          overallAccuracy: 82,
          currentStreak: 4,
          averageTimePerQuestion: 16,
          totalPoints: 680,
          currentLevel: 2,
          strongTopics: ['Math'],
          weakTopics: ['Science'],
        },
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_performance_snapshots_${mockUserId}_1`,
        `quiz_performance_snapshots_${mockUserId}_2`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_performance_snapshots_${mockUserId}_1`, JSON.stringify(mockSnapshots[0])],
        [`quiz_performance_snapshots_${mockUserId}_2`, JSON.stringify(mockSnapshots[1])],
      ]);

      const history = await getPerformanceHistory(mockUserId);

      expect(history).toHaveLength(2);
      expect(history[0].timestamp).toBe('2026-06-25T10:00:00Z'); // Most recent first
      expect(history[1].timestamp).toBe('2026-06-24T10:00:00Z');
    });

    it('should limit performance history', async () => {
      const mockSnapshots = Array.from({ length: 50 }, (_, i) => ({
        userId: mockUserId,
        timestamp: new Date(Date.now() - i * 86400000).toISOString(),
        totalQuizzesTaken: 10 + i,
        totalQuestionsAnswered: 100 + i * 10,
        overallAccuracy: 80 + i,
        currentStreak: 5,
        averageTimePerQuestion: 15,
        totalPoints: 850 + i * 50,
        currentLevel: 2,
        strongTopics: [],
        weakTopics: [],
      }));

      const keys = mockSnapshots.map((_, i) =>
        `quiz_performance_snapshots_${mockUserId}_${i}`
      );

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(keys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        keys.map((key, i) => [key, JSON.stringify(mockSnapshots[i])])
      );

      const history = await getPerformanceHistory(mockUserId, 10);

      expect(history.length).toBe(10);
    });

    it('should return empty history when no snapshots exist', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const history = await getPerformanceHistory(mockUserId);

      expect(history).toHaveLength(0);
    });
  });

  // ============================================================================
  // CLEANUP FUNCTIONS
  // ============================================================================

  describe('Cleanup Functions', () => {
    it('should clean up old analytics data', async () => {
      const oldData = {
        quizId: 'old-quiz',
        userId: mockUserId,
        startedAt: '2026-01-01T10:00:00Z',
        questionCount: 10,
        answeredCount: 10,
        skippedCount: 0,
        correctCount: 8,
        incorrectCount: 2,
        status: 'completed' as const,
        completionPercentage: 100,
      };

      const recentData = {
        quizId: 'recent-quiz',
        userId: mockUserId,
        startedAt: '2026-06-25T10:00:00Z',
        questionCount: 10,
        answeredCount: 10,
        skippedCount: 0,
        correctCount: 9,
        incorrectCount: 1,
        status: 'completed' as const,
        completionPercentage: 100,
      };

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        `quiz_completion_data_${mockUserId}_old-quiz`,
        `quiz_completion_data_${mockUserId}_recent-quiz`,
      ]);

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        [`quiz_completion_data_${mockUserId}_old-quiz`, JSON.stringify(oldData)],
        [`quiz_completion_data_${mockUserId}_recent-quiz`, JSON.stringify(recentData)],
      ]);

      (AsyncStorage.multiRemove as jest.Mock).mockResolvedValue(undefined);

      await cleanupOldAnalyticsData(mockUserId, 6);

      expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(
        expect.arrayContaining([`quiz_completion_data_${mockUserId}_old-quiz`])
      );
    });
  });

  // ============================================================================
  // INTEGRATION TESTS
  // ============================================================================

  describe('Integration Tests', () => {
    it('should handle complete analytics workflow', async () => {
      // 1. Track quiz completion
      const completionData = {
        topic: 'Mathematics',
        difficulty: 'medium' as const,
        questionCount: 10,
        answeredCount: 10,
        correctCount: 8,
        incorrectCount: 2,
        skippedCount: 0,
        status: 'completed' as const,
        completedAt: '2026-06-25T10:30:00Z',
        timeTaken: 1200,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await trackQuizCompletion(mockUserId, mockQuizId, completionData);

      // 2. Track answer patterns
      const answerData = {
        questionId: 'q-1',
        question: 'What is 2+2?',
        topic: 'Arithmetic',
        difficulty: 'easy' as const,
        timeTaken: 10,
        isCorrect: true,
        selectedAnswer: '4',
        correctAnswer: '4',
        confidenceLevel: 'high' as const,
        attempts: 1,
        wasSkipped: false,
        wasChanged: false,
      };

      await trackAnswerPattern(mockUserId, mockQuizId, answerData);

      // 3. Get comprehensive metrics
      const metrics = await getAdvancedPerformanceMetrics(
        mockUserId,
        mockQuizResults,
        undefined
      );

      expect(metrics).toBeDefined();
      expect(metrics.completionMetrics).toBeDefined();
      expect(metrics.answerPatternMetrics).toBeDefined();
      expect(metrics.learningVelocity).toBeDefined();
      expect(metrics.consistencyScore).toBeDefined();
    });
  });
});