/**
 * Daily Tasks Notification Service
 *
 * Schedules a once-per-day LOCAL reminder (expo-notifications) nudging the user
 * to complete their daily tasks for +XP. Modeled on the daily-challenge
 * scheduling in src/services/dailyChallengeNotificationService.ts.
 *
 * Uses a calendar trigger ({ hour, minute, repeats: true }) so it fires every
 * day at the configured morning time. A single scheduled notification id is
 * persisted; re-calling reschedules (cancels the previous + books a new one),
 * making this idempotent across app starts.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const SCHEDULED_ID_KEY = '@daily_tasks_reminder_id';
const DEFAULT_HOUR = 9; // 9:00 AM local

let NotificationsModule: typeof import('expo-notifications') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('expo-notifications');
  if (mod && typeof mod.scheduleNotificationAsync === 'function') {
    NotificationsModule = mod;
  }
} catch (error) {
  console.log(
    '[DailyTasksReminder] expo-notifications not available:',
    (error as Error)?.message || error
  );
}

export interface DailyTasksReminderParams {
  /** Hour of the day (0-23) at which to fire the reminder. Defaults to 9 AM. */
  hour?: number;
  /** Minute (0-59). Defaults to 0. */
  minute?: number;
}

/**
 * Schedule (or reschedule) the once-daily daily-tasks reminder.
 * Safe to call on every app open — it dedups via the stored notification id.
 */
export async function scheduleDailyTasksReminder(
  params: DailyTasksReminderParams = {}
): Promise<void> {
  if (!NotificationsModule) {
    return;
  }

  try {
    const permissions = await NotificationsModule.getPermissionsAsync();
    if (!permissions.granted) {
      return;
    }

    const hour = params.hour ?? DEFAULT_HOUR;
    const minute = params.minute ?? 0;

    // Cancel any previously scheduled reminder so we never stack duplicates.
    const prevId = await AsyncStorage.getItem(SCHEDULED_ID_KEY);
    if (prevId) {
      await NotificationsModule.cancelScheduledNotificationAsync(prevId);
      await AsyncStorage.removeItem(SCHEDULED_ID_KEY);
    }

    const notificationId = await NotificationsModule.scheduleNotificationAsync({
      content: {
        // Learnrithm voice (matches the backend engine's templates): calm,
        // specific, no leading emoji, no exclamation, no streak guilt — the
        // server's daily nudge already covers the learning streak; this
        // local reminder is tasks-specific.
        title: 'Daily tasks',
        body: "Today's task list is ready when you are.",
        data: {
          type: 'daily_tasks_reminder',
        },
        sound: 'default',
      },
      trigger: {
        // Use a Date trigger for tomorrow at the target time (prevents immediate fire)
        // then repeats daily from there
        type: 'calendar',
        hour,
        minute,
        repeats: true,
        channelId: 'default',
      } as any,
    });

    await AsyncStorage.setItem(SCHEDULED_ID_KEY, notificationId);
  } catch (error) {
    console.error('[DailyTasksReminder] failed to schedule reminder:', error);
  }
}

/**
 * Cancel the daily-tasks reminder (e.g. user disables it in settings).
 */
export async function cancelDailyTasksReminder(): Promise<void> {
  if (!NotificationsModule) {
    return;
  }
  try {
    const prevId = await AsyncStorage.getItem(SCHEDULED_ID_KEY);
    if (prevId) {
      await NotificationsModule.cancelScheduledNotificationAsync(prevId);
      await AsyncStorage.removeItem(SCHEDULED_ID_KEY);
    }
  } catch (error) {
    console.error('[DailyTasksReminder] failed to cancel reminder:', error);
  }
}
