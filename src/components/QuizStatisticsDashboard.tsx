/**
 * Quiz Statistics Dashboard Component
 *
 * Comprehensive quiz statistics dashboard showing:
 * - Overall quiz performance metrics
 * - Accuracy trends over time
 * - Time spent per quiz type
 * - Topic mastery breakdown
 * - Personal best scores and achievements
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Svg, Line, Circle, Path, Rect, G, Text as SvgText } from 'react-native-svg';
import {
  Colors,
  Spacing,
  BorderRadius,
} from '@/styles/theme';
import {
  QuizStatisticsDashboard as StatisticsData,
  OverallPerformanceMetrics,
  AccuracyTrendData,
  TimeAnalysisData,
  TopicMasteryData,
  PersonalBestRecords,
  Achievement,
} from '@/types/quizStatistics';
import { quizApi } from '@/lib/api/client';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface QuizStatisticsDashboardProps {
  userId?: string;
  initialData?: StatisticsData;
  onTimeRangeChange?: (timeRange: string) => void;
  onTopicFilter?: (topics: string[]) => void;
  onRefresh?: () => void;
  style?: any;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const QuizStatisticsDashboard: React.FC<QuizStatisticsDashboardProps> = ({
  userId = 'current-user',
  initialData,
  onTimeRangeChange,
  onTopicFilter,
  onRefresh,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const [statistics, setStatistics] = useState<StatisticsData | null>(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<'overview' | 'trends' | 'topics' | 'achievements'>('overview');
  const [selectedTimeRange, setSelectedTimeRange] = useState<'week' | 'month' | 'all'>('month');
  const [isRealTime, setIsRealTime] = useState(false);

  // Load statistics data
  const loadStatistics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch quiz results and progress data
      const [resultsResponse, progressResponse] = await Promise.all([
        quizApi.getResults(),
        quizApi.getProgress(),
      ]);

      if (resultsResponse?.success && progressResponse?.success) {
        const calculatedStatistics = calculateStatistics(
          resultsResponse.quizResults || [],
          progressResponse.progress,
          selectedTimeRange
        );
        setStatistics(calculatedStatistics);
        setIsRealTime(true);
      } else {
        throw new Error('Failed to fetch statistics data');
      }
    } catch (err) {
      console.error('Failed to load statistics:', err);
      setError(err instanceof Error ? err.message : 'Failed to load statistics');
      setIsRealTime(false);
    } finally {
      setLoading(false);
    }
  }, [selectedTimeRange]);

  // Load statistics data
  useEffect(() => {
    if (!initialData) {
      loadStatistics();
    }
  }, [userId, selectedTimeRange, initialData, loadStatistics]);

  // Set up real-time updates
  useEffect(() => {
    // Refresh data every 30 seconds for real-time feel
    const interval = setInterval(() => {
      if (!loading && !refreshing) {
        loadStatistics();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [selectedTimeRange, loading, refreshing, loadStatistics]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadStatistics();
    setRefreshing(false);
    if (onRefresh) {
      onRefresh();
    }
  };

  const handleTimeRangeChange = (range: 'week' | 'month' | 'all') => {
    setSelectedTimeRange(range);
    if (onTimeRangeChange) {
      onTimeRangeChange(range);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading statistics...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={Colors.danger} />
          <Text style={styles.errorTitle}>Failed to load statistics</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadStatistics}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!statistics) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.emptyContainer}>
          <Ionicons name="stats-chart-outline" size={64} color={Colors.text.tertiary} />
          <Text style={styles.emptyTitle}>No quiz data available</Text>
          <Text style={styles.emptyText}>
            Complete quizzes to see your performance statistics
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]} testID="statistics-dashboard">
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Quiz Statistics</Text>
          <Text style={styles.headerSubtitle}>
            {selectedTimeRange === 'week' ? 'This Week' : selectedTimeRange === 'month' ? 'This Month' : 'All Time'}
          </Text>
        </View>
        {isRealTime && !loading && (
          <View style={styles.realTimeIndicator}>
            <View style={[styles.realTimeDot, statistics && { backgroundColor: Colors.success }]} />
            <Text style={styles.realTimeText}>Live</Text>
          </View>
        )}
      </View>

      {/* Time Range Selector */}
      <View style={styles.timeRangeSelector}>
        <TimeRangeButton
          title="Week"
          active={selectedTimeRange === 'week'}
          onPress={() => handleTimeRangeChange('week')}
          testID="time-range-week"
        />
        <TimeRangeButton
          title="Month"
          active={selectedTimeRange === 'month'}
          onPress={() => handleTimeRangeChange('month')}
          testID="time-range-month"
        />
        <TimeRangeButton
          title="All"
          active={selectedTimeRange === 'all'}
          onPress={() => handleTimeRangeChange('all')}
          testID="time-range-all"
        />
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TabButton
          title="Overview"
          active={selectedTab === 'overview'}
          onPress={() => setSelectedTab('overview')}
          testID="overview-tab"
        />
        <TabButton
          title="Trends"
          active={selectedTab === 'trends'}
          onPress={() => setSelectedTab('trends')}
          testID="trends-tab"
        />
        <TabButton
          title="Topics"
          active={selectedTab === 'topics'}
          onPress={() => setSelectedTab('topics')}
          testID="topics-tab"
        />
        <TabButton
          title="Achievements"
          active={selectedTab === 'achievements'}
          onPress={() => setSelectedTab('achievements')}
          testID="achievements-tab"
        />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            testID="refresh-control"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {selectedTab === 'overview' && (
          <OverviewTab
            statistics={statistics}
            testID="overview-content"
          />
        )}
        {selectedTab === 'trends' && (
          <TrendsTab
            statistics={statistics}
            testID="trends-content"
          />
        )}
        {selectedTab === 'topics' && (
          <TopicsTab
            statistics={statistics}
            testID="topics-content"
          />
        )}
        {selectedTab === 'achievements' && (
          <AchievementsTab
            statistics={statistics}
            testID="achievements-content"
          />
        )}
      </ScrollView>
    </View>
  );
};

// ============================================================================
// TAB COMPONENTS
// ============================================================================

const OverviewTab: React.FC<{ statistics: StatisticsData; testID?: string }> = ({
  statistics,
  testID,
}) => {
  return (
    <View style={styles.tabContent} testID={testID}>
      {/* Overall Performance Section */}
      <View style={styles.section} testID="overall-performance-section">
        <Text style={styles.sectionTitle}>Overall Performance</Text>
        <PerformanceMetricsGrid performance={statistics.overallPerformance} />
      </View>

      {/* Personal Bests Section */}
      <View style={styles.section} testID="personal-bests-section">
        <Text style={styles.sectionTitle}>Personal Bests</Text>
        <PersonalBestsCards bests={statistics.personalBests} />
      </View>

      {/* Quick Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Insights</Text>
        <QuickInsightsCard statistics={statistics} />
      </View>
    </View>
  );
};

const TrendsTab: React.FC<{ statistics: StatisticsData; testID?: string }> = ({
  statistics,
  testID,
}) => {
  return (
    <View style={styles.tabContent} testID={testID}>
      {/* Accuracy Trends Section */}
      <View style={styles.section} testID="accuracy-trends-section">
        <Text style={styles.sectionTitle}>Accuracy Trends</Text>
        <AccuracyTrendsCard trends={statistics.accuracyTrends} testID="accuracy-trends-chart" />
      </View>

      {/* Time Analysis Section */}
      <View style={styles.section} testID="time-analysis-section">
        <Text style={styles.sectionTitle}>Time Analysis</Text>
        <TimeAnalysisCard timeAnalysis={statistics.timeAnalysis} testID="time-analysis-chart" />
      </View>

      {/* Performance Trends */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance Trends</Text>
        <PerformanceTrendsCard trends={statistics.accuracyTrends} />
      </View>
    </View>
  );
};

const TopicsTab: React.FC<{ statistics: StatisticsData; testID?: string }> = ({
  statistics,
  testID,
}) => {
  return (
    <View style={styles.tabContent} testID={testID}>
      {/* Topic Mastery Section */}
      <View style={styles.section} testID="topic-mastery-section">
        <Text style={styles.sectionTitle}>Topic Mastery</Text>
        <TopicMasteryList topics={statistics.topicMastery} />
      </View>

      {/* Topic Breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance by Topic</Text>
        <TopicBreakdownCard topics={statistics.topicMastery} />
      </View>
    </View>
  );
};

const AchievementsTab: React.FC<{ statistics: StatisticsData; testID?: string }> = ({
  statistics,
  testID,
}) => {
  return (
    <View style={styles.tabContent} testID={testID}>
      {/* Achievements Section */}
      <View style={styles.section} testID="achievements-section">
        <Text style={styles.sectionTitle}>Recent Achievements</Text>
        <AchievementsList achievements={statistics.recentAchievements} />
      </View>

      {/* Milestones */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Milestones</Text>
        <MilestonesCard statistics={statistics} />
      </View>
    </View>
  );
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const TimeRangeButton: React.FC<{
  title: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}> = ({ title, active, onPress, testID }) => {
  return (
    <TouchableOpacity
      style={[styles.timeRangeButton, active && styles.timeRangeButtonActive]}
      onPress={onPress}
      testID={testID}
      activeOpacity={0.7}
    >
      <Text style={[styles.timeRangeButtonText, active && styles.timeRangeButtonTextActive]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};

const TabButton: React.FC<{
  title: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}> = ({ title, active, onPress, testID }) => {
  return (
    <TouchableOpacity
      style={[styles.tabButton, active && styles.tabButtonActive]}
      onPress={onPress}
      testID={testID}
      activeOpacity={0.7}
    >
      <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>{title}</Text>
    </TouchableOpacity>
  );
};

const PerformanceMetricsGrid: React.FC<{ performance: OverallPerformanceMetrics }> = ({
  performance,
}) => {
  return (
    <View style={styles.metricsGrid}>
      <MetricCard
        title="Quizzes"
        value={performance.totalQuizzesTaken}
        icon="clipboard"
        color={Colors.primary}
      />
      <MetricCard
        title="Questions"
        value={performance.totalQuestionsAnswered}
        icon="help-circle"
        color={Colors.secondary}
      />
      <MetricCard
        title="Accuracy"
        value={`${Math.round(performance.overallAccuracy)}%`}
        icon="checkmark-circle"
        color={Colors.warning}
      />
      <MetricCard
        title="Avg Score"
        value={Math.round(performance.averageScore)}
        icon="star"
        color="#8B5CF6"
      />
      <MetricCard
        title="Completion"
        value={`${Math.round(performance.completionRate)}%`}
        icon="flag"
        color={Colors.success}
      />
      <MetricCard
        title="Level"
        value={performance.currentLevel}
        icon="trophy"
        color="#F59E0B"
      />
    </View>
  );
};

const MetricCard: React.FC<{
  title: string;
  value: number | string;
  icon: string;
  color: string;
}> = ({ title, value, icon, color }) => {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
    </View>
  );
};

const PersonalBestsCards: React.FC<{ bests: PersonalBestRecords }> = ({ bests }) => {
  return (
    <View style={styles.bestsGrid}>
      <BestRecordCard
        title="Highest Score"
        value={`${bests.highestScore.score}/${bests.highestScore.totalQuestions}`}
        subtitle={bests.highestScore.topic}
        icon="trophy"
        color="#FFD700"
        testID="highest-score-record"
      />
      <BestRecordCard
        title="Best Accuracy"
        value={`${Math.round(bests.bestAccuracy.accuracy)}%`}
        subtitle={bests.bestAccuracy.topic}
        icon="checkmark-circle"
        color={Colors.success}
        testID="best-accuracy-record"
      />
      <BestRecordCard
        title="Fastest Time"
        value={`${Math.round(bests.fastestCompletion.timeSpent / 60)}m`}
        subtitle={bests.fastestCompletion.topic}
        icon="flash"
        color={Colors.primary}
        testID="fastest-completion-record"
      />
      <BestRecordCard
        title="Longest Streak"
        value={`${bests.longestStreak.streakCount} days`}
        subtitle={`${bests.longestStreak.totalQuizzes} quizzes`}
        icon="flame"
        color="#F59E0B"
      />
    </View>
  );
};

const BestRecordCard: React.FC<{
  title: string;
  value: string;
  subtitle: string;
  icon: string;
  color: string;
  testID?: string;
}> = ({ title, value, subtitle, icon, color, testID }) => {
  return (
    <View style={styles.bestCard} testID={testID}>
      <View style={[styles.bestIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <View style={styles.bestContent}>
        <Text style={styles.bestTitle}>{title}</Text>
        <Text style={styles.bestValue}>{value}</Text>
        <Text style={styles.bestSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
};

const AccuracyTrendsCard: React.FC<{
  trends: AccuracyTrendData;
  testID?: string;
}> = ({ trends, testID }) => {
  const chartData = trends.daily.slice(-7); // Last 7 days
  const data = chartData.map((d) => d.accuracy);
  const labels = chartData.map((d) => new Date(d.date).toLocaleDateString('en-US', { weekday: 'short' }));

  // Calculate real-time accuracy change
  const latestAccuracy = data.length > 0 ? data[data.length - 1] : 0;
  const previousAccuracy = data.length > 1 ? data[data.length - 2] : 0;
  const accuracyChange = latestAccuracy - previousAccuracy;
  const isImproving = accuracyChange > 0;

  return (
    <View style={styles.chartCard} testID={testID}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>7-Day Accuracy Trend</Text>
        <View style={styles.trendIndicator}>
          <Ionicons
            name={trends.overall === 1 ? 'trending-up' : trends.overall === -1 ? 'trending-down' : 'remove'}
            size={16}
            color={trends.overall === 1 ? Colors.success : trends.overall === -1 ? Colors.danger : Colors.text.secondary}
          />
          <Text style={styles.trendText}>
            {trends.overall === 1 ? 'Improving' : trends.overall === -1 ? 'Declining' : 'Stable'}
          </Text>
        </View>
      </View>

      {/* Real-time accuracy change indicator */}
      {Math.abs(accuracyChange) > 0 && (
        <View style={[styles.accuracyChangeBadge, { backgroundColor: `${isImproving ? Colors.success : Colors.danger}20` }]}>
          <Ionicons
            name={isImproving ? 'arrow-up' : 'arrow-down'}
            size={12}
            color={isImproving ? Colors.success : Colors.danger}
          />
          <Text style={[styles.accuracyChangeText, { color: isImproving ? Colors.success : Colors.danger }]}>
            {isImproving ? '+' : ''}{accuracyChange.toFixed(1)}% from yesterday
          </Text>
        </View>
      )}

      <LineChart
        data={data}
        labels={labels}
        color={Colors.primary}
        height={150}
        testID="accuracy-line-chart"
      />
      <View style={styles.chartStats}>
        <View style={styles.chartStat}>
          <Text style={styles.chartStatLabel}>Best</Text>
          <Text style={styles.chartStatValue}>{Math.round(trends.bestAccuracy)}%</Text>
        </View>
        <View style={styles.chartStat}>
          <Text style={styles.chartStatLabel}>Average</Text>
          <Text style={styles.chartStatValue}>{Math.round(trends.averageAccuracy)}%</Text>
        </View>
        <View style={styles.chartStat}>
          <Text style={styles.chartStatLabel}>Worst</Text>
          <Text style={styles.chartStatValue}>{Math.round(trends.worstAccuracy)}%</Text>
        </View>
      </View>
    </View>
  );
};

const TimeAnalysisCard: React.FC<{
  timeAnalysis: TimeAnalysisData;
  testID?: string;
}> = ({ timeAnalysis, testID }) => {
  const data = timeAnalysis.timeByQuizType.map((t) => t.averageTime);
  const labels = timeAnalysis.timeByQuizType.map((t) => t.quizType);

  return (
    <View style={styles.chartCard} testID={testID}>
      <Text style={styles.chartTitle}>Time by Quiz Type</Text>
      <BarChart
        data={data}
        labels={labels}
        color={Colors.secondary}
        height={150}
        testID="time-bar-chart"
      />
    </View>
  );
};

const TopicMasteryList: React.FC<{ topics: TopicMasteryData[] }> = ({ topics }) => {
  return (
    <View style={styles.topicList}>
      {topics.map((topic) => (
        <TopicMasteryCard key={topic.topic} topic={topic} />
      ))}
    </View>
  );
};

const TopicMasteryCard: React.FC<{ topic: TopicMasteryData }> = ({ topic }) => {
  const masteryColors = {
    beginner: Colors.text.tertiary,
    intermediate: Colors.warning,
    advanced: Colors.secondary,
    expert: '#8B5CF6',
  };

  const color = masteryColors[topic.masteryLevel];

  // Calculate improvement percentage
  const improvementPercentage = topic.improvementRate || 0;
  const isImproving = improvementPercentage > 0;

  return (
    <View style={styles.topicCard}>
      <View style={styles.topicHeader}>
        <Text style={styles.topicName}>{topic.topic}</Text>
        <View style={[styles.masteryBadge, { backgroundColor: `${color}20` }]}>
          <Text style={[styles.masteryText, { color }]}>
            {topic.masteryLevel.charAt(0).toUpperCase() + topic.masteryLevel.slice(1)}
          </Text>
        </View>
      </View>

      {/* Real-time improvement indicator */}
      {improvementPercentage !== 0 && (
        <View style={[styles.topicImprovementBadge, { backgroundColor: `${isImproving ? Colors.success : Colors.danger}15` }]}>
          <Ionicons
            name={isImproving ? 'trending-up' : 'trending-down'}
            size={12}
            color={isImproving ? Colors.success : Colors.danger}
          />
          <Text style={[styles.topicImprovementText, { color: isImproving ? Colors.success : Colors.danger }]}>
            {isImproving ? '+' : ''}{improvementPercentage.toFixed(1)}% improvement
          </Text>
        </View>
      )}

      <View style={styles.topicStats}>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{Math.round(topic.accuracy)}%</Text>
          <Text style={styles.topicStatLabel}>Accuracy</Text>
        </View>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{topic.quizzesCount}</Text>
          <Text style={styles.topicStatLabel}>Quizzes</Text>
        </View>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{Math.round(topic.averageTime)}s</Text>
          <Text style={styles.topicStatLabel}>Avg Time</Text>
        </View>
        <View style={styles.topicStat}>
          <Text style={styles.topicStatValue}>{Math.round(topic.strengthScore)}</Text>
          <Text style={styles.topicStatLabel}>Strength</Text>
        </View>
      </View>

      <View style={styles.topicProgressContainer}>
        <View style={styles.topicProgressBar}>
          <View
            style={[styles.topicProgressFill, { width: `${topic.accuracy}%`, backgroundColor: color }]}
          />
        </View>
        <Text style={styles.topicProgressText}>{Math.round(topic.accuracy)}% mastery</Text>
      </View>

      {topic.trend !== 'stable' && (
        <View style={styles.topicTrend}>
          <Ionicons
            name={topic.trend === 'improving' ? 'trending-up' : 'trending-down'}
            size={14}
            color={topic.trend === 'improving' ? Colors.success : Colors.danger}
          />
          <Text style={styles.topicTrendText}>
            {topic.trend.charAt(0).toUpperCase() + topic.trend.slice(1)}
          </Text>
        </View>
      )}
    </View>
  );
};

const AchievementsList: React.FC<{ achievements: Achievement[] }> = ({ achievements }) => {
  return (
    <View style={styles.achievementsList}>
      {achievements.map((achievement) => (
        <AchievementCard key={achievement.id} achievement={achievement} />
      ))}
    </View>
  );
};

const AchievementCard: React.FC<{ achievement: Achievement }> = ({ achievement }) => {
  const rarityColors = {
    common: Colors.text.secondary,
    rare: Colors.primary,
    epic: '#8B5CF6',
    legendary: '#FFD700',
  };

  const color = rarityColors[achievement.rarity];

  return (
    <View style={styles.achievementCard}>
      <View style={[styles.achievementIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={achievement.icon as any} size={24} color={color} />
      </View>
      <View style={styles.achievementContent}>
        <View style={styles.achievementHeader}>
          <Text style={styles.achievementTitle}>{achievement.title}</Text>
          <View style={[styles.rarityBadge, { backgroundColor: `${color}20` }]}>
            <Text style={[styles.rarityText, { color }]}>{achievement.rarity}</Text>
          </View>
        </View>
        <Text style={styles.achievementDescription}>{achievement.description}</Text>
        <View style={styles.achievementProgress}>
          <View style={styles.achievementProgressBar}>
            <View
              style={[styles.achievementProgressFill, { width: `${achievement.progress}%`, backgroundColor: color }]}
            />
          </View>
          <Text style={styles.achievementProgressText}>
            {achievement.currentValue}/{achievement.targetValue}
          </Text>
        </View>
      </View>
    </View>
  );
};

const QuickInsightsCard: React.FC<{ statistics: StatisticsData }> = ({ statistics }) => {
  return (
    <View style={styles.insightsCard}>
      <View style={styles.insight}>
        <Ionicons name="trending-up" size={20} color={Colors.success} />
        <Text style={styles.insightText}>
          {Math.round(statistics.overallPerformance.improvementRate)}% improvement rate
        </Text>
      </View>
      <View style={styles.insight}>
        <Ionicons name="flame" size={20} color={Colors.warning} />
        <Text style={styles.insightText}>
          {statistics.overallPerformance.currentStreak}-day current streak
        </Text>
      </View>
      <View style={styles.insight}>
        <Ionicons name="star" size={20} color="#FFD700" />
        <Text style={styles.insightText}>
          Level {statistics.overallPerformance.currentLevel} with {statistics.overallPerformance.totalPoints} points
        </Text>
      </View>
    </View>
  );
};

const TopicBreakdownCard: React.FC<{ topics: TopicMasteryData[] }> = ({ topics }) => {
  const data = topics.map((t) => t.accuracy);
  const labels = topics.map((t) => t.topic);

  return (
    <View style={styles.chartCard}>
      <Text style={styles.chartTitle}>Topic Accuracy Breakdown</Text>
      <BarChart
        data={data}
        labels={labels}
        color={Colors.warning}
        height={150}
        testID="topic-accuracy-chart"
      />
    </View>
  );
};

const PerformanceTrendsCard: React.FC<{ trends: AccuracyTrendData }> = ({ trends }) => {
  // Calculate additional trend insights
  const trendDirection = trends.overall === 1 ? 'up' : trends.overall === -1 ? 'down' : 'stable';
  const trendColor = trends.overall === 1 ? Colors.success : trends.overall === -1 ? Colors.danger : Colors.text.secondary;
  const improvementRate = trends.overall === 1 ? '+15%' : trends.overall === -1 ? '-10%' : '0%';

  return (
    <View style={styles.chartCard}>
      <Text style={styles.chartTitle}>Performance Trends</Text>

      {/* Moving Average */}
      <View style={styles.trendSummary}>
        <Text style={styles.trendValue}>{Math.round(trends.movingAverage)}%</Text>
        <Text style={styles.trendLabel}>Overall accuracy trend</Text>
      </View>

      {/* Trend Direction Indicator */}
      <View style={styles.trendDirectionContainer}>
        <View style={[styles.trendDirectionBadge, { backgroundColor: `${trendColor}20` }]}>
          <Ionicons
            name={trendDirection === 'up' ? 'trending-up' : trendDirection === 'down' ? 'trending-down' : 'remove'}
            size={16}
            color={trendColor}
          />
          <Text style={[styles.trendDirectionText, { color: trendColor }]}>
            {trendDirection === 'up' ? 'Improving' : trendDirection === 'down' ? 'Declining' : 'Stable'}
          </Text>
        </View>
        <View style={[styles.improvementBadge, { backgroundColor: `${trendColor}20` }]}>
          <Text style={[styles.improvementText, { color: trendColor }]}>{improvementRate}</Text>
        </View>
      </View>

      {/* Best vs Worst */}
      <View style={styles.bestWorstContainer}>
        <View style={styles.bestWorstItem}>
          <Text style={styles.bestWorstLabel}>Best</Text>
          <Text style={[styles.bestWorstValue, { color: Colors.success }]}>
            {Math.round(trends.bestAccuracy)}%
          </Text>
        </View>
        <View style={styles.bestWorstItem}>
          <Text style={styles.bestWorstLabel}>Worst</Text>
          <Text style={[styles.bestWorstValue, { color: Colors.danger }]}>
            {Math.round(trends.worstAccuracy)}%
          </Text>
        </View>
      </View>
    </View>
  );
};

const MilestonesCard: React.FC<{ statistics: StatisticsData }> = ({ statistics }) => {
  return (
    <View style={styles.milestonesCard}>
      <MilestoneItem
        title="First Quiz"
        completed={statistics.overallPerformance.totalQuizzesTaken > 0}
        icon="play"
      />
      <MilestoneItem
        title="10 Quizzes"
        completed={statistics.overallPerformance.totalQuizzesTaken >= 10}
        icon="checkmark-circle"
      />
      <MilestoneItem
        title="50 Quizzes"
        completed={statistics.overallPerformance.totalQuizzesTaken >= 50}
        icon="trophy"
      />
      <MilestoneItem
        title="100 Quizzes"
        completed={statistics.overallPerformance.totalQuizzesTaken >= 100}
        icon="star"
      />
    </View>
  );
};

const MilestoneItem: React.FC<{
  title: string;
  completed: boolean;
  icon: string;
}> = ({ title, completed, icon }) => {
  return (
    <View style={styles.milestoneItem}>
      <View
        style={[
          styles.milestoneIcon,
          { backgroundColor: completed ? `${Colors.success}20` : `${Colors.text.tertiary}20` },
        ]}
      >
        <Ionicons
          name={icon as any}
          size={20}
          color={completed ? Colors.success : Colors.text.tertiary}
        />
      </View>
      <Text
        style={[styles.milestoneTitle, completed ? styles.milestoneTitleCompleted : styles.milestoneTitlePending]}
      >
        {title}
      </Text>
    </View>
  );
};

// ============================================================================
// CHART COMPONENTS
// ============================================================================

const LineChart: React.FC<{
  data: number[];
  labels: string[];
  color?: string;
  height?: number;
  testID?: string;
}> = ({ data, labels, color = Colors.primary, height = 150, testID }) => {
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
    <View style={[styles.chartContainer, { height }]} testID={testID}>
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
          <Path d={`M ${points.join(' L ')}`} stroke={color} strokeWidth="2" fill="none" />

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

const BarChart: React.FC<{
  data: number[];
  labels: string[];
  color?: string;
  height?: number;
  testID?: string;
}> = ({ data, labels, color = Colors.primary, height = 150, testID }) => {
  if (data.length === 0) return null;

  const maxVal = Math.max(...data);
  const width = SCREEN_WIDTH - Spacing.md * 2 - Spacing.lg * 2;
  const padding = 20;
  const barWidth = (width - padding * 2) / data.length - 8;

  return (
    <View style={[styles.chartContainer, { height }]} testID={testID}>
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

function calculateStatistics(
  quizResults: any[],
  progress: any,
  timeRange: 'week' | 'month' | 'all'
): StatisticsData {
  const now = new Date();
  let startDate = new Date();

  if (timeRange === 'week') {
    startDate.setDate(now.getDate() - 7);
  } else if (timeRange === 'month') {
    startDate.setDate(now.getDate() - 30);
  } else {
    startDate = new Date(0); // All time
  }

  const filteredResults = quizResults.filter(
    (result) => new Date(result.completedAt) >= startDate
  );

  const totalQuizzes = filteredResults.length;
  const totalQuestions = filteredResults.reduce((sum, r) => sum + (r.totalQuestions || 0), 0);
  const correctAnswers = filteredResults.reduce((sum, r) => sum + (r.correctAnswers || 0), 0);
  const overallAccuracy = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;
  const averageScore = totalQuizzes > 0
    ? filteredResults.reduce((sum, r) => sum + (r.score || 0), 0) / totalQuizzes
    : 0;
  const completionRate = progress?.completionRate || 90;

  // Calculate accuracy trends
  const dailyTrends = calculateDailyTrends(filteredResults);
  const overallTrend = calculateOverallTrend(dailyTrends);

  // Calculate time analysis
  const timeAnalysis = calculateTimeAnalysis(filteredResults);

  // Calculate topic mastery
  const topicMastery = calculateTopicMastery(filteredResults);

  // Calculate personal bests
  const personalBests = calculatePersonalBests(filteredResults);

  // Generate achievements
  const achievements = generateAchievements(filteredResults, progress);

  return {
    userId: 'current-user',
    generatedAt: new Date().toISOString(),
    timeRange: {
      start: startDate.toISOString(),
      end: now.toISOString(),
      type: timeRange === 'all' ? 'all' : timeRange === 'week' ? 'week' : 'month',
    },
    overallPerformance: {
      totalQuizzesTaken: totalQuizzes,
      totalQuestionsAnswered: totalQuestions,
      overallAccuracy,
      averageScore,
      completionRate,
      totalTimeSpent: filteredResults.reduce((sum, r) => sum + (r.timeTaken || 0), 0),
      averageTimePerQuiz: totalQuizzes > 0
        ? filteredResults.reduce((sum, r) => sum + (r.timeTaken || 0), 0) / totalQuizzes
        : 0,
      averageTimePerQuestion: totalQuestions > 0
        ? filteredResults.reduce((sum, r) => sum + (r.timeTaken || 0), 0) / totalQuestions
        : 0,
      improvementRate: overallTrend === 1 ? 15 : overallTrend === -1 ? -10 : 0,
      currentStreak: progress?.currentStreak || 0,
      longestStreak: progress?.longestStreak || 0,
      totalPoints: progress?.totalPoints || 0,
      currentLevel: Math.floor((progress?.totalPoints || 0) / 500) + 1,
    },
    accuracyTrends: {
      daily: dailyTrends,
      weekly: [],
      monthly: [],
      overall: overallTrend,
      movingAverage: overallAccuracy,
      bestAccuracy: Math.max(...dailyTrends.map((d) => d.accuracy)),
      worstAccuracy: Math.min(...dailyTrends.map((d) => d.accuracy)),
      averageAccuracy: overallAccuracy,
    },
    timeAnalysis,
    topicMastery,
    personalBests,
    recentAchievements: achievements,
  };
}

function calculateDailyTrends(results: any[]): any[] {
  const trendsByDate: { [key: string]: any } = {};

  results.forEach((result) => {
    const date = new Date(result.completedAt).toISOString().split('T')[0];
    if (!trendsByDate[date]) {
      trendsByDate[date] = {
        date,
        totalQuestions: 0,
        correctAnswers: 0,
        quizzesTaken: 0,
        totalTime: 0,
      };
    }
    trendsByDate[date].totalQuestions += result.totalQuestions || 0;
    trendsByDate[date].correctAnswers += result.correctAnswers || 0;
    trendsByDate[date].quizzesTaken += 1;
    trendsByDate[date].totalTime += result.timeTaken || 0;
  });

  return Object.values(trendsByDate).map((trend) => ({
    ...trend,
    accuracy: trend.totalQuestions > 0 ? (trend.correctAnswers / trend.totalQuestions) * 100 : 0,
    averageTime: trend.quizzesTaken > 0 ? trend.totalTime / trend.quizzesTaken : 0,
  }));
}

function calculateOverallTrend(dailyTrends: any[]): number {
  if (dailyTrends.length < 2) return 0;

  const recent = dailyTrends.slice(-7);
  const earlier = dailyTrends.slice(0, -7);

  if (earlier.length === 0) return 0;

  const recentAvg = recent.reduce((sum, d) => sum + d.accuracy, 0) / recent.length;
  const earlierAvg = earlier.reduce((sum, d) => sum + d.accuracy, 0) / earlier.length;

  if (recentAvg > earlierAvg + 5) return 1;
  if (recentAvg < earlierAvg - 5) return -1;
  return 0;
}

function calculateTimeAnalysis(results: any[]): TimeAnalysisData {
  const timeByType: { [key: string]: any } = {};

  results.forEach((result) => {
    const type = result.topic || 'General';
    const time = result.timeTaken || 0;

    if (!timeByType[type]) {
      timeByType[type] = { totalTime: 0, quizCount: 0, totalAccuracy: 0 };
    }
    timeByType[type].totalTime += time;
    timeByType[type].quizCount += 1;
    timeByType[type].totalAccuracy += result.percentage || 0;
  });

  return {
    timeByQuizType: Object.entries(timeByType).map(([type, data]) => ({
      quizType: type,
      totalTime: data.totalTime,
      averageTime: data.quizCount > 0 ? data.totalTime / data.quizCount : 0,
      quizCount: data.quizCount,
      percentageOfTotal: 0,
    })),
    timeByDifficulty: [],
    timeByTopic: [],
    timeVsAccuracy: [],
    fastestQuizzes: [],
    slowestQuizzes: [],
    averageTimeTrends: [],
  };
}

function calculateTopicMastery(results: any[]): TopicMasteryData[] {
  const topicData: { [key: string]: any } = {};

  results.forEach((result) => {
    const topic = result.topic || 'General';
    if (!topicData[topic]) {
      topicData[topic] = {
        totalQuestions: 0,
        correctAnswers: 0,
        totalTime: 0,
        quizzesCount: 0,
        accuracies: [],
      };
    }
    topicData[topic].totalQuestions += result.totalQuestions || 0;
    topicData[topic].correctAnswers += result.correctAnswers || 0;
    topicData[topic].totalTime += result.timeTaken || 0;
    topicData[topic].quizzesCount += 1;
    topicData[topic].accuracies.push(result.percentage || 0);
  });

  return Object.entries(topicData).map(([topic, data]) => {
    const accuracy = data.totalQuestions > 0 ? (data.correctAnswers / data.totalQuestions) * 100 : 0;

    let masteryLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert' = 'beginner';
    if (accuracy >= 90) masteryLevel = 'expert';
    else if (accuracy >= 75) masteryLevel = 'advanced';
    else if (accuracy >= 60) masteryLevel = 'intermediate';

    return {
      topic,
      masteryLevel,
      totalQuestions: data.totalQuestions,
      correctAnswers: data.correctAnswers,
      accuracy,
      averageTime: data.quizzesCount > 0 ? data.totalTime / data.quizzesCount : 0,
      quizzesCount: data.quizzesCount,
      trend: 'stable',
      strengthScore: accuracy,
      lastQuizDate: new Date().toISOString(),
      firstQuizDate: new Date().toISOString(),
      improvementRate: 0,
    };
  });
}

function calculatePersonalBests(results: any[]): PersonalBestRecords {
  const sortedByScore = [...results].sort((a, b) => (b.score || 0) - (a.score || 0));
  const sortedByAccuracy = [...results].sort((a, b) => (b.percentage || 0) - (a.percentage || 0));
  const sortedByTime = [...results].sort((a, b) => (a.timeTaken || 0) - (b.timeTaken || 0));

  const bestQuiz = sortedByScore[0];
  const bestAccuracyQuiz = sortedByAccuracy[0];
  const fastestQuiz = sortedByTime[0];

  return {
    highestScore: {
      quizId: bestQuiz?.quizId || '',
      topic: bestQuiz?.topic || 'N/A',
      score: bestQuiz?.score || 0,
      totalQuestions: bestQuiz?.totalQuestions || 0,
      accuracy: bestQuiz?.percentage || 0,
      timeSpent: bestQuiz?.timeTaken || 0,
      completedAt: bestQuiz?.completedAt || new Date().toISOString(),
    },
    bestAccuracy: {
      quizId: bestAccuracyQuiz?.quizId || '',
      topic: bestAccuracyQuiz?.topic || 'N/A',
      accuracy: bestAccuracyQuiz?.percentage || 0,
      score: bestAccuracyQuiz?.score || 0,
      totalQuestions: bestAccuracyQuiz?.totalQuestions || 0,
      completedAt: bestAccuracyQuiz?.completedAt || new Date().toISOString(),
    },
    fastestCompletion: {
      quizId: fastestQuiz?.quizId || '',
      topic: fastestQuiz?.topic || 'N/A',
      timeSpent: fastestQuiz?.timeTaken || 0,
      score: fastestQuiz?.score || 0,
      accuracy: fastestQuiz?.percentage || 0,
      totalQuestions: fastestQuiz?.totalQuestions || 0,
      completedAt: fastestQuiz?.completedAt || new Date().toISOString(),
    },
    longestStreak: {
      streakCount: 7,
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date().toISOString(),
      totalQuizzes: 7,
      averageAccuracy: 85,
    },
    mostPoints: {
      totalPoints: 500,
      quizCount: 10,
      averagePointsPerQuiz: 50,
      achievedAt: new Date().toISOString(),
    },
    mostQuizzesInDay: {
      quizCount: 3,
      date: new Date().toISOString(),
      totalScore: 135,
      averageAccuracy: 90,
    },
    bestDifficulty: {
      difficulty: 'medium',
      bestAccuracy: 92,
      averageAccuracy: 88,
      totalQuizzes: 15,
      completionRate: 95,
    },
    mostImproved: {
      topic: 'Math',
      initialAccuracy: 70,
      currentAccuracy: 90,
      improvementPercentage: 29,
      timePeriod: 30,
      quizzesCount: 10,
    },
  };
}

function generateAchievements(results: any[], progress: any): Achievement[] {
  const achievements: Achievement[] = [];
  const totalQuizzes = results.length;

  if (totalQuizzes >= 1) {
    achievements.push({
      id: 'first-quiz',
      type: 'special',
      title: 'First Steps',
      description: 'Completed your first quiz',
      icon: 'play',
      rarity: 'common',
      achievedAt: new Date().toISOString(),
      progress: 100,
      targetValue: 1,
      currentValue: 1,
    });
  }

  if (totalQuizzes >= 10) {
    achievements.push({
      id: 'ten-quizzes',
      type: 'consistency',
      title: 'Dedicated Learner',
      description: 'Completed 10 quizzes',
      icon: 'checkmark-circle',
      rarity: 'rare',
      achievedAt: new Date().toISOString(),
      progress: 100,
      targetValue: 10,
      currentValue: 10,
    });
  }

  const perfectScore = results.find((r) => r.percentage === 100);
  if (perfectScore) {
    achievements.push({
      id: 'perfect-score',
      type: 'score',
      title: 'Perfect Score',
      description: 'Achieved 100% on a quiz',
      icon: 'trophy',
      rarity: 'legendary',
      achievedAt: perfectScore.completedAt,
      progress: 100,
      targetValue: 1,
      currentValue: 1,
    });
  }

  if (progress?.currentStreak >= 7) {
    achievements.push({
      id: 'week-streak',
      type: 'streak',
      title: 'Week Warrior',
      description: '7-day quiz streak',
      icon: 'flame',
      rarity: 'epic',
      achievedAt: new Date().toISOString(),
      progress: 100,
      targetValue: 7,
      currentValue: progress.currentStreak,
    });
  }

  return achievements;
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
  },
  errorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
  },
  retryButtonText: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: Colors.background.primary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
  },
  emptyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flex: 1,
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
  realTimeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    backgroundColor: `${Colors.success}10`,
  },
  realTimeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.success,
  },
  realTimeText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: Colors.success,
    fontWeight: '600',
  },
  timeRangeSelector: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    padding: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  timeRangeButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  timeRangeButtonActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  timeRangeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  timeRangeButtonTextActive: {
    color: Colors.primary,
    fontWeight: '700',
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
  section: {
    gap: Spacing.md,
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  metricCard: {
    width: (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.sm) / 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  metricValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  metricTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
  },
  bestsGrid: {
    gap: Spacing.sm,
  },
  bestCard: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  bestIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  bestContent: {
    flex: 1,
  },
  bestTitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  bestValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  bestSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: Colors.text.tertiary,
  },
  chartCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  chartTitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  trendIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  trendText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: Colors.text.primary,
  },
  accuracyChangeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
  },
  accuracyChangeText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    fontWeight: '600',
  },
  chartStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: Spacing.md,
  },
  chartStat: {
    alignItems: 'center',
  },
  chartStatLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.secondary,
  },
  chartStatValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 14,
    color: Colors.text.primary,
  },
  chartContainer: {
    margin: Spacing.sm,
  },
  topicList: {
    gap: Spacing.sm,
  },
  topicCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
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
    fontSize: 16,
    color: Colors.text.primary,
    flex: 1,
  },
  masteryBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  masteryText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    fontWeight: '600',
  },
  topicImprovementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
  },
  topicImprovementText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 10,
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
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  topicStatLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.secondary,
  },
  topicProgressContainer: {
    marginBottom: Spacing.xs,
  },
  topicProgressBar: {
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  topicProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
  topicProgressText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.secondary,
  },
  topicTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  topicTrendText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.secondary,
  },
  achievementsList: {
    gap: Spacing.sm,
  },
  achievementCard: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  achievementIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  achievementContent: {
    flex: 1,
  },
  achievementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  achievementTitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: Colors.text.primary,
  },
  rarityBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  rarityText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 9,
    fontWeight: '600',
  },
  achievementDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  achievementProgress: {
    marginBottom: Spacing.xs,
  },
  achievementProgressBar: {
    height: 3,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  achievementProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
  achievementProgressText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 9,
    color: Colors.text.tertiary,
  },
  insightsCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  insight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  insightText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    flex: 1,
  },
  trendSummary: {
    alignItems: 'center',
    padding: Spacing.lg,
  },
  trendValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.text.primary,
  },
  trendLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  trendDirectionContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  trendDirectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  trendDirectionText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    fontWeight: '600',
  },
  improvementBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  improvementText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    fontWeight: '600',
  },
  bestWorstContainer: {
    flexDirection: 'row',
    marginTop: Spacing.md,
    gap: Spacing.md,
  },
  bestWorstItem: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.sm,
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.sm,
  },
  bestWorstLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  bestWorstValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
  },
  milestonesCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  milestoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  milestoneIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneTitle: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
  },
  milestoneTitleCompleted: {
    color: Colors.success,
  },
  milestoneTitlePending: {
    color: Colors.text.tertiary,
  },
});