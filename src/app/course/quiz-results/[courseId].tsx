/**
 * Course Quiz Results Screen
 *
 * Comprehensive quiz history for a course including:
 * - All quiz attempts (topic + comprehensive)
 * - Visual performance tracking
 * - Summary statistics
 * - Detailed quiz review
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { QuizExportButton } from '@/components/quiz/QuizExportButton';
import { useLanguage } from '@/context/LanguageContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Types for quiz results
interface QuizResult {
  id: string;
  quizType: 'topic' | 'comprehensive';
  topicName?: string;
  topicId?: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent?: number;
  completedAt: string;
  questions?: any[];
}

interface CourseQuizResults {
  success: boolean;
  courseName: string;
  courseId: string;
  totalQuizzes: number;
  topicQuizResults: QuizResult[];
  comprehensiveQuizResults: QuizResult[];
  statistics: {
    totalQuizzes: number;
    averageScore: number;
    bestScore: number;
    totalQuestionsAnswered: number;
    totalCorrectAnswers: number;
    totalTimeSpent: number;
    topicQuizzesCount: number;
    comprehensiveQuizzesCount: number;
  };
}

export default function CourseQuizResultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, isRTL } = useLanguage();
  const { courseId } = useLocalSearchParams();

  const [results, setResults] = useState<CourseQuizResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<'all' | 'topic' | 'comprehensive'>('all');

  useEffect(() => {
    const fetchQuizResults = async () => {
      if (!courseId) {
        setError(t('errors.failedToLoad'));
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await quizApi.getCourseQuizResults(courseId as string);

        if (response.success) {
          setResults(response);
        } else {
          setError(t('errors.failedToLoad'));
        }
      } catch (err: any) {
        setError(err.message || t('errors.failedToLoad'));
        console.error('Error fetching quiz results:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizResults();
  }, [courseId, t]);

  const formatTime = (seconds?: number) => {
    if (!seconds) return 'N/A';
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes > 0 ? `${minutes}m ${secs}s` : `${secs}s`;
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const getScoreColor = (accuracy: number) => {
    if (accuracy >= 80) return '#22C55E';
    if (accuracy >= 60) return '#F59E0B';
    return '#EF4444';
  };

  const renderProgressBar = (percentage: number, color: string) => {
    return (
      <View style={styles.progressBarContainer}>
        <View style={styles.progressBarBackground}>
          <View style={[styles.progressBarFill, { width: `${percentage}%`, backgroundColor: color }]} />
        </View>
        <Text style={styles.progressBarText}>{percentage.toFixed(1)}%</Text>
      </View>
    );
  };

  const renderQuizCard = (quiz: QuizResult) => {
    const scoreColor = getScoreColor(quiz.accuracy);
    const isTopicQuiz = quiz.quizType === 'topic';
    const quizIcon = isTopicQuiz ? 'book-outline' : 'library-outline';
    const quizLabel = isTopicQuiz ? 'Topic Quiz' : 'Comprehensive Quiz';

    return (
      <TouchableOpacity
        key={quiz.id}
        style={styles.quizCard}
        onPress={() => router.push(`/quiz-result/${quiz.id}`)}
        activeOpacity={0.7}
      >
        {/* Header */}
        <View style={styles.quizCardHeader}>
          <View style={styles.quizTypeBadge}>
            <Ionicons name={quizIcon as any} size={16} color={Colors.primary} />
            <Text style={styles.quizTypeText}>{quizLabel}</Text>
          </View>
          <Text style={styles.quizDate}>{formatDate(quiz.completedAt)}</Text>
        </View>

        {/* Topic Name */}
        {isTopicQuiz && quiz.topicName && (
          <Text style={styles.quizTopic}>{quiz.topicName}</Text>
        )}

        {/* Score Progress */}
        <View style={styles.scoreSection}>
          {renderProgressBar(quiz.accuracy, scoreColor)}
          <View style={styles.scoreDetails}>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreValue}>{quiz.score}</Text>
              <Text style={styles.scoreLabel}>Correct</Text>
            </View>
            <View style={styles.scoreDivider} />
            <View style={styles.scoreItem}>
              <Text style={styles.scoreValue}>{quiz.totalQuestions}</Text>
              <Text style={styles.scoreLabel}>Total</Text>
            </View>
            <View style={styles.scoreDivider} />
            <View style={styles.scoreItem}>
              <Text style={styles.scoreValue}>{formatTime(quiz.timeSpent)}</Text>
              <Text style={styles.scoreLabel}>Time</Text>
            </View>
          </View>
        </View>

        {/* Export Button */}
        <View style={styles.quizCardActions}>
          <QuizExportButton
            quizData={quiz}
            variant="minimal"
            size="small"
            onExportComplete={(result) => {
              console.log('Export completed:', result);
            }}
            onExportError={(error) => {
              console.error('Export failed:', error);
            }}
          />
        </View>

        {/* Arrow */}
        <View style={styles.cardArrow}>
          <Ionicons name="chevron-forward" size={20} color={Colors.text.secondary} />
        </View>
      </TouchableOpacity>
    );
  };

  const renderStatistics = () => {
    if (!results?.statistics) return null;

    const stats = results.statistics;

    return (
      <View style={styles.statsGrid}>
        {/* Total Quizzes */}
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: Colors.primaryLight }]}>
            <Ionicons name="list" size={24} color={Colors.primary} />
          </View>
          <Text style={styles.statValue}>{stats.totalQuizzes}</Text>
          <Text style={styles.statLabel}>Total Quizzes</Text>
        </View>

        {/* Average Score */}
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#D1FAE5' }]}>
            <Ionicons name="analytics" size={24} color="#22C55E" />
          </View>
          <Text style={styles.statValue}>{stats.averageScore.toFixed(1)}%</Text>
          <Text style={styles.statLabel}>Avg Score</Text>
        </View>

        {/* Best Score */}
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="trophy" size={24} color="#F59E0B" />
          </View>
          <Text style={styles.statValue}>{stats.bestScore.toFixed(1)}%</Text>
          <Text style={styles.statLabel}>Best Score</Text>
        </View>

        {/* Questions Answered */}
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#E0E7FF' }]}>
            <Ionicons name="checkmark-done" size={24} color="#6366F1" />
          </View>
          <Text style={styles.statValue}>{stats.totalQuestionsAnswered}</Text>
          <Text style={styles.statLabel}>Questions</Text>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIcon, { backgroundColor: Colors.primaryLight }]}>
        <Ionicons name="document-text-outline" size={48} color={Colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>No Quiz Results Yet</Text>
      <Text style={styles.emptyText}>
        Complete quizzes for this course to see your progress and performance history here.
      </Text>
      <TouchableOpacity
        style={[styles.emptyButton, { backgroundColor: Colors.primary }]}
        onPress={() => router.back()}
        activeOpacity={0.8}
      >
        <Text style={styles.emptyButtonText}>Back to Course</Text>
      </TouchableOpacity>
    </View>
  );

  const renderTabs = () => {
    const tabs = [
      { key: 'all' as const, label: 'All Quizzes', count: results?.statistics.totalQuizzes || 0 },
      { key: 'topic' as const, label: 'Topic', count: results?.statistics.topicQuizzesCount || 0 },
      { key: 'comprehensive' as const, label: 'Comprehensive', count: results?.statistics.comprehensiveQuizzesCount || 0 },
    ];

    return (
      <View style={styles.tabsContainer}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, selectedTab === tab.key && styles.tabActive]}
            onPress={() => setSelectedTab(tab.key)}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabLabel, selectedTab === tab.key && styles.tabLabelActive]}>
              {tab.label}
            </Text>
            <View style={[styles.tabCount, selectedTab === tab.key && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, selectedTab === tab.key && styles.tabCountTextActive]}>
                {tab.count}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading quiz results...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color={Colors.error} />
          <Text style={styles.errorTitle}>Error</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity
            style={[styles.errorButton, { backgroundColor: Colors.primary }]}
            onPress={() => router.back()}
            activeOpacity={0.8}
          >
            <Text style={styles.errorButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Filter results based on selected tab
  const filteredResults = () => {
    if (!results) return [];

    switch (selectedTab) {
      case 'topic':
        return results.topicQuizResults;
      case 'comprehensive':
        return results.comprehensiveQuizResults;
      default:
        return [...results.topicQuizResults, ...results.comprehensiveQuizResults].sort(
          (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
        );
    }
  };

  const displayedResults = filteredResults();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Quiz Results</Text>
          {results?.courseName && (
            <Text style={styles.headerSubtitle}>{results.courseName}</Text>
          )}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Statistics Grid */}
        {renderStatistics()}

        {/* Tabs */}
        {renderTabs()}

        {/* Results List */}
        {displayedResults.length > 0 ? (
          <View style={styles.resultsList}>
            {displayedResults.map((quiz) => renderQuizCard(quiz))}
          </View>
        ) : (
          renderEmptyState()
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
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
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  errorMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  errorButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.medium,
  },
  errorButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  headerSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  headerSpacer: {
    width: 40,
  },
  scrollView: {
    flex: 1,
    padding: Spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    minWidth: (SCREEN_WIDTH - Spacing.md * 3) / 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  statValue: {
    ...Typography.display,
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  statLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  tabsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    gap: Spacing.xs,
  },
  tabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: Colors.background.secondary,
  },
  tabCount: {
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    minWidth: 20,
    alignItems: 'center',
  },
  tabCountActive: {
    backgroundColor: Colors.background.secondary,
  },
  tabCountText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  tabCountTextActive: {
    color: Colors.primary,
  },
  resultsList: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  quizCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  quizCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  quizTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },
  quizTypeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  quizDate: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  quizTopic: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '500',
    marginBottom: Spacing.md,
  },
  scoreSection: {
    gap: Spacing.sm,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  progressBarBackground: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
  progressBarText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    minWidth: 45,
  },
  scoreDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  scoreItem: {
    flex: 1,
    alignItems: 'center',
  },
  scoreValue: {
    ...Typography.display,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  scoreLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  scoreDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.ui.border,
    marginHorizontal: Spacing.sm,
  },
  cardArrow: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
  },
  quizCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emptyButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.medium,
  },
  emptyButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
});
