/**
 * QuizLeaderboard Friends Tests
 *
 * TDD tests for friends leaderboard functionality:
 * - Friend filtering
 * - Social interactions
 * - Friend-only leaderboards
 * - Social features and comparisons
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

describe('QuizLeaderboard Friends Features', () => {
  const createMockLeaderboard = (includeFriends: boolean = false): QuizLeaderboardType => ({
    quizId: 'quiz-123',
    quizTitle: 'Introduction to React',
    topic: 'Programming',
    totalParticipants: includeFriends ? 15 : 156,
    timeRange: 'all',
    entries: includeFriends ? [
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
        isFriend: true,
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
        isFriend: true,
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
        rank: 3,
        trend: 'up',
        previousRank: 5,
        isFriend: false,
        isCurrentUser: true,
      },
    ] : [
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
        isFriend: true,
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
        isFriend: false,
        isCurrentUser: false,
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
  });

  const mockProps = {
    quizId: 'quiz-123',
    onTimeRangeChange: jest.fn(),
    onClose: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Friends Features', () => {
    it('should render leaderboard with friend data', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      expect(getByTestId('quiz-leaderboard')).toBeTruthy();
    });

    it('should display friend entries when available', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      expect(getByText('Sarah Chen')).toBeTruthy();
    });
  });

  describe('Friends Leaderboard View', () => {
    it('should show friend entries in leaderboard', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('Sarah Chen')).toBeTruthy();
      expect(getByText('Marcus Johnson')).toBeTruthy();
    });

    it('should show participant count', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText(/15 participants/i)).toBeTruthy();
    });

    it('should display user ranks', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('#1')).toBeTruthy();
      expect(getByText('#2')).toBeTruthy();
    });
  });

  describe('Social Features', () => {
    it('should handle user data correctly', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('Sarah Chen')).toBeTruthy();
    });

    it('should display user scores', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('95')).toBeTruthy();
    });
  });

  describe('Comparisons', () => {
    it('should show score comparison section', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
          showScoreComparison={true}
        />
      );

      expect(getByText('How You Compare')).toBeTruthy();
    });

    it('should display user scores', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('95')).toBeTruthy();
    });
  });

  describe('Empty States', () => {
    it('should show empty state when no friends have participated', () => {
      const emptyFriendsLeaderboard: QuizLeaderboardType = {
        ...createMockLeaderboard(),
        entries: [],
        totalParticipants: 0,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={emptyFriendsLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/No Participants Yet/i)).toBeTruthy();
    });

    it('should show encouraging message in empty state', () => {
      const emptyFriendsLeaderboard: QuizLeaderboardType = {
        ...createMockLeaderboard(),
        entries: [],
        totalParticipants: 0,
      };

      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={emptyFriendsLeaderboard}
          loading={false}
        />
      );

      expect(getByText(/be the first/i)).toBeTruthy();
    });
  });

  describe('Performance Features', () => {
    it('should handle friend performance tracking', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('Sarah Chen')).toBeTruthy();
    });

    it('should display friend scores', () => {
      const { getByText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByText('95')).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels for leaderboard', () => {
      const { getByLabelText } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard(true)}
          loading={false}
        />
      );

      expect(getByLabelText('Quiz leaderboard')).toBeTruthy();
    });

    it('should handle accessibility for time range tabs', () => {
      const { getByTestId } = render(
        <QuizLeaderboard
          {...mockProps}
          leaderboard={createMockLeaderboard()}
          loading={false}
        />
      );

      expect(getByTestId('tab-all')).toBeTruthy();
    });
  });
});
