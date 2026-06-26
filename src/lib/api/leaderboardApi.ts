/**
 * Quiz Leaderboard API Service
 *
 * Provides methods for fetching quiz leaderboards, course rankings,
 * score comparisons, and top performers data.
 */

import { apiClient } from './client';
import type {
  GetLeaderboardRequest,
  GetLeaderboardResponse,
  GetCourseRankingsRequest,
  GetCourseRankingsResponse,
  GetScoreComparisonRequest,
  GetScoreComparisonResponse,
  GetTopPerformersRequest,
  GetTopPerformersResponse,
  GetTimeBasedLeaderboardRequest,
  GetTimeBasedLeaderboardResponse,
} from '@/types/leaderboard.types';

/**
 * Quiz Leaderboard API
 */
export const leaderboardApi = {
  /**
   * Get quiz leaderboard with optional time range filtering
   */
  getLeaderboard: async (
    request: GetLeaderboardRequest = {}
  ): Promise<GetLeaderboardResponse> => {
    try {
      const { quizId, courseId, timeRange = 'all', limit = 50, offset = 0 } = request;

      const params = new URLSearchParams({
        timeRange,
        limit: limit.toString(),
        offset: offset.toString(),
      });

      if (quizId) params.append('quizId', quizId);
      if (courseId) params.append('courseId', courseId);

      const response = await apiClient.get(`/quiz/leaderboard?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching leaderboard:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch leaderboard',
      };
    }
  },

  /**
   * Get course rankings across all courses or specific course
   */
  getCourseRankings: async (
    request: GetCourseRankingsRequest = {}
  ): Promise<GetCourseRankingsResponse> => {
    try {
      const { timeRange = 'all', limit = 20 } = request;

      const params = new URLSearchParams({
        timeRange,
        limit: limit.toString(),
      });

      const response = await apiClient.get(`/quiz/leaderboard/courses?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching course rankings:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch course rankings',
      };
    }
  },

  /**
   * Get score comparison for user against average and top performers
   */
  getScoreComparison: async (
    request: GetScoreComparisonRequest
  ): Promise<GetScoreComparisonResponse> => {
    try {
      const { quizId, includePeerComparison = false, peerLimit = 10 } = request;

      const params = new URLSearchParams({
        includePeerComparison: includePeerComparison.toString(),
        peerLimit: peerLimit.toString(),
      });

      const response = await apiClient.get(
        `/quiz/leaderboard/comparison/${quizId}?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching score comparison:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch score comparison',
      };
    }
  },

  /**
   * Get top performers across all quizzes or filtered by topic
   */
  getTopPerformers: async (
    request: GetTopPerformersRequest = {}
  ): Promise<GetTopPerformersResponse> => {
    try {
      const { timeRange = 'all', limit = 20, topic } = request;

      const params = new URLSearchParams({
        timeRange,
        limit: limit.toString(),
      });

      if (topic) params.append('topic', topic);

      const response = await apiClient.get(`/quiz/leaderboard/top-performers?${params.toString()}`);
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching top performers:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch top performers',
      };
    }
  },

  /**
   * Get time-based leaderboard (weekly, monthly, etc.)
   */
  getTimeBasedLeaderboard: async (
    request: GetTimeBasedLeaderboardRequest
  ): Promise<GetTimeBasedLeaderboardResponse> => {
    try {
      const { timeRange, quizId, courseId, limit = 50 } = request;

      const params = new URLSearchParams({
        timeRange,
        limit: limit.toString(),
      });

      if (quizId) params.append('quizId', quizId);
      if (courseId) params.append('courseId', courseId);

      const response = await apiClient.get(
        `/quiz/leaderboard/time-based?${params.toString()}`
      );
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching time-based leaderboard:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch time-based leaderboard',
      };
    }
  },

  /**
   * Get user's leaderboard position across different time ranges
   */
  getUserPosition: async (quizId: string): Promise<{
    success: boolean;
    positions?: Array<{
      timeRange: string;
      rank: number;
      score: number;
      totalParticipants: number;
    }>;
    error?: string;
  }> => {
    try {
      const response = await apiClient.get(`/quiz/leaderboard/user-position/${quizId}`);
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching user position:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch user position',
      };
    }
  },

  /**
   * Get leaderboard for a specific course
   */
  getCourseLeaderboard: async (
    courseId: string,
    timeRange: string = 'all'
  ): Promise<GetLeaderboardResponse> => {
    try {
      const response = await apiClient.get(
        `/quiz/leaderboard/course/${courseId}?timeRange=${timeRange}`
      );
      return response.data;
    } catch (error) {
      console.error('[Leaderboard API] Error fetching course leaderboard:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch course leaderboard',
      };
    }
  },
};

/**
 * Mock data for development/testing
 * TODO: Remove when backend is ready
 */
export const mockLeaderboardData = {
  leaderboard: {
    quizId: 'quiz-123',
    quizTitle: 'Introduction to React',
    topic: 'Programming',
    totalParticipants: 156,
    timeRange: 'all' as const,
    entries: [
      {
        userId: 'user-1',
        userName: 'Sarah Chen',
        userAvatar: 'https://i.pravatar.cc/150?u=1',
        score: 95,
        totalQuestions: 20,
        accuracy: 95,
        timeSpent: 180,
        completedAt: '2026-06-24T10:30:00Z',
        rank: 1,
        trend: 'stable',
        badges: [
          {
            type: 'top_performer',
            title: 'Top Performer',
            description: 'Highest score this week',
            icon: 'trophy',
          },
        ],
      },
      {
        userId: 'user-2',
        userName: 'Marcus Johnson',
        userAvatar: 'https://i.pravatar.cc/150?u=2',
        score: 92,
        totalQuestions: 20,
        accuracy: 92,
        timeSpent: 195,
        completedAt: '2026-06-24T11:45:00Z',
        rank: 2,
        trend: 'up',
        previousRank: 3,
      },
      {
        userId: 'user-3',
        userName: 'Emma Williams',
        userAvatar: 'https://i.pravatar.cc/150?u=3',
        score: 88,
        totalQuestions: 20,
        accuracy: 88,
        timeSpent: 210,
        completedAt: '2026-06-24T12:00:00Z',
        rank: 3,
        trend: 'down',
        previousRank: 2,
      },
    ],
    currentUserPosition: {
      rank: 15,
      score: 78,
      accuracy: 78,
      timeSpent: 240,
      totalAhead: 14,
      totalBehind: 141,
      percentile: 91,
      nextRank: {
        rank: 14,
        score: 80,
        difference: 2,
      },
      previousRank: {
        rank: 18,
        change: 3,
      },
    },
    generatedAt: new Date().toISOString(),
  },
  courseRankings: [
    {
      courseId: 'course-1',
      courseTitle: 'React Fundamentals',
      topic: 'Programming',
      participantCount: 342,
      averageScore: 75,
      topScore: 98,
      userRank: 45,
      userScore: 82,
      trend: 'improving',
      difficulty: 'medium',
    },
    {
      courseId: 'course-2',
      courseTitle: 'JavaScript Advanced',
      topic: 'Programming',
      participantCount: 256,
      averageScore: 68,
      topScore: 95,
      userRank: 32,
      userScore: 74,
      trend: 'stable',
      difficulty: 'hard',
    },
  ],
  scoreComparison: {
    currentUser: {
      score: 78,
      accuracy: 78,
      timeSpent: 240,
      rank: 15,
    },
    average: {
      score: 65,
      accuracy: 68,
      timeSpent: 280,
    },
    topPerformer: {
      score: 95,
      accuracy: 95,
      timeSpent: 180,
      rank: 1,
    },
    percentile: 91,
    aboveAverage: true,
    inTopPercent: 10,
    comparisons: [
      {
        metric: 'score',
        label: 'Score',
        userValue: 78,
        averageValue: 65,
        topValue: 95,
        difference: 13,
        percentDifference: 20,
        rank: 15,
        betterThanAverage: true,
      },
      {
        metric: 'accuracy',
        label: 'Accuracy',
        userValue: 78,
        averageValue: 68,
        topValue: 95,
        difference: 10,
        percentDifference: 14.7,
        rank: 18,
        betterThanAverage: true,
      },
      {
        metric: 'time',
        label: 'Time',
        userValue: 240,
        averageValue: 280,
        topValue: 180,
        difference: -40,
        percentDifference: -14.3,
        rank: 12,
        betterThanAverage: true,
      },
    ],
  },
  topPerformers: {
    timeRange: 'week' as const,
    performers: [
      {
        userId: 'user-1',
        userName: 'Sarah Chen',
        userAvatar: 'https://i.pravatar.cc/150?u=1',
        totalScore: 2850,
        quizzesTaken: 15,
        averageAccuracy: 94,
        averageTime: 185,
        bestTopic: 'React',
        achievements: [
          {
            id: 'ach-1',
            type: 'highest_score',
            title: 'Highest Score',
            description: 'Achieved perfect score on 3 quizzes',
            date: '2026-06-24T10:30:00Z',
            icon: 'star',
          },
        ],
        rank: 1,
      },
      {
        userId: 'user-2',
        userName: 'Marcus Johnson',
        userAvatar: 'https://i.pravatar.cc/150?u=2',
        totalScore: 2650,
        quizzesTaken: 14,
        averageAccuracy: 91,
        averageTime: 195,
        bestTopic: 'JavaScript',
        achievements: [],
        rank: 2,
      },
    ],
    generatedAt: new Date().toISOString(),
  },
  timeBasedLeaderboard: {
    timeRange: 'week' as const,
    period: {
      start: '2026-06-17T00:00:00Z',
      end: '2026-06-24T23:59:59Z',
      label: 'June 17-23, 2026',
    },
    previousPeriod: {
      start: '2026-06-10T00:00:00Z',
      end: '2026-06-16T23:59:59Z',
      label: 'June 10-16, 2026',
    },
    entries: [],
    summary: {
      totalParticipants: 89,
      averageScore: 72,
      topScore: 95,
      mostActive: 'React',
      averageImprovement: 8.5,
    },
    generatedAt: new Date().toISOString(),
  },
};
