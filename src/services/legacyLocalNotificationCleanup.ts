/**
 * Cancel locally-scheduled notifications that older app versions booked and
 * that the app no longer schedules:
 *
 *  - streak expiry warnings / streak reminders — the server owns these now
 *    (local-time evening nudge only if the student hasn't practised), so the
 *    device copies doubled them and fired after the student had practised;
 *  - the 9 AM "daily tasks" repeat — overlaps the server's daily reminder;
 *  - daily-challenge, quiz-ready (+5 min) and quiz-completion (+30 s) fakes;
 *  - 1-second "pushes" (usage limit, limit reached, Pro welcome, XP, course
 *    created) that are now shown in-app instead.
 *
 * Runs once per app start. Calendar/interval schedules survive OTA updates, so
 * without this existing installs would keep getting duplicates indefinitely.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const LEGACY_LOCAL_NOTIFICATION_TYPES = new Set<string>([
  'streak_expiry_warning',
  'streak_reminder',
  'streak_warning',
  'streak_at_risk',
  'daily_tasks_reminder',
  'challenge_available',
  'quiz_available',
  'quiz_completion',
  'usage_limit_warning',
  'limit_reached',
  'pro_upgrade',
  'xp_celebration',
  'course_creation',
]);

/** AsyncStorage ids the old schedulers kept for their notifications. */
const LEGACY_STORAGE_KEYS = ['@daily_tasks_reminder_id', '@quiz_ready_notifications'];

export function isLegacyLocalNotification(request: any): boolean {
  const type = request?.content?.data?.type;
  if (typeof type !== 'string') return false;
  return LEGACY_LOCAL_NOTIFICATION_TYPES.has(type) || type.startsWith('streak');
}

/**
 * @returns how many scheduled notifications were cancelled. Never throws.
 */
export async function cancelLegacyLocalNotifications(notificationsModule?: any): Promise<number> {
  let Notifications = notificationsModule;
  if (!Notifications) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      Notifications = require('expo-notifications');
    } catch {
      return 0;
    }
  }
  if (!Notifications || typeof Notifications.getAllScheduledNotificationsAsync !== 'function') {
    return 0;
  }

  let cancelled = 0;
  try {
    const scheduled: any[] = (await Notifications.getAllScheduledNotificationsAsync()) || [];
    for (const request of scheduled) {
      if (!isLegacyLocalNotification(request) || !request?.identifier) continue;
      try {
        await Notifications.cancelScheduledNotificationAsync(request.identifier);
        cancelled++;
      } catch {
        /* keep going */
      }
    }
  } catch (error) {
    console.warn('[LegacyNotificationCleanup] failed to list scheduled notifications:', error);
  }

  try {
    await AsyncStorage.multiRemove(LEGACY_STORAGE_KEYS);
  } catch {
    /* ignore */
  }

  if (cancelled > 0) {
    console.log(`[LegacyNotificationCleanup] cancelled ${cancelled} legacy local notification(s)`);
  }
  return cancelled;
}
