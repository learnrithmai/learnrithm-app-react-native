/**
 * Quiz Analytics Service
 *
 * Comprehensive service for tracking, calculating, and analyzing quiz performance metrics.
 * Provides enhanced analytics beyond basic completion tracking.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  QuizPerformanceAnalytics,
  QuizResultForAnalytics,
  TimeRange,
  PerformanceSummary,
  AnswerPatternMetrics,
  CompletionMetrics,
  AdvancedPerformanceMetrics,
  QuestionAnswerForAnalytics,
} from '@/types/analytics.types';
import { generateQuizAnalytics } from '@/utils/analyticsCalculator';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizCompletionData {
  quizId: string;
  userId: string;
  startedAt: string;
  completedAt?: string;
  timeTaken?: number;
  questionCount: number;
  answeredCount: number;
  skippedCount: number;
  correctCount: number;
  incorrectCount: number;
  status: 'started' | 'completed' | 'abandoned' | 'expired';
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  completionPercentage: number;
}

export interface AnswerPatternData {
  questionId: string;
  userId: string;
  quizId: string;
  question: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  answeredAt: string;
  timeTaken: number;
  isCorrect: boolean;
  selectedAnswer?: string | number;
  correctAnswer?: string;
  confidenceLevel?: 'high' | 'medium' | 'low';
  attempts: number;
  wasSkipped: boolean;
  wasChanged: boolean;
  timeToFirstAnswer?: number;
  timeSpentOnReview?: number;
}

export interface PerformanceSnapshot {
  userId: string;
  timestamp: string;
  totalQuizzesTaken: number;
  totalQuestionsAnswered: number;
  overallAccuracy: number;
  currentStreak: number;
  averageTimePerQuestion: number;
  totalPoints: number;
  currentLevel: number;
  strongTopics: string[];
  weakTopics: string[];
}

// ============================================================================
// CONSTANTS
// ============================================================================

const COMPLETION_STORAGE_KEY = 'quiz_completion_data_';
const ANSWER_PATTERN_KEY = 'quiz_answer_patterns_';
const PERFORMANCE_SNAPSHOT_KEY = 'quiz_performance_snapshots_';
const MAX_SNAPSHOTS = 100; // Keep last 100 performance snapshots

// ============================================================================
// COMPLETION RATE TRACKING
// ============================================================================

/**
 * Track quiz completion status
 */
export async function trackQuizCompletion(
  userId: string,
  quizId: string,
  completionData: Partial<QuizCompletionData>
): Promise<void> {
  try {
    const key = `${COMPLETION_STORAGE_KEY}${userId}_${quizId}`;

    const existingData = await AsyncStorage.getItem(key);
    let data: QuizCompletionData;

    if (existingData) {
      const parsed = JSON.parse(existingData);
      data = { ...parsed, ...completionData };
    } else {
      data = {
        quizId: quizId ?? '',
        userId: userId ?? '',
        startedAt: new Date().toISOString(),
        questionCount: 0,
        answeredCount: 0,
        skippedCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        status: 'started',
        completionPercentage: 0,
        ...completionData,
      };
    }

    // Update completion percentage
    data.completionPercentage = (data?.questionCount ?? 0) > 0
      ? ((data?.answeredCount ?? 0) / (data?.questionCount ?? 1)) * 100
      : 0;

    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Failed to track quiz completion:', error);
    throw error;
  }
}

/**
 * Get completion metrics for user
 */
export async function getCompletionMetrics(
  userId: string,
  timeRange?: TimeRange
): Promise<CompletionMetrics> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter(key => key.startsWith(`${COMPLETION_STORAGE_KEY}${userId}_`));

    if (userKeys.length === 0) {
      return {
        totalStarted: 0,
        totalCompleted: 0,
        totalAbandoned: 0,
        overallCompletionRate: 0,
        averageCompletionTime: 0,
        averageCompletionPercentage: 0,
        completionByTopic: {},
        completionByDifficulty: { easy: 0, medium: 0, hard: 0 },
      };
    }

    const completionData = await AsyncStorage.multiGet(userKeys);
    const completions: QuizCompletionData[] = [];

    for (const [, value] of completionData) {
      if (value) {
        try {
          const data = JSON.parse(value) as QuizCompletionData;

          // Filter by time range if provided
          if (timeRange) {
            const startDate = new Date(timeRange.start);
            const endDate = new Date(timeRange.end);
            const dataDate = new Date(data.startedAt);

            if (dataDate >= startDate && dataDate <= endDate) {
              completions.push(data);
            }
          } else {
            completions.push(data);
          }
        } catch (parseError) {
          console.warn('Failed to parse completion data:', parseError);
        }
      }
    }

    return calculateCompletionMetrics(completions);
  } catch (error) {
    console.error('Failed to get completion metrics:', error);
    throw error;
  }
}

/**
 * Calculate completion metrics from raw data
 */
function calculateCompletionMetrics(completions: QuizCompletionData[]): CompletionMetrics {
  const totalStarted = completions?.length ?? 0;
  const totalCompleted = completions?.filter(c => c?.status === 'completed')?.length ?? 0;
  const totalAbandoned = completions?.filter(c => c?.status === 'abandoned')?.length ?? 0;

  const overallCompletionRate = totalStarted > 0
    ? (totalCompleted / totalStarted) * 100
    : 0;

  const completedQuizzes = completions?.filter(c => c?.status === 'completed' && c?.timeTaken) ?? [];
  const averageCompletionTime = completedQuizzes?.length > 0
    ? completedQuizzes.reduce((sum, c) => sum + (c?.timeTaken ?? 0), 0) / completedQuizzes.length
    : 0;

  const averageCompletionPercentage = totalStarted > 0
    ? (completions?.reduce((sum, c) => sum + (c?.completionPercentage ?? 0), 0) ?? 0) / totalStarted
    : 0;

  // Completion by topic
  const completionByTopic: Record<string, { started: number; completed: number; rate: number }> = {};
  completions.forEach(c => {
    const topic = c.topic || 'General';
    if (!completionByTopic[topic]) {
      completionByTopic[topic] = { started: 0, completed: 0, rate: 0 };
    }
    completionByTopic[topic].started++;
    if (c.status === 'completed') {
      completionByTopic[topic].completed++;
    }
    completionByTopic[topic].rate =
      (completionByTopic[topic].completed / completionByTopic[topic].started) * 100;
  });

  // Completion by difficulty
  const completionByDifficulty = { easy: 0, medium: 0, hard: 0 };
  completions.forEach(c => {
    if (c.difficulty && c.status === 'completed') {
      completionByDifficulty[c.difficulty]++;
    }
  });

  return {
    totalStarted,
    totalCompleted,
    totalAbandoned,
    overallCompletionRate: Math.round(overallCompletionRate * 10) / 10,
    averageCompletionTime: Math.round(averageCompletionTime),
    averageCompletionPercentage: Math.round(averageCompletionPercentage * 10) / 10,
    completionByTopic,
    completionByDifficulty,
  };
}

// ============================================================================
// ANSWER PATTERN TRACKING
// ============================================================================

/**
 * Track individual answer patterns
 */
export async function trackAnswerPattern(
  userId: string,
  quizId: string,
  answerData: Omit<AnswerPatternData, 'userId' | 'quizId' | 'answeredAt'>
): Promise<void> {
  try {
    const patternData: AnswerPatternData = {
      ...answerData,
      userId,
      quizId,
      answeredAt: new Date().toISOString(),
    };

    const key = `${ANSWER_PATTERN_KEY}${userId}_${quizId}_${answerData.questionId}`;
    await AsyncStorage.setItem(key, JSON.stringify(patternData));
  } catch (error) {
    console.error('Failed to track answer pattern:', error);
    throw error;
  }
}

/**
 * Get answer pattern metrics
 */
export async function getAnswerPatternMetrics(
  userId: string,
  timeRange?: TimeRange
): Promise<AnswerPatternMetrics> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter(key => key.startsWith(`${ANSWER_PATTERN_KEY}${userId}_`));

    if (userKeys.length === 0) {
      return {
        totalAnswersTracked: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        skippedAnswers: 0,
        changedAnswers: 0,
        averageConfidenceLevel: 'medium',
        averageTimeToFirstAnswer: 0,
        averageTimeSpentOnReview: 0,
        patternsByTopic: {},
        patternsByDifficulty: { easy: {}, medium: {}, hard: {} },
        commonMistakes: [],
        improvementAreas: [],
      };
    }

    const answerData = await AsyncStorage.multiGet(userKeys);
    const patterns: AnswerPatternData[] = [];

    for (const [, value] of answerData) {
      if (value) {
        try {
          const data = JSON.parse(value) as AnswerPatternData;

          // Filter by time range if provided
          if (timeRange) {
            const startDate = new Date(timeRange.start);
            const endDate = new Date(timeRange.end);
            const dataDate = new Date(data.answeredAt);

            if (dataDate >= startDate && dataDate <= endDate) {
              patterns.push(data);
            }
          } else {
            patterns.push(data);
          }
        } catch (parseError) {
          console.warn('Failed to parse answer pattern:', parseError);
        }
      }
    }

    return calculateAnswerPatternMetrics(patterns);
  } catch (error) {
    console.error('Failed to get answer pattern metrics:', error);
    throw error;
  }
}

/**
 * Calculate answer pattern metrics from raw data
 */
function calculateAnswerPatternMetrics(patterns: AnswerPatternData[]): AnswerPatternMetrics {
  const totalAnswersTracked = patterns.length;
  const correctAnswers = patterns.filter(p => p.isCorrect).length;
  const incorrectAnswers = patterns.filter(p => !p.isCorrect && !p.wasSkipped).length;
  const skippedAnswers = patterns.filter(p => p.wasSkipped).length;
  const changedAnswers = patterns.filter(p => p.wasChanged).length;

  // Average confidence level
  const confidenceLevels = patterns.map(p => p.confidenceLevel || 'medium');
  const confidenceScore = confidenceLevels.reduce((sum, level) => {
    return sum + (level === 'high' ? 3 : level === 'medium' ? 2 : 1);
  }, 0);
  const avgConfidence = confidenceScore / patterns.length;
  const averageConfidenceLevel: 'high' | 'medium' | 'low' =
    avgConfidence >= 2.5 ? 'high' : avgConfidence >= 1.5 ? 'medium' : 'low';

  // Average time metrics
  const firstAnswers = patterns.filter(p => p.timeToFirstAnswer);
  const averageTimeToFirstAnswer = firstAnswers.length > 0
    ? firstAnswers.reduce((sum, p) => sum + (p.timeToFirstAnswer || 0), 0) / firstAnswers.length
    : 0;

  const reviewAnswers = patterns.filter(p => p.timeSpentOnReview);
  const averageTimeSpentOnReview = reviewAnswers.length > 0
    ? reviewAnswers.reduce((sum, p) => sum + (p.timeSpentOnReview || 0), 0) / reviewAnswers.length
    : 0;

  // Patterns by topic
  const patternsByTopic: Record<string, {
    totalAnswers: number;
    correctAnswers: number;
    averageTime: number;
    averageConfidence: string;
  }> = {};

  patterns.forEach(p => {
    const topic = p.topic || 'General';
    if (!patternsByTopic[topic]) {
      patternsByTopic[topic] = {
        totalAnswers: 0,
        correctAnswers: 0,
        averageTime: 0,
        averageConfidence: 'medium',
      };
    }
    patternsByTopic[topic].totalAnswers++;
    if (p.isCorrect) {
      patternsByTopic[topic].correctAnswers++;
    }
  });

  // Calculate averages per topic
  Object.keys(patternsByTopic).forEach(topic => {
    const topicPatterns = patterns.filter(p => (p.topic || 'General') === topic);
    const totalTime = topicPatterns.reduce((sum, p) => sum + p.timeTaken, 0);
    patternsByTopic[topic].averageTime = totalTime / topicPatterns.length;

    const topicConfidence = topicPatterns.reduce((sum, p) => {
      const level = p.confidenceLevel || 'medium';
      return sum + (level === 'high' ? 3 : level === 'medium' ? 2 : 1);
    }, 0) / topicPatterns.length;

    patternsByTopic[topic].averageConfidence =
      topicConfidence >= 2.5 ? 'high' : topicConfidence >= 1.5 ? 'medium' : 'low';
  });

  // Patterns by difficulty
  const patternsByDifficulty = {
    easy: { accuracy: 0, avgTime: 0, totalAnswers: 0 },
    medium: { accuracy: 0, avgTime: 0, totalAnswers: 0 },
    hard: { accuracy: 0, avgTime: 0, totalAnswers: 0 },
  };

  ['easy', 'medium', 'hard' as const].forEach(difficulty => {
    const diffPatterns = patterns.filter(p => p.difficulty === difficulty);
    if (diffPatterns.length > 0) {
      const correctCount = diffPatterns.filter(p => p.isCorrect).length;
      const totalTime = diffPatterns.reduce((sum, p) => sum + p.timeTaken, 0);

      patternsByDifficulty[difficulty] = {
        accuracy: (correctCount / diffPatterns.length) * 100,
        avgTime: totalTime / diffPatterns.length,
        totalAnswers: diffPatterns.length,
      };
    }
  });

  // Common mistakes (incorrect answers by topic)
  const incorrectByTopic: Record<string, number> = {};
  patterns.filter(p => !p.isCorrect).forEach(p => {
    const topic = p.topic || 'General';
    incorrectByTopic[topic] = (incorrectByTopic[topic] || 0) + 1;
  });

  const commonMistakes = Object.entries(incorrectByTopic)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(m => ({ topic: m.topic, frequency: m.count }));

  // Improvement areas (topics with low accuracy)
  const improvementAreas = Object.entries(patternsByTopic)
    .filter(([_, data]) => (data.correctAnswers / data.totalAnswers) < 0.7)
    .map(([topic, data]) => ({
      topic,
      currentAccuracy: (data.correctAnswers / data.totalAnswers) * 100,
      targetAccuracy: 75,
      priority: data.correctAnswers / data.totalAnswers < 0.5 ? 'high' : 'medium',
    }))
    .sort((a, b) => a.currentAccuracy - b.currentAccuracy)
    .slice(0, 3);

  return {
    totalAnswersTracked,
    correctAnswers,
    incorrectAnswers,
    skippedAnswers,
    changedAnswers,
    averageConfidenceLevel,
    averageTimeToFirstAnswer: Math.round(averageTimeToFirstAnswer),
    averageTimeSpentOnReview: Math.round(averageTimeSpentOnReview),
    patternsByTopic,
    patternsByDifficulty,
    commonMistakes,
    improvementAreas,
  };
}

// ============================================================================
// ADVANCED PERFORMANCE METRICS
// ============================================================================

/**
 * Calculate advanced performance metrics
 */
export async function getAdvancedPerformanceMetrics(
  userId: string,
  quizResults: QuizResultForAnalytics[],
  timeRange?: TimeRange
): Promise<AdvancedPerformanceMetrics> {
  try {
    const completionMetrics = await getCompletionMetrics(userId, timeRange);
    const answerPatterns = await getAnswerPatternMetrics(userId, timeRange);

    // Calculate learning velocity
    const learningVelocity = calculateLearningVelocity(quizResults);

    // Calculate consistency score
    const consistencyScore = calculateConsistencyScore(quizResults);

    // Calculate optimal difficulty
    const optimalDifficulty = calculateOptimalDifficulty(answerPatterns, completionMetrics);

    // Calculate mastery indicators
    const masteryIndicators = calculateMasteryIndicators(answerPatterns);

    // Calculate performance prediction
    const performancePrediction = predictPerformance(quizResults, answerPatterns);

    return {
      learningVelocity,
      consistencyScore,
      optimalDifficulty,
      masteryIndicators,
      performancePrediction,
      completionMetrics,
      answerPatternMetrics: answerPatterns,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Failed to get advanced performance metrics:', error);
    throw error;
  }
}

/**
 * Calculate learning velocity (rate of improvement over time)
 */
function calculateLearningVelocity(results: QuizResultForAnalytics[]): number {
  if (results.length < 2) return 0;

  const sortedResults = [...results].sort((a, b) =>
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
  const velocity = (accuracyImprovement / daysSpan) * 10; // Scaled for readability

  return Math.round(velocity * 10) / 10;
}

/**
 * Calculate consistency score (how stable performance is over time)
 */
function calculateConsistencyScore(results: QuizResultForAnalytics[]): number {
  if (results.length < 3) return 50; // Neutral score for insufficient data

  const accuracies = results.map(r => r.percentage);
  const mean = accuracies.reduce((sum, acc) => sum + acc, 0) / accuracies.length;

  const variance = accuracies.reduce((sum, acc) => sum + Math.pow(acc - mean, 2), 0) / accuracies.length;
  const standardDeviation = Math.sqrt(variance);

  // Lower standard deviation = higher consistency
  // Score from 0-100, where 100 is perfectly consistent
  const consistencyScore = Math.max(0, 100 - (standardDeviation * 2));

  return Math.round(consistencyScore);
}

/**
 * Calculate optimal difficulty level for user
 */
function calculateOptimalDifficulty(
  answerPatterns: AnswerPatternMetrics,
  completionMetrics: CompletionMetrics
): { level: 'easy' | 'medium' | 'hard'; confidence: number; reasoning: string } {
  const { patternsByDifficulty } = answerPatterns;
  const { overallCompletionRate } = completionMetrics;

  // Calculate accuracy by difficulty
  const easyAccuracy = patternsByDifficulty.easy.totalAnswers > 0
    ? patternsByDifficulty.easy.accuracy
    : 0;
  const mediumAccuracy = patternsByDifficulty.medium.totalAnswers > 0
    ? patternsByDifficulty.medium.accuracy
    : 0;
  const hardAccuracy = patternsByDifficulty.hard.totalAnswers > 0
    ? patternsByDifficulty.hard.accuracy
    : 0;

  // Determine optimal difficulty
  let optimalLevel: 'easy' | 'medium' | 'hard' = 'medium';
  let confidence = 50;
  let reasoning = '';

  if (easyAccuracy > 85 && overallCompletionRate > 80) {
    if (mediumAccuracy > 75) {
      if (hardAccuracy > 60) {
        optimalLevel = 'hard';
        confidence = 75;
        reasoning = 'Strong performance across all difficulty levels suggests readiness for hard challenges';
      } else {
        optimalLevel = 'medium';
        confidence = 85;
        reasoning = 'Good mastery of easy and medium levels, should solidify medium skills before hard';
      }
    } else {
      optimalLevel = 'medium';
      confidence = 80;
      reasoning = 'Excellent easy performance, ready to progress to medium difficulty';
    }
  } else if (easyAccuracy < 70) {
    optimalLevel = 'easy';
    confidence = 90;
    reasoning = 'Building foundation with easy questions is recommended';
  } else if (mediumAccuracy > 70 && mediumAccuracy < 85) {
    optimalLevel = 'medium';
    confidence = 85;
    reasoning = 'Current sweet spot - medium level provides appropriate challenge';
  }

  return { level: optimalLevel, confidence, reasoning };
}

/**
 * Calculate mastery indicators
 */
function calculateMasteryIndicators(answerPatterns: AnswerPatternMetrics): {
  masteredTopics: string[];
  learningTopics: string[];
  strugglingTopics: string[];
  overallMasteryLevel: number;
} {
  const { patternsByTopic } = answerPatterns;
  const masteredTopics: string[] = [];
  const learningTopics: string[] = [];
  const strugglingTopics: string[] = [];

  Object.entries(patternsByTopic).forEach(([topic, data]) => {
    const accuracy = (data.correctAnswers / data.totalAnswers) * 100;

    if (accuracy >= 85 && data.totalAnswers >= 5) {
      masteredTopics.push(topic);
    } else if (accuracy >= 60) {
      learningTopics.push(topic);
    } else {
      strugglingTopics.push(topic);
    }
  });

  const totalTopics = Object.keys(patternsByTopic).length;
  const overallMasteryLevel = totalTopics > 0
    ? (masteredTopics.length / totalTopics) * 100
    : 0;

  return {
    masteredTopics,
    learningTopics,
    strugglingTopics,
    overallMasteryLevel: Math.round(overallMasteryLevel),
  };
}

/**
 * Predict future performance
 */
function predictPerformance(
  quizResults: QuizResultForAnalytics[],
  answerPatterns: AnswerPatternMetrics
): {
  predictedAccuracy: number;
  predictedCompletionRate: number;
  confidence: number;
  timeframe: string;
  factors: string[];
} {
  if (quizResults.length < 3) {
    return {
      predictedAccuracy: 70,
      predictedCompletionRate: 75,
      confidence: 25,
      timeframe: 'Need more data',
      factors: ['Insufficient historical data for accurate prediction'],
    };
  }

  const recentResults = quizResults.slice(-5);
  const avgAccuracy = recentResults.reduce((sum, r) => sum + r.percentage, 0) / recentResults.length;

  const learningTrend = calculateLearningVelocity(quizResults);
  const predictedAccuracy = avgAccuracy + (learningTrend * 2); // Apply learning trend

  const correctRate = answerPatterns.correctAnswers / answerPatterns.totalAnswersTracked;
  const predictedCompletionRate = Math.min(95, correctRate * 100 + 10);

  const confidence = Math.min(95, Math.round(quizResults.length * 5 +
    (answerPatterns.totalAnswersTracked > 50 ? 20 : 0)));

  const factors: string[] = [];
  if (learningTrend > 1) factors.push('Positive learning trajectory');
  if (answerPatterns.averageConfidenceLevel === 'high') factors.push('High answer confidence');
  if (answerPatterns.changedAnswers < answerPatterns.totalAnswersTracked * 0.1) factors.push('Decisive answering');
  if (learningTrend < 0) factors.push('Declining performance trend');

  return {
    predictedAccuracy: Math.round(Math.max(0, Math.min(100, predictedAccuracy))),
    predictedCompletionRate: Math.round(Math.max(0, Math.min(100, predictedCompletionRate))),
    confidence,
    timeframe: 'Next 10 quizzes',
    factors,
  };
}

// ============================================================================
// PERFORMANCE SNAPSHOTS
// ============================================================================

/**
 * Create performance snapshot
 */
export async function createPerformanceSnapshot(
  userId: string,
  analytics: QuizPerformanceAnalytics
): Promise<void> {
  try {
    const snapshot: PerformanceSnapshot = {
      userId,
      timestamp: new Date().toISOString(),
      totalQuizzesTaken: analytics.summary.totalQuizzesTaken,
      totalQuestionsAnswered: analytics.summary.totalQuestionsAnswered,
      overallAccuracy: analytics.summary.overallAccuracy,
      currentStreak: 0, // Would be calculated from gamification data
      averageTimePerQuestion: analytics.summary.averageTimePerQuestion,
      totalPoints: analytics.summary.totalPointsEarned,
      currentLevel: analytics.summary.currentLevel,
      strongTopics: analytics.topicAnalysis
        .filter(t => t.strength === 'strong')
        .map(t => t.topic),
      weakTopics: analytics.topicAnalysis
        .filter(t => t.strength === 'weak')
        .map(t => t.topic),
    };

    const key = `${PERFORMANCE_SNAPSHOT_KEY}${userId}_${Date.now()}`;
    await AsyncStorage.setItem(key, JSON.stringify(snapshot));

    // Clean up old snapshots if we exceed the limit
    await cleanupOldSnapshots(userId);
  } catch (error) {
    console.error('Failed to create performance snapshot:', error);
    throw error;
  }
}

/**
 * Get performance history
 */
export async function getPerformanceHistory(
  userId: string,
  limit: number = 30
): Promise<PerformanceSnapshot[]> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter(key =>
      key.startsWith(`${PERFORMANCE_SNAPSHOT_KEY}${userId}_`)
    );

    if (userKeys.length === 0) {
      return [];
    }

    const snapshotData = await AsyncStorage.multiGet(userKeys);
    const snapshots: PerformanceSnapshot[] = [];

    for (const [, value] of snapshotData) {
      if (value) {
        try {
          const snapshot = JSON.parse(value) as PerformanceSnapshot;
          snapshots.push(snapshot);
        } catch (parseError) {
          console.warn('Failed to parse snapshot:', parseError);
        }
      }
    }

    // Sort by timestamp (most recent first) and limit
    return snapshots
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  } catch (error) {
    console.error('Failed to get performance history:', error);
    throw error;
  }
}

/**
 * Clean up old snapshots
 */
async function cleanupOldSnapshots(userId: string): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter(key =>
      key.startsWith(`${PERFORMANCE_SNAPSHOT_KEY}${userId}_`)
    );

    if (userKeys.length <= MAX_SNAPSHOTS) {
      return;
    }

    const snapshotData = await AsyncStorage.multiGet(userKeys);
    const timestampedKeys: Array<{ key: string; timestamp: number }> = [];

    for (const [key, value] of snapshotData) {
      if (value) {
        try {
          const snapshot = JSON.parse(value) as PerformanceSnapshot;
          timestampedKeys.push({
            key,
            timestamp: new Date(snapshot.timestamp).getTime(),
          });
        } catch (parseError) {
          console.warn('Failed to parse snapshot for cleanup:', parseError);
        }
      }
    }

    // Sort by timestamp (oldest first) and remove excess
    timestampedKeys.sort((a, b) => a.timestamp - b.timestamp);
    const keysToRemove = timestampedKeys
      .slice(0, timestampedKeys.length - MAX_SNAPSHOTS)
      .map(item => item.key);

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
    }
  } catch (error) {
    console.error('Failed to cleanup old snapshots:', error);
  }
}

// ============================================================================
// CLEANUP FUNCTIONS
// ============================================================================

/**
 * Clean up old analytics data
 */
export async function cleanupOldAnalyticsData(
  userId: string,
  monthsToKeep: number = 6
): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - monthsToKeep);

    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter(key =>
      key.startsWith(`${COMPLETION_STORAGE_KEY}${userId}_`) ||
      key.startsWith(`${ANSWER_PATTERN_KEY}${userId}_`)
    );

    if (userKeys.length === 0) {
      return;
    }

    const keysToRemove: string[] = [];

    for (const key of userKeys) {
      try {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          const dataDate = new Date(parsed.startedAt || parsed.answeredAt || parsed.timestamp);

          if (dataDate < cutoffDate) {
            keysToRemove.push(key);
          }
        }
      } catch (parseError) {
        console.warn('Failed to parse data for cleanup:', parseError);
      }
    }

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
      console.log(`Cleaned up ${keysToRemove.length} old analytics entries`);
    }
  } catch (error) {
    console.error('Failed to cleanup old analytics data:', error);
  }
}