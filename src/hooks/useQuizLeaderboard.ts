/**
 * Quiz Leaderboard Hook
 *
 * Custom hook for managing quiz leaderboard functionality:
 * - Fetch leaderboard data with time range filtering
 * - Manage loading and error states
 * - Handle time range changes
 * - Provide leaderboard data for UI components
 */

import { useState, useEffect, useCallback } from 'react';
import { leaderboardApi, mockLeaderboardData } from '@/lib/api/leaderboardApi';
import type {
  QuizLeaderboard,
  LeaderboardTimeRange,
  GetLeaderboardRequest,
  ScoreComparison,
} from '@/types/leaderboard.types';

interface UseQuizLeaderboardOptions {
  quizId?: string;
  courseId?: string;
  initialTimeRange?: LeaderboardTimeRange;
  autoFetch?: boolean;
  useMockData?: boolean; // For development/testing
}

interface UseQuizLeaderboardReturn {
  leaderboard: QuizLeaderboard | null;
  scoreComparison: ScoreComparison | null;
  currentTimeRange: LeaderboardTimeRange;
  loading: boolean;
  error: string | null;
  fetchLeaderboard: (timeRange?: LeaderboardTimeRange) => Promise<void>;
  fetchScoreComparison: () => Promise<void>;
  handleTimeRangeChange: (timeRange: LeaderboardTimeRange) => Promise<void>;
  retry: () => void;
  clearError: () => void;
}

export const useQuizLeaderboard = ({
  quizId,
  courseId,
  initialTimeRange = 'all',
  autoFetch = true,
  useMockData = false,
}: UseQuizLeaderboardOptions = {}): UseQuizLeaderboardReturn => {
  const [leaderboard, setLeaderboard] = useState<QuizLeaderboard | null>(null);
  const [scoreComparison, setScoreComparison] = useState<ScoreComparison | null>(null);
  const [currentTimeRange, setCurrentTimeRange] = useState<LeaderboardTimeRange>(initialTimeRange);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch leaderboard data
  const fetchLeaderboard = useCallback(async (timeRange?: LeaderboardTimeRange) => {
    if (!quizId && !courseId) {
      console.warn('[useQuizLeaderboard] No quizId or courseId provided');
      return;
    }

    const selectedTimeRange = timeRange || currentTimeRange;
    setLoading(true);
    setError(null);

    try {
      if (useMockData) {
        // Use mock data for development/testing
        console.log('[useQuizLeaderboard] Using mock leaderboard data');
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate network delay
        setLeaderboard(mockLeaderboardData.leaderboard as QuizLeaderboard);
      } else {
        // Fetch real data from API
        const request: GetLeaderboardRequest = {
          quizId,
          courseId,
          timeRange: selectedTimeRange,
          limit: 50,
          offset: 0,
        };

        const response = await leaderboardApi.getLeaderboard(request);

        if (response.success && response.leaderboard) {
          setLeaderboard(response.leaderboard);
          console.log('[useQuizLeaderboard] Leaderboard fetched successfully');
        } else {
          throw new Error(response.error || 'Failed to fetch leaderboard');
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      console.error('[useQuizLeaderboard] Error fetching leaderboard:', errorMessage);
    } finally {
      setLoading(false);
    }
  }, [quizId, courseId, currentTimeRange, useMockData]);

  // Fetch score comparison data
  const fetchScoreComparison = useCallback(async () => {
    if (!quizId) {
      console.warn('[useQuizLeaderboard] No quizId provided for score comparison');
      return;
    }

    try {
      if (useMockData) {
        // Use mock data for development/testing
        console.log('[useQuizLeaderboard] Using mock score comparison data');
        setScoreComparison(mockLeaderboardData.scoreComparison as ScoreComparison);
      } else {
        // Fetch real data from API
        const response = await leaderboardApi.getScoreComparison({
          quizId,
          includePeerComparison: false,
          peerLimit: 10,
        });

        if (response.success && response.comparison) {
          setScoreComparison(response.comparison);
          console.log('[useQuizLeaderboard] Score comparison fetched successfully');
        } else {
          throw new Error(response.error || 'Failed to fetch score comparison');
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('[useQuizLeaderboard] Error fetching score comparison:', errorMessage);
      // Don't set error state for score comparison - it's optional
    }
  }, [quizId, useMockData]);

  // Handle time range change
  const handleTimeRangeChange = useCallback(async (timeRange: LeaderboardTimeRange) => {
    setCurrentTimeRange(timeRange);
    await fetchLeaderboard(timeRange);
  }, [fetchLeaderboard]);

  // Retry fetching leaderboard
  const retry = useCallback(() => {
    setError(null);
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-fetch leaderboard on mount if enabled
  useEffect(() => {
    if (autoFetch && (quizId || courseId)) {
      fetchLeaderboard();
      fetchScoreComparison();
    }
  }, [autoFetch, quizId, courseId, fetchLeaderboard, fetchScoreComparison]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      console.log('[useQuizLeaderboard] Cleaning up');
    };
  }, []);

  return {
    leaderboard,
    scoreComparison,
    currentTimeRange,
    loading,
    error,
    fetchLeaderboard,
    fetchScoreComparison,
    handleTimeRangeChange,
    retry,
    clearError,
  };
};