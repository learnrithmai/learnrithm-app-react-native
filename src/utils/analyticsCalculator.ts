/**
 * Quiz Analytics Calculator
 *
 * Comprehensive utility for calculating quiz performance analytics
 * including accuracy trends, topic strengths/weaknesses, and recommendations.
 */

import {
  QuizPerformanceAnalytics,
  QuizResultForAnalytics,
  PerformanceSummary,
  AccuracyTrends,
  TrendDataPoint,
  TopicAnalysis,
  PerformanceCharts,
  ChartData,
  ChartDataset,
  StudyRecommendation,
  HistoricalComparison,
  TimeRange,
  PerformanceInsight,
  InsightSummary,
  QuestionAnswerForAnalytics,
} from '@/types/analytics.types';

// ============================================================================
// CONSTANTS
// ============================================================================

const CHART_COLORS = {
  primary: '#1A5FBA',
  secondary: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  background: ['#1A5FBA', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'],
};

const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];

// ============================================================================
// MAIN ANALYTICS GENERATOR
// ============================================================================

/**
 * Generate comprehensive quiz performance analytics from quiz results
 */
export function generateQuizAnalytics(
  userId: string,
  quizResults: QuizResultForAnalytics[],
  timeRange: TimeRange
): QuizPerformanceAnalytics {
  const filteredResults = filterResultsByTimeRange(quizResults, timeRange);

  return {
    userId,
    timeRange,
    generatedAt: new Date().toISOString(),
    summary: calculatePerformanceSummary(filteredResults),
    accuracyTrends: calculateAccuracyTrends(filteredResults),
    topicAnalysis: calculateTopicAnalysis(filteredResults),
    performanceCharts: generatePerformanceCharts(filteredResults),
    recommendations: generateStudyRecommendations(filteredResults),
    historicalComparison: calculateHistoricalComparison(quizResults, timeRange),
  };
}

// ============================================================================
// PERFORMANCE SUMMARY
// ============================================================================

function calculatePerformanceSummary(
  results: QuizResultForAnalytics[]
): PerformanceSummary {
  const totalQuizzes = results.length;
  const totalQuestions = results.reduce(
    (sum, result) => sum + result.correctAnswers + result.incorrectAnswers + result.skippedAnswers,
    0
  );
  const correctAnswers = results.reduce((sum, result) => sum + result.correctAnswers, 0);
  const overallAccuracy = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;
  const totalPoints = results.reduce((sum, result) => sum + result.totalPoints, 0);

  // Calculate average time per question
  const totalTime = results.reduce((sum, result) => sum + result.timeTaken, 0);
  const averageTimePerQuestion = totalQuestions > 0 ? totalTime / totalQuestions : 0;

  // Calculate improvement rate (compare first half with second half)
  const midPoint = Math.floor(results.length / 2);
  const firstHalf = results.slice(0, midPoint);
  const secondHalf = results.slice(midPoint);

  const firstHalfAccuracy =
    firstHalf.length > 0
      ? firstHalf.reduce((sum, r) => sum + r.percentage, 0) / firstHalf.length
      : 0;
  const secondHalfAccuracy =
    secondHalf.length > 0
      ? secondHalf.reduce((sum, r) => sum + r.percentage, 0) / secondHalf.length
      : 0;

  const improvementRate =
    firstHalfAccuracy > 0 ? ((secondHalfAccuracy - firstHalfAccuracy) / firstHalfAccuracy) * 100 : 0;

  // Calculate level
  const currentLevel = Math.floor(totalPoints / 500) + 1;

  return {
    totalQuizzesTaken: totalQuizzes,
    totalQuestionsAnswered: totalQuestions,
    overallAccuracy: Math.round(overallAccuracy * 10) / 10,
    averageTimePerQuestion: Math.round(averageTimePerQuestion * 10) / 10,
    totalPointsEarned: totalPoints,
    currentLevel,
    improvementRate: Math.round(improvementRate * 10) / 10,
    strengthsCount: 0, // Will be calculated from topic analysis
    weaknessesCount: 0, // Will be calculated from topic analysis
  };
}

// ============================================================================
// ACCURACY TRENDS
// ============================================================================

function calculateAccuracyTrends(results: QuizResultForAnalytics[]): AccuracyTrends {
  // Group results by date
  const groupedByDate = groupResultsByDate(results);
  const groupedByWeek = groupResultsByWeek(results);
  const groupedByMonth = groupResultsByMonth(results);

  // Calculate daily trends
  const daily: TrendDataPoint[] = Object.entries(groupedByDate).map(
    ([date, dayResults]) => {
      const totalQuestions = dayResults.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      const correctAnswers = dayResults.reduce((sum, r) => sum + r.correctAnswers, 0);
      const avgTime = dayResults.reduce((sum, r) => sum + r.timeTaken, 0) / dayResults.length;

      return {
        date,
        accuracy: totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0,
        totalQuestions,
        correctAnswers,
        averageTime: avgTime,
      };
    }
  );

  // Calculate weekly trends
  const weekly: TrendDataPoint[] = Object.entries(groupedByWeek).map(
    ([week, weekResults]) => {
      const totalQuestions = weekResults.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      const correctAnswers = weekResults.reduce((sum, r) => sum + r.correctAnswers, 0);
      const avgTime = weekResults.reduce((sum, r) => sum + r.timeTaken, 0) / weekResults.length;

      return {
        date: week,
        accuracy: totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0,
        totalQuestions,
        correctAnswers,
        averageTime: avgTime,
      };
    }
  );

  // Calculate monthly trends
  const monthly: TrendDataPoint[] = Object.entries(groupedByMonth).map(
    ([month, monthResults]) => {
      const totalQuestions = monthResults.reduce(
        (sum, r) => sum + r.correctAnswers + r.incorrectAnswers + r.skippedAnswers,
        0
      );
      const correctAnswers = monthResults.reduce((sum, r) => sum + r.correctAnswers, 0);
      const avgTime =
        monthResults.reduce((sum, r) => sum + r.timeTaken, 0) / monthResults.length;

      return {
        date: month,
        accuracy: totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0,
        totalQuestions,
        correctAnswers,
        averageTime: avgTime,
      };
    }
  );

  // Calculate overall trend
  const overall = calculateTrendDirection(daily);

  return {
    daily: daily.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    weekly: weekly.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    monthly: monthly.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    overall,
  };
}

function calculateTrendDirection(dataPoints: TrendDataPoint[]): number {
  if (dataPoints.length < 2) return 0;

  const recent = dataPoints.slice(-3);
  const older = dataPoints.slice(0, -3);

  const recentAvg = recent.reduce((sum, dp) => sum + dp.accuracy, 0) / recent.length;
  const olderAvg = older.reduce((sum, dp) => sum + dp.accuracy, 0) / older.length;

  const change = recentAvg - olderAvg;

  if (change > 5) return 1; // Improving
  if (change < -5) return -1; // Declining
  return 0; // Stable
}

// ============================================================================
// TOPIC ANALYSIS
// ============================================================================

function calculateTopicAnalysis(results: QuizResultForAnalytics[]): TopicAnalysis[] {
  // Group answers by topic
  const topicMap = new Map<
    string,
    {
      questions: QuestionAnswerForAnalytics[];
      totalQuestions: number;
      correctAnswers: number;
      totalTime: number;
      lastQuizDate: string;
      difficulties: Set<string>;
    }
  >();

  results.forEach((result) => {
    result.answers.forEach((answer) => {
      const topic = answer.topic || 'General';
      if (!topicMap.has(topic)) {
        topicMap.set(topic, {
          questions: [],
          totalQuestions: 0,
          correctAnswers: 0,
          totalTime: 0,
          lastQuizDate: result.completedAt,
          difficulties: new Set(),
        });
      }

      const topicData = topicMap.get(topic)!;
      topicData.questions.push(answer);
      topicData.totalQuestions++;
      if (answer.isCorrect) {
        topicData.correctAnswers++;
      }
      if (answer.timeTaken) {
        topicData.totalTime += answer.timeTaken;
      }
      if (answer.difficulty) {
        topicData.difficulties.add(answer.difficulty);
      }

      // Update last quiz date if more recent
      if (new Date(result.completedAt) > new Date(topicData.lastQuizDate)) {
        topicData.lastQuizDate = result.completedAt;
      }
    });
  });

  // Convert to TopicAnalysis array
  const topicAnalysis: TopicAnalysis[] = [];

  topicMap.forEach((data, topic) => {
    const accuracy = (data.correctAnswers / data.totalQuestions) * 100;
    const avgTime = data.totalTime / data.totalQuestions;

    // Determine strength
    let strength: 'strong' | 'moderate' | 'weak';
    if (accuracy >= 80) {
      strength = 'strong';
    } else if (accuracy >= 60) {
      strength = 'moderate';
    } else {
      strength = 'weak';
    }

    // Determine difficulty (most common difficulty level)
    const difficultyArray = Array.from(data.difficulties);
    const difficulty = difficultyArray[0] || 'medium';

    // Determine trend (simplified - would need historical data for accurate trend)
    const trend: 'improving' | 'stable' | 'declining' = 'stable';

    // Analyze sub-topics if available
    const subTopics = analyzeSubTopics(data.questions);

    topicAnalysis.push({
      topic,
      totalQuestions: data.totalQuestions,
      correctAnswers: data.correctAnswers,
      accuracy: Math.round(accuracy * 10) / 10,
      averageTime: Math.round(avgTime * 10) / 10,
      difficulty,
      strength,
      trend,
      lastQuizDate: data.lastQuizDate,
      subTopics,
    });
  });

  // Sort by accuracy (descending)
  return topicAnalysis.sort((a, b) => b.accuracy - a.accuracy);
}

function analyzeSubTopics(questions: QuestionAnswerForAnalytics[]) {
  // This is a simplified implementation
  // In a real system, you'd parse questions to identify sub-topics
  return [];
}

// ============================================================================
// PERFORMANCE CHARTS
// ============================================================================

function generatePerformanceCharts(results: QuizResultForAnalytics[]): PerformanceCharts {
  return {
    accuracyOverTime: generateAccuracyOverTimeChart(results),
    topicDistribution: generateTopicDistributionChart(results),
    difficultyBreakdown: generateDifficultyBreakdownChart(results),
    timeVsAccuracy: generateTimeVsAccuracyChart(results),
  };
}

function generateAccuracyOverTimeChart(results: QuizResultForAnalytics[]): ChartData {
  const sortedResults = [...results].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  const labels = sortedResults.map((r) => new Date(r.completedAt).toLocaleDateString());
  const data = sortedResults.map((r) => r.percentage);

  return {
    type: 'line',
    labels,
    datasets: [
      {
        label: 'Accuracy %',
        data,
        borderColor: CHART_COLORS.primary,
        backgroundColor: `${CHART_COLORS.primary}20`,
        borderWidth: 2,
        fill: true,
      },
    ],
  };
}

function generateTopicDistributionChart(results: QuizResultForAnalytics[]): ChartData {
  const topicCounts = new Map<string, number>();

  results.forEach((result) => {
    result.answers.forEach((answer) => {
      const topic = answer.topic || 'General';
      topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    });
  });

  const labels = Array.from(topicCounts.keys());
  const data = Array.from(topicCounts.values());

  return {
    type: 'bar',
    labels,
    datasets: [
      {
        label: 'Questions',
        data,
        backgroundColor: CHART_COLORS.background,
      },
    ],
  };
}

function generateDifficultyBreakdownChart(results: QuizResultForAnalytics[]): ChartData {
  const difficultyStats = {
    easy: { correct: 0, total: 0 },
    medium: { correct: 0, total: 0 },
    hard: { correct: 0, total: 0 },
  };

  results.forEach((result) => {
    result.answers.forEach((answer) => {
      const difficulty = answer.difficulty || 'medium';
      difficultyStats[difficulty].total++;
      if (answer.isCorrect) {
        difficultyStats[difficulty].correct++;
      }
    });
  });

  const labels = ['Easy', 'Medium', 'Hard'];
  const easyAccuracy =
    difficultyStats.easy.total > 0
      ? (difficultyStats.easy.correct / difficultyStats.easy.total) * 100
      : 0;
  const mediumAccuracy =
    difficultyStats.medium.total > 0
      ? (difficultyStats.medium.correct / difficultyStats.medium.total) * 100
      : 0;
  const hardAccuracy =
    difficultyStats.hard.total > 0
      ? (difficultyStats.hard.correct / difficultyStats.hard.total) * 100
      : 0;

  return {
    type: 'bar',
    labels,
    datasets: [
      {
        label: 'Accuracy %',
        data: [easyAccuracy, mediumAccuracy, hardAccuracy],
        backgroundColor: [
          `${CHART_COLORS.secondary}80`,
          `${CHART_COLORS.warning}80`,
          `${CHART_COLORS.danger}80`,
        ],
      },
    ],
  };
}

function generateTimeVsAccuracyChart(results: QuizResultForAnalytics[]): ChartData {
  const dataPoints: { time: number; accuracy: number }[] = [];

  results.forEach((result) => {
    const avgTimePerQuestion =
      (result.timeTaken /
        (result.correctAnswers + result.incorrectAnswers + result.skippedAnswers)) *
      10; // Convert to deciseconds

    dataPoints.push({
      time: Math.round(avgTimePerQuestion),
      accuracy: result.percentage,
    });
  });

  // Sort by time
  dataPoints.sort((a, b) => a.time - b.time);

  const labels = dataPoints.map((dp) => `${dp.time}s`);
  const data = dataPoints.map((dp) => dp.accuracy);

  return {
    type: 'scatter',
    labels,
    datasets: [
      {
        label: 'Accuracy vs Time',
        data,
        borderColor: CHART_COLORS.primary,
        backgroundColor: `${CHART_COLORS.primary}80`,
        borderWidth: 2,
        fill: false,
      },
    ],
  };
}

// ============================================================================
// STUDY RECOMMENDATIONS
// ============================================================================

function generateStudyRecommendations(
  results: QuizResultForAnalytics[],
  topicAnalysis?: TopicAnalysis[]
): StudyRecommendation[] {
  const recommendations: StudyRecommendation[] = [];

  // If topic analysis is not provided, calculate it
  if (!topicAnalysis) {
    topicAnalysis = calculateTopicAnalysis(results);
  }

  // Generate recommendations for weak topics
  const weakTopics = topicAnalysis.filter((t) => t.strength === 'weak');

  weakTopics.forEach((topic, index) => {
    recommendations.push({
      id: `rec-improvement-${index}`,
      type: 'improvement',
      priority: topic.accuracy < 50 ? 'high' : 'medium',
      topic: topic.topic,
      title: `Strengthen ${topic.topic} skills`,
      description: `Focus on ${topic.topic} fundamentals to improve your accuracy from ${Math.round(topic.accuracy)}% to target levels.`,
      estimatedStudyTime: Math.max(15, (100 - topic.accuracy) / 2),
      currentAccuracy: Math.round(topic.accuracy),
      targetAccuracy: Math.min(100, Math.round(topic.accuracy + 20)),
      actionItems: [
        `Review ${topic.topic} concepts`,
        `Practice ${topic.topic} problems daily`,
        `Focus on ${topic.difficulty} difficulty questions`,
      ],
    });
  });

  // Generate recommendations for maintaining strong topics
  const strongTopics = topicAnalysis.filter((t) => t.strength === 'strong');

  strongTopics.slice(0, 2).forEach((topic, index) => {
    recommendations.push({
      id: `rec-maintenance-${index}`,
      type: 'maintenance',
      priority: 'low',
      topic: topic.topic,
      title: `Maintain ${topic.topic} proficiency`,
      description: `Great job on ${topic.topic}! Keep practicing to maintain your ${Math.round(topic.accuracy)}% accuracy.`,
      estimatedStudyTime: 10,
      currentAccuracy: Math.round(topic.accuracy),
      targetAccuracy: Math.round(topic.accuracy),
      actionItems: [
        `Continue regular ${topic.topic} practice`,
        `Try harder ${topic.topic} problems`,
        `Help others with ${topic.topic}`,
      ],
    });
  });

  // Generate challenge recommendations
  if (strongTopics.length > 0) {
    const strongestTopic = strongTopics[0];
    recommendations.push({
      id: 'rec-challenge-1',
      type: 'challenge',
      priority: 'medium',
      topic: strongestTopic.topic,
      title: `Push your ${strongestTopic.topic} limits`,
      description: `You're excelling in ${strongestTopic.topic}! Try advanced problems to further enhance your skills.`,
      estimatedStudyTime: 20,
      currentAccuracy: Math.round(strongestTopic.accuracy),
      targetAccuracy: Math.round(strongestTopic.accuracy),
      actionItems: [
        `Attempt advanced ${strongestTopic.topic} problems`,
        `Compete in ${strongestTopic.topic} challenges`,
        `Teach ${strongestTopic.topic} to others`,
      ],
    });
  }

  return recommendations.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });
}

// ============================================================================
// HISTORICAL COMPARISON
// ============================================================================

function calculateHistoricalComparison(
  allResults: QuizResultForAnalytics[],
  currentTimeRange: TimeRange
): HistoricalComparison | undefined {
  if (allResults.length < 2) return undefined;

  // Determine previous period based on current time range
  const currentEndDate = new Date(currentTimeRange.end);
  const currentStartDate = new Date(currentTimeRange.start);
  const periodDuration = currentEndDate.getTime() - currentStartDate.getTime();

  const previousStartDate = new Date(currentStartDate.getTime() - periodDuration);
  const previousEndDate = currentStartDate;

  const previousPeriod: TimeRange = {
    start: previousStartDate.toISOString(),
    end: previousEndDate.toISOString(),
    type: currentTimeRange.type,
  };

  const currentResults = filterResultsByTimeRange(allResults, currentTimeRange);
  const previousResults = filterResultsByTimeRange(allResults, previousPeriod);

  const currentAccuracy =
    currentResults.length > 0
      ? currentResults.reduce((sum, r) => sum + r.percentage, 0) / currentResults.length
      : 0;
  const previousAccuracy =
    previousResults.length > 0
      ? previousResults.reduce((sum, r) => sum + r.percentage, 0) / previousResults.length
      : 0;

  const currentAvgScore =
    currentResults.length > 0
      ? currentResults.reduce((sum, r) => sum + r.score, 0) / currentResults.length
      : 0;
  const previousAvgScore =
    previousResults.length > 0
      ? previousResults.reduce((sum, r) => sum + r.score, 0) / previousResults.length
      : 0;

  return {
    previousPeriod: {
      accuracy: Math.round(previousAccuracy * 10) / 10,
      totalQuizzes: previousResults.length,
      avgScore: Math.round(previousAvgScore * 10) / 10,
    },
    currentPeriod: {
      accuracy: Math.round(currentAccuracy * 10) / 10,
      totalQuizzes: currentResults.length,
      avgScore: Math.round(currentAvgScore * 10) / 10,
    },
    change: {
      accuracy: Math.round((currentAccuracy - previousAccuracy) * 10) / 10,
      totalQuizzes: currentResults.length - previousResults.length,
      avgScore: Math.round((currentAvgScore - previousAvgScore) * 10) / 10,
    },
    period: currentTimeRange.type === 'week' ? 'week' : currentTimeRange.type === 'month' ? 'month' : 'quarter',
  };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function filterResultsByTimeRange(
  results: QuizResultForAnalytics[],
  timeRange: TimeRange
): QuizResultForAnalytics[] {
  const startDate = new Date(timeRange.start);
  const endDate = new Date(timeRange.end);

  return results.filter((result) => {
    const resultDate = new Date(result.completedAt);
    return resultDate >= startDate && resultDate <= endDate;
  });
}

function groupResultsByDate(
  results: QuizResultForAnalytics[]
): Record<string, QuizResultForAnalytics[]> {
  const grouped: Record<string, QuizResultForAnalytics[]> = {};

  results.forEach((result) => {
    const date = new Date(result.completedAt).toISOString().split('T')[0];
    if (!grouped[date]) {
      grouped[date] = [];
    }
    grouped[date].push(result);
  });

  return grouped;
}

function groupResultsByWeek(
  results: QuizResultForAnalytics[]
): Record<string, QuizResultForAnalytics[]> {
  const grouped: Record<string, QuizResultForAnalytics[]> = {};

  results.forEach((result) => {
    const date = new Date(result.completedAt);
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    const weekKey = `${weekStart.getFullYear()}-W${getWeekNumber(date)}`;
    if (!grouped[weekKey]) {
      grouped[weekKey] = [];
    }
    grouped[weekKey].push(result);
  });

  return grouped;
}

function groupResultsByMonth(
  results: QuizResultForAnalytics[]
): Record<string, QuizResultForAnalytics[]> {
  const grouped: Record<string, QuizResultForAnalytics[]> = {};

  results.forEach((result) => {
    const date = new Date(result.completedAt);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!grouped[monthKey]) {
      grouped[monthKey] = [];
    }
    grouped[monthKey].push(result);
  });

  return grouped;
}

function getWeekNumber(date: Date): number {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}

// ============================================================================
// PERFORMANCE INSIGHTS GENERATOR
// ============================================================================

/**
 * Generate performance insights from analytics data
 */
export function generatePerformanceInsights(
  analytics: QuizPerformanceAnalytics
): PerformanceInsight[] {
  const insights: PerformanceInsight[] = [];

  // Generate strength insights
  const strongTopics = analytics.topicAnalysis.filter((t) => t.strength === 'strong');
  strongTopics.forEach((topic) => {
    insights.push({
      type: 'strength',
      category: topic.topic,
      title: `Strong in ${topic.topic}`,
      description: `You're performing great in ${topic.topic} with ${Math.round(topic.accuracy)}% accuracy!`,
      value: Math.round(topic.accuracy),
      trend: topic.trend === 'improving' ? 'up' : topic.trend === 'declining' ? 'down' : 'stable',
      actionable: false,
    });
  });

  // Generate weakness insights
  const weakTopics = analytics.topicAnalysis.filter((t) => t.strength === 'weak');
  weakTopics.forEach((topic) => {
    insights.push({
      type: 'weakness',
      category: topic.topic,
      title: `Improve ${topic.topic}`,
      description: `${topic.topic} needs attention. Current accuracy: ${Math.round(topic.accuracy)}%`,
      value: Math.round(topic.accuracy),
      trend: topic.trend === 'improving' ? 'up' : topic.trend === 'declining' ? 'down' : 'stable',
      priority: topic.accuracy < 50 ? 'high' : 'medium',
      actionable: true,
    });
  });

  // Generate trend insights
  if (analytics.accuracyTrends.overall === 1) {
    insights.push({
      type: 'trend',
      category: 'Overall',
      title: 'Improving trend',
      description: 'Your accuracy has been improving over time!',
      trend: 'up',
      actionable: false,
    });
  } else if (analytics.accuracyTrends.overall === -1) {
    insights.push({
      type: 'trend',
      category: 'Overall',
      title: 'Declining trend',
      description: 'Your accuracy has been declining. Let\'s work on improvement!',
      trend: 'down',
      priority: 'high',
      actionable: true,
    });
  }

  // Generate achievement insights
  if (analytics.summary.overallAccuracy >= 90) {
    insights.push({
      type: 'achievement',
      category: 'Performance',
      title: 'Excellent performance!',
      description: `You've achieved ${Math.round(analytics.summary.overallAccuracy)}% overall accuracy!`,
      value: Math.round(analytics.summary.overallAccuracy),
      actionable: false,
    });
  }

  // Add recommendations as insights
  analytics.recommendations.slice(0, 3).forEach((rec) => {
    insights.push({
      type: 'recommendation',
      category: rec.topic,
      title: rec.title,
      description: rec.description,
      priority: rec.priority,
      actionable: true,
    });
  });

  return insights;
}

/**
 * Generate insight summary
 */
export function generateInsightSummary(insights: PerformanceInsight[]): InsightSummary {
  const summary: InsightSummary = {
    totalInsights: insights.length,
    strengths: insights.filter((i) => i.type === 'strength').length,
    weaknesses: insights.filter((i) => i.type === 'weakness').length,
    trends: insights.filter((i) => i.type === 'trend').length,
    achievements: insights.filter((i) => i.type === 'achievement').length,
    recommendations: insights.filter((i) => i.type === 'recommendation').length,
    priority: 'medium',
  };

  // Determine overall priority
  const highPriorityCount = insights.filter((i) => i.priority === 'high').length;
  if (highPriorityCount > 0) {
    summary.priority = 'high';
  } else if (insights.filter((i) => i.priority === 'medium').length > insights.length / 2) {
    summary.priority = 'medium';
  } else {
    summary.priority = 'low';
  }

  return summary;
}
