/**
 * Notification Preferences Service Tests
 *
 * Tests for notification preferences management:
 * - Local storage read/write (AsyncStorage cache)
 * - Backend synchronization (best-effort PATCH /notifications/preferences)
 * - Quiet hours management
 *
 * The local AsyncStorage store is the fast-path for local scheduling; every
 * successful local write also fires a best-effort PATCH to the backend so
 * server-pushed notifications respect the user's preferences.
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
  syncPreferencesToBackend,
  loadPreferencesFromBackend,
} from '../notificationPreferencesService';

// Mock the API client (default export) so we can assert backend sync without
// pulling axios/Sentry into the test runtime. The mock fn is created INSIDE the
// factory — jest hoists jest.mock() ABOVE top-level `const`s, so referencing an
// outer `mockPatch` here would throw "Cannot access 'mockPatch' before
// initialization". We retrieve the live fn from the mocked module below.
jest.mock('../../lib/api/client', () => ({
  __esModule: true,
  default: { patch: jest.fn().mockResolvedValue({ status: 200, data: {} }) },
}));
import apiClient from '../../lib/api/client';
const mockPatch = apiClient.patch as jest.Mock;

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

  // Helper to flush microtasks/timers. (setImmediate is a Node global not
  // exposed in the jsdom test env, so use setTimeout(resolve, 0) instead.
  // syncPreferencesToBackend is now awaited inside updateNotificationPreferences,
  // so this is mostly a no-op tick — kept for determinism.)
  const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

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

    test('should still write locally when backend sync fails', async () => {
      // Backend sync is best-effort: a rejected PATCH must NOT prevent the
      // local write or surface an error to the caller.
      mockPatch.mockRejectedValueOnce(new Error('Network error'));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await expect(
        updateNotificationPreferences({ enabled: false })
      ).resolves.toBeUndefined();

      // Local write happened.
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.stringContaining('notification_preferences'),
        expect.stringContaining('"enabled":false')
      );
    });
  });

  describe('Backend Synchronization', () => {
    test('should attempt backend PATCH on update with mapped fields', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateNotificationPreferences({ enabled: true });
      await flushPromises();

      expect(mockPatch).toHaveBeenCalledWith(
        '/notifications/preferences',
        expect.objectContaining({
          enabled: true,
          quietHoursEnabled: false,
          quietHoursStart: 22,
          quietHoursEnd: 8,
        })
      );
    });

    test('should sync quiet hours fields when quiet hours change', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await setQuietHours(23, 7);
      await flushPromises();

      expect(mockPatch).toHaveBeenCalledWith(
        '/notifications/preferences',
        expect.objectContaining({
          quietHoursEnabled: true,
          quietHoursStart: 23,
          quietHoursEnd: 7,
          preferredLocalHour: 7, // end hour surfaced as preferred-local-hour hint
        })
      );
    });

    test('should aggregate granular quiz toggles into backend quizReminders', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Every quiz sub-toggle off → quizReminders should be false. Milestones,
      // however, is also driven by streakMilestones + completionCelebrations,
      // which remain at their default (true) and so stay true.
      await updateNotificationPreferences({
        quizNotifications: {
          quizAvailable: false,
          pendingReminders: false,
          deadlineWarnings: false,
          achievementCelebrations: false,
        },
      });
      await flushPromises();

      expect(mockPatch).toHaveBeenCalledWith(
        '/notifications/preferences',
        expect.objectContaining({
          quizReminders: false,
          milestones: true,
        })
      );
    });

    test('syncPreferencesToBackend should not throw on network failure', async () => {
      mockPatch.mockRejectedValueOnce(new Error('Offline'));

      await expect(
        syncPreferencesToBackend(await getNotificationPreferences())
      ).resolves.toBeUndefined();
    });

    test('loadPreferencesFromBackend should push local snapshot to backend', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      await loadPreferencesFromBackend();
      await flushPromises();

      expect(mockPatch).toHaveBeenCalledWith(
        '/notifications/preferences',
        expect.objectContaining({ enabled: true })
      );
    });

    test('local read path (isNotificationTypeEnabled) is unaffected by sync', async () => {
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
      // Local read should not trigger a PATCH.
      expect(mockPatch).not.toHaveBeenCalled();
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
