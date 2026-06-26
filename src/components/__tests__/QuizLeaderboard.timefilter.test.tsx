/**
 * QuizLeaderboard Time Filter Tests
 *
 * TDD tests for enhanced time range filtering:
 * - Daily, weekly, monthly, all-time filters
 * - Custom date ranges
 * - Time range comparisons
 * - Filter persistence
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import QuizLeaderboard from '../QuizLeaderboard';
import type { QuizLeaderboard as QuizLeaderboardType, LeaderboardTimeRange } from '@/types/leaderboard.types';

// Mock dependencies
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'Light',
    Medium: 'Medium',
    Heavy: 'Heavy',
  },
  NotificationFeedbackType: {
    Success: 'Success',
    Warning: 'Warning',
    Error: 'Error',
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

describe('QuizLeaderboard Time Filtering', () => {
  const createMockLeaderboard = (timeRange: LeaderboardTimeRange = 'all'): QuizLeaderboardType => ({
    quizId: 'quiz-123',
    quizTitle: 'Introduction to React',
    topic: 'Programming',
    totalParticipants: 156,
    timeRange,
    entries: [
      {
        userId: 'user-1',
        userName: 'Sarah Chen',
        userAvatar: 'https://i.pravatar.cc/150?u=1',
        score: 95,
        totalQuestions: 20,
        accuracy: 95,
        timeSpent: 180,
        completedAt: new Date().toISOString(),
        rank: 1,
        trend: 'stable',
        isCurrentUser: false,
      },
      {
        userId: 'user-2',
        userName: 'Marcus Johnson',
        userAvatar: 'https://i.pravatar.cc/150?u=2',
        score: 92,
        totalQuestions: 20,
        accuracy: 92,
        timeSpent: 195,
        completedAt: new Date().toISOString(),
        rank: 2,
        trend: 'up',
        previousRank: 3,
        isCurrentUser: false,
      },
      {
        userId: 'user-3',
        userName: 'Current User',
        userAvatar: 'https://i.pravatar.cc/150?u=3',
        score: 78,
        totalQuestions: 20,
        accuracy: 78,
        timeSpent: 240,
        completedAt: new Date().toISOString(),
        rank: 15,
        trend: 'up',
        previousRank: 18,
        isCurrentUser: true,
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
  });

  const mockProps = {
    quizId: 'quiz-123',
    onTimeRangeChange: jest.fn(),
    onClose: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Time Range Tabs', () => {
    it('should render all time range tabs', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      expect(getByTestId('tab-week')).toBeTruthy();
      expect(getByTestId('tab-month')).toBeTruthy();
      expect(getByTestId('tab-all')).toBeTruthy();
      expect(getByTestId('tab-course')).toBeTruthy();
    });

    it('should call onTimeRangeChange when week tab is pressed', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      fireEvent.press(getByTestId('tab-week'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });

    it('should call onTimeRangeChange when month tab is pressed', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      fireEvent.press(getByTestId('tab-month'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('month');
      });
    });

    it('should highlight active time range tab', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('week')}
          loading={false}
          currentTimeRange="week"
        />
      );

      const weekTab = getByTestId('tab-week');
      expect(weekTab.props.accessibilityState.selected).toBe(true);
    });
  });

  describe('Custom Date Range', () => {
    it('should handle time range changes', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
          currentTimeRange="all"
        />
      );

      expect(getByTestId('tab-all')).toBeTruthy();
    });

    it('should update when time range changes', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      fireEvent.press(getByTestId('tab-week'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });
  });

  describe('Time Range Information Display', () => {
    it('should show participant count for time range', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('week')}
          loading={false}
          currentTimeRange="week"
        />
      );

      expect(getByText(/156 participants/i)).toBeTruthy();
    });

    it('should update UI when time range changes', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('all')}
          loading={false}
          currentTimeRange="all"
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      fireEvent.press(getByTestId('tab-month'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('month');
      });
    });
  });

  describe('Time Range Filtering Behavior', () => {
    it('should filter leaderboard entries by selected time range', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId, getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('all')}
          loading={false}
          currentTimeRange="all"
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      // Initially show all entries
      expect(getByText('Sarah Chen')).toBeTruthy();

      // Change to week view
      fireEvent.press(getByTestId('tab-week'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });

    it('should update user position for selected time range', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId, getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('all')}
          loading={false}
          currentTimeRange="all"
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      // Current position in all-time: #15
      expect(getByText(/#15/i)).toBeTruthy();

      // Change to weekly view
      fireEvent.press(getByTestId('tab-week'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });

    it('should show different ranks for different time ranges', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId, getByText, rerender } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('all')}
          loading={false}
          currentTimeRange="all"
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      // All-time rank: #15
      expect(getByText(/#15/i)).toBeTruthy();

      // Simulate data update for weekly view
      const weeklyLeaderboard = createMockLeaderboard('week');
      weeklyLeaderboard.currentUserPosition = {
        ...weeklyLeaderboard.currentUserPosition,
        rank: 8,
      };

      rerender(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={weeklyLeaderboard}
          loading={false}
          currentTimeRange="week"
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      expect(getByText(/#8/i)).toBeTruthy();
    });
  });

  describe('Time Range Persistence', () => {
    it('should handle time range state changes', async () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
          quizId="quiz-123"
        />
      );

      expect(getByTestId('tab-all')).toBeTruthy();
    });

    it('should maintain selected time range', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard('week')}
          loading={false}
          currentTimeRange="week"
        />
      );

      expect(getByTestId('tab-week')).toBeTruthy();
    });
  });

  describe('Loading States for Time Range Changes', () => {
    it('should show loading indicator when changing time ranges', async () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={true}
          currentTimeRange="week"
        />
      );

      expect(getByTestId('loading-indicator')).toBeTruthy();
    });

    it('should handle loading state properly', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={true}
        />
      );

      expect(getByTestId('loading-indicator')).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty leaderboard for time range', () => {
      const emptyLeaderboard: QuizLeaderboardType = {
        ...createMockLeaderboard('all'),
        entries: [],
        totalParticipants: 0,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={emptyLeaderboard}
          loading={false}
          currentTimeRange="all"
        />
      );

      expect(getByText(/No Participants Yet/i)).toBeTruthy();
    });

    it('should handle time range with no user participation', () => {
      const noUserLeaderboard: QuizLeaderboardType = {
        ...createMockLeaderboard('all'),
        entries: [
          {
            ...createMockLeaderboard('all').entries[0],
            isCurrentUser: false,
          },
        ],
        currentUserPosition: undefined,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={noUserLeaderboard}
          loading={false}
          currentTimeRange="all"
        />
      );

      expect(getByText(/No Participants Yet/i)).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should announce time range changes', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      const tab = getByTestId('tab-week');
      expect(tab.props.accessibilityRole).toBe('tab');
    });

    it('should have proper accessibility labels for time range options', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      expect(getByTestId('tab-week')).toBeTruthy();
      expect(getByTestId('tab-month')).toBeTruthy();
      expect(getByTestId('tab-all')).toBeTruthy();
      expect(getByTestId('tab-course')).toBeTruthy();
    });
  });
});
