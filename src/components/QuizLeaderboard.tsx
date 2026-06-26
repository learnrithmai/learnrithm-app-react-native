/**
 * Quiz Leaderboard Component
 *
 * Comprehensive leaderboard display featuring:
 * - Time-based filtering (weekly, monthly, all-time)
 * - Course rankings and top performers
 * - User position and score comparison
 * - Visual trend indicators and badges
 * - Smooth animations and transitions
 *
 * Editorial Learning Aesthetic:
 * - Clean, readable layout with clear hierarchy
 * - Celebratory design for top performers
 * - Encouraging messaging for user improvement
 * - Accessible and performant
 */

import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeInDown,
  FadeInUp,
  SlideInRight,
} from 'react-native-reanimated';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import type {
  QuizLeaderboard as QuizLeaderboardType,
  LeaderboardEntry,
  LeaderboardTimeRange,
  LeaderboardBadge,
  CurrentUserPosition,
} from '@/types/leaderboard.types';
import CachedAvatar from '@/components/CachedAvatar';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Fixed height for leaderboard entries to enable getItemLayout optimization
const LEADERBOARD_ENTRY_HEIGHT = 72; // Approximate height per entry

interface QuizLeaderboardProps {
  quizId?: string;
  leaderboard?: QuizLeaderboardType;
  loading?: boolean;
  error?: string | null;
  currentTimeRange?: LeaderboardTimeRange;
  onTimeRangeChange?: (timeRange: LeaderboardTimeRange) => void;
  onClose?: () => void;
  onRetry?: () => void;
  showScoreComparison?: boolean;
  maxEntries?: number;
  highlightCurrentUser?: boolean;
}

const TIME_RANGE_TABS: Array<{ value: LeaderboardTimeRange; label: string; icon: string }> = [
  { value: 'week', label: 'This Week', icon: 'calendar' },
  { value: 'month', label: 'This Month', icon: 'calendar-outline' },
  { value: 'all', label: 'All Time', icon: 'trophy' },
  { value: 'course', label: 'Course', icon: 'book' },
];

// Performance optimization: getItemLayout for fixed-size items
const getItemLayout = (data: any, index: number) => ({
  length: LEADERBOARD_ENTRY_HEIGHT,
  offset: LEADERBOARD_ENTRY_HEIGHT * index,
  index,
});

const QuizLeaderboardComponent = function QuizLeaderboard({
  quizId,
  leaderboard,
  loading = false,
  error = null,
  currentTimeRange = 'all',
  onTimeRangeChange,
  onClose,
  onRetry,
  showScoreComparison = true,
  maxEntries = 50,
  highlightCurrentUser = true,
}: QuizLeaderboardProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedTimeRange, setSelectedTimeRange] = useState<LeaderboardTimeRange>(currentTimeRange);

  const handleTimeRangeChange = useCallback((timeRange: LeaderboardTimeRange) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedTimeRange(timeRange);
    onTimeRangeChange?.(timeRange);
  }, [onTimeRangeChange]);

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getTrendIcon = (trend?: string): string => {
    switch (trend) {
      case 'up':
        return 'arrow-up';
      case 'down':
        return 'arrow-down';
      case 'stable':
        return 'remove';
      case 'new':
        return 'add';
      default:
        return 'remove';
    }
  };

  const getTrendColor = (trend?: string): string => {
    switch (trend) {
      case 'up':
        return Colors.secondary;
      case 'down':
        return Colors.error;
      case 'stable':
        return Colors.text.secondary;
      case 'new':
        return Colors.primary;
      default:
        return Colors.text.secondary;
    }
  };

  const renderBadge = (badge: LeaderboardBadge) => (
    <View key={badge.type} style={styles.badge}>
      <Ionicons name={badge.icon as any} size={12} color={Colors.primary} />
      <Text style={styles.badgeText}>{badge.title}</Text>
    </View>
  );

  const renderLeaderboardEntry = useCallback(({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isCurrentUser = item.isCurrentUser && highlightCurrentUser;
    const showRank = index < 3 || isCurrentUser; // Show top 3 and current user

    if (!showRank && !isCurrentUser) return null;

    return (
      <Animated.View
        entering={FadeInDown.delay(index * 50).springify()}
        testID={`leaderboard-entry-${item.userId}`}
        style={[
          styles.entry,
          isCurrentUser && styles.currentUserEntry,
        ]}
      >
        {/* Rank */}
        <View style={styles.entryRank}>
          <Text style={[styles.rankText, index === 0 && styles.firstPlace]}>
            #{item.rank}
          </Text>
          {item.trend && (
            <Ionicons
              name={getTrendIcon(item.trend) as any}
              size={14}
              color={getTrendColor(item.trend)}
              style={styles.trendIcon}
            />
          )}
        </View>

        {/* User Info */}
        <View style={styles.entryInfo}>
          <CachedAvatar
            uri={item.userAvatar}
            size={40}
            showPlaceholder={true}
            lazyLoad={true}
            accessibilityLabel={`Avatar for ${item.userName}`}
          />
          <View style={styles.entryDetails}>
            <Text style={[styles.userName, isCurrentUser && styles.currentUserText]}>
              {item.userName}
            </Text>
            {item.badges && item.badges.length > 0 && (
              <View style={styles.badges}>
                {item.badges.map(renderBadge)}
              </View>
            )}
          </View>
        </View>

        {/* Score */}
        <View style={styles.entryScore}>
          <Text style={styles.score}>{item.score}</Text>
          <Text style={styles.accuracy}>{item.accuracy}%</Text>
        </View>

        {/* Time */}
        <View style={styles.entryTime}>
          <Text style={styles.time}>{formatTime(item.timeSpent)}</Text>
        </View>
      </Animated.View>
    );
  }, [highlightCurrentUser]);

  const renderCurrentUserPosition = () => {
    if (!leaderboard?.currentUserPosition) return null;

    const { currentUserPosition } = leaderboard;

    return (
      <Animated.View entering={FadeInUp} style={styles.currentUserSection}>
        <View style={styles.positionCard}>
          <View style={styles.positionHeader}>
            <Text style={styles.positionTitle}>Your Position</Text>
            <View style={styles.rankBadge}>
              <Text style={styles.rankBadgeText}>#{currentUserPosition.rank}</Text>
            </View>
          </View>

          <View style={styles.positionStats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{currentUserPosition.percentile}th</Text>
              <Text style={styles.statLabel}>Percentile</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{currentUserPosition.score}</Text>
              <Text style={styles.statLabel}>Score</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{currentUserPosition.accuracy}%</Text>
              <Text style={styles.statLabel}>Accuracy</Text>
            </View>
          </View>

          {currentUserPosition.nextRank && (
            <View style={styles.nextRank}>
              <Ionicons name="trending-up" size={16} color={Colors.primary} />
              <Text style={styles.nextRankText}>
                {currentUserPosition.nextRank.difference} points to reach #{currentUserPosition.nextRank.rank}
              </Text>
            </View>
          )}

          {currentUserPosition.previousRank && (
            <View style={styles.rankChange}>
              <Ionicons
                name={currentUserPosition.previousRank.change > 0 ? 'arrow-up' : 'arrow-down'}
                size={14}
                color={currentUserPosition.previousRank.change > 0 ? Colors.secondary : Colors.error}
              />
              <Text style={styles.rankChangeText}>
                {currentUserPosition.previousRank.change > 0 ? 'Up ' : 'Down '}
                {Math.abs(currentUserPosition.previousRank.change)} positions
              </Text>
            </View>
          )}
        </View>
      </Animated.View>
    );
  };

  const renderScoreComparison = () => {
    if (!showScoreComparison || !leaderboard?.currentUserPosition) return null;

    const { currentUserPosition } = leaderboard;

    return (
      <Animated.View entering={SlideInRight} style={styles.comparisonSection}>
        <Text style={styles.sectionTitle}>How You Compare</Text>
        <View style={styles.comparisonCard}>
          <View style={styles.comparisonRow}>
            <Text style={styles.comparisonLabel}>You</Text>
            <View style={styles.comparisonBar}>
              <View
                style={[
                  styles.comparisonFill,
                  { width: `${currentUserPosition.percentile}%`, backgroundColor: Colors.primary },
                ]}
              />
            </View>
            <Text style={styles.comparisonValue}>{currentUserPosition.score} pts</Text>
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabs}
      contentContainerStyle={styles.tabsContent}
    >
      {TIME_RANGE_TABS.map((tab) => (
        <TouchableOpacity
          key={tab.value}
          testID={`tab-${tab.value}`}
          style={[styles.tab, selectedTimeRange === tab.value && styles.activeTab]}
          onPress={() => handleTimeRangeChange(tab.value)}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedTimeRange === tab.value }}
          accessibilityLabel={`View ${tab.label} leaderboard`}
        >
          <Ionicons
            name={tab.icon as any}
            size={16}
            color={selectedTimeRange === tab.value ? Colors.primary : Colors.text.secondary}
          />
          <Text
            style={[
              styles.tabText,
              selectedTimeRange === tab.value && styles.activeTabText,
            ]}
          >
            {tab.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderLoading = () => (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={Colors.primary} testID="loading-indicator" />
      <Text style={styles.loadingText}>Loading leaderboard...</Text>
    </View>
  );

  const renderError = () => (
    <View style={styles.centered}>
      <Ionicons name="alert-circle" size={48} color={Colors.error} />
      <Text style={styles.errorTitle}>Oops!</Text>
      <Text style={styles.errorMessage}>{error}</Text>
      {onRetry && (
        <TouchableOpacity
          testID="retry-button"
          style={styles.retryButton}
          onPress={onRetry}
          activeOpacity={0.8}
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.centered}>
      <Ionicons name="people-outline" size={48} color={Colors.text.secondary} />
      <Text style={styles.emptyTitle}>No Participants Yet</Text>
      <Text style={styles.emptyMessage}>Be the first to complete this quiz!</Text>
    </View>
  );

  // Loading state
  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]} testID="quiz-leaderboard">
        {renderLoading()}
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]} testID="quiz-leaderboard">
        {renderError()}
      </View>
    );
  }

  // Empty state
  if (!leaderboard || leaderboard.entries.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]} testID="quiz-leaderboard">
        {renderEmpty()}
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]} testID="quiz-leaderboard">
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title} accessibilityLabel="Quiz leaderboard">
            Leaderboard
          </Text>
          <Text style={styles.subtitle}>
            {leaderboard.totalParticipants} participants
          </Text>
        </View>
        {onClose && (
          <TouchableOpacity
            testID="close-button"
            style={styles.closeButton}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      {renderTabs()}

      {/* Current User Position */}
      {renderCurrentUserPosition()}

      {/* Score Comparison */}
      {renderScoreComparison()}

      {/* Leaderboard Entries */}
      <View style={styles.entriesList}>
        <Text style={styles.sectionTitle}>Top Performers</Text>
        <FlatList
          data={leaderboard.entries.slice(0, maxEntries)}
          renderItem={renderLeaderboardEntry}
          keyExtractor={(item) => item.userId}
          getItemLayout={getItemLayout}
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          initialNumToRender={10}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.entriesContent}
        />
      </View>
    </View>
  );
};

// Memoized component with custom comparison to prevent unnecessary re-renders
export default memo(QuizLeaderboardComponent, (prevProps, nextProps) => {
  // Only re-render if these key props change
  return (
    prevProps.quizId === nextProps.quizId &&
    prevProps.loading === nextProps.loading &&
    prevProps.error === nextProps.error &&
    prevProps.currentTimeRange === nextProps.currentTimeRange &&
    prevProps.leaderboard === nextProps.leaderboard &&
    prevProps.showScoreComparison === nextProps.showScoreComparison &&
    prevProps.maxEntries === nextProps.maxEntries &&
    prevProps.highlightCurrentUser === nextProps.highlightCurrentUser
    // Note: we intentionally exclude callbacks (onTimeRangeChange, onClose, onRetry)
    // as they should be stable references from parent
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontFamily: Typography.display.fontFamily,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  subtitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  closeButton: {
    padding: Spacing.sm,
  },
  tabs: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  tabsContent: {
    paddingRight: Spacing.md,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginRight: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  activeTab: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  tabText: {
    marginLeft: Spacing.xs,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  activeTabText: {
    color: Colors.primary,
    fontWeight: '600',
  },
  currentUserSection: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  positionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.medium,
  },
  positionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  positionTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  rankBadge: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  rankBadgeText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '700',
    color: Colors.text.inverse,
  },
  positionStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.primary,
  },
  statLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.ui.divider,
  },
  nextRank: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  nextRankText: {
    marginLeft: Spacing.sm,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  rankChange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  rankChangeText: {
    marginLeft: Spacing.xs,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  comparisonSection: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  comparisonCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.medium,
  },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  comparisonLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    width: 60,
  },
  comparisonBar: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    marginHorizontal: Spacing.md,
    overflow: 'hidden',
  },
  comparisonFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
  comparisonValue: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
    width: 60,
    textAlign: 'right',
  },
  entriesList: {
    flex: 1,
  },
  entriesContent: {
    paddingBottom: Spacing.xl * 2,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    borderRadius: BorderRadius.lg,
    ...Shadows.medium,
  },
  currentUserEntry: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  entryRank: {
    alignItems: 'center',
    width: 50,
  },
  rankText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  firstPlace: {
    fontSize: Typography.body.fontSize.large,
    color: Colors.warning,
  },
  trendIcon: {
    marginTop: Spacing.xs,
  },
  entryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: Spacing.md,
  },
  avatarPlaceholder: {
    backgroundColor: Colors.ui.divider,
    justifyContent: 'center',
    alignItems: 'center',
  },
  entryDetails: {
    flex: 1,
  },
  userName: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  currentUserText: {
    color: Colors.primary,
  },
  badges: {
    flexDirection: 'row',
    marginTop: Spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    marginRight: Spacing.xs,
  },
  badgeText: {
    marginLeft: 4,
    fontFamily: Typography.body.fontFamily,
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primary,
  },
  entryScore: {
    alignItems: 'flex-end',
    marginRight: Spacing.md,
  },
  score: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.primary,
  },
  accuracy: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  entryTime: {
    alignItems: 'flex-end',
    width: 50,
  },
  time: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  loadingText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  errorTitle: {
    fontFamily: Typography.display.fontFamily,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '700',
    color: Colors.text.primary,
    marginTop: Spacing.lg,
  },
  errorMessage: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.lg * 2,
    paddingVertical: Spacing.md,
    marginTop: Spacing.lg,
  },
  retryButtonText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.inverse,
  },
  emptyTitle: {
    fontFamily: Typography.display.fontFamily,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '700',
    color: Colors.text.primary,
    marginTop: Spacing.lg,
  },
  emptyMessage: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});
