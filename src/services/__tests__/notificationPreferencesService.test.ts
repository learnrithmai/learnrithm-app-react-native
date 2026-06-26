/**
 * Notification Preferences Service Tests
 *
 * TDD tests for notification preferences management:
 * - Quiz notification preferences
 * - Daily challenge preferences
 * - Streak warning preferences
 * - Quiet hours management
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  resetNotificationPreferences,
  enableNotifications,
  disableNotifications,
  setQuietHours,
  isNotificationTypeEnabled,
} from '../notificationPreferencesService';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
}));

describe('NotificationPreferencesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Get Notification Preferences', () => {
    test('should return default preferences when none exist', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const preferences = await getNotificationPreferences();

      expect(preferences).toEqual({
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: true,
        },
        quietHours: {
          enabled: false,
          start: 22,
          end: 8,
        },
      });
    });

    test('should return saved preferences', async () => {
      const savedPreferences = {
        enabled: true,
        quizNotifications: {
          quizAvailable: false,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: false,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: false,
        },
        quietHours: {
          enabled: true,
          start: 23,
          end: 7,
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(savedPreferences)
      );

      const preferences = await getNotificationPreferences();

      expect(preferences).toEqual(savedPreferences);
    });

    test('should handle storage errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(
        new Error('Storage error')
      );

      const preferences = await getNotificationPreferences();

      expect(preferences.enabled).toBe(true); // Should return defaults
    });
  });

  describe('Update Notification Preferences', () => {
    test('should update specific preference', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateNotificationPreferences({
        quizNotifications: {
          quizAvailable: false,
        },
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"quizAvailable":false')
      );
    });

    test('should merge with existing preferences', async () => {
      const existingPreferences = {
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: true,
        },
        quietHours: {
          enabled: false,
          start: 22,
          end: 8,
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(existingPreferences)
      );
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateNotificationPreferences({
        quizNotifications: {
          quizAvailable: false,
        },
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"quizAvailable":false')
      );
    });

    test('should handle multiple preference updates', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateNotificationPreferences({
        quizNotifications: {
          quizAvailable: false,
          pendingReminders: false,
        },
        quietHours: {
          enabled: true,
          start: 23,
          end: 7,
        },
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"quizAvailable":false')
      );
    });
  });

  describe('Enable/Disable Notifications', () => {
    test('should enable all notifications', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await enableNotifications();

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"enabled":true')
      );
    });

    test('should disable all notifications', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await disableNotifications();

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"enabled":false')
      );
    });
  });

  describe('Quiet Hours Management', () => {
    test('should set quiet hours', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await setQuietHours(22, 8);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"start":22')
      );
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"end":8')
      );
    });

    test('should enable quiet hours when setting', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await setQuietHours(22, 8);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"enabled":true')
      );
    });

    test('should validate quiet hours range', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await setQuietHours(23, 7);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    test('should handle overnight quiet hours', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await setQuietHours(22, 6);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"start":22')
      );
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"end":6')
      );
    });
  });

  describe('Check Notification Type Enabled', () => {
    test('should check if quiz notifications are enabled', async () => {
      const preferences = {
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: false,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: true,
        },
        quietHours: {
          enabled: false,
          start: 22,
          end: 8,
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(preferences)
      );

      const isEnabled = await isNotificationTypeEnabled('quizAvailable');
      expect(isEnabled).toBe(true);
    });

    test('should check if disabled quiz notifications are disabled', async () => {
      const preferences = {
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: false,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: true,
        },
        quietHours: {
          enabled: false,
          start: 22,
          end: 8,
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(preferences)
      );

      const isEnabled = await isNotificationTypeEnabled('pendingReminders');
      expect(isEnabled).toBe(false);
    });

    test('should return false when notifications are globally disabled', async () => {
      const preferences = {
        enabled: false,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
        dailyChallengeNotifications: {
          challengeAvailable: true,
          completionCelebrations: true,
        },
        streakNotifications: {
          streakExpiryWarnings: true,
          streakMilestones: true,
        },
        quietHours: {
          enabled: false,
          start: 22,
          end: 8,
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(preferences)
      );

      const isEnabled = await isNotificationTypeEnabled('quizAvailable');
      expect(isEnabled).toBe(false);
    });

    test('should handle unknown notification types', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const isEnabled = await isNotificationTypeEnabled('unknownType' as any);
      expect(isEnabled).toBe(false);
    });
  });

  describe('Reset Preferences', () => {
    test('should reset to default preferences', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

      await resetNotificationPreferences();

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences')
      );
    });
  });
});
