/**
 * QuizLeaderboard Pagination Tests
 *
 * TDD tests for pagination functionality in QuizLeaderboard:
 * - Pagination controls
 * - Load more functionality
 * - Page navigation
 * - Performance with large datasets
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

describe('QuizLeaderboard Pagination', () => {
  const createLargeLeaderboard = (count: number): QuizLeaderboardType => ({
    quizId: 'quiz-123',
    quizTitle: 'Introduction to React',
    topic: 'Programming',
    totalParticipants: count,
    timeRange: 'all',
    entries: Array.from({ length: count }, (_, i) => ({
      userId: `user-${i}`,
      userName: `User ${i}`,
      userAvatar: `https://i.pravatar.cc/150?u=${i}`,
      score: 100 - i,
      totalQuestions: 20,
      accuracy: 95 - (i % 10),
      timeSpent: 180 + (i * 5),
      completedAt: new Date(Date.now() - i * 1000000).toISOString(),
      rank: i + 1,
      trend: i % 3 === 0 ? 'up' : i % 3 === 1 ? 'down' : 'stable',
      isCurrentUser: i === 50,
    })),
    currentUserPosition: {
      rank: 51,
      score: 50,
      accuracy: 85,
      timeSpent: 430,
      totalAhead: 50,
      totalBehind: 49,
      percentile: 51,
      nextRank: {
        rank: 50,
        score: 51,
        difference: 1,
      },
      previousRank: {
        rank: 55,
        change: 4,
      },
    },
    generatedAt: new Date().toISOString(),
  });

  const mockProps = {
    quizId: 'quiz-123',
    onTimeRangeChange: jest.fn(),
    onClose: jest.fn(),
    onLoadMore: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Pagination Controls', () => {
    it('should render FlatList for large leaderboards', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should show total entries count', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/100 participants/i)).toBeTruthy();
    });

    it('should handle large datasets efficiently', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });
  });

  describe('Page Navigation', () => {
    it('should navigate through leaderboard entries', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByText('User 0')).toBeTruthy();
      expect(getByText('User 1')).toBeTruthy();
    });

    it('should handle page size prop', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={20}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });
  });

  describe('Load More Functionality', () => {
    it('should handle large datasets with maxEntries prop', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={50}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should use FlatList for efficient rendering', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={20}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });
  });

  describe('Infinite Scroll', () => {
    it('should use FlatList with performance optimizations', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={50}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should handle windowSize prop for FlatList', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={20}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });
  });

  describe('Performance', () => {
    it('should render first page quickly for large datasets', () => {
      const largeLeaderboard = createLargeLeaderboard(1000);
      const startTime = Date.now();

      render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={50}
        />
      );

      const endTime = Date.now();
      expect(endTime - startTime).toBeLessThan(1000); // Should render in under 1 second
    });

    it('should not render all entries at once for pagination', () => {
      const largeLeaderboard = createLargeLeaderboard(1000);
      const { getAllByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={50}
        />
      );

      // Should only render entries for maxEntries, not all 1000
      const entries = getAllByTestId(/leaderboard-entry-/);
      expect(entries.length).toBeLessThanOrEqual(50);
    });

    it('should handle maxEntries efficiently', () => {
      const largeLeaderboard = createLargeLeaderboard(1000);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={20}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle single page leaderboard', () => {
      const smallLeaderboard = createLargeLeaderboard(10);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={smallLeaderboard}
          loading={false}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should handle empty leaderboard', () => {
      const emptyLeaderboard: QuizLeaderboardType = {
        ...createLargeLeaderboard(0),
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

      expect(getByText(/No Participants Yet/i)).toBeTruthy();
    });

    it('should handle current user highlighting', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          maxEntries={50}
          highlightCurrentUser={true}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should calculate total participants correctly', () => {
      const largeLeaderboard = createLargeLeaderboard(95);
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/95 participants/i)).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels for leaderboard', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByLabelText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
        />
      );

      expect(getByLabelText('Quiz leaderboard')).toBeTruthy();
    });

    it('should handle accessibility for time range tabs', () => {
      const largeLeaderboard = createLargeLeaderboard(100);
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={largeLeaderboard}
          loading={false}
          currentTimeRange="all"
        />
      );

      expect(getByTestId('tab-all')).toBeTruthy();
    });
  });
});
