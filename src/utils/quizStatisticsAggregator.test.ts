/**
 * Quiz Statistics Aggregator Tests
 *
 * TDD tests for statistics aggregation utilities including:
 * - Overall performance calculation
 * - Accuracy trends analysis
 * - Time analysis
 * - Topic mastery calculation
 * - Personal bests tracking
 */

import {
  calculateOverallPerformance,
  calculateAccuracyTrends,
  calculateTimeAnalysis,
  calculateTopicMastery,
  calculatePersonalBests,
  generateQuizStatisticsDashboard,
  filterByTimeRange,
  calculateImprovementRate,
  calculateMasteryLevel,
  calculateStrengthScore,
} from './quizStatisticsAggregator';

import { QuizResultForAnalytics } from '@/types/analytics.types';

// Mock quiz results for testing
const createMockQuizResults = (count: number): QuizResultForAnalytics[] => {
  return Array.from({ length: count }, (_, i) => ({
    quizId: `quiz-${i}`,
    topic: i % 3 === 0 ? 'Math' : i % 3 === 1 ? 'Science' : 'History',
    difficulty: i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard',
    score: 70 + Math.random() * 30,
    percentage: 70 + Math.random() * 30,
    totalQuestions: 50,
    correctAnswers: Math.floor(35 + Math.random() * 15),
    incorrectAnswers: Math.floor(5 + Math.random() * 10),
    skippedAnswers: Math.floor(Math.random() * 5),
    timeTaken: Math.floor(200 + Math.random() * 200),
    completedAt: new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString(),
    totalPoints: Math.floor(100 + Math.random() * 200),
  }));
};

describe('Quiz Statistics Aggregator', () => {
  describe('Overall Performance Calculation', () => {
    it('should calculate total quizzes taken', () => {
      const results = createMockQuizResults(10);
      const performance = calculateOverallPerformance(results);

      expect(performance.totalQuizzesTaken).toBe(10);
    });

    it('should calculate total questions answered', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      const expectedTotal = results.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      expect(performance.totalQuestionsAnswered).toBe(expectedTotal);
    });

    it('should calculate overall accuracy correctly', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      const totalQuestions = results.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      const totalCorrect = results.reduce((sum, r) => sum + r.correctAnswers, 0);
      const expectedAccuracy = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

      expect(performance.overallAccuracy).toBeCloseTo(expectedAccuracy, 1);
    });

    it('should calculate average score', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      const expectedAverage = results.reduce((sum, r) => sum + r.percentage, 0) / results.length;
      expect(performance.averageScore).toBeCloseTo(expectedAverage, 1);
    });

    it('should calculate completion rate', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      // Completion rate based on skipped answers
      const totalAttempted = results.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers,
        0
      );
      const totalQuestions = results.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      const expectedRate = totalQuestions > 0 ? (totalAttempted / totalQuestions) * 100 : 100;

      expect(performance.completionRate).toBeCloseTo(expectedRate, 1);
    });

    it('should calculate total time spent', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      const expectedTotal = results.reduce((sum, r) => sum + r.timeTaken, 0);
      expect(performance.totalTimeSpent).toBe(expectedTotal);
    });

    it('should calculate average time per quiz', () => {
      const results = createMockQuizResults(5);
      const performance = calculateOverallPerformance(results);

      const expectedAverage = results.reduce((sum, r) => sum + r.timeTaken, 0) / results.length;
      expect(performance.averageTimePerQuiz).toBeCloseTo(expectedAverage, 1);
    });

    it('should calculate improvement rate', () => {
      const results = createMockQuizResults(10);
      const performance = calculateOverallPerformance(results);

      expect(typeof performance.improvementRate).toBe('number');
      expect(performance.improvementRate).toBeGreaterThanOrEqual(-100);
      expect(performance.improvementRate).toBeLessThanOrEqual(100);
    });

    it('should handle empty results array', () => {
      const performance = calculateOverallPerformance([]);

      expect(performance.totalQuizzesTaken).toBe(0);
      expect(performance.totalQuestionsAnswered).toBe(0);
      expect(performance.overallAccuracy).toBe(0);
      expect(performance.averageScore).toBe(0);
    });
  });

  describe('Accuracy Trends Calculation', () => {
    it('should calculate daily accuracy trends', () => {
      const results = createMockQuizResults(30);
      const trends = calculateAccuracyTrends(results, 'day');

      expect(trends.daily.length).toBeGreaterThan(0);
      expect(trends.daily.length).toBeLessThanOrEqual(30);
    });

    it('should calculate weekly accuracy trends', () => {
      const results = createMockQuizResults(30);
      const trends = calculateAccuracyTrends(results, 'week');

      expect(trends.weekly.length).toBeGreaterThan(0);
      expect(trends.weekly.length).toBeLessThanOrEqual(5); // ~4 weeks
    });

    it('should calculate monthly accuracy trends', () => {
      const results = createMockQuizResults(90);
      const trends = calculateAccuracyTrends(results, 'month');

      expect(trends.monthly.length).toBeGreaterThan(0);
      expect(trends.monthly.length).toBeLessThanOrEqual(3); // ~3 months
    });

    it('should calculate overall trend direction', () => {
      const results = createMockQuizResults(30);
      const trends = calculateAccuracyTrends(results, 'day');

      expect(['improving', 'stable', 'declining']).toContain(trends.overall);
    });

    it('should calculate moving average', () => {
      const results = createMockQuizResults(30);
      const trends = calculateAccuracyTrends(results, 'day');

      expect(typeof trends.movingAverage).toBe('number');
      expect(trends.movingAverage).toBeGreaterThanOrEqual(0);
      expect(trends.movingAverage).toBeLessThanOrEqual(100);
    });

    it('should track best and worst accuracy', () => {
      const results = createMockQuizResults(30);
      const trends = calculateAccuracyTrends(results, 'day');

      expect(trends.bestAccuracy).toBeGreaterThanOrEqual(trends.worstAccuracy);
      expect(trends.bestAccuracy).toBeLessThanOrEqual(100);
      expect(trends.worstAccuracy).toBeGreaterThanOrEqual(0);
    });

    it('should handle single result', () => {
      const results = createMockQuizResults(1);
      const trends = calculateAccuracyTrends(results, 'day');

      expect(trends.daily.length).toBe(1);
      expect(trends.overall).toBe('stable');
    });
  });

  describe('Time Analysis Calculation', () => {
    it('should analyze time by quiz type', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      expect(analysis.timeByQuizType.length).toBeGreaterThan(0);
      expect(analysis.timeByQuizType[0]).toHaveProperty('quizType');
      expect(analysis.timeByQuizType[0]).toHaveProperty('totalTime');
      expect(analysis.timeByQuizType[0]).toHaveProperty('averageTime');
      expect(analysis.timeByQuizType[0]).toHaveProperty('quizCount');
    });

    it('should analyze time by difficulty', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      expect(analysis.timeByDifficulty.length).toBeGreaterThan(0);
      expect(analysis.timeByDifficulty.length).toBeLessThanOrEqual(3);
    });

    it('should analyze time by topic', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      expect(analysis.timeByTopic.length).toBeGreaterThan(0);
      expect(analysis.timeByTopic[0]).toHaveProperty('topic');
      expect(analysis.timeByTopic[0]).toHaveProperty('efficiency');
    });

    it('should track fastest quizzes', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      expect(analysis.fastestQuizzes.length).toBeGreaterThan(0);
      expect(analysis.fastestQuizzes.length).toBeLessThanOrEqual(5);
      // Verify sorted by time ascending
      for (let i = 1; i < analysis.fastestQuizzes.length; i++) {
        expect(analysis.fastestQuizzes[i].timeSpent).toBeGreaterThanOrEqual(
          analysis.fastestQuizzes[i - 1].timeSpent
        );
      }
    });

    it('should track slowest quizzes', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      expect(analysis.slowestQuizzes.length).toBeGreaterThan(0);
      expect(analysis.slowestQuizzes.length).toBeLessThanOrEqual(5);
      // Verify sorted by time descending
      for (let i = 1; i < analysis.slowestQuizzes.length; i++) {
        expect(analysis.slowestQuizzes[i].timeSpent).toBeLessThanOrEqual(
          analysis.slowestQuizzes[i - 1].timeSpent
        );
      }
    });

    it('should calculate efficiency scores', () => {
      const results = createMockQuizResults(10);
      const analysis = calculateTimeAnalysis(results);

      analysis.timeByTopic.forEach(topicData => {
        expect(topicData.efficiency).toBeGreaterThanOrEqual(0);
        expect(topicData.efficiency).toBeDefined();
      });
    });
  });

  describe('Topic Mastery Calculation', () => {
    it('should calculate mastery level for each topic', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      expect(mastery.length).toBeGreaterThan(0);
      mastery.forEach(topicData => {
        expect(['beginner', 'intermediate', 'advanced', 'expert']).toContain(
          topicData.masteryLevel
        );
      });
    });

    it('should calculate strength scores', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      mastery.forEach(topicData => {
        expect(topicData.strengthScore).toBeGreaterThanOrEqual(0);
        expect(topicData.strengthScore).toBeLessThanOrEqual(100);
      });
    });

    it('should determine trend direction', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      mastery.forEach(topicData => {
        expect(['improving', 'stable', 'declining']).toContain(topicData.trend);
      });
    });

    it('should calculate improvement rate', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      mastery.forEach(topicData => {
        expect(typeof topicData.improvementRate).toBe('number');
      });
    });

    it('should track quiz dates for each topic', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      mastery.forEach(topicData => {
        expect(topicData.lastQuizDate).toBeDefined();
        expect(topicData.firstQuizDate).toBeDefined();
        expect(new Date(topicData.lastQuizDate).getTime()).toBeGreaterThanOrEqual(
          new Date(topicData.firstQuizDate).getTime()
        );
      });
    });

    it('should calculate sub-topic mastery when available', () => {
      const results = createMockQuizResults(20);
      const mastery = calculateTopicMastery(results);

      // Some topics may have subTopics
      const topicsWithSubTopics = mastery.filter(t => t.subTopics && t.subTopics.length > 0);
      expect(topicsWithSubTopics.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Personal Bests Calculation', () => {
    it('should find highest score', () => {
      const results = createMockQuizResults(10);
      const bests = calculatePersonalBests(results);

      expect(bests.highestScore).toBeDefined();
      expect(bests.highestScore.score).toBeGreaterThanOrEqual(0);
      expect(bests.highestScore.score).toBeLessThanOrEqual(100);
    });

    it('should find best accuracy', () => {
      const results = createMockQuizResults(10);
      const bests = calculatePersonalBests(results);

      expect(bests.bestAccuracy).toBeDefined();
      expect(bests.bestAccuracy.accuracy).toBeGreaterThanOrEqual(0);
      expect(bests.bestAccuracy.accuracy).toBeLessThanOrEqual(100);
    });

    it('should find fastest completion', () => {
      const results = createMockQuizResults(10);
      const bests = calculatePersonalBests(results);

      expect(bests.fastestCompletion).toBeDefined();
      expect(bests.fastestCompletion.timeSpent).toBeGreaterThan(0);
    });

    it('should find longest streak', () => {
      const results = createMockQuizResults(30);
      const bests = calculatePersonalBests(results);

      expect(bests.longestStreak).toBeDefined();
      expect(bests.longestStreak.streakCount).toBeGreaterThanOrEqual(0);
    });

    it('should find most points earned', () => {
      const results = createMockQuizResults(10);
      const bests = calculatePersonalBests(results);

      expect(bests.mostPoints).toBeDefined();
      expect(bests.mostPoints.totalPoints).toBeGreaterThan(0);
    });

    it('should find most quizzes in a day', () => {
      const results = createMockQuizResults(30);
      const bests = calculatePersonalBests(results);

      expect(bests.mostQuizzesInDay).toBeDefined();
      expect(bests.mostQuizzesInDay.quizCount).toBeGreaterThan(0);
    });

    it('should find best difficulty performance', () => {
      const results = createMockQuizResults(10);
      const bests = calculatePersonalBests(results);

      expect(bests.bestDifficulty).toBeDefined();
      expect(['easy', 'medium', 'hard']).toContain(bests.bestDifficulty.difficulty);
    });

    it('should find most improved topic', () => {
      const results = createMockQuizResults(20);
      const bests = calculatePersonalBests(results);

      expect(bests.mostImproved).toBeDefined();
      expect(bests.mostImproved.topic).toBeDefined();
      expect(bests.mostImproved.improvementPercentage).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Time Range Filtering', () => {
    it('should filter results by week', () => {
      const results = createMockQuizResults(30);
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const filtered = filterByTimeRange(results, 'week', weekAgo);

      expect(filtered.length).toBeLessThanOrEqual(results.length);
      filtered.forEach(result => {
        expect(new Date(result.completedAt).getTime()).toBeGreaterThanOrEqual(
          weekAgo.getTime()
        );
      });
    });

    it('should filter results by month', () => {
      const results = createMockQuizResults(90);
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const filtered = filterByTimeRange(results, 'month', monthAgo);

      expect(filtered.length).toBeLessThanOrEqual(results.length);
      filtered.forEach(result => {
        expect(new Date(result.completedAt).getTime()).toBeGreaterThanOrEqual(
          monthAgo.getTime()
        );
      });
    });

    it('should return all results for "all" time range', () => {
      const results = createMockQuizResults(30);
      const filtered = filterByTimeRange(results, 'all');

      expect(filtered.length).toBe(results.length);
    });

    it('should handle empty results', () => {
      const filtered = filterByTimeRange([], 'week');
      expect(filtered.length).toBe(0);
    });
  });

  describe('Helper Functions', () => {
    it('should calculate improvement rate correctly', () => {
      const currentAccuracy = 85;
      const initialAccuracy = 70;
      const improvementRate = calculateImprovementRate(initialAccuracy, currentAccuracy);

      expect(improvementRate).toBeCloseTo(21.4, 1); // ((85-70)/70)*100
    });

    it('should determine mastery level correctly', () => {
      expect(calculateMasteryLevel(95)).toBe('expert');
      expect(calculateMasteryLevel(85)).toBe('advanced');
      expect(calculateMasteryLevel(75)).toBe('intermediate');
      expect(calculateMasteryLevel(65)).toBe('beginner');
    });

    it('should calculate strength score', () => {
      const accuracy = 85;
      const consistency = 90;
      const improvement = 15;
      const strengthScore = calculateStrengthScore(accuracy, consistency, improvement);

      expect(strengthScore).toBeGreaterThan(0);
      expect(strengthScore).toBeLessThanOrEqual(100);
    });
  });

  describe('Full Dashboard Generation', () => {
    it('should generate complete statistics dashboard', () => {
      const results = createMockQuizResults(50);
      const dashboard = generateQuizStatisticsDashboard('test-user', results, 'month');

      expect(dashboard.userId).toBe('test-user');
      expect(dashboard.timeRange.type).toBe('month');
      expect(dashboard.overallPerformance).toBeDefined();
      expect(dashboard.accuracyTrends).toBeDefined();
      expect(dashboard.timeAnalysis).toBeDefined();
      expect(dashboard.topicMastery).toBeDefined();
      expect(dashboard.personalBests).toBeDefined();
    });

    it('should generate dashboard with all required sections', () => {
      const results = createMockQuizResults(30);
      const dashboard = generateQuizStatisticsDashboard('test-user', results, 'all');

      expect(dashboard.overallPerformance.totalQuizzesTaken).toBe(30);
      expect(dashboard.accuracyTrends.daily.length).toBeGreaterThan(0);
      expect(dashboard.timeAnalysis.timeByQuizType.length).toBeGreaterThan(0);
      expect(dashboard.topicMastery.length).toBeGreaterThan(0);
      expect(dashboard.personalBests.highestScore).toBeDefined();
    });

    it('should handle minimal data gracefully', () => {
      const results = createMockQuizResults(1);
      const dashboard = generateQuizStatisticsDashboard('test-user', results, 'all');

      expect(dashboard.overallPerformance.totalQuizzesTaken).toBe(1);
      expect(dashboard).toBeDefined();
    });
  });
});
