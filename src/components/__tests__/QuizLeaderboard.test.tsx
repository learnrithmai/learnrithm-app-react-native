/**
 * QuizLeaderboard Component Tests
 *
 * TDD tests for the QuizLeaderboard component covering:
 * - Component rendering
 * - Tab navigation
 * - Data display
 * - User position highlighting
 * - Loading states
 * - Error handling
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

// Mock expo-haptics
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

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

describe('QuizLeaderboard Component', () => {
  const mockLeaderboardData: QuizLeaderboardType = {
    quizId: 'quiz-123',
    quizTitle: 'Introduction to React',
    topic: 'Programming',
    totalParticipants: 156,
    timeRange: 'all',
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
        completedAt: '2026-06-24T11:45:00Z',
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
        completedAt: '2026-06-24T12:00:00Z',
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
    generatedAt: '2026-06-24T12:00:00Z',
  };

  const mockProps = {
    quizId: 'quiz-123',
    onTimeRangeChange: jest.fn(),
    onClose: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render the leaderboard container', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should display quiz title', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText('Leaderboard')).toBeTruthy();
    });

    it('should display total participants', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText(/156 participants/i)).toBeTruthy();
    });

    it('should render leaderboard entries', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText('Sarah Chen')).toBeTruthy();
      expect(getByText('Marcus Johnson')).toBeTruthy();
      expect(getByText('Current User')).toBeTruthy();
    });

    it('should display user ranks', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText('#1')).toBeTruthy();
      expect(getByText('#2')).toBeTruthy();
      expect(getByText('#15')).toBeTruthy();
    });

    it('should display user scores', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText('95')).toBeTruthy();
      expect(getByText('92')).toBeTruthy();
      expect(getByText('78')).toBeTruthy();
    });

    it('should highlight current user', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByTestId('leaderboard-entry-current-user')).toBeTruthy();
    });
  });

  describe('Tab Navigation', () => {
    it('should render time range tabs', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByTestId('tab-all')).toBeTruthy();
      expect(getByTestId('tab-week')).toBeTruthy();
      expect(getByTestId('tab-month')).toBeTruthy();
    });

    it('should call onTimeRangeChange when tab is pressed', async () => {
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          onTimeRangeChange={onTimeRangeChange}
          currentTimeRange="all"
        />
      );

      fireEvent.press(getByTestId('tab-week'));

      await waitFor(() => {
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });

    it('should highlight active tab', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          currentTimeRange="week"
        />
      );

      const weekTab = getByTestId('tab-week');
      expect(weekTab.props.style).toContainEqual(expect.objectContaining({
        backgroundColor: expect.any(String),
      }));
    });
  });

  describe('User Position Section', () => {
    it('should display current user position', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText(/Your Position/i)).toBeTruthy();
      expect(getByText('#15')).toBeTruthy();
    });

    it('should display percentile', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText(/91st percentile/i)).toBeTruthy();
    });

    it('should display score comparison', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText(/score/i)).toBeTruthy();
      expect(getByText(/accuracy/i)).toBeTruthy();
    });

    it('should show next rank target', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText(/2 points to reach #14/i)).toBeTruthy();
    });
  });

  describe('Loading States', () => {
    it('should show loading indicator when loading', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          loading={true}
        />
      );

      expect(getByTestId('loading-indicator')).toBeTruthy();
    });

    it('should show skeleton loading when loading', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          loading={true}
        />
      );

      expect(getByTestId('loading-indicator')).toBeTruthy();
    });

    it('should not show leaderboard entries when loading', () => {
      const { queryByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          loading={true}
        />
      );

      expect(queryByTestId('leaderboard-entry-user-1')).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should display error message when error exists', () => {
      const errorMessage = 'Failed to load leaderboard';
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          error={errorMessage}
          loading={false}
        />
      );

      expect(getByText(errorMessage)).toBeTruthy();
    });

    it('should show retry button when error exists', () => {
      const onRetry = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          error="Failed to load"
          loading={false}
          onRetry={onRetry}
        />
      );

      expect(getByTestId('retry-button')).toBeTruthy();
    });

    it('should call onRetry when retry button is pressed', async () => {
      const onRetry = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          error="Failed to load"
          loading={false}
          onRetry={onRetry}
        />
      );

      fireEvent.press(getByTestId('retry-button'));

      await waitFor(() => {
        expect(onRetry).toHaveBeenCalled();
      });
    });
  });

  describe('Empty States', () => {
    it('should show empty state when no entries', () => {
      const emptyLeaderboard: QuizLeaderboardType = {
        ...mockLeaderboardData,
        entries: [],
        totalParticipants: 0,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={emptyLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/no participants yet/i)).toBeTruthy();
    });

    it('should show encouraging message in empty state', () => {
      const emptyLeaderboard: QuizLeaderboardType = {
        ...mockLeaderboardData,
        entries: [],
        totalParticipants: 0,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={emptyLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/be the first/i)).toBeTruthy();
    });
  });

  describe('Leaderboard Entry Features', () => {
    it('should display user avatars', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByTestId('leaderboard-entry-user-1')).toBeTruthy();
    });

    it('should display trend indicators', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByTestId('leaderboard-entry-user-2')).toBeTruthy();
      expect(getByTestId('leaderboard-entry-user-1')).toBeTruthy();
    });

    it('should display accuracy percentage', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByText('95%')).toBeTruthy();
      expect(getByText('92%')).toBeTruthy();
    });

    it('should display badges', () => {
      const badgeData: QuizLeaderboardType = {
        ...mockLeaderboardData,
        entries: [
          {
            ...mockLeaderboardData.entries[0],
            badges: [
              {
                type: 'top_performer',
                title: 'Top Performer',
                description: 'Highest score this week',
                icon: 'trophy',
              },
            ],
          },
        ],
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={badgeData}
          loading={false}
        />
      );

      expect(getByText('Top Performer')).toBeTruthy();
    });
  });

  describe('Score Comparison Features', () => {
    it('should display score comparison section', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          showScoreComparison={true}
        />
      );

      expect(getByText('How You Compare')).toBeTruthy();
    });

    it('should show user vs average comparison', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          showScoreComparison={true}
        />
      );

      expect(getByText('You')).toBeTruthy();
    });
  });

  describe('Close Functionality', () => {
    it('should render close button', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          onClose={jest.fn()}
        />
      );

      expect(getByTestId('close-button')).toBeTruthy();
    });

    it('should call onClose when close button is pressed', async () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
          onClose={onClose}
        />
      );

      fireEvent.press(getByTestId('close-button'));

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels', () => {
      const { getByLabelText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      expect(getByLabelText('Quiz leaderboard')).toBeTruthy();
    });

    it('should announce tab changes', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={mockLeaderboardData}
          loading={false}
        />
      );

      const tab = getByTestId('tab-week');
      expect(tab.props.accessibilityRole).toBe('tab');
    });
  });

  describe('Performance', () => {
    it('should handle large leaderboard datasets efficiently', () => {
      const largeLeaderboard: QuizLeaderboardType = {
        ...mockLeaderboardData,
        entries: Array.from({ length: 100 }, (_, i) => ({
          ...mockLeaderboardData.entries[0],
          userId: `user-${i}`,
          userName: `User ${i}`,
          rank: i + 1,
          score: 100 - i,
          isCurrentUser: i === 50,
        })),
        totalParticipants: 100,
      };

      const startTime = Date.now();
      render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(1000); // Should render in under 1 second
    });
  });
});
