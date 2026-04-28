/**
 * Quiz Results Screen
 *
 * Comprehensive results display with:
 * - Score card with animated percentage
 * - Performance message
 * - Stats grid
 * - Level progress
 * - Tab navigation (Overview/Review)
 * - Actions (Share, Try Again, Create New)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Platform, Share } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizResult, QuizQuestion, getLevelFromPoints } from '@/constants/quizData';
import { quizCopy } from '@/constants/quizCopy';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function QuizResultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quizId } = useLocalSearchParams();

  const [results, setResults] = useState<QuizResult | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'review'>('overview');
  const [filter, setFilter] = useState<'all' | 'incorrect'>('all');

  // Animation values
  const percentageAnimation = useRef(new Animated.Value(0));
  const levelProgressAnimation = useRef(new Animated.Value(0));

  useEffect(() => {
    loadResults();
  }, [quizId]);

  useEffect(() => {
    if (results) {
      animateResults();
    }
  }, [results]);

  const animateResults = () => {
    // Animate percentage
    Animated.timing(percentageAnimation.current, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: true,
    }).start();

    // Animate level progress
    Animated.timing(levelProgressAnimation.current, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: false,
    }).start();
  };

  const loadResults = async () => {
    // In production, this would load from API/local storage
    // For now, we'll create mock results
    const mockResults: QuizResult = {
      quizId,
      score: 45,
      percentage: 75,
      correctAnswers: 3,
      incorrectAnswers: 1,
      skippedAnswers: 0,
      timeTaken: 180,
      maxStreak: 2,
      totalPoints: 45,
      completedAt: new Date().toISOString(),
      answers: [],
    };

    setResults(mockResults);
  };

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const message = `I scored ${results?.percentage}% on my Learnrithm quiz!`;
    try {
      await Share.share({
        message,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleTryAgain = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/quiz/${quizId}`);
  };

  const handleCreateNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/quiz');
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  if (!results) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading results...</Text>
        </View>
      </View>
    );
  }

  const level = getLevelFromPoints(results.totalPoints);
  const nextLevelPoints = level * 500;
  const pointsToNextLevel = nextLevelPoints - results.totalPoints;
  const levelProgress = (results.totalPoints % 500) / 5;

  const getPerformanceMessage = () => {
    if (results.percentage >= 90) return 'Nailed it!';
    if (results.percentage >= 75) return 'Great job!';
    if (results.percentage >= 60) return 'Good effort!';
    if (results.percentage >= 40) return 'Keep practicing!';
    return 'Room for improvement';
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push('/quiz')}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={24} color={Colors.text.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.upgradeButton}
          onPress={handleUpgradeToPro}
          activeOpacity={0.9}
        >
          <View style={styles.upgradeButtonContent}>
            <Ionicons name="diamond" size={14} color={Colors.secondary} />
            <Text style={styles.upgradeButtonText}>Go Pro</Text>
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Score Card */}
        <View style={styles.scoreCard}>
          {/* Circular Progress */}
          <View style={styles.circularProgress}>
            <Text style={[
              styles.circularProgressText,
              {
                color: percentageAnimation.current.interpolate({
                  inputRange: [0, 1],
                  outputRange: [Colors.background.secondary, Colors.primary],
                }),
              },
            ]}>
              {results.percentage}%
            </Text>
          </View>

          {/* Performance Message */}
          <View style={styles.performanceSection}>
            <Text style={styles.performanceMessage}>{getPerformanceMessage()}</Text>
            <Text style={styles.pointsEarned}>+{results.totalPoints} points</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
            <Text style={styles.statValue}>{results.correctAnswers}</Text>
            <Text style={styles.statLabel}>Correct</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="close-circle" size={24} color={Colors.warning} />
            <Text style={styles.statValue}>{results.incorrectAnswers}</Text>
            <Text style={styles.statLabel}>Incorrect</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="time" size={24} color={Colors.primary} />
            <Text style={styles.statValue}>{Math.floor(results.timeTaken / 60)}m</Text>
            <Text style={styles.statLabel}>Time</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="flame" size={24} color={Colors.warning} />
            <Text style={styles.statValue}>{results.maxStreak}</Text>
            <Text style={styles.statLabel}>Best Streak</Text>
          </View>
        </View>

        {/* Level Progress */}
        <View style={styles.levelProgressCard}>
          <View style={styles.levelInfo}>
            <Text style={styles.levelText}>Level {level}</Text>
            <Text style={styles.levelPointsText}>{pointsToNextLevel} XP to Level {level + 1}</Text>
          </View>

          <View style={styles.progressBarContainer}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: levelProgressAnimation.current.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', `${levelProgress}%`],
                  }),
                },
              ]}
            />
          </View>
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabNavigation}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
            onPress={() => setActiveTab('overview')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
              {quizCopy.results.improvements}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'review' && styles.tabActive]}
            onPress={() => setActiveTab('review')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, activeTab === 'review' && styles.tabTextActive]}>
              {results.skippedAnswers === 0
                ? quizCopy.results.reviewIncorrect
                : quizCopy.results.reviewAll}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <View style={styles.tabContent}>
          {activeTab === 'overview' ? (
            <View style={styles.overviewContent}>
              <View style={styles.improvementSection}>
                <Text style={styles.sectionTitle}>{quizCopy.results.improvements}</Text>
                <Text style={styles.sectionText}>
                  Review your incorrect answers and focus on areas where you struggled.
                </Text>
              </View>

              <View style={styles.strengthSection}>
                <Text style={styles.sectionTitle}>{quizCopy.results.strengths}</Text>
                <Text style={styles.sectionText}>
                  You showed strong performance on topics where you had prior practice.
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.reviewContent}>
              <View style={styles.filterButtons}>
                <TouchableOpacity
                  style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
                  onPress={() => setFilter('all')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.filterButtonText}>All Answers</Text>
                </TouchableOpacity>

                {results.incorrectAnswers > 0 && (
                  <TouchableOpacity
                    style={[styles.filterButton, filter === 'incorrect' && styles.filterButtonActive]}
                    onPress={() => setFilter('incorrect')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.filterButtonText}>Incorrect Only</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.reviewPlaceholder}>
                <Ionicons name="list" size={48} color={Colors.text.tertiary} />
                <Text style={styles.reviewPlaceholderText}>Answer review coming soon</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Action Buttons */}
      <View style={[styles.actionButtons, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleShare}
          activeOpacity={0.8}
        >
          <Ionicons name="share" size={20} color={Colors.background.secondary} />
          <Text style={styles.actionButtonText} numberOfLines={1} ellipsizeMode="tail">{quizCopy.results.share}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.actionButtonSecondary]}
          onPress={handleTryAgain}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh" size={20} color={Colors.primary} />
          <Text style={styles.actionButtonText} numberOfLines={1} ellipsizeMode="tail">{quizCopy.results.tryAgain}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.actionButtonTertiary]}
          onPress={handleCreateNew}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color={Colors.primary} />
          <Text style={styles.actionButtonText} numberOfLines={1} ellipsizeMode="tail">{quizCopy.results.createNew}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeButton: {
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  upgradeButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upgradeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: 200,
  },
  scoreCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.15)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
  },
  circularProgress: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  circularProgressText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 36,
    fontWeight: '700',
  },
  performanceSection: {
    alignItems: 'center',
  },
  performanceMessage: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  pointsEarned: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  statCard: {
    width: (SCREEN_WIDTH - Spacing.md * 2) / 2 - Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  statValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  levelProgressCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  levelInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  levelText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  levelPointsText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.pill,
  },
  tabNavigation: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  tabContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  overviewContent: {
    gap: Spacing.lg,
  },
  improvementSection: {
    backgroundColor: Colors.warning + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  strengthSection: {
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  sectionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  reviewContent: {
    gap: Spacing.lg,
  },
  filterButtons: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
  },
  filterButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  reviewPlaceholder: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  reviewPlaceholderText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  actionButtons: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  actionButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.xs,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  actionButtonSecondary: {
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  actionButtonTertiary: {
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  actionButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
