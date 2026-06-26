/**
 * Daily Challenge Notification Service Tests
 *
 * TDD tests for daily challenge notification system:
 * - Daily challenge availability notifications
 * - Challenge completion celebrations
 * - Streak expiry warnings
 * - Challenge reminder scheduling
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getDailyChallengeNotificationService,
  initializeDailyChallengeNotifications,
  scheduleDailyChallengeNotification,
  scheduleStreakExpiryWarning,
  cancelDailyChallengeNotifications,
} from '../dailyChallengeNotificationService';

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

describe('DailyChallengeNotificationService', () => {
  let service: ReturnType<typeof getDailyChallengeNotificationService>;

  beforeEach(() => {
    jest.clearAllMocks();
    service = getDailyChallengeNotificationService();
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

    test('should handle initialization errors gracefully', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockRejectedValue(
        new Error('Permission check failed')
      );

      await expect(service.initialize()).rejects.toThrow('Permission check failed');
    });
  });

  describe('Daily Challenge Notifications', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule daily challenge available notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'challenge-notification-id'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
        challengeType: 'math',
        difficulty: 'medium',
      });

      expect(result.success).toBe(true);
      expect(result.notificationId).toBeDefined();
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();
    });

    test('should not schedule notifications without permissions', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: false,
      });

      await service.initialize();

      const result = await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    test('should include challenge data in notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'challenge-notification-id'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
        challengeType: 'math',
        difficulty: 'medium',
        topicsCovered: ['algebra', 'geometry'],
      });

      const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
      expect(calls.length).toBeGreaterThan(0);

      const scheduledArgs = calls[0][0];
      expect(scheduledArgs.content.data).toMatchObject({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
        challengeType: 'math',
        difficulty: 'medium',
        topicsCovered: ['algebra', 'geometry'],
      });
    });

    test('should schedule for specific time', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'challenge-notification-id'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const scheduledTime = new Date();
      scheduledTime.setHours(9, 0, 0, 0); // 9:00 AM

      const result = await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
        scheduledTime: scheduledTime.getTime(),
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Streak Expiry Warnings', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should schedule streak expiry warning', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'streak-notification-id'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const expiryTime = new Date();
      expiryTime.setHours(expiryTime.getHours() + 2); // 2 hours from now

      const result = await service.scheduleStreakExpiryWarning({
        streak: 7,
        expiryTime: expiryTime.toISOString(),
        warningHours: [24, 6, 1],
      });

      expect(result.success).toBe(true);
      expect(result.notificationId).toBeDefined();
    });

    test('should schedule multiple warnings based on hours before expiry', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock)
        .mockResolvedValueOnce('streak-warning-1')
        .mockResolvedValueOnce('streak-warning-2')
        .mockResolvedValueOnce('streak-warning-3');

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const expiryTime = new Date();
      expiryTime.setHours(expiryTime.getHours() + 48); // 48 hours from now

      const result = await service.scheduleStreakExpiryWarning({
        streak: 7,
        expiryTime: expiryTime.toISOString(),
        warningHours: [24, 12, 6],
      });

      expect(result.totalScheduled).toBe(3);
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(3);
    });

    test('should not schedule warnings for expired streaks', async () => {
      await service.initialize();

      const expiryTime = new Date();
      expiryTime.setHours(expiryTime.getHours() - 1); // Already expired

      const result = await service.scheduleStreakExpiryWarning({
        streak: 7,
        expiryTime: expiryTime.toISOString(),
        warningHours: [24, 6, 1],
      });

      expect(result.totalScheduled).toBe(0);
      expect(result.errors).toContain('Streak already expired');
    });

    test('should include streak count in notification', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'streak-notification-id'
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const expiryTime = new Date();
      expiryTime.setHours(expiryTime.getHours() + 24);

      await service.scheduleStreakExpiryWarning({
        streak: 10,
        expiryTime: expiryTime.toISOString(),
        warningHours: [6],
      });

      const calls = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls;
      const scheduledArgs = calls[0][0];

      expect(scheduledArgs.content.data.streak).toBe(10);
      expect(scheduledArgs.content.title).toContain('10');
    });
  });

  describe('Cancellation', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should cancel all daily challenge notifications', async () => {
      await service.initialize();

      (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
        'challenge-notification-id'
      );
      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(
        undefined
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Schedule a notification
      await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
      });

      const cancelledCount = await service.cancelDailyChallengeNotifications('challenge-123');

      expect(cancelledCount).toBeGreaterThan(0);
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalled();
    });

    test('should cancel specific streak warning', async () => {
      await service.initialize();

      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(
        undefined
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await service.cancelStreakWarning('streak-warning-id');

      expect(result).toBe(true);
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        'streak-warning-id'
      );
    });
  });

  describe('User Preferences', () => {
    beforeEach(() => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        granted: true,
      });
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    });

    test('should update notification preferences', async () => {
      await service.initialize();

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await service.updateUserPreferences({
        dailyChallengesEnabled: true,
        streakWarningsEnabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"dailyChallengesEnabled":true')
      );
    });

    test('should get user preferences', async () => {
      await service.initialize();

      const preferences = {
        dailyChallengesEnabled: true,
        streakWarningsEnabled: true,
        quietHoursStart: 22,
        quietHoursEnd: 8,
      };

      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(JSON.stringify(preferences));

      const result = await service.getUserPreferences();

      expect(result.dailyChallengesEnabled).toBe(true);
      expect(result.streakWarningsEnabled).toBe(true);
      expect(result.quietHoursStart).toBe(22);
      expect(result.quietHoursEnd).toBe(8);
    });

    test('should respect quiet hours', async () => {
      await service.initialize();

      const preferences = {
        dailyChallengesEnabled: true,
        streakWarningsEnabled: true,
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

      const result = await service.scheduleDailyChallengeNotification({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    test('should handle cancellation errors gracefully', async () => {
      await service.initialize();

      (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockRejectedValue(
        new Error('Cancellation failed')
      );

      const result = await service.cancelStreakWarning('streak-warning-id');

      expect(result).toBe(false);
    });
  });
});

// Test exported convenience functions
describe('DailyChallengeNotificationService - Convenience Functions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
  });

  test('initializeDailyChallengeNotifications should initialize service', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'challenge-notification-id'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await expect(initializeDailyChallengeNotifications()).resolves.not.toThrow();
  });

  test('scheduleDailyChallengeNotification should schedule notification', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'challenge-notification-id'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    const result = await scheduleDailyChallengeNotification({
      challengeId: 'challenge-123',
      challengeTitle: 'Daily Math Challenge',
    });

    expect(result.success).toBe(true);
  });

  test('scheduleStreakExpiryWarning should schedule warnings', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'streak-notification-id'
    );
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    const expiryTime = new Date();
    expiryTime.setHours(expiryTime.getHours() + 24);

    const result = await scheduleStreakExpiryWarning({
      streak: 7,
      expiryTime: expiryTime.toISOString(),
      warningHours: [6],
    });

    expect(result.success).toBe(true);
  });

  test('cancelDailyChallengeNotifications should cancel notifications', async () => {
    (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
      'challenge-notification-id'
    );
    (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    // First schedule a notification
    await scheduleDailyChallengeNotification({
      challengeId: 'challenge-123',
      challengeTitle: 'Daily Math Challenge',
    });

    const count = await cancelDailyChallengeNotifications('challenge-123');
    expect(count).toBeGreaterThan(0);
  });
});
