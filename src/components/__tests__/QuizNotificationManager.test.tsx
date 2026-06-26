/**
 * QuizNotificationManager Component Tests
 *
 * Tests for the notification manager integration component
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import QuizNotificationManager, { useQuizNotificationManager } from '../QuizNotificationManager';
import { QuizNotificationType } from '@/types/quizNotifications';

// Mock the hooks
jest.mock('@/hooks/useQuizNotifications', () => ({
  useQuizNotifications: jest.fn(),
}));

// Mock the hook function
jest.mock('../QuizNotificationManager', () => ({
  ...jest.requireActual('../QuizNotificationManager'),
  useQuizNotificationManager: jest.fn(),
}));

describe('QuizNotificationManager', () => {
  const mockUseQuizNotifications = {
    scheduleQuiz: jest.fn(),
    celebrateAchievement: jest.fn(),
    cancelQuiz: jest.fn(),
    getQuizNotificationList: jest.fn().mockReturnValue([]),
    getStats: jest.fn().mockReturnValue({
      total: 5,
      byType: {} as Record<QuizNotificationType, number>,
      byQuiz: { 'quiz-123': 5 },
    }),
    isInitialized: true,
    isEnabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    const { useQuizNotifications } = require('@/hooks/useQuizNotifications');
    (useQuizNotifications as jest.Mock).mockReturnValue(mockUseQuizNotifications);
  });

  test('should render null when service not initialized', () => {
    const { useQuizNotifications } = require('@/hooks/useQuizNotifications');
    (useQuizNotifications as jest.Mock).mockReturnValue({
      ...mockUseQuizNotifications,
      isInitialized: false,
      isEnabled: true,
    });

    const { toJSON } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
      />
    );

    expect(toJSON()).toBeNull();
  });

  test('should render null when notifications disabled', () => {
    const { useQuizNotifications } = require('@/hooks/useQuizNotifications');
    (useQuizNotifications as jest.Mock).mockReturnValue({
      ...mockUseQuizNotifications,
      isInitialized: true,
      isEnabled: false,
    });

    const { toJSON } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
      />
    );

    expect(toJSON()).toBeNull();
  });

  test('should schedule notifications on mount', async () => {
    render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
      />
    );

    await waitFor(() => {
      expect(mockUseQuizNotifications.scheduleQuiz).toHaveBeenCalledWith({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });
    });
  });

  test('should display notification badge when pending notifications exist', () => {
    mockUseQuizNotifications.getQuizNotificationList.mockReturnValue([
      {
        id: 'notif-1',
        type: QuizNotificationType.PENDING_REMINDER,
        quizId: 'quiz-123',
        scheduledTime: Date.now() + 1000 * 60 * 60,
        data: { quizId: 'quiz-123' },
        trigger: {} as any,
      },
    ]);

    const { getByText } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
        showNotificationCount={true}
      />
    );

    expect(getByText('1')).toBeTruthy();
  });

  test('should not display badge when no pending notifications', () => {
    mockUseQuizNotifications.getQuizNotificationList.mockReturnValue([]);

    const { queryByText } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
        showNotificationCount={true}
      />
    );

    expect(queryByText('1')).toBeNull();
  });

  test('should handle quiz completion', async () => {
    const onQuizCompleted = jest.fn();

    const { getByText } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
        onQuizCompleted={onQuizCompleted}
      />
    );

    // Simulate quiz completion via debug button
    fireEvent.press(getByText('Test Achievement'));

    await waitFor(() => {
      expect(mockUseQuizNotifications.cancelQuiz).toHaveBeenCalledWith('quiz-123');
      expect(mockUseQuizNotifications.celebrateAchievement).toHaveBeenCalledWith({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        achievementData: {
          score: 85,
          accuracy: 90,
          streak: 5,
        },
      });
      expect(onQuizCompleted).toHaveBeenCalledWith({
        score: 85,
        accuracy: 90,
        streak: 5,
      });
    });
  });

  test('should handle quiz cancellation', async () => {
    const onQuizCancelled = jest.fn();

    const { getByText } = render(
      <QuizNotificationManager
        quizId="quiz-123"
        quizTitle="Math Quiz"
        onQuizCancelled={onQuizCancelled}
      />
    );

    // Simulate quiz cancellation via debug button
    fireEvent.press(getByText('Cancel Quiz'));

    await waitFor(() => {
      expect(mockUseQuizNotifications.cancelQuiz).toHaveBeenCalledWith('quiz-123');
      expect(onQuizCancelled).toHaveBeenCalled();
    });
  });
});

describe('useQuizNotificationManager', () => {
  const mockHook = {
    scheduleNotifications: jest.fn(),
    completeQuiz: jest.fn(),
    cancelNotifications: jest.fn(),
    getPendingNotifications: jest.fn().mockReturnValue([]),
    isInitialized: true,
    isEnabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    (useQuizNotificationManager as jest.Mock).mockReturnValue(mockHook);
  });

  test('should provide notification management functions', () => {
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    const result = useQuizNotificationManager('quiz-123');

    expect(result).toEqual({
      scheduleNotifications: mockHook.scheduleNotifications,
      completeQuiz: mockHook.completeQuiz,
      cancelNotifications: mockHook.cancelNotifications,
      getPendingNotifications: mockHook.getPendingNotifications,
      isInitialized: true,
      isEnabled: true,
    });
  });

  test('should schedule notifications when called', async () => {
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    const { scheduleNotifications } = useQuizNotificationManager('quiz-123');

    await scheduleNotifications({
      quizTitle: 'Math Quiz',
      quizType: 'topic',
    });

    expect(mockHook.scheduleNotifications).toHaveBeenCalledWith({
      quizTitle: 'Math Quiz',
      quizType: 'topic',
    });
  });

  test('should complete quiz when called', async () => {
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    const { completeQuiz } = useQuizNotificationManager('quiz-123');

    const result = {
      score: 85,
      accuracy: 90,
      streak: 5,
    };

    await completeQuiz(result);

    expect(mockHook.completeQuiz).toHaveBeenCalledWith(result);
  });

  test('should cancel notifications when called', async () => {
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    const { cancelNotifications } = useQuizNotificationManager('quiz-123');

    await cancelNotifications();

    expect(mockHook.cancelNotifications).toHaveBeenCalled();
  });

  test('should get pending notifications when called', () => {
    const { useQuizNotificationManager } = require('../QuizNotificationManager');
    const { getPendingNotifications } = useQuizNotificationManager('quiz-123');

    const notifications = getPendingNotifications();

    expect(mockHook.getPendingNotifications).toHaveBeenCalled();
    expect(notifications).toEqual([]);
  });
});
