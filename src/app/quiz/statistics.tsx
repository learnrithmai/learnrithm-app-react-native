/**
 * Quiz Statistics Dashboard Screen
 *
 * Main screen for viewing comprehensive quiz performance statistics
 * including trends, time analysis, topic mastery, and personal bests.
 */

import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors, BorderRadius } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { QuizStatisticsDashboard } from '@/components/QuizStatisticsDashboard';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { haptic } from '@/lib/haptics';

export default function QuizStatisticsScreen() {
  const { isLoading: isAuthLoading, isAuthenticated } = useProtectedRoute();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams();

  const handleTimeRangeChange = (range: string) => {
    haptic.select();
    console.log('Time range changed:', range);
  };

  const handleTopicFilter = (topics: string[]) => {
    haptic.select();
    console.log('Topic filter:', topics);
  };

  const handleRefresh = () => {
    haptic.tap();
    console.log('Refresh statistics');
  };

  if (isAuthLoading) {
    return null; // or show loading spinner
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            haptic.tap();
            router.back();
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
      </View>

      {/* Statistics Dashboard */}
      <QuizStatisticsDashboard
        userId={user?.id}
        onTimeRangeChange={handleTimeRangeChange}
        onTopicFilter={handleTopicFilter}
        onRefresh={handleRefresh}
        style={styles.dashboard}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.ui.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${Colors.primary}20`,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headerText: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  titleLabel: {
    flex: 1,
  },
  titleLabelText: {
    height: 24,
    backgroundColor: Colors.text.primary,
    borderRadius: BorderRadius.sm,
    width: 150,
  },
  titleBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    backgroundColor: `${Colors.success}20`,
    marginLeft: Spacing.sm,
  },
  titleBadgeText: {
    height: 16,
    backgroundColor: Colors.success,
    borderRadius: BorderRadius.sm,
    width: 60,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subtitleBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    backgroundColor: `${Colors.text.tertiary}20`,
  },
  dashboard: {
    flex: 1,
  },
});