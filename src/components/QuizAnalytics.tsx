/**
 * Quiz Analytics Component
 *
 * Comprehensive quiz performance analytics display including:
 * - Performance summary cards
 * - Accuracy trends chart
 * - Topic strengths/weaknesses analysis
 * - Performance comparison charts
 * - Study recommendations
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Svg, Line, Circle, Path, G, Rect, Text as SvgText } from 'react-native-svg';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import {
  QuizPerformanceAnalytics,
  PerformanceInsight,
  InsightSummary,
  TimeRange,
} from '@/types/analytics.types';
import { generateQuizAnalytics, generatePerformanceInsights, generateInsightSummary } from '@/utils/analyticsCalculator';
import { QuizResult } from '@/constants/quizData';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface QuizAnalyticsProps {
  quizResults?: QuizResult[];
  userId?: string;
  timeRange?: TimeRange;
  onRefresh?: () => void;
  showInsights?: boolean;
  style?: any;
}

interface ChartProps {
  data: number[];
  labels: string[];
  color?: string;
  height?: number;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const QuizAnalytics: React.FC<QuizAnalyticsProps> = ({
  quizResults = [],
  userId = 'current-user',
  timeRange,
  onRefresh,
  showInsights = true,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const [analytics, setAnalytics] = useState<QuizPerformanceAnalytics | null>(null);
  const [insights, setInsights] = useState<PerformanceInsight[]>([]);
  const [insightSummary, setInsightSummary] = useState<InsightSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'overview' | 'topics' | 'trends' | 'recommendations'>('overview');

  // Default time range (last 30 days)
  const defaultTimeRange: TimeRange = useMemo(() => {
    if (timeRange) return timeRange;

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 30);

    return {
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      type: 'month',
    };
  }, [timeRange]);

  // Load analytics data
  useEffect(() => {
    loadAnalytics();
  }, [quizResults, defaultTimeRange]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      // Convert QuizResult to QuizResultForAnalytics format
      const analyticsResults = convertToAnalyticsFormat(quizResults);

      // Generate analytics
      const analyticsData = generateQuizAnalytics(userId, analyticsResults, defaultTimeRange);
      setAnalytics(analyticsData);

      // Generate insights
      if (showInsights) {
        const generatedInsights = generatePerformanceInsights(analyticsData);
        setInsights(generatedInsights);

        const summary = generateInsightSummary(generatedInsights);
        setInsightSummary(summary);
      }
    } catch (error) {
      console.error('Failed to load analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAnalytics();
    setRefreshing(false);
    if (onRefresh) {
      onRefresh();
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Analyzing performance...</Text>
        </View>
      </View>
    );
  }

  if (!analytics) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.emptyContainer}>
          <Ionicons name="analytics-outline" size={64} color={Colors.text.tertiary} />
          <Text style={styles.emptyTitle}>No Performance Data</Text>
          <Text style={styles.emptyText}>
            Complete quizzes to see your performance analytics
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Performance Analytics</Text>
        <Text style={styles.headerSubtitle}>
          {analytics.timeRange.type === 'week'
            ? 'This Week'
            : analytics.timeRange.type === 'month'
            ? 'This Month'
            : 'All Time'}
        </Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TabButton
          title="Overview"
          active={selectedTab === 'overview'}
          onPress={() => setSelectedTab('overview')}
        />
        <TabButton
          title="Topics"
          active={selectedTab === 'topics'}
          onPress={() => setSelectedTab('topics')}
        />
        <TabButton
          title="Trends"
          active={selectedTab === 'trends'}
          onPress={() => setSelectedTab('trends')}
        />
        <TabButton
          title="Tips"
          active={selectedTab === 'recommendations'}
          onPress={() => setSelectedTab('recommendations')}
        />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {selectedTab === 'overview' && <OverviewTab analytics={analytics} />}
        {selectedTab === 'topics' && <TopicsTab analytics={analytics} />}
        {selectedTab === 'trends' && <TrendsTab analytics={analytics} />}
        {selectedTab === 'recommendations' && <RecommendationsTab analytics={analytics} />}
      </ScrollView>
    </View>
  );
};

// ============================================================================
// TAB COMPONENTS
// ============================================================================

const OverviewTab: React.FC<{ analytics: QuizPerformanceAnalytics }> = ({ analytics }) => {
  return (
    <View style={styles.tabContent}>
      {/* Summary Cards */}
      <View style={styles.summaryCards}>
        <SummaryCard
          title="Quizzes"
          value={analytics.summary.totalQuizzesTaken}
          icon="clipboard"
          color={Colors.primary}
        />
        <SummaryCard
          title="Questions"
          value={analytics.summary.totalQuestionsAnswered}
          icon="help-circle"
          color={Colors.secondary}
        />
        <SummaryCard
          title="Accuracy"
          value={`${Math.round(analytics.summary.overallAccuracy)}%`}
          icon="checkmark-circle"
          color={Colors.warning}
        />
        <SummaryCard
          title="Points"
          value={analytics.summary.totalPointsEarned}
          icon="star"
          color="#8B5CF6"
        />
      </View>

      {/* Historical Comparison */}
      {analytics.historicalComparison && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Performance Comparison</Text>
          <ComparisonCard comparison={analytics.historicalComparison} />
        </View>
      )}

      {/* Quick Insights */}
      {analytics.summary.improvementRate !== 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Improvement Rate</Text>
          <View style={styles.improvementContainer}>
            <Ionicons
              name={analytics.summary.improvementRate > 0 ? 'trending-up' : 'trending-down'}
              size={24}
              color={analytics.summary.improvementRate > 0 ? Colors.secondary : Colors.danger}
            />
            <Text
              style={[
                styles.improvementText,
                analytics.summary.improvementRate > 0
                  ? styles.improvementPositive
                  : styles.improvementNegative,
              ]}
            >
              {analytics.summary.improvementRate > 0 ? '+' : ''}
              {Math.round(analytics.summary.improvementRate)}%
            </Text>
          </View>
        </View>
      )}

      {/* Performance Level */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Performance Level</Text>
        <View style={styles.levelContainer}>
          <Text style={styles.levelText}>Level {analytics.summary.currentLevel}</Text>
          <View style={styles.levelProgress}>
            <View
              style={[
                styles.levelProgressBar,
                {
                  width: `${(analytics.summary.totalPointsEarned % 500) / 5}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.levelPoints}>
            {analytics.summary.totalPointsEarned % 500}/500 XP to next level
          </Text>
        </View>
      </View>
    </View>
  );
};

const TopicsTab: React.FC<{ analytics: QuizPerformanceAnalytics }> = ({ analytics }) => {
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Topic Analysis</Text>

      {analytics.topicAnalysis.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="book-outline" size={48} color={Colors.text.tertiary} />
          <Text style={styles.emptyStateText}>No topic data available</Text>
        </View>
      ) : (
        analytics.topicAnalysis.map((topic) => (
          <TopicCard key={topic.topic} topic={topic} />
        ))
      )}
    </View>
  );
};

const TrendsTab: React.FC<{ analytics: QuizPerformanceAnalytics }> = ({ analytics }) => {
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Accuracy Trends</Text>

      {/* Accuracy Over Time Chart */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Accuracy Over Time</Text>
        <LineChart
          data={analytics.performanceCharts.accuracyOverTime.datasets[0].data}
          labels={analytics.performanceCharts.accuracyOverTime.labels}
          color={Colors.primary}
          height={150}
        />
      </View>

      {/* Topic Distribution */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Topic Distribution</Text>
        <BarChart
          data={analytics.performanceCharts.topicDistribution.datasets[0].data}
          labels={analytics.performanceCharts.topicDistribution.labels}
          color={Colors.secondary}
          height={150}
        />
      </View>

      {/* Difficulty Breakdown */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Accuracy by Difficulty</Text>
        <BarChart
          data={analytics.performanceCharts.difficultyBreakdown.datasets[0].data}
          labels={['Easy', 'Medium', 'Hard']}
          color={Colors.warning}
          height={120}
        />
      </View>

      {/* Trend Direction */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Overall Trend</Text>
        <View style={styles.trendContainer}>
          <Ionicons
            name={
              analytics.accuracyTrends.overall === 1
                ? 'trending-up'
                : analytics.accuracyTrends.overall === -1
                ? 'trending-down'
                : 'remove'
            }
            size={32}
            color={
              analytics.accuracyTrends.overall === 1
                ? Colors.secondary
                : analytics.accuracyTrends.overall === -1
                ? Colors.danger
                : Colors.text.secondary
            }
          />
          <Text style={styles.trendText}>
            {analytics.accuracyTrends.overall === 1
              ? 'Improving'
              : analytics.accuracyTrends.overall === -1
              ? 'Declining'
              : 'Stable'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const RecommendationsTab: React.FC<{ analytics: QuizPerformanceAnalytics }> = ({
  analytics,
}) => {
  return (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Personalized Recommendations</Text>

      {analytics.recommendations.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="bulb-outline" size={48} color={Colors.text.tertiary} />
          <Text style={styles.emptyStateText}>No recommendations available</Text>
        </View>
      ) : (
        analytics.recommendations.map((rec) => (
          <RecommendationCard key={rec.id} recommendation={rec} />
        ))
      )}
    </View>
  );
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const TabButton: React.FC<{ title: string; active: boolean; onPress: () => void }> = ({
  title,
  active,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={[styles.tabButton, active && styles.tabButtonActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>{title}</Text>
    </TouchableOpacity>
  );
};

const SummaryCard: React.FC<{
  title: string;
  value: number | string;
  icon: string;
  color: string;
}> = ({ title, value, icon, color }) => {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryTitle}>{title}</Text>
    </View>
  );
};

const TopicCard: React.FC<{ topic: any }> = ({ topic }) => {
  const strengthColor =
    topic.strength === 'strong'
      ? Colors.secondary
      : topic.strength === 'moderate'
      ? Colors.warning
      : Colors.danger;

  return (
    <View style={styles.topicCard}>
      <View style={styles.topicHeader}>
        <Text style={styles.topicName}>{topic.topic}</Text>
        <View style={[styles.strengthBadge, { backgroundColor: `${strengthColor}20` }]}>
          <Text style={[styles.strengthText, { color: strengthColor }]}>
            {topic.strength.charAt(0).toUpperCase() + topic.strength.slice(1)}
          </Text>
        </View>
      </View>

      <View style={styles.topicStats}>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{Math.round(topic.accuracy)}%</Text>
          <Text style={styles.topicStatLabel}>Accuracy</Text>
        </View>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{topic.totalQuestions}</Text>
          <Text style={styles.topicStatLabel}>Questions</Text>
        </View>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{Math.round(topic.averageTime)}s</Text>
          <Text style={styles.topicStatLabel}>Avg Time</Text>
        </View>
      </View>

      {topic.trend !== 'stable' && (
        <View style={styles.topicTrend}>
          <Ionicons
            name={topic.trend === 'improving' ? 'trending-up' : 'trending-down'}
            size={16}
            color={topic.trend === 'improving' ? Colors.secondary : Colors.danger}
          />
          <Text style={styles.topicTrendText}>
            {topic.trend.charAt(0).toUpperCase() + topic.trend.slice(1)}
          </Text>
        </View>
      )}
    </View>
  );
};

const RecommendationCard: React.FC<{ recommendation: any }> = ({ recommendation }) => {
  const priorityColor =
    recommendation.priority === 'high'
      ? Colors.danger
      : recommendation.priority === 'medium'
      ? Colors.warning
      : Colors.secondary;

  const typeIcon =
    recommendation.type === 'improvement'
      ? 'trending-up'
      : recommendation.type === 'maintenance'
      ? 'checkmark-circle'
      : recommendation.type === 'challenge'
      ? 'flash'
      : 'book';

  return (
    <View style={styles.recommendationCard}>
      <View style={styles.recommendationHeader}>
        <View style={[styles.recommendationIcon, { backgroundColor: `${priorityColor}20` }]}>
          <Ionicons name={typeIcon as any} size={20} color={priorityColor} />
        </View>
        <View style={styles.recommendationHeaderContent}>
          <Text style={styles.recommendationTitle}>{recommendation.title}</Text>
          <View style={[styles.priorityBadge, { backgroundColor: `${priorityColor}20` }]}>
            <Text style={[styles.priorityText, { color: priorityColor }]}>
              {recommendation.priority.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.recommendationDescription}>{recommendation.description}</Text>

      <View style={styles.recommendationStats}>
        <View style={styles.recommendationStat}>
          <Text style={styles.recommendationStatValue}>
            {Math.round(recommendation.currentAccuracy)}%
          </Text>
          <Text style={styles.recommendationStatLabel}>Current</Text>
        </View>
        {recommendation.targetAccuracy && (
          <View style={styles.recommendationStat}>
            <Text style={styles.recommendationStatValue}>
              {recommendation.targetAccuracy}%
            </Text>
            <Text style={styles.recommendationStatLabel}>Target</Text>
          </View>
        )}
        <View style={styles.recommendationStat}>
          <Text style={styles.recommendationStatValue}>
            {recommendation.estimatedStudyTime}m
          </Text>
          <Text style={styles.recommendationStatLabel}>Study Time</Text>
        </View>
      </View>

      <View style={styles.actionItemsContainer}>
        <Text style={styles.actionItemsTitle}>Action Items:</Text>
        {recommendation.actionItems.map((item: string, index: number) => (
          <View key={index} style={styles.actionItem}>
            <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
            <Text style={styles.actionItemText}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const ComparisonCard: React.FC<{ comparison: any }> = ({ comparison }) => {
  const formatValue = (value: number, isPositive: boolean) => {
    const sign = isPositive ? '+' : '';
    return `${sign}${Math.round(value * 10) / 10}%`;
  };

  return (
    <View style={styles.comparisonContainer}>
      <View style={styles.comparisonItem}>
        <Text style={styles.comparisonLabel}>Previous Period</Text>
        <Text style={styles.comparisonValue}>
          {Math.round(comparison.previousPeriod.accuracy)}%
        </Text>
      </View>

      <Ionicons name="arrow-forward" size={20} color={Colors.text.secondary} />

      <View style={styles.comparisonItem}>
        <Text style={styles.comparisonLabel}>Current Period</Text>
        <Text style={styles.comparisonValue}>
          {Math.round(comparison.currentPeriod.accuracy)}%
        </Text>
      </View>

      <View
        style={[
          styles.comparisonChange,
          comparison.change.accuracy >= 0
            ? styles.comparisonChangePositive
            : styles.comparisonChangeNegative,
        ]}
      >
        <Text
          style={[
            styles.comparisonChangeText,
            comparison.change.accuracy >= 0
              ? styles.comparisonChangeTextPositive
              : styles.comparisonChangeTextNegative,
          ]}
        >
          {formatValue(comparison.change.accuracy, comparison.change.accuracy >= 0)}
        </Text>
      </View>
    </View>
  );
};

// ============================================================================
// CHART COMPONENTS
// ============================================================================

const LineChart: React.FC<ChartProps> = ({ data, labels, color = Colors.primary, height = 150 }) => {
  if (data.length === 0) return null;

  const maxVal = Math.max(...data);
  const minVal = Math.min(...data);
  const range = maxVal - minVal || 1;

  const width = SCREEN_WIDTH - Spacing.md * 2 - Spacing.lg * 2;
  const padding = 20;

  const points = data.map((val, index) => {
    const x = (index / (data.length - 1)) * (width - padding * 2) + padding;
    const y = height - ((val - minVal) / range) * (height - padding * 2) - padding;
    return `${x},${y}`;
  });

  return (
    <View style={[styles.chartContainer, { height }]}>
      <Svg width={width} height={height}>
        <G>
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = height - padding - ratio * (height - padding * 2);
            return (
              <Line
                key={ratio}
                x1={padding}
                y1={y}
                x2={width - padding}
                y2={y}
                stroke={`${Colors.text.secondary}20`}
                strokeWidth="1"
              />
            );
          })}

          {/* Line */}
          <Path
            d={`M ${points.join(' L ')}`}
            stroke={color}
            strokeWidth="2"
            fill="none"
          />

          {/* Data points */}
          {data.map((val, index) => {
            const x = (index / (data.length - 1)) * (width - padding * 2) + padding;
            const y = height - ((val - minVal) / range) * (height - padding * 2) - padding;

            return (
              <Circle
                key={index}
                cx={x}
                cy={y}
                r="4"
                fill={color}
              />
            );
          })}
        </G>
      </Svg>
    </View>
  );
};

const BarChart: React.FC<ChartProps> = ({ data, labels, color = Colors.primary, height = 150 }) => {
  if (data.length === 0) return null;

  const maxVal = Math.max(...data);
  const width = SCREEN_WIDTH - Spacing.md * 2 - Spacing.lg * 2;
  const padding = 20;
  const barWidth = (width - padding * 2) / data.length - 8;

  return (
    <View style={[styles.chartContainer, { height }]}>
      <Svg width={width} height={height}>
        <G>
          {data.map((val, index) => {
            const barHeight = (val / maxVal) * (height - padding * 2);
            const x = padding + index * ((width - padding * 2) / data.length) + 4;
            const y = height - padding - barHeight;

            return (
              <G key={index}>
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  fill={color}
                  rx="4"
                />
                <SvgText
                  x={x + barWidth / 2}
                  y={height - 5}
                  fontSize="10"
                  fill={Colors.text.secondary}
                  textAnchor="middle"
                >
                  {labels[index]?.split(' ')[0]}
                </SvgText>
              </G>
            );
          })}
        </G>
      </Svg>
    </View>
  );
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function convertToAnalyticsFormat(quizResults: QuizResult[]): any[] {
  // Convert QuizResult to QuizResultForAnalytics format
  return quizResults.map((result) => ({
    quizId: result.quizId,
    score: result.score,
    percentage: result.percentage,
    correctAnswers: result.correctAnswers,
    incorrectAnswers: result.incorrectAnswers,
    skippedAnswers: result.skippedAnswers,
    timeTaken: result.timeTaken,
    completedAt: result.completedAt,
    totalPoints: result.totalPoints,
    answers: result.answers.map((answer) => ({
      questionId: answer.questionId,
      question: answer.question,
      selectedAnswer: answer.selectedAnswer,
      correctAnswer: answer.correctAnswer,
      isCorrect: answer.isCorrect,
      timeTaken: answer.timeTaken,
    })),
  }));
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
  },
  emptyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
  },
  headerTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    padding: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  tabButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  tabButtonActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  tabButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  tabButtonTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  tabContent: {
    gap: Spacing.lg,
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  summaryCards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  summaryCard: {
    width: (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.md) / 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  summaryValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  summaryTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  improvementContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  improvementText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
  },
  improvementPositive: {
    color: Colors.secondary,
  },
  improvementNegative: {
    color: Colors.danger,
  },
  levelContainer: {
    alignItems: 'center',
  },
  levelText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  levelProgress: {
    width: '100%',
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  levelProgressBar: {
    height: '100%',
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.pill,
  },
  levelPoints: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  emptyState: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyStateText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  topicCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  topicName: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    flex: 1,
  },
  strengthBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  strengthText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
  },
  topicStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.sm,
  },
  topicStat: {
    alignItems: 'center',
  },
  topicStatValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  topicStatLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  topicTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  topicTrendText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  recommendationCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  recommendationIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendationHeaderContent: {
    flex: 1,
  },
  recommendationTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  priorityBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  priorityText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    fontWeight: '600',
  },
  recommendationDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  recommendationStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
  },
  recommendationStat: {
    alignItems: 'center',
  },
  recommendationStatValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  recommendationStatLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
  },
  actionItemsContainer: {
    marginTop: Spacing.md,
  },
  actionItemsTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  actionItemText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    flex: 1,
  },
  comparisonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  comparisonItem: {
    flex: 1,
    alignItems: 'center',
  },
  comparisonLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  comparisonValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
  },
  comparisonChange: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  comparisonChangePositive: {
    backgroundColor: `${Colors.secondary}20`,
  },
  comparisonChangeNegative: {
    backgroundColor: `${Colors.danger}20`,
  },
  comparisonChangeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
  },
  comparisonChangeTextPositive: {
    color: Colors.secondary,
  },
  comparisonChangeTextNegative: {
    color: Colors.danger,
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  trendText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
  },
  chartContainer: {
    margin: Spacing.md,
  },
});
