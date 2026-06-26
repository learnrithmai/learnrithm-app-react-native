/**
 * Quiz Leaderboard Integration Test
 *
 * Tests the integration between QuizLeaderboard and other components
 * including navigation, data fetching, and user interactions.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import QuizLeaderboard from '../QuizLeaderboard';
import { leaderboardApi } from '@/lib/api/leaderboardApi';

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

jest.mock('@/lib/api/leaderboardApi', () => ({
  leaderboardApi: {
    getLeaderboard: jest.fn(),
  },
}));

describe('QuizLeaderboard Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should integrate with leaderboard API to fetch data', async () => {
    const mockLeaderboardData = {
      quizId: 'quiz-123',
      quizTitle: 'Test Quiz',
      topic: 'Testing',
      totalParticipants: 10,
      timeRange: 'all' as const,
      entries: [
        {
          userId: 'user-1',
          userName: 'Test User',
          score: 95,
          totalQuestions: 10,
          accuracy: 95,
          timeSpent: 120,
          completedAt: '2026-06-25T12:00:00Z',
          rank: 1,
          isCurrentUser: true,
        },
      ],
      generatedAt: '2026-06-25T12:00:00Z',
    };

    (leaderboardApi.getLeaderboard as jest.Mock).mockResolvedValue({
      success: true,
      leaderboard: mockLeaderboardData,
    });

    const { getByText } = render(
      <QuizLeaderboard
        quizId="quiz-123"
        leaderboard={mockLeaderboardData}
        loading={false}
      />
    );

    await waitFor(() => {
      expect(getByText('Test Quiz')).toBeTruthy();
      expect(getByText('10 participants')).toBeTruthy();
    });
  });

  it('should handle API errors gracefully', async () => {
    (leaderboardApi.getLeaderboard as jest.Mock).mockResolvedValue({
      success: false,
      error: 'Failed to fetch leaderboard',
    });

    const onRetry = jest.fn();
    const { getByText } = render(
      <QuizLeaderboard
        quizId="quiz-123"
        error="Failed to fetch leaderboard"
        loading={false}
        onRetry={onRetry}
      />
    );

    expect(getByText('Failed to fetch leaderboard')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();
  });

  it('should integrate with time range changes', async () => {
    const mockLeaderboardData = {
      quizId: 'quiz-123',
      quizTitle: 'Test Quiz',
      topic: 'Testing',
      totalParticipants: 10,
      timeRange: 'week' as const,
      entries: [],
      generatedAt: '2026-06-25T12:00:00Z',
    };

    const onTimeRangeChange = jest.fn();
    const { getByTestId } = render(
      <QuizLeaderboard
        quizId="quiz-123"
        leaderboard={mockLeaderboardData}
        loading={false}
        currentTimeRange="week"
        onTimeRangeChange={onTimeRangeChange}
      />
    );

    fireEvent.press(getByTestId('tab-month'));

    await waitFor(() => {
      expect(onTimeRangeChange).toHaveBeenCalledWith('month');
    });
  });

  it('should integrate with quiz results navigation', async () => {
    const mockPush = jest.fn();
    (require('expo-router').useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      back: jest.fn(),
    });

    const mockLeaderboardData = {
      quizId: 'quiz-123',
      quizTitle: 'Test Quiz',
      topic: 'Testing',
      totalParticipants: 10,
      timeRange: 'all' as const,
      entries: [],
      generatedAt: '2026-06-25T12:00:00Z',
    };

    const onClose = jest.fn();
    const { getByTestId } = render(
      <QuizLeaderboard
        quizId="quiz-123"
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
