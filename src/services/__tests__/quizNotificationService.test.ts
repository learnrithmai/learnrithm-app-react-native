/**
 * Quiz Notification Service Tests
 *
 * TDD tests for quiz notification system:
 * - Quiz availability notifications
 * - Pending quiz reminders
 * - Deadline approaching warnings
 * - Achievement celebrations
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getQuizNotificationService,
  initializeQuizNotifications,
  scheduleQuizNotifications,
  scheduleAchievementNotification,
  cancelQuizNotifications,
  getQuizNotifications,
  getNotificationStats,
} from '../quizNotificationService';
import { QuizNotificationType } from '@/types/quizNotifications';

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  AndroidNotificationPriority: {
    HIGH: 'high',
    DEFAULT: 'default',
    LOW: 'low',
  },
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
}));

describe('QuizNotificationService', () => {
  let service: ReturnType<typeof getQuizNotificationService>;

  beforeEach(() => {
    jest.clearAllMocks();
    service = getQuizNotificationService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Initialization', () => {
    test('should initialize successfully with permissions', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await expect(service.initialize()).resolves.not.toThrow();

      expect(Notifications.getPermissionsAsync).toHaveBeenCalled();
    });

    test('should initialize without permissions', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: false,
      });

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      await expect(service.initialize()).resolves.not.toThrow();
    });

    test('should load custom timing configuration', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const customConfig = {
        quizAvailableDelay: 1000 * 60 * 10, // 10 minutes
        maxReminders: 3,
      };

      await service.initialize(customConfig);

      // Service should be initialized with custom config
      expect(service).toBeDefined();
    });

    test('should handle initialization errors gracefully', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockRejectedValue(
        new Error('Permission check failed')
      );

      await expect(service.initialize()).rejects.toThrow('Permission check failed');
    });
  });

  describe('Quiz Availability Notifications', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule quiz available notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        quizType: 'topic',
      });

      expect(result.total).toBeGreaterThan(0);
      expect(result.successful).toBeGreaterThan(0);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
    });

    test('should not schedule notifications without permissions', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: false,
      });

      await service.initialize();

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      expect(result.total).toBe(0);
      expect(result.successful).toBe(0);
    });

    test('should include quiz data in notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        quizType: 'topic',
        topicsCovered: ['algebra', 'geometry'],
      });

      expect(result.successful).toBeGreaterThan(0);

      const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
      expect(calls.length).toBeGreaterThan(0);

      const scheduledArgs = calls[0][0];
      expect(scheduledArgs.content.data).toMatchObject({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        topicsCovered: ['algebra', 'geometry'],
      });
    });
  });

  describe('Pending Quiz Reminders', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule multiple pending reminders', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      // Should schedule quiz available + pending reminders
      expect(result.total).toBeGreaterThan(1);
    });

    test('should respect max reminders limit', async () => {
      await service.initialize({
        maxReminders: 2,
      });

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      // Total should not exceed maxReminders
      expect(result.total).toBeLessThanOrEqual(2);
    });
  });

  describe('Deadline Warnings', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule deadline warnings', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const deadline = new Date(Date.now() + 1000 * 60 * 60 * 48); // 48 hours from now

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        deadline,
      });

      // Should schedule quiz available + pending reminders + deadline warnings
      expect(result.total).toBeGreaterThan(2);
    });

    test('should not schedule past deadline warnings', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const deadline = new Date(Date.now() - 1000 * 60 * 60); // 1 hour ago

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        deadline,
      });

      // Should have failed deadline warnings
      expect(result.failed).toBeGreaterThan(0);
    });

    test('should use custom deadline warning hours', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const deadline = new Date(Date.now() + 1000 * 60 * 60 * 48);

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        deadline,
        remindBeforeDeadline: [12, 6],
      });

      expect(result.total).toBeGreaterThan(0);
    });
  });

  describe('Achievement Celebrations', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule achievement notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleAchievementNotification({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        achievementData: {
          score: 85,
          accuracy: 90,
        },
      });

      expect(result.success).toBe(true);
      expect(result.notificationId).toBeDefined();
    });

    test('should schedule streak milestone notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock)
        .mockResolvedValueOnce('notification-id-1')
        .mockResolvedValueOnce('notification-id-2');

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleAchievementNotification({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        achievementData: {
          score: 85,
          accuracy: 90,
          streak: 5,
        },
      });

      expect(result.success).toBe(true);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2); // Achievement + streak
    });

    test('should not schedule without achievement data', async () => {
      await service.initialize();

      const result = await service.scheduleAchievementNotification({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Cancellation', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should cancel all quiz notifications', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Schedule notifications
      await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(
        undefined
      );

      const cancelledCount = await service.cancelQuizNotifications('quiz-123');

      expect(cancelledCount).toBeGreaterThan(0);
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalled();
    });

    test('should cancel specific notification', async () => {
      await service.initialize();

      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(
        undefined
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.cancelNotification('notification-id-1');

      expect(result).toBe(true);
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        'notification-id-1'
      );
    });

    test('should cancel all notifications', async () => {
      await service.initialize();

      (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(
        undefined
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.cancelAllNotifications();

      expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    });
  });

  describe('Retrieval and Statistics', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should get quiz notifications', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      const quizNotifications = service.getQuizNotifications('quiz-123');

      expect(quizNotifications.length).toBeGreaterThan(0);
      expect(quizNotifications.every((n) => n.quizId === 'quiz-123')).toBe(true);
    });

    test('should get notification statistics', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      const stats = service.getNotificationStats();

      expect(stats.total).toBeGreaterThan(0);
      expect(stats.byType).toBeDefined();
      expect(stats.byQuiz).toBeDefined();
    });

    test('should return empty array for non-existent quiz', async () => {
      await service.initialize();

      const quizNotifications = service.getQuizNotifications('non-existent-quiz');

      expect(quizNotifications).toEqual([]);
    });
  });

  describe('User Preferences', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should update user preferences', async () => {
      await service.initialize();

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.updateUserPreferences({
        enabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('user_preferences'),
        expect.stringContaining('"enabled":true')
      );
    });

    test('should get user preferences', async () => {
      await service.initialize();

      const preferences = {
        enabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
      };

      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(JSON.stringify(preferences));

      const result = await service.getUserPreferences();

      expect(result.enabled).toBe(true);
      expect(result.quietHoursStart).toBe(22);
      expect(result.quietHoursEnd).toBe(8);
    });

    test('should cancel all notifications when disabled', async () => {
      await service.initialize();

      (Notifications.cancelAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(
        undefined
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.updateUserPreferences({
        enabled: false,
      });

      expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    });

    test('should respect quiet hours', async () => {
      await service.initialize();

      const preferences = {
        enabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(
        JSON.stringify(preferences)
      );

      // Schedule notification at 23:00 (in quiet hours)
      const quietHourTime = new Date();
      quietHourTime.setHours(23, 0, 0, 0);

      const isInQuietHours = await (service as any).isInQuietHours(quietHourTime.getTime());

      expect(isInQuietHours).toBe(true);
    });
  });

  describe('Storage Integration', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
    });

    test('should save scheduled notifications to storage', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'notification-id-1'
      );

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('scheduled_notifications'),
        expect.any(String)
      );
    });

    test('should load scheduled notifications from storage', async () => {
      const storedNotification = {
        'notification-id-1': {
          id: 'notification-id-1',
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-123',
          scheduledTime: Date.now() + 1000 * 60 * 5,
          data: { quizId: 'quiz-123', quizTitle: 'Math Quiz' },
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(storedNotification)
      );

      await service.initialize();

      const stats = service.getNotificationStats();
      expect(stats.total).toBe(1);
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should handle scheduling errors gracefully', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValue(
        new Error('Scheduling failed')
      );

      const result = await service.scheduleQuizNotifications({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
      });

      expect(result.failed).toBeGreaterThan(0);
    });

    test('should handle cancellation errors gracefully', async () => {
      await service.initialize();

      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockRejectedValue(
        new Error('Cancellation failed')
      );

      const result = await service.cancelNotification('notification-id-1');

      expect(result).toBe(false);
    });

    test('should handle storage errors gracefully', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });

      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Storage failed'));

      await expect(service.initialize()).resolves.not.toThrow();
    });
  });
});

// Test exported convenience functions
describe('QuizNotificationService - Convenience Functions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
  });

  test('initializeQuizNotifications should initialize service', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await expect(initializeQuizNotifications()).resolves.not.toThrow();
  });

  test('scheduleQuizNotifications should schedule notifications', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    const result = await scheduleQuizNotifications({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    });

    expect(result.total).toBeGreaterThan(0);
  });

  test('scheduleAchievementNotification should schedule achievement', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    const result = await scheduleAchievementNotification({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
      achievementData: { score: 85, accuracy: 90 },
    });

    expect(result.success).toBe(true);
  });

  test('cancelQuizNotifications should cancel notifications', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    // First schedule notifications
    await scheduleQuizNotifications({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    });

    const count = await cancelQuizNotifications('quiz-123');
    expect(count).toBeGreaterThan(0);
  });

  test('getQuizNotifications should retrieve notifications', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await scheduleQuizNotifications({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    });

    const notifications = getQuizNotifications('quiz-123');
    expect(notifications.length).toBeGreaterThan(0);
  });

  test('getNotificationStats should return statistics', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'notification-id-1'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await scheduleQuizNotifications({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
    });

    const stats = getNotificationStats();
    expect(stats.total).toBeGreaterThan(0);
  });
});
