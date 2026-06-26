/**
 * PerformanceInsights Component
 *
 * Displays performance insights including strengths, weaknesses, trends,
 * achievements, and recommendations in an organized, visually appealing format.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { PerformanceInsight as PerformanceInsightType, InsightSummary } from '@/types/analytics.types';

// ============================================================================
// TYPES
// ============================================================================

interface PerformanceInsightsProps {
  insights: PerformanceInsightType[];
  summary: InsightSummary;
  loading?: boolean;
  filter?: 'all' | 'strength' | 'weakness' | 'trend' | 'achievement' | 'recommendation';
  onInsightPress?: (insight: PerformanceInsightType) => void;
  style?: any;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const PerformanceInsights: React.FC<PerformanceInsightsProps> = ({
  insights,
  summary,
  loading = false,
  filter = 'all',
  onInsightPress,
  style,
}) => {
  const insets = useSafeAreaInsets();
  const [selectedFilter, setSelectedFilter] = useState(filter);

  const filteredInsights =
    selectedFilter === 'all'
      ? insights
      : insights.filter((insight) => insight.type === selectedFilter);

  if (loading) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading insights...</Text>
        </View>
      </View>
    );
  }

  if (!insights || insights.length === 0) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.emptyContainer}>
          <Ionicons name="bulb-outline" size={64} color={Colors.text.tertiary} />
          <Text style={styles.emptyTitle}>No insights available</Text>
          <Text style={styles.emptyText}>
            Complete more quizzes to see personalized insights
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]} testID="performance-insights-container">
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Performance Insights</Text>
        {summary && (
          <View style={styles.summaryBadge}>
            <Text style={styles.summaryText}>{summary.totalInsights} Insights</Text>
          </View>
        )}
      </View>

      {/* Priority Indicator */}
      {summary && summary.priority !== 'low' && (
        <View style={[styles.priorityBanner, getPriorityStyle(summary.priority)]}>
          <Ionicons
            name={summary.priority === 'high' ? 'warning' : 'information-circle'}
            size={20}
            color="white"
          />
          <Text style={styles.priorityText}>
            {summary.priority === 'high'
              ? 'High Priority: Focus on these areas'
              : 'Medium Priority: Areas for improvement'}
          </Text>
        </View>
      )}

      {/* Summary Stats */}
      {summary && (
        <View style={styles.summaryStats}>
          {summary.strengths > 0 && (
            <View style={styles.summaryStat}>
              <View style={[styles.statIcon, { backgroundColor: `${Colors.secondary}20` }]}>
                <Ionicons name="trending-up" size={16} color={Colors.secondary} />
              </View>
              <Text style={styles.statValue}>{summary.strengths}</Text>
              <Text style={styles.statLabel}>Strength</Text>
            </View>
          )}
          {summary.weaknesses > 0 && (
            <View style={styles.summaryStat}>
              <View style={[styles.statIcon, { backgroundColor: `${Colors.danger}20` }]}>
                <Ionicons name="trending-down" size={16} color={Colors.danger} />
              </View>
              <Text style={styles.statValue}>{summary.weaknesses}</Text>
              <Text style={styles.statLabel}>Weakness</Text>
            </View>
          )}
          {summary.recommendations > 0 && (
            <View style={styles.summaryStat}>
              <View style={[styles.statIcon, { backgroundColor: `${Colors.warning}20` }]}>
                <Ionicons name="bulb" size={16} color={Colors.warning} />
              </View>
              <Text style={styles.statValue}>{summary.recommendations}</Text>
              <Text style={styles.statLabel}>Tips</Text>
            </View>
          )}
        </View>
      )}

      {/* Filter Buttons */}
      <View style={styles.filterContainer}>
        <FilterButton
          title="All"
          active={selectedFilter === 'all'}
          onPress={() => setSelectedFilter('all')}
          count={insights.length}
        />
        <FilterButton
          title="Strengths"
          active={selectedFilter === 'strength'}
          onPress={() => setSelectedFilter('strength')}
          count={summary?.strengths || 0}
        />
        <FilterButton
          title="Weaknesses"
          active={selectedFilter === 'weakness'}
          onPress={() => setSelectedFilter('weakness')}
          count={summary?.weaknesses || 0}
        />
        <FilterButton
          title="Tips"
          active={selectedFilter === 'recommendation'}
          onPress={() => setSelectedFilter('recommendation')}
          count={summary?.recommendations || 0}
        />
      </View>

      {/* Insights List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {filteredInsights.length === 0 ? (
          <View style={styles.emptyFilterContainer}>
            <Text style={styles.emptyFilterText}>No insights for this filter</Text>
          </View>
        ) : (
          filteredInsights.map((insight, index) => (
            <InsightCard
              key={`${insight.type}-${insight.category}-${index}`}
              insight={insight}
              onPress={() => onInsightPress && onInsightPress(insight)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const FilterButton: React.FC<{
  title: string;
  active: boolean;
  onPress: () => void;
  count: number;
}> = ({ title, active, onPress, count }) => {
  return (
    <TouchableOpacity
      style={[styles.filterButton, active && styles.filterButtonActive]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={count === 0}
    >
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
        {title}
      </Text>
      {count > 0 && (
        <View style={[styles.filterCount, active && styles.filterCountActive]}>
          <Text style={[styles.filterCountText, active && styles.filterCountTextActive]}>
            {count}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const InsightCard: React.FC<{
  insight: PerformanceInsightType;
  onPress?: () => void;
}> = ({ insight, onPress }) => {
  const typeConfig = getTypeConfig(insight.type);

  return (
    <TouchableOpacity
      style={[styles.insightCard, typeConfig.borderStyle]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      {/* Header */}
      <View style={styles.insightHeader}>
        <View style={[styles.insightIcon, { backgroundColor: typeConfig.backgroundColor }]}>
          <Ionicons name={typeConfig.icon as any} size={24} color={typeConfig.color} />
        </View>
        <View style={styles.insightHeaderContent}>
          <View style={styles.insightTitleRow}>
            <Text style={styles.insightCategory}>{insight.category}</Text>
            {insight.priority && (
              <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(insight.priority) }]}>
                <Text style={styles.priorityBadgeText}>{insight.priority.toUpperCase()}</Text>
              </View>
            )}
          </View>
          <Text style={styles.insightTitle}>{insight.title}</Text>
        </View>
        {insight.trend && (
          <Ionicons
            name={getTrendIcon(insight.trend)}
            size={20}
            color={getTrendColor(insight.trend)}
          />
        )}
      </View>

      {/* Description */}
      {insight.description && (
        <Text style={styles.insightDescription}>{insight.description}</Text>
      )}

      {/* Footer */}
      <View style={styles.insightFooter}>
        {insight.value !== undefined && (
          <View style={styles.insightValue}>
            <Text style={[styles.insightValueText, { color: typeConfig.color }]}>
              {insight.value}
              {insight.type === 'strength' || insight.type === 'weakness' ? '%' : ''}
            </Text>
          </View>
        )}
        {insight.actionable && (
          <View style={styles.actionableBadge}>
            <Ionicons name="arrow-forward" size={16} color={Colors.primary} />
            <Text style={styles.actionableText}>Action required</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getTypeConfig(type: PerformanceInsightType['type']) {
  const configs = {
    strength: {
      icon: 'trending-up',
      color: Colors.secondary,
      backgroundColor: `${Colors.secondary}20`,
      borderStyle: { borderLeftWidth: 4, borderLeftColor: Colors.secondary },
    },
    weakness: {
      icon: 'trending-down',
      color: Colors.danger,
      backgroundColor: `${Colors.danger}20`,
      borderStyle: { borderLeftWidth: 4, borderLeftColor: Colors.danger },
    },
    trend: {
      icon: 'stats-chart',
      color: Colors.primary,
      backgroundColor: `${Colors.primary}20`,
      borderStyle: { borderLeftWidth: 4, borderLeftColor: Colors.primary },
    },
    achievement: {
      icon: 'trophy',
      color: '#FFD700',
      backgroundColor: 'rgba(255, 215, 0, 0.2)',
      borderStyle: { borderLeftWidth: 4, borderLeftColor: '#FFD700' },
    },
    recommendation: {
      icon: 'bulb',
      color: Colors.warning,
      backgroundColor: `${Colors.warning}20`,
      borderStyle: { borderLeftWidth: 4, borderLeftColor: Colors.warning },
    },
  };

  return configs[type];
}

function getPriorityColor(priority: 'high' | 'medium' | 'low'): string {
  const colors = {
    high: Colors.danger,
    medium: Colors.warning,
    low: Colors.secondary,
  };

  return `${colors[priority]}20`;
}

function getPriorityStyle(priority: 'high' | 'medium' | 'low') {
  return {
    backgroundColor: priority === 'high' ? Colors.danger : Colors.warning,
  };
}

function getTrendIcon(trend: 'up' | 'down' | 'stable'): 'arrow-up' | 'arrow-down' | 'remove' {
  const icons = {
    up: 'arrow-up',
    down: 'arrow-down',
    stable: 'remove',
  };

  return icons[trend];
}

function getTrendColor(trend: 'up' | 'down' | 'stable'): string {
  const colors = {
    up: Colors.secondary,
    down: Colors.danger,
    stable: Colors.text.secondary,
  };

  return colors[trend];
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
  },
  headerTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  summaryBadge: {
    backgroundColor: `${Colors.primary}20`,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
  },
  summaryText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  priorityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  priorityText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
    flex: 1,
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    marginTop: Spacing.xs,
  },
  summaryStat: {
    alignItems: 'center',
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  statValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  filterContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  filterButtonTextActive: {
    color: 'white',
    fontWeight: '600',
  },
  filterCount: {
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.pill,
    minWidth: 20,
    alignItems: 'center',
  },
  filterCountActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  filterCountText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  filterCountTextActive: {
    color: 'white',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  emptyFilterContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyFilterText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.tertiary,
  },
  insightCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.small,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  insightIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightHeaderContent: {
    flex: 1,
  },
  insightTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  insightCategory: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  priorityBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  priorityBadgeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  insightTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  insightDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  insightFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  insightValue: {
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  insightValueText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
  },
  actionableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  actionableText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
});
