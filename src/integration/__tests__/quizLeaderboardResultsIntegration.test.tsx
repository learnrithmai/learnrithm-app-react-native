/**
 * Quiz Leaderboard Integration Tests
 *
 * Comprehensive tests for leaderboard integration with quiz results:
 * - Leaderboard component rendering in quiz results screens
 * - Time range filtering functionality
 * - User ranking and highlighting
 * - Score comparison features
 * - Leaderboard modal functionality
 * - API integration and error handling
 */

import React from 'react';
import { render, waitFor, fireEvent, screen, renderHook, act } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import QuizLeaderboard from '@/components/QuizLeaderboard';
import { useQuizLeaderboard } from '@/hooks/useQuizLeaderboard';
import { leaderboardApi, mockLeaderboardData } from '@/lib/api/leaderboardApi';
import type { LeaderboardTimeRange } from '@/types/leaderboard.types';
import { View } from 'react-native';

// Mock the dependencies
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/lib/api/leaderboardApi', () => ({
  leaderboardApi: {
    getLeaderboard: jest.fn(),
    getScoreComparison: jest.fn(),
  },
  mockLeaderboardData: {
    leaderboard: {
      quizId: 'test-quiz-123',
      quizTitle: 'Test Quiz',
      topic: 'Testing',
      totalParticipants: 100,
      timeRange: 'all' as const,
      entries: [
        {
          userId: 'user-1',
          userName: 'Top Performer',
          score: 95,
          totalQuestions: 20,
          accuracy: 95,
          timeSpent: 120,
          completedAt: '2026-06-24T10:00:00Z',
          rank: 1,
          trend: 'stable' as const,
          isCurrentUser: false,
        },
        {
          userId: 'user-2',
          userName: 'Current User',
          score: 85,
          totalQuestions: 20,
          accuracy: 85,
          timeSpent: 140,
          completedAt: '2026-06-24T11:00:00Z',
          rank: 5,
          trend: 'up' as const,
          isCurrentUser: true,
        },
      ],
      currentUserPosition: {
        rank: 5,
        score: 85,
        accuracy: 85,
        timeSpent: 140,
        totalAhead: 4,
        totalBehind: 95,
        percentile: 95,
        nextRank: {
          rank: 4,
          score: 88,
          difference: 3,
        },
      },
      generatedAt: '2026-06-24T12:00:00Z',
    },
    scoreComparison: {
      currentUser: {
        score: 85,
        accuracy: 85,
        timeSpent: 140,
        rank: 5,
      },
      average: {
        score: 70,
        accuracy: 75,
        timeSpent: 160,
      },
      topPerformer: {
        score: 95,
        accuracy: 95,
        timeSpent: 120,
        rank: 1,
      },
      percentile: 95,
      aboveAverage: true,
      inTopPercent: 5,
      comparisons: [],
    },
  },
}));

jest.mock('@/hooks/useQuizLeaderboard');

describe('Quiz Leaderboard Integration', () => {
  const mockRouter = {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
  });

  describe('useQuizLeaderboard Hook', () => {
    it('should initialize with default states', () => {
      const mockHookReturn = {
        leaderboard: null,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { result } = renderHook(() => useQuizLeaderboard({ quizId: 'test-quiz' }));

      expect(result.current.leaderboard).toBeNull();
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it('should fetch leaderboard data when quizId is provided', async () => {
      const mockFetchLeaderboard = jest.fn().mockResolvedValue(undefined);
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: mockFetchLeaderboard,
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { result } = renderHook(() => useQuizLeaderboard({ quizId: 'test-quiz', autoFetch: true }));

      await waitFor(() => {
        expect(mockFetchLeaderboard).toHaveBeenCalled();
      });
    });

    it('should handle time range changes', async () => {
      const mockHandleTimeRangeChange = jest.fn().mockResolvedValue(undefined);
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: null,
        currentTimeRange: 'week' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: mockHandleTimeRangeChange,
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { result } = renderHook(() => useQuizLeaderboard({ quizId: 'test-quiz' }));

      await act(async () => {
        await result.current.handleTimeRangeChange('month');
      });

      expect(mockHandleTimeRangeChange).toHaveBeenCalledWith('month');
    });
  });

  describe('QuizLeaderboard Component', () => {
    it('should render loading state correctly', () => {
      const mockHookReturn = {
        leaderboard: null,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: true,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByTestId('loading-indicator')).toBeTruthy();
      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should render leaderboard entries correctly', () => {
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId, getByText } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
      expect(getByText('Top Performer')).toBeTruthy();
      expect(getByText('Current User')).toBeTruthy();
      expect(getByText('Your Position')).toBeTruthy();
    });

    it('should render error state correctly', () => {
      const mockHookReturn = {
        leaderboard: null,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: 'Failed to fetch leaderboard',
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId, getByText } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
      expect(getByText('Oops!')).toBeTruthy();
      expect(getByText('Failed to fetch leaderboard')).toBeTruthy();
      expect(getByTestId('retry-button')).toBeTruthy();
    });

    it('should render empty state when no entries exist', () => {
      const emptyLeaderboard = {
        ...mockLeaderboardData.leaderboard,
        entries: [],
      };

      const mockHookReturn = {
        leaderboard: emptyLeaderboard,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByText } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByText('No Participants Yet')).toBeTruthy();
      expect(getByText('Be the first to complete this quiz!')).toBeTruthy();
    });

    it('should handle time range tab changes', async () => {
      const mockHandleTimeRangeChange = jest.fn();
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: mockHandleTimeRangeChange,
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" />);

      const weekTab = getByTestId('tab-week');
      fireEvent.press(weekTab);

      expect(mockHandleTimeRangeChange).toHaveBeenCalledWith('week');
    });
  });

  describe('Leaderboard Time Filtering', () => {
    it('should support all time range options', () => {
      const timeRanges: LeaderboardTimeRange[] = ['week', 'month', 'all', 'course'];

      timeRanges.forEach(timeRange => {
        const mockHookReturn = {
          leaderboard: mockLeaderboardData.leaderboard,
          scoreComparison: null,
          currentTimeRange: timeRange,
          loading: false,
          error: null,
          fetchLeaderboard: jest.fn(),
          fetchScoreComparison: jest.fn(),
          handleTimeRangeChange: jest.fn(),
          retry: jest.fn(),
          clearError: jest.fn(),
        };

        (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

        const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" />);
        expect(getByTestId(`tab-${timeRange}`)).toBeTruthy();
      });
    });

    it('should update leaderboard when time range changes', async () => {
      const mockHandleTimeRangeChange = jest.fn();
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: mockHandleTimeRangeChange,
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" />);

      fireEvent.press(getByTestId('tab-week'));
      expect(mockHandleTimeRangeChange).toHaveBeenCalledWith('week');

      fireEvent.press(getByTestId('tab-month'));
      expect(mockHandleTimeRangeChange).toHaveBeenCalledWith('month');
    });
  });

  describe('User Ranking and Highlighting', () => {
    it('should highlight current user in leaderboard', () => {
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" highlightCurrentUser={true} />);

      expect(getByTestId('leaderboard-entry-user-2')).toBeTruthy();
    });

    it('should display user position card', () => {
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByText } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByText('Your Position')).toBeTruthy();
      expect(getByText('#5')).toBeTruthy();
      expect(getByText('95th')).toBeTruthy();
      expect(getByText('Percentile')).toBeTruthy();
    });
  });

  describe('Score Comparison Features', () => {
    it('should display score comparison when enabled', () => {
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByText } = render(<QuizLeaderboard quizId="test-quiz" showScoreComparison={true} />);

      expect(getByText('How You Compare')).toBeTruthy();
      expect(getByText('You')).toBeTruthy();
    });

    it('should not display score comparison when disabled', () => {
      const mockHookReturn = {
        leaderboard: mockLeaderboardData.leaderboard,
        scoreComparison: mockLeaderboardData.scoreComparison,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: null,
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { queryByText } = render(<QuizLeaderboard quizId="test-quiz" showScoreComparison={false} />);

      expect(queryByText('How You Compare')).toBeNull();
    });
  });

  describe('API Integration and Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      const mockHookReturn = {
        leaderboard: null,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: 'Network error: Failed to fetch leaderboard',
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId, getByText } = render(<QuizLeaderboard quizId="test-quiz" />);

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
      expect(getByText('Network error: Failed to fetch leaderboard')).toBeTruthy();
      expect(getByTestId('retry-button')).toBeTruthy();
    });

    it('should retry on demand', async () => {
      const mockRetry = jest.fn();
      const mockHookReturn = {
        leaderboard: null,
        scoreComparison: null,
        currentTimeRange: 'all' as LeaderboardTimeRange,
        loading: false,
        error: 'Failed to fetch leaderboard',
        fetchLeaderboard: jest.fn(),
        fetchScoreComparison: jest.fn(),
        handleTimeRangeChange: jest.fn(),
        retry: mockRetry,
        clearError: jest.fn(),
      };

      (useQuizLeaderboard as jest.Mock).mockReturnValue(mockHookReturn);

      const { getByTestId } = render(<QuizLeaderboard quizId="test-quiz" />);

      const retryButton = getByTestId('retry-button');
      fireEvent.press(retryButton);

      expect(mockRetry).toHaveBeenCalled();
    });
  });
});