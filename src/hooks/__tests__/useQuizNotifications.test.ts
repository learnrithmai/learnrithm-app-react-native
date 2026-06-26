/**
 * useQuizNotifications Hook Tests
 *
 * Tests for quiz notification hooks and automatic scheduling
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useQuizNotifications, useAutoQuizNotifications, useAutoAchievementCelebration, useAutoCleanupNotifications } from '../useQuizNotifications';
import { getQuizNotificationService } from '@/services/quizNotificationService';
import { QuizNotificationType } from '@/types/quizNotifications';

// Mock the notification service
jest.mock('@/services/quizNotificationService', () => ({
  getQuizNotificationService: jest.fn(),
  scheduleQuizNotifications: jest.fn(),
  scheduleAchievementNotification: jest.fn(),
  cancelQuizNotifications: jest.fn(),
  getQuizNotifications: jest.fn(),
  getNotificationStats: jest.fn(),
}));

// Mock the auth context
jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

describe('useQuizNotifications', () => {
  const mockService = {
    initialize: jest.fn(),
    scheduleQuizNotifications: jest.fn(),
    scheduleAchievementNotification: jest.fn(),
    cancelQuizNotifications: jest.fn(),
    getQuizNotifications: jest.fn(),
    getNotificationStats: jest.fn(),
    getUserPreferences: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    (getQuizNotificationService as jest.Mock).mockReturnValue(mockService);

    // Mock successful initialization
    mockService.initialize.mockResolvedValue(undefined);
    mockService.getUserPreferences.mockResolvedValue({ enabled: true });
    mockService.scheduleQuizNotifications.mockResolvedValue({
      total: 5,
      successful: 5,
      failed: 0,
      results: new Map(),
    });
    mockService.scheduleAchievementNotification.mockResolvedValue({
      success: true,
      notificationId: 'notification-123',
    });
    mockService.cancelQuizNotifications.mockResolvedValue(5);
    mockService.getQuizNotifications.mockReturnValue([]);
    mockService.getNotificationStats.mockReturnValue({
      total: 5,
      byType: {} as Record<QuizNotificationType, number>,
      byQuiz: { 'quiz-123': 5 },
    });
  });

  describe('basic hook functionality', () => {
    test('should initialize service when authenticated', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      expect(mockService.initialize).toHaveBeenCalled();
    });

    test('should not initialize service when not authenticated', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: null,
        isAuthenticated: false,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(false);
      });

      expect(mockService.initialize).not.toHaveBeenCalled();
    });

    test('should reflect user preference for enabled status', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      mockService.getUserPreferences.mockResolvedValue({ enabled: true });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(true);
      });
    });

    test('should reflect user preference for disabled status', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      mockService.getUserPreferences.mockResolvedValue({ enabled: false });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });
    });
  });

  describe('scheduleQuiz functionality', () => {
    test('should schedule quiz notifications', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      await act(async () => {
        await result.current.scheduleQuiz({
          quizId: 'quiz-123',
          quizTitle: 'Math Quiz',
        });
      });

      expect(mockService.scheduleQuizNotifications).toHaveBeenCalledWith({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });
    });

    test('should not schedule when service not initialized', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      // Prevent initialization
      mockService.initialize.mockRejectedValue(new Error('Init failed'));

      const { result } = renderHook(() => useQuizNotifications());

      await act(async () => {
        await result.current.scheduleQuiz({
          quizId: 'quiz-123',
          quizTitle: 'Math Quiz',
        });
      });

      expect(mockService.scheduleQuizNotifications).not.toHaveBeenCalled();
    });

    test('should not schedule when disabled by user preference', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      mockService.getUserPreferences.mockResolvedValue({ enabled: false });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });

      await act(async () => {
        await result.current.scheduleQuiz({
          quizId: 'quiz-123',
          quizTitle: 'Math Quiz',
        });
      });

      expect(mockService.scheduleQuizNotifications).not.toHaveBeenCalled();
    });
  });

  describe('celebrateAchievement functionality', () => {
    test('should schedule achievement notification', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      await act(async () => {
        await result.current.celebrateAchievement({
          quizId: 'quiz-123',
          quizTitle: 'Math Quiz',
          achievementData: {
            score: 85,
            accuracy: 90,
          },
        });
      });

      expect(mockService.scheduleAchievementNotification).toHaveBeenCalledWith({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        achievementData: {
          score: 85,
          accuracy: 90,
        },
      });
    });

    test('should not schedule achievement when disabled', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      mockService.getUserPreferences.mockResolvedValue({ enabled: false });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });

      await act(async () => {
        await result.current.celebrateAchievement({
          quizId: 'quiz-123',
          quizTitle: 'Math Quiz',
          achievementData: {
            score: 85,
            accuracy: 90,
          },
        });
      });

      expect(mockService.scheduleAchievementNotification).not.toHaveBeenCalled();
    });
  });

  describe('cancelQuiz functionality', () => {
    test('should cancel quiz notifications', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      await act(async () => {
        await result.current.cancelQuiz('quiz-123');
      });

      expect(mockService.cancelQuizNotifications).toHaveBeenCalledWith('quiz-123');
    });
  });

  describe('getQuizNotificationList functionality', () => {
    test('should get quiz notifications', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const notifications = result.current.getQuizNotificationList('quiz-123');

      expect(mockService.getQuizNotifications).toHaveBeenCalledWith('quiz-123');
      expect(notifications).toEqual([]);
    });

    test('should return empty array when not initialized', () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: null,
        isAuthenticated: false,
      });

      const { result } = renderHook(() => useQuizNotifications());

      const notifications = result.current.getQuizNotificationList('quiz-123');

      expect(mockService.getQuizNotifications).not.toHaveBeenCalled();
      expect(notifications).toEqual([]);
    });
  });

  describe('getStats functionality', () => {
    test('should get notification statistics', async () => {
      const { useAuth } = require('@/context/AuthContext');
      (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'user-123' },
        isAuthenticated: true,
      });

      const { result } = renderHook(() => useQuizNotifications());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const stats = result.current.getStats();

      expect(mockService.getNotificationStats).toHaveBeenCalled();
      expect(stats).toEqual({
        total: 5,
        byType: {} as Record<QuizNotificationType, number>,
        byQuiz: { 'quiz-123': 5 },
      });
    });
  });
});

describe('useAutoQuizNotifications', () => {
  const mockService = {
    initialize: jest.fn(),
    scheduleQuizNotifications: jest.fn(),
    getUserPreferences: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (getQuizNotificationService as jest.Mock).mockReturnValue(mockService);
    mockService.initialize.mockResolvedValue(undefined);
    mockService.getUserPreferences.mockResolvedValue({ enabled: true });
    mockService.scheduleQuizNotifications.mockResolvedValue({
      total: 5,
      successful: 5,
      failed: 0,
      results: new Map(),
    });
  });

  test('should auto-schedule notifications when quiz options provided', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    const quizOptions = {
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    };

    const { result } = renderHook(() =>
      useAutoQuizNotifications(quizOptions)
    );

    await waitFor(() => {
      expect(mockService.scheduleQuizNotifications).toHaveBeenCalledWith(quizOptions);
    });
  });

  test('should not schedule when quiz options null', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    renderHook(() => useAutoQuizNotifications(null));

    await waitFor(() => {
      expect(mockService.scheduleQuizNotifications).not.toHaveBeenCalled();
    });
  });

  test('should not schedule when disabled', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    mockService.getUserPreferences.mockResolvedValue({ enabled: false });

    const quizOptions = {
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    };

    renderHook(() => useAutoQuizNotifications(quizOptions));

    await waitFor(() => {
      expect(mockService.scheduleQuizNotifications).not.toHaveBeenCalled();
    });
  });
});

describe('useAutoAchievementCelebration', () => {
  const mockService = {
    initialize: jest.fn(),
    scheduleAchievementNotification: jest.fn(),
    getUserPreferences: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (getQuizNotificationService as jest.Mock).mockReturnValue(mockService);
    mockService.initialize.mockResolvedValue(undefined);
    mockService.getUserPreferences.mockResolvedValue({ enabled: true });
    mockService.scheduleAchievementNotification.mockResolvedValue({
      success: true,
      notificationId: 'notification-123',
    });
  });

  test('should auto-celebrate achievement with delay', async () => {
    jest.useFakeTimers();

    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    const quizResult = {
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
      achievementData: {
        score: 85,
        accuracy: 90,
      },
    };

    renderHook(() => useAutoAchievementCelebration(quizResult, 1000));

    // Fast-forward time
    act(() => {
      jest.advanceTimersByTime(1000);
    });

    await waitFor(() => {
      expect(mockService.scheduleAchievementNotification).toHaveBeenCalledWith(quizResult);
    });

    jest.useRealTimers();
  });

  test('should not celebrate when quiz result null', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    renderHook(() => useAutoAchievementCelebration(null));

    await waitFor(() => {
      expect(mockService.scheduleAchievementNotification).not.toHaveBeenCalled();
    });
  });
});

describe('useAutoCleanupNotifications', () => {
  const mockService = {
    initialize: jest.fn(),
    cancelQuizNotifications: jest.fn(),
    getUserPreferences: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (getQuizNotificationService as jest.Mock).mockReturnValue(mockService);
    mockService.initialize.mockResolvedValue(undefined);
    mockService.getUserPreferences.mockResolvedValue({ enabled: true });
    mockService.cancelQuizNotifications.mockResolvedValue(5);
  });

  test('should auto-cleanup notifications when quiz completed', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    const { result } = renderHook(() =>
      useAutoCleanupNotifications('quiz-123', true)
    );

    await waitFor(() => {
      expect(mockService.cancelQuizNotifications).toHaveBeenCalledWith('quiz-123');
    });
  });

  test('should not cleanup when shouldCleanup is false', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    renderHook(() => useAutoCleanupNotifications('quiz-123', false));

    await waitFor(() => {
      expect(mockService.cancelQuizNotifications).not.toHaveBeenCalled();
    });
  });

  test('should not cleanup when quizId is null', async () => {
    const { useAuth } = require('@/context/AuthContext');
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: 'user-123' },
      isAuthenticated: true,
    });

    renderHook(() => useAutoCleanupNotifications(null, true));

    await waitFor(() => {
      expect(mockService.cancelQuizNotifications).not.toHaveBeenCalled();
    });
  });
});
