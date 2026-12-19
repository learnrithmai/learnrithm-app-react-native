/**
 * Quiz Leaderboard Screen
 *
 * Displays comprehensive leaderboard for a quiz session including:
 * - Time-based filtering (weekly, monthly, all-time)
 * - User position and rankings
 * - Score comparison with peers
 * - Top performers display
 *
 * Navigation target from QuizResultDisplay component
 */

import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QuizLeaderboard from '@/components/QuizLeaderboard';
import { leaderboardApi } from '@/lib/api/leaderboardApi';
import type { LeaderboardTimeRange, QuizLeaderboard as QuizLeaderboardType } from '@/types/leaderboard.types';
import { haptic } from '@/lib/haptics';

export default function QuizLeaderboardScreen() {
  const { sessionCode } = useLocalSearchParams<{ sessionCode: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [leaderboard, setLeaderboard] = useState<QuizLeaderboardType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTimeRange, setCurrentTimeRange] = useState<LeaderboardTimeRange>('all');

  useEffect(() => {
    if (sessionCode) {
      fetchLeaderboard(currentTimeRange);
    }
  }, [sessionCode, currentTimeRange]);

  const fetchLeaderboard = async (timeRange: LeaderboardTimeRange) => {
    try {
      setLoading(true);
      setError(null);

      const response = await leaderboardApi.getLeaderboard({
        quizId: sessionCode,
        timeRange,
        limit: 50,
      });

      if (response.success && response.leaderboard) {
        setLeaderboard(response.leaderboard);
      } else {
        setError(response.error || 'Failed to load leaderboard');
      }
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
      setError('Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  const handleTimeRangeChange = (timeRange: LeaderboardTimeRange) => {
    haptic.select();
    setCurrentTimeRange(timeRange);
  };

  const handleClose = () => {
    haptic.tap();
    router.back();
  };

  const handleRetry = () => {
    haptic.tap();
    fetchLeaderboard(currentTimeRange);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <QuizLeaderboard
        quizId={sessionCode}
        leaderboard={leaderboard}
        loading={loading}
        error={error}
        currentTimeRange={currentTimeRange}
        onTimeRangeChange={handleTimeRangeChange}
        onClose={handleClose}
        onRetry={handleRetry}
        showScoreComparison={true}
        highlightCurrentUser={true}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F0',
  },
});
