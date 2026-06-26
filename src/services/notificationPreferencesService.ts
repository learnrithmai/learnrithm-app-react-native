/**
 * Notification Preferences Service
 *
 * Manages user notification preferences:
 * - Quiz notification preferences
 * - Daily challenge preferences
 * - Streak warning preferences
 * - Quiet hours management
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Storage key
 */
const PREFERENCES_STORAGE_KEY = '@notification_preferences';

/**
 * Default preferences
 */
const DEFAULT_PREFERENCES = {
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

/**
 * Notification preference types
 */
export type NotificationPreferenceType =
  | 'quizAvailable'
  | 'pendingReminders'
  | 'deadlineWarnings'
  | 'achievementCelebrations'
  | 'challengeAvailable'
  | 'completionCelebrations'
  | 'streakExpiryWarnings'
  | 'streakMilestones';

/**
 * Notification preferences interface
 */
export interface NotificationPreferences {
  enabled: boolean;
  quizNotifications: {
    quizAvailable: boolean;
    pendingReminders: boolean;
    deadlineWarnings: boolean;
    achievementCelebrations: boolean;
  };
  dailyChallengeNotifications: {
    challengeAvailable: boolean;
    completionCelebrations: boolean;
  };
  streakNotifications: {
    streakExpiryWarnings: boolean;
    streakMilestones: boolean;
  };
  quietHours: {
    enabled: boolean;
    start: number;
    end: number;
  };
}

/**
 * Get notification preferences
 */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const data = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (data) {
      return {
        ...DEFAULT_PREFERENCES,
        ...JSON.parse(data),
      };
    }
  } catch (error) {
    console.error('[NotificationPreferences] Failed to load preferences:', error);
  }
  return DEFAULT_PREFERENCES;
}

/**
 * Update notification preferences
 */
export async function updateNotificationPreferences(
  updates: Partial<NotificationPreferences>
): Promise<void> {
  try {
    const currentPreferences = await getNotificationPreferences();
    const newPreferences = deepMerge(currentPreferences, updates);
    await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(newPreferences));
    console.log('[NotificationPreferences] Preferences updated');
  } catch (error) {
    console.error('[NotificationPreferences] Failed to update preferences:', error);
    throw error;
  }
}

/**
 * Enable all notifications
 */
export async function enableNotifications(): Promise<void> {
  await updateNotificationPreferences({ enabled: true });
  console.log('[NotificationPreferences] Notifications enabled');
}

/**
 * Disable all notifications
 */
export async function disableNotifications(): Promise<void> {
  await updateNotificationPreferences({ enabled: false });
  console.log('[NotificationPreferences] Notifications disabled');
}

/**
 * Set quiet hours
 */
export async function setQuietHours(start: number, end: number): Promise<void> {
  try {
    if (start < 0 || start > 23 || end < 0 || end > 23) {
      throw new Error('Invalid quiet hours. Must be between 0-23');
    }

    await updateNotificationPreferences({
      quietHours: {
        enabled: true,
        start,
        end,
      },
    });
    console.log(`[NotificationPreferences] Quiet hours set: ${start}:00 - ${end}:00`);
  } catch (error) {
    console.error('[NotificationPreferences] Failed to set quiet hours:', error);
    throw error;
  }
}

/**
 * Disable quiet hours
 */
export async function disableQuietHours(): Promise<void> {
  await updateNotificationPreferences({
    quietHours: {
      enabled: false,
      start: 22,
      end: 8,
    },
  });
  console.log('[NotificationPreferences] Quiet hours disabled');
}

/**
 * Check if a specific notification type is enabled
 */
export async function isNotificationTypeEnabled(
  type: NotificationPreferenceType
): Promise<boolean> {
  try {
    const preferences = await getNotificationPreferences();

    // Check if notifications are globally disabled
    if (!preferences.enabled) {
      return false;
    }

    // Check specific notification type
    switch (type) {
      case 'quizAvailable':
        return preferences.quizNotifications.quizAvailable;
      case 'pendingReminders':
        return preferences.quizNotifications.pendingReminders;
      case 'deadlineWarnings':
        return preferences.quizNotifications.deadlineWarnings;
      case 'achievementCelebrations':
        return preferences.quizNotifications.achievementCelebrations;
      case 'challengeAvailable':
        return preferences.dailyChallengeNotifications.challengeAvailable;
      case 'completionCelebrations':
        return preferences.dailyChallengeNotifications.completionCelebrations;
      case 'streakExpiryWarnings':
        return preferences.streakNotifications.streakExpiryWarnings;
      case 'streakMilestones':
        return preferences.streakNotifications.streakMilestones;
      default:
        return false;
    }
  } catch (error) {
    console.error('[NotificationPreferences] Failed to check notification type:', error);
    return false;
  }
}

/**
 * Reset notification preferences to defaults
 */
export async function resetNotificationPreferences(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
    console.log('[NotificationPreferences] Preferences reset to defaults');
  } catch (error) {
    console.error('[NotificationPreferences] Failed to reset preferences:', error);
    throw error;
  }
}

/**
 * Check if current time is in quiet hours
 */
export async function isInQuietHours(): Promise<boolean> {
  try {
    const preferences = await getNotificationPreferences();
    if (!preferences.quietHours.enabled) {
      return false;
    }

    const currentHour = new Date().getHours();
    const { start, end } = preferences.quietHours;

    if (start < end) {
      // Same day quiet hours (e.g., 22:00 - 06:00 is not possible with start < end)
      return currentHour >= start && currentHour < end;
    } else {
      // Overnight quiet hours (e.g., 22:00 - 06:00)
      return currentHour >= start || currentHour < end;
    }
  } catch (error) {
    console.error('[NotificationPreferences] Failed to check quiet hours:', error);
    return false;
  }
}

/**
 * Deep merge utility for nested objects
 */
function deepMerge(target: any, source: any): any {
  const output = { ...target };

  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach((key) => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }

  return output;
}

/**
 * Check if value is an object
 */
function isObject(item: any): boolean {
  return item && typeof item === 'object' && !Array.isArray(item);
}

/**
 * Update specific notification category preferences
 */
export async function updateNotificationCategory(
  category: 'quizNotifications' | 'dailyChallengeNotifications' | 'streakNotifications',
  updates: Partial<{
    quizAvailable: boolean;
    pendingReminders: boolean;
    deadlineWarnings: boolean;
    achievementCelebrations: boolean;
    challengeAvailable: boolean;
    completionCelebrations: boolean;
    streakExpiryWarnings: boolean;
    streakMilestones: boolean;
  }>
): Promise<void> {
  await updateNotificationPreferences({
    [category]: updates,
  });
}
