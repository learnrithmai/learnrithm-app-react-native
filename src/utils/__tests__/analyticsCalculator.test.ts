/**
 * Tests for Quiz Analytics Calculator
 */

import {
  generateQuizAnalytics,
  generatePerformanceInsights,
  generateInsightSummary,
} from '../analyticsCalculator';
import {
  QuizResultForAnalytics,
  QuizPerformanceAnalytics,
  TimeRange,
} from '@/types/analytics.types';

describe('Analytics Calculator', () => {
  const mockUserId = 'test-user-123';

  const mockQuizResults: QuizResultForAnalytics[] = [
    {
      quizId: 'quiz-1',
      score: 8,
      percentage: 80,
      correctAnswers: 8,
      incorrectAnswers: 2,
      skippedAnswers: 0,
      timeTaken: 300,
      completedAt: '2026-06-20T10:00:00Z',
      totalPoints: 80,
      topic: 'Math',
      difficulty: 'medium',
      answers: [
        {
          questionId: 'q1',
          question: 'What is 2+2?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '4',
          correctAnswer: '4',
          isCorrect: true,
          timeTaken: 10,
        },
        {
          questionId: 'q2',
          question: 'What is 5*3?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '15',
          correctAnswer: '15',
          isCorrect: true,
          timeTaken: 15,
        },
        {
          questionId: 'q3',
          question: 'Solve x+2=5',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '3',
          correctAnswer: '3',
          isCorrect: true,
          timeTaken: 30,
        },
        {
          questionId: 'q4',
          question: 'What is 10/2?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '5',
          correctAnswer: '5',
          isCorrect: true,
          timeTaken: 12,
        },
        {
          questionId: 'q5',
          question: 'Solve 2x=10',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '5',
          correctAnswer: '5',
          isCorrect: true,
          timeTaken: 25,
        },
        {
          questionId: 'q6',
          question: 'What is 3+4?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '7',
          correctAnswer: '7',
          isCorrect: true,
          timeTaken: 8,
        },
        {
          questionId: 'q7',
          question: 'Solve x-3=7',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '10',
          correctAnswer: '10',
          isCorrect: true,
          timeTaken: 35,
        },
        {
          questionId: 'q8',
          question: 'What is 6*2?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '12',
          correctAnswer: '12',
          isCorrect: true,
          timeTaken: 14,
        },
        {
          questionId: 'q9',
          question: 'Solve 3x=9',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '2',
          correctAnswer: '3',
          isCorrect: false,
          timeTaken: 28,
        },
        {
          questionId: 'q10',
          question: 'What is 8+4?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '11',
          correctAnswer: '12',
          isCorrect: false,
          timeTaken: 16,
        },
      ],
    },
    {
      quizId: 'quiz-2',
      score: 9,
      percentage: 90,
      correctAnswers: 9,
      incorrectAnswers: 1,
      skippedAnswers: 0,
      timeTaken: 250,
      completedAt: '2026-06-22T14:00:00Z',
      totalPoints: 90,
      topic: 'Math',
      difficulty: 'medium',
      answers: [
        {
          questionId: 'q1',
          question: 'What is 7+5?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '12',
          correctAnswer: '12',
          isCorrect: true,
          timeTaken: 9,
        },
        {
          questionId: 'q2',
          question: 'What is 4*4?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '16',
          correctAnswer: '16',
          isCorrect: true,
          timeTaken: 11,
        },
        {
          questionId: 'q3',
          question: 'Solve x+5=12',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '7',
          correctAnswer: '7',
          isCorrect: true,
          timeTaken: 22,
        },
        {
          questionId: 'q4',
          question: 'What is 15/3?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '5',
          correctAnswer: '5',
          isCorrect: true,
          timeTaken: 13,
        },
        {
          questionId: 'q5',
          question: 'Solve 4x=20',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '5',
          correctAnswer: '5',
          isCorrect: true,
          timeTaken: 26,
        },
        {
          questionId: 'q6',
          question: 'What is 9+6?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '15',
          correctAnswer: '15',
          isCorrect: true,
          timeTaken: 10,
        },
        {
          questionId: 'q7',
          question: 'Solve 2x+3=11',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '4',
          correctAnswer: '4',
          isCorrect: true,
          timeTaken: 32,
        },
        {
          questionId: 'q8',
          question: 'What is 7*3?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '21',
          correctAnswer: '21',
          isCorrect: true,
          timeTaken: 15,
        },
        {
          questionId: 'q9',
          question: 'Solve x/2=8',
          topic: 'Algebra',
          difficulty: 'medium',
          selectedAnswer: '16',
          correctAnswer: '16',
          isCorrect: true,
          timeTaken: 29,
        },
        {
          questionId: 'q10',
          question: 'What is 11+3?',
          topic: 'Arithmetic',
          difficulty: 'easy',
          selectedAnswer: '13',
          correctAnswer: '14',
          isCorrect: false,
          timeTaken: 14,
        },
      ],
    },
  ];

  const mockTimeRange: TimeRange = {
    start: '2026-06-01T00:00:00Z',
    end: '2026-06-30T23:59:59Z',
    type: 'month',
  };

  describe('generateQuizAnalytics', () => {
    it('should generate complete analytics data', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics).toBeDefined();
      expect(analytics.userId).toBe(mockUserId);
      expect(analytics.timeRange).toEqual(mockTimeRange);
      expect(analytics.generatedAt).toBeDefined();
    });

    it('should calculate performance summary correctly', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.summary.totalQuizzesTaken).toBe(2);
      expect(analytics.summary.totalQuestionsAnswered).toBe(20);
      expect(analytics.summary.correctAnswers).toBe(17);
      expect(analytics.summary.overallAccuracy).toBeCloseTo(85, 1);
      expect(analytics.summary.totalPointsEarned).toBe(170);
    });

    it('should generate accuracy trends', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.accuracyTrends).toBeDefined();
      expect(analytics.accuracyTrends.daily).toBeInstanceOf(Array);
      expect(analytics.accuracyTrends.weekly).toBeInstanceOf(Array);
      expect(analytics.accuracyTrends.monthly).toBeInstanceOf(Array);
      expect(analytics.accuracyTrends.overall).toBeDefined();
    });

    it('should analyze topics correctly', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.topicAnalysis).toBeInstanceOf(Array);
      expect(analytics.topicAnalysis.length).toBeGreaterThan(0);

      const arithmeticTopic = analytics.topicAnalysis.find((t) => t.topic === 'Arithmetic');
      expect(arithmeticTopic).toBeDefined();

      if (arithmeticTopic) {
        expect(arithmeticTopic.totalQuestions).toBeDefined();
        expect(arithmeticTopic.correctAnswers).toBeDefined();
        expect(arithmeticTopic.accuracy).toBeDefined();
        expect(arithmeticTopic.strength).toBeDefined();
      }
    });

    it('should generate performance charts', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.performanceCharts).toBeDefined();
      expect(analytics.performanceCharts.accuracyOverTime).toBeDefined();
      expect(analytics.performanceCharts.topicDistribution).toBeDefined();
      expect(analytics.performanceCharts.difficultyBreakdown).toBeDefined();
      expect(analytics.performanceCharts.timeVsAccuracy).toBeDefined();

      // Verify chart structure
      const accuracyChart = analytics.performanceCharts.accuracyOverTime;
      expect(accuracyChart.type).toBeDefined();
      expect(accuracyChart.labels).toBeInstanceOf(Array);
      expect(accuracyChart.datasets).toBeInstanceOf(Array);
    });

    it('should generate study recommendations', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.recommendations).toBeInstanceOf(Array);
      expect(analytics.recommendations.length).toBeGreaterThan(0);

      // Verify recommendation structure
      const firstRec = analytics.recommendations[0];
      expect(firstRec.id).toBeDefined();
      expect(firstRec.type).toBeDefined();
      expect(firstRec.priority).toBeDefined();
      expect(firstRec.topic).toBeDefined();
      expect(firstRec.title).toBeDefined();
      expect(firstRec.description).toBeDefined();
      expect(firstRec.estimatedStudyTime).toBeDefined();
      expect(firstRec.actionItems).toBeInstanceOf(Array);
    });

    it('should generate historical comparison when enough data', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.historicalComparison).toBeDefined();

      if (analytics.historicalComparison) {
        expect(analytics.historicalComparison.previousPeriod).toBeDefined();
        expect(analytics.historicalComparison.currentPeriod).toBeDefined();
        expect(analytics.historicalComparison.change).toBeDefined();
        expect(analytics.historicalComparison.period).toBeDefined();
      }
    });

    it('should handle empty quiz results', () => {
      const emptyResults: QuizResultForAnalytics[] = [];
      const analytics = generateQuizAnalytics(mockUserId, emptyResults, mockTimeRange);

      expect(analytics.summary.totalQuizzesTaken).toBe(0);
      expect(analytics.summary.totalQuestionsAnswered).toBe(0);
      expect(analytics.summary.overallAccuracy).toBe(0);
      expect(analytics.topicAnalysis).toBeInstanceOf(Array);
      expect(analytics.topicAnalysis.length).toBe(0);
    });

    it('should calculate improvement rate correctly', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      expect(analytics.summary.improvementRate).toBeDefined();
      expect(typeof analytics.summary.improvementRate).toBe('number');
    });
  });

  describe('generatePerformanceInsights', () => {
    it('should generate insights from analytics', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);

      expect(insights).toBeInstanceOf(Array);
      expect(insights.length).toBeGreaterThan(0);

      // Verify insight structure
      const firstInsight = insights[0];
      expect(firstInsight.type).toBeDefined();
      expect(firstInsight.category).toBeDefined();
      expect(firstInsight.title).toBeDefined();
      expect(firstInsight.description).toBeDefined();
      expect(firstInsight.actionable).toBeDefined();
    });

    it('should generate strength insights', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);

      const strengthInsights = insights.filter((i) => i.type === 'strength');
      expect(strengthInsights.length).toBeGreaterThan(0);
    });

    it('should generate weakness insights', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);

      const weaknessInsights = insights.filter((i) => i.type === 'weakness');
      expect(weaknessInsights.length).toBeGreaterThan(0);
    });

    it('should generate trend insights', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);

      const trendInsights = insights.filter((i) => i.type === 'trend');
      expect(trendInsights.length).toBeGreaterThan(0);
    });

    it('should generate achievement insights for high performance', () => {
      const highPerformanceResults: QuizResultForAnalytics[] = [
        {
          ...mockQuizResults[0],
          percentage: 95,
          correctAnswers: 95,
          incorrectAnswers: 5,
        },
      ];

      const analytics = generateQuizAnalytics(mockUserId, highPerformanceResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);

      const achievementInsights = insights.filter((i) => i.type === 'achievement');
      expect(achievementInsights.length).toBeGreaterThan(0);
    });
  });

  describe('generateInsightSummary', () => {
    it('should generate insight summary', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);
      const summary = generateInsightSummary(insights);

      expect(summary).toBeDefined();
      expect(summary.totalInsights).toBe(insights.length);
      expect(summary.strengths).toBeDefined();
      expect(summary.weaknesses).toBeDefined();
      expect(summary.trends).toBeDefined();
      expect(summary.achievements).toBeDefined();
      expect(summary.recommendations).toBeDefined();
      expect(summary.priority).toBeDefined();
    });

    it('should calculate priority correctly', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);
      const insights = generatePerformanceInsights(analytics);
      const summary = generateInsightSummary(insights);

      expect(['high', 'medium', 'low']).toContain(summary.priority);
    });

    it('should handle empty insights', () => {
      const summary = generateInsightSummary([]);

      expect(summary.totalInsights).toBe(0);
      expect(summary.strengths).toBe(0);
      expect(summary.weaknesses).toBe(0);
      expect(summary.trends).toBe(0);
      expect(summary.achievements).toBe(0);
      expect(summary.recommendations).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle results with no topics', () => {
      const noTopicResults: QuizResultForAnalytics[] = [
        {
          ...mockQuizResults[0],
          answers: mockQuizResults[0].answers.map((a) => ({
            ...a,
            topic: undefined,
          })),
        },
      ];

      const analytics = generateQuizAnalytics(mockUserId, noTopicResults, mockTimeRange);

      expect(analytics.topicAnalysis).toBeDefined();
      expect(analytics.topicAnalysis.length).toBeGreaterThan(0);

      // Should have "General" topic
      const generalTopic = analytics.topicAnalysis.find((t) => t.topic === 'General');
      expect(generalTopic).toBeDefined();
    });

    it('should handle results with mixed difficulties', () => {
      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, mockTimeRange);

      const difficultyChart = analytics.performanceCharts.difficultyBreakdown;
      expect(difficultyChart.labels).toContain('Easy');
      expect(difficultyChart.labels).toContain('Medium');
      expect(difficultyChart.labels).toContain('Hard');
    });

    it('should calculate time-based analytics correctly', () => {
      const weeklyTimeRange: TimeRange = {
        start: '2026-06-15T00:00:00Z',
        end: '2026-06-25T23:59:59Z',
        type: 'week',
      };

      const analytics = generateQuizAnalytics(mockUserId, mockQuizResults, weeklyTimeRange);

      expect(analytics.timeRange.type).toBe('week');
      expect(analytics.summary.totalQuizzesTaken).toBe(2);
    });
  });
});
