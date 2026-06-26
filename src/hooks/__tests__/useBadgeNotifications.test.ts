import { renderHook, act, waitFor } from '@testing-library/react';
import { useBadgeNotifications } from '../useBadgeNotifications';
import { badgeService } from '@/services/badgeNotificationService';
import { QuizNotificationType } from '@/services/badgeNotificationService';
import { AppState } from 'react-native';

// Mock the badge service
jest.mock('@/services/badgeNotificationService', () => ({
  badgeService: {
    getBadgeCount: jest.fn(),
    getNotifications: jest.fn(),
    getUnreadNotifications: jest.fn(),
    addQuizNotification: jest.fn(),
    addMultipleNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    clearAllNotifications: jest.fn(),
    clearByQuizId: jest.fn(),
    clearByType: jest.fn(),
    refreshBadgeCount: jest.fn(),
    getNotificationsByType: jest.fn(),
    getNotificationsByQuizId: jest.fn(),
  },
  QuizNotificationType: {
    QUIZ_AVAILABLE: 'quiz_available',
    QUIZ_REMINDER: 'quiz_reminder',
    QUIZ_DEADLINE: 'quiz_deadline',
    QUIZ_RESULT: 'quiz_result',
    STREAK_MILESTONE: 'streak_milestone',
    ACHIEVEMENT: 'achievement'
  }
}));

// Mock AppState
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn(),
  }
}));

describe('useBadgeNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (badgeService.getBadgeCount as jest.Mock).mockResolvedValue(0);
    (badgeService.getNotifications as jest.Mock).mockResolvedValue([]);
    (badgeService.getUnreadNotifications as jest.Mock).mockResolvedValue([]);
  });

  it('should initialize with default state', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.badgeCount).toBe(0);
    expect(result.current.notifications).toEqual([]);
    expect(result.current.unreadNotifications).toEqual([]);
  });

  it('should load badge data on mount', async () => {
    const mockNotifications = [
      {
        id: 'notif-1',
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1',
        timestamp: Date.now(),
        read: false
      }
    ];

    (badgeService.getBadgeCount as jest.Mock).mockResolvedValue(1);
    (badgeService.getNotifications as jest.Mock).mockResolvedValue(mockNotifications);
    (badgeService.getUnreadNotifications as jest.Mock).mockResolvedValue(mockNotifications);

    const { result } = renderHook(() => useBadgeNotifications());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.badgeCount).toBe(1);
    expect(result.current.notifications).toEqual(mockNotifications);
    expect(result.current.unreadNotifications).toEqual(mockNotifications);
  });

  it('should add a single notification', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    await act(async () => {
      await result.current.addNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz'
      });
    });

    expect(badgeService.addQuizNotification).toHaveBeenCalledWith({
      type: QuizNotificationType.QUIZ_AVAILABLE,
      quizId: 'quiz-1',
      quizTitle: 'Test Quiz'
    });
  });

  it('should add multiple notifications', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    const notifications = [
      {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      },
      {
        type: QuizNotificationType.QUIZ_REMINDER,
        quizId: 'quiz-2'
      }
    ];

    await act(async () => {
      await result.current.addMultipleNotifications(notifications);
    });

    expect(badgeService.addMultipleNotifications).toHaveBeenCalledWith(notifications);
  });

  it('should mark notification as read', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    await act(async () => {
      await result.current.markAsRead('notif-1');
    });

    expect(badgeService.markAsRead).toHaveBeenCalledWith('notif-1');
  });

  it('should mark all notifications as read', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    await act(async () => {
      await result.current.markAllAsRead();
    });

    expect(badgeService.markAllAsRead).toHaveBeenCalled();
  });

  it('should clear all notifications', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    await act(async () => {
      await result.current.clearAll();
    });

    expect(badgeService.clearAllNotifications).toHaveBeenCalled();
  });

  it('should clear notifications by quiz ID', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    (badgeService.clearByQuizId as jest.Mock).mockResolvedValue(2);

    await act(async () => {
      const result = await result.current.clearByQuizId('quiz-1');
      expect(result).toBe(2);
    });

    expect(badgeService.clearByQuizId).toHaveBeenCalledWith('quiz-1');
  });

  it('should clear notifications by type', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    (badgeService.clearByType as jest.Mock).mockResolvedValue(3);

    await act(async () => {
      const result = await result.current.clearByType(QuizNotificationType.QUIZ_AVAILABLE);
      expect(result).toBe(3);
    });

    expect(badgeService.clearByType).toHaveBeenCalledWith(QuizNotificationType.QUIZ_AVAILABLE);
  });

  it('should refresh badge data', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    await act(async () => {
      await result.current.refresh();
    });

    expect(badgeService.refreshBadgeCount).toHaveBeenCalled();
    expect(badgeService.getBadgeCount).toHaveBeenCalled();
  });

  it('should get notifications by type', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    const mockNotifications = [
      {
        id: 'notif-1',
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1',
        timestamp: Date.now(),
        read: false
      }
    ];

    (badgeService.getNotificationsByType as jest.Mock).mockResolvedValue(mockNotifications);

    let fetchedNotifications;

    await act(async () => {
      fetchedNotifications = await result.current.getNotificationsByType(QuizNotificationType.QUIZ_AVAILABLE);
    });

    expect(badgeService.getNotificationsByType).toHaveBeenCalledWith(QuizNotificationType.QUIZ_AVAILABLE);
    expect(fetchedNotifications).toEqual(mockNotifications);
  });

  it('should get notifications by quiz ID', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    const mockNotifications = [
      {
        id: 'notif-1',
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1',
        timestamp: Date.now(),
        read: false
      }
    ];

    (badgeService.getNotificationsByQuizId as jest.Mock).mockResolvedValue(mockNotifications);

    let fetchedNotifications;

    await act(async () => {
      fetchedNotifications = await result.current.getNotificationsByQuizId('quiz-1');
    });

    expect(badgeService.getNotificationsByQuizId).toHaveBeenCalledWith('quiz-1');
    expect(fetchedNotifications).toEqual(mockNotifications);
  });

  it('should reload data after badge operations', async () => {
    const { result } = renderHook(() => useBadgeNotifications());

    const initialBadgeCount = 0;
    const updatedBadgeCount = 5;

    (badgeService.getBadgeCount as jest.Mock)
      .mockResolvedValueOnce(initialBadgeCount)
      .mockResolvedValueOnce(updatedBadgeCount);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.badgeCount).toBe(initialBadgeCount);

    // Perform an operation that should reload data
    await act(async () => {
      await result.current.addNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      });
    });

    // Verify that getBadgeCount was called again (reload happened)
    expect(badgeService.getBadgeCount).toHaveBeenCalledTimes(2);
  });

  it('should handle app state changes', async () => {
    const mockRemove = jest.fn();
    (AppState.addEventListener as jest.Mock).mockReturnValue({ remove: mockRemove });

    const { result } = renderHook(() => useBadgeNotifications());

    expect(AppState.addEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function)
    );

    // Get the callback function
    const callback = (AppState.addEventListener as jest.Mock).mock.calls[0][1];

    // Simulate app coming to foreground
    (badgeService.refreshBadgeCount as jest.Mock).mockResolvedValue(undefined);
    (badgeService.getBadgeCount as jest.Mock).mockResolvedValue(10);

    await act(async () => {
      callback('active');
    });

    expect(badgeService.refreshBadgeCount).toHaveBeenCalled();
  });

  it('should cleanup event listeners on unmount', async () => {
    const mockRemove = jest.fn();
    (AppState.addEventListener as jest.Mock).mockReturnValue({ remove: mockRemove });

    const { unmount } = renderHook(() => useBadgeNotifications());

    unmount();

    expect(mockRemove).toHaveBeenCalled();
  });

  describe('Loading States', () => {
    it('should show loading state initially', async () => {
      const { result } = renderHook(() => useBadgeNotifications());

      expect(result.current.isLoading).toBe(true);

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should handle loading errors gracefully', async () => {
      (badgeService.getBadgeCount as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const { result } = renderHook(() => useBadgeNotifications());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Should still have default state despite error
      expect(result.current.badgeCount).toBe(0);
      expect(result.current.notifications).toEqual([]);
    });
  });
});