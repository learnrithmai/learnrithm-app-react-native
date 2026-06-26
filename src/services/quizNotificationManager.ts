/**
 * Quiz Notification Manager
 *
 * Central service for managing quiz-related notifications:
 * - Quiz availability notifications
 * - Pending quiz reminders
 * - Deadline approaching warnings
 * - Achievement celebrations
 * - Streak milestones
 * - Daily challenges
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  QuizNotificationType,
  QuizNotificationData,
  ScheduledNotification,
  NotificationSchedulingOptions,
  SchedulingResult,
  BatchSchedulingResult,
  NotificationTimingConfig,
} from '@/types/quizNotifications';
import {
  getNotificationPreferences,
  isInQuietHours,
  isNotificationTypeEnabled,
} from '@/services/notificationPreferencesService';

/**
 * Storage keys
 */
const SCHEDULED_NOTIFICATIONS_KEY = '@scheduled_notifications';
const NOTIFICATION_HISTORY_KEY = '@notification_history';

/**
 * Default timing configuration
 */
const DEFAULT_TIMING_CONFIG: NotificationTimingConfig = {
  quizAvailableDelay: 1000, // 1 second after quiz creation
  pendingReminderIntervals: [
    24 * 60 * 60 * 1000, // 24 hours
    72 * 60 * 60 * 1000, // 72 hours (3 days)
    120 * 60 * 60 * 1000, // 120 hours (5 days)
  ],
  deadlineWarningHours: [24, 6, 1], // 24 hours, 6 hours, 1 hour before deadline
  celebrationDelay: 2000, // 2 seconds after quiz completion
  maxReminders: 5,
};

/**
 * Notification state
 */
interface NotificationManagerState {
  scheduledNotifications: Map<string, ScheduledNotification>;
  isInitialized: boolean;
}

let state: NotificationManagerState = {
  scheduledNotifications: new Map(),
  isInitialized: false,
};

/**
 * Initialize notification manager
 */
export async function initializeQuizNotificationManager(): Promise<void> {
  try {
    console.log('[QuizNotificationManager] Initializing...');

    // Load scheduled notifications from storage
    await loadScheduledNotifications();

    // Clean up expired/delivered notifications
    await cleanupExpiredNotifications();

    // Set up Android notification channels
    if (Platform.OS === 'android') {
      await setupAndroidChannels();
    }

    state.isInitialized = true;
    console.log('[QuizNotificationManager] Initialized successfully');
  } catch (error) {
    console.error('[QuizNotificationManager] Initialization failed:', error);
    throw error;
  }
}

/**
 * Set up Android notification channels
 */
async function setupAndroidChannels(): Promise<void> {
  try {
    // Default channel
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });

    // Quiz notifications channel
    await Notifications.setNotificationChannelAsync('quiz-notifications', {
      name: 'Quiz Notifications',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
      description: 'Notifications about quizzes, reminders, and deadlines',
    });

    // Achievement notifications channel
    await Notifications.setNotificationChannelAsync('achievement-notifications', {
      name: 'Achievements',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 100, 50, 100],
      lightColor: '#FFD700',
      description: 'Celebrate your achievements and milestones',
    });

    // Daily challenge notifications channel
    await Notifications.setNotificationChannelAsync('daily-challenges', {
      name: 'Daily Challenges',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 100, 250],
      lightColor: '#00FF00',
      description: 'Daily quiz challenges and streak reminders',
    });

    console.log('[QuizNotificationManager] Android channels setup complete');
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to setup Android channels:', error);
  }
}

/**
 * Load scheduled notifications from storage
 */
async function loadScheduledNotifications(): Promise<void> {
  try {
    const data = await AsyncStorage.getItem(SCHEDULED_NOTIFICATIONS_KEY);
    if (data) {
      const notificationsArray = JSON.parse(data);
      state.scheduledNotifications = new Map(
        notificationsArray.map((n: ScheduledNotification) => [n.id, n])
      );
      console.log(`[QuizNotificationManager] Loaded ${state.scheduledNotifications.size} scheduled notifications`);
    }
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to load scheduled notifications:', error);
  }
}

/**
 * Save scheduled notifications to storage
 */
async function saveScheduledNotifications(): Promise<void> {
  try {
    const notificationsArray = Array.from(state.scheduledNotifications.values());
    await AsyncStorage.setItem(
      SCHEDULED_NOTIFICATIONS_KEY,
      JSON.stringify(notificationsArray)
    );
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to save scheduled notifications:', error);
  }
}

/**
 * Clean up expired/delivered notifications
 */
async function cleanupExpiredNotifications(): Promise<void> {
  try {
    const now = Date.now();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    // Remove notifications from our state that are no longer scheduled
    for (const [id, notification] of state.scheduledNotifications) {
      const found = scheduled.find((s) => s.identifier === id);
      if (!found && notification.scheduledTime < now) {
        state.scheduledNotifications.delete(id);
        console.log(`[QuizNotificationManager] Cleaned up notification: ${id}`);
      }
    }

    await saveScheduledNotifications();
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to cleanup notifications:', error);
  }
}

/**
 * Schedule quiz notification
 */
export async function scheduleQuizNotification(
  type: QuizNotificationType,
  data: QuizNotificationData,
  scheduledTime: Date
): Promise<SchedulingResult> {
  try {
    // Check if notifications are enabled
    const preferences = await getNotificationPreferences();
    if (!preferences.enabled) {
      return {
        success: false,
        error: 'Notifications are disabled',
      };
    }

    // Check if specific notification type is enabled
    const typeEnabled = await isNotificationTypeEnabled(
      getNotificationPreferenceType(type)
    );
    if (!typeEnabled) {
      return {
        success: false,
        error: 'Specific notification type is disabled',
      };
    }

    // Check quiet hours
    const inQuietHours = await isInQuietHours();
    if (inQuietHours) {
      console.log('[QuizNotificationManager] Skipping notification - quiet hours');
      return {
        success: false,
        error: 'Quiet hours - notification skipped',
      };
    }

    // Generate notification content
    const content = generateNotificationContent(type, data);

    // Calculate trigger time
    const triggerTime = scheduledTime.getTime() - Date.now();
    if (triggerTime <= 0) {
      return {
        success: false,
        error: 'Scheduled time is in the past',
      };
    }

    // Schedule notification
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        data: {
          type,
          quizId: data.quizId,
          ...content.data,
        },
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        categoryId: getNotificationCategoryId(type),
      },
      trigger: {
        seconds: Math.floor(triggerTime / 1000),
        channelId: getNotificationChannelId(type),
      },
    });

    // Store scheduled notification
    const scheduledNotification: ScheduledNotification = {
      id: notificationId,
      type,
      quizId: data.quizId,
      scheduledTime: scheduledTime.getTime(),
      data,
      trigger: {
        seconds: Math.floor(triggerTime / 1000),
        channelId: getNotificationChannelId(type),
      },
    };

    state.scheduledNotifications.set(notificationId, scheduledNotification);
    await saveScheduledNotifications();

    console.log(`[QuizNotificationManager] Scheduled notification: ${notificationId} at ${scheduledTime.toISOString()}`);

    return {
      success: true,
      notificationId,
    };
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to schedule notification:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Schedule quiz reminder notifications
 */
export async function scheduleQuizReminders(
  options: NotificationSchedulingOptions,
  timingConfig: NotificationTimingConfig = DEFAULT_TIMING_CONFIG
): Promise<BatchSchedulingResult> {
  const results = new Map<string, SchedulingResult>();
  let successful = 0;
  let failed = 0;

  try {
    // Schedule pending quiz reminders
    if (timingConfig.pendingReminderIntervals) {
      for (const interval of timingConfig.pendingReminderIntervals) {
        if (successful >= (timingConfig.maxReminders || 5)) break;

        const reminderTime = new Date(Date.now() + interval);
        const result = await scheduleQuizNotification(
          QuizNotificationType.PENDING_REMINDER,
          {
            quizId: options.quizId,
            quizTitle: options.quizTitle,
            quizType: options.quizType,
          },
          reminderTime
        );

        results.set(`reminder-${interval}`, result);
        if (result.success) {
          successful++;
        } else {
          failed++;
        }
      }
    }

    // Schedule deadline warnings
    if (options.deadline && timingConfig.deadlineWarningHours) {
      for (const hoursBefore of timingConfig.deadlineWarningHours) {
        if (successful >= (timingConfig.maxReminders || 5)) break;

        const warningTime = new Date(
          options.deadline.getTime() - hoursBefore * 60 * 60 * 1000
        );

        // Only schedule if warning time is in the future
        if (warningTime > new Date()) {
          const result = await scheduleQuizNotification(
            QuizNotificationType.DEADLINE_APPROACHING,
            {
              quizId: options.quizId,
              quizTitle: options.quizTitle,
              quizType: options.quizType,
              deadline: options.deadline.toISOString(),
            },
            warningTime
          );

          results.set(`deadline-${hoursBefore}h`, result);
          if (result.success) {
            successful++;
          } else {
            failed++;
          }
        }
      }
    }

    console.log(`[QuizNotificationManager] Batch scheduling complete: ${successful} successful, ${failed} failed`);

    return {
      total: successful + failed,
      successful,
      failed,
      results,
    };
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to schedule batch reminders:', error);
    return {
      total: successful + failed,
      successful,
      failed,
      results,
    };
  }
}

/**
 * Schedule achievement celebration notification
 */
export async function scheduleAchievementCelebration(
  options: NotificationSchedulingOptions
): Promise<SchedulingResult> {
  if (!options.achievementData) {
    return {
      success: false,
      error: 'Achievement data is required',
    };
  }

  const celebrationTime = new Date(Date.now() + DEFAULT_TIMING_CONFIG.celebrationDelay!);

  return await scheduleQuizNotification(
    QuizNotificationType.ACHIEVEMENT_CELEBRATION,
    {
      quizId: options.quizId,
      quizTitle: options.quizTitle,
      quizType: options.quizType,
      score: options.achievementData.score,
      accuracy: options.achievementData.accuracy,
      streak: options.achievementData.streak,
      achievement: options.achievementData.achievement,
      topicsCovered: options.topicsCovered,
    },
    celebrationTime
  );
}

/**
 * Cancel all notifications for a quiz
 */
export async function cancelQuizNotifications(quizId: string): Promise<void> {
  try {
    const toRemove: string[] = [];

    // Find all notifications for this quiz
    for (const [id, notification] of state.scheduledNotifications) {
      if (notification.quizId === quizId) {
        await Notifications.cancelScheduledNotificationAsync(id);
        toRemove.push(id);
      }
    }

    // Remove from state
    toRemove.forEach((id) => state.scheduledNotifications.delete(id));
    await saveScheduledNotifications();

    console.log(`[QuizNotificationManager] Cancelled ${toRemove.length} notifications for quiz: ${quizId}`);
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to cancel notifications:', error);
  }
}

/**
 * Cancel specific notification
 */
export async function cancelNotification(notificationId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    state.scheduledNotifications.delete(notificationId);
    await saveScheduledNotifications();

    console.log(`[QuizNotificationManager] Cancelled notification: ${notificationId}`);
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to cancel notification:', error);
  }
}

/**
 * Get all scheduled notifications for a quiz
 */
export async function getQuizScheduledNotifications(quizId: string): Promise<ScheduledNotification[]> {
  const notifications: ScheduledNotification[] = [];

  for (const notification of state.scheduledNotifications.values()) {
    if (notification.quizId === quizId) {
      notifications.push(notification);
    }
  }

  return notifications;
}

/**
 * Get notification manager state
 */
export function getNotificationManagerState(): NotificationManagerState {
  return { ...state };
}

/**
 * Reset notification manager (for testing)
 */
export async function resetNotificationManager(): Promise<void> {
  try {
    // Cancel all scheduled notifications
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notification of scheduled) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }

    // Clear state
    state.scheduledNotifications.clear();
    state.isInitialized = false;

    // Clear storage
    await AsyncStorage.removeItem(SCHEDULED_NOTIFICATIONS_KEY);

    console.log('[QuizNotificationManager] Reset complete');
  } catch (error) {
    console.error('[QuizNotificationManager] Failed to reset:', error);
  }
}

/**
 * Generate notification content based on type
 */
function generateNotificationContent(
  type: QuizNotificationType,
  data: QuizNotificationData
): { title: string; body: string; data?: any } {
  const quizTitle = data.quizTitle || 'Quiz';

  switch (type) {
    case QuizNotificationType.QUIZ_AVAILABLE:
      return {
        title: '📚 New Quiz Available!',
        body: `${quizTitle} is ready for you to take. Test your knowledge now!`,
        data,
      };

    case QuizNotificationType.PENDING_REMINDER:
      return {
        title: '⏰ Pending Quiz Reminder',
        body: `You have a pending quiz: ${quizTitle}. Complete it to stay on track!`,
        data,
      };

    case QuizNotificationType.DEADLINE_APPROACHING:
      const deadline = data.deadline
        ? new Date(data.deadline).toLocaleDateString()
        : 'soon';
      return {
        title: '⚠️ Quiz Deadline Approaching',
        body: `${quizTitle} is due on ${deadline}. Make sure to complete it in time!`,
        data,
      };

    case QuizNotificationType.ACHIEVEMENT_CELEBRATION:
      const achievementText = data.achievement
        ? `Achievement: ${data.achievement}`
        : '';
      return {
        title: '🎉 Congratulations!',
        body: `You scored ${data.score}% on ${quizTitle}! ${achievementText}`,
        data,
      };

    case QuizNotificationType.STREAK_MILESTONE:
      return {
        title: '🔥 Amazing Streak!',
        body: `You've completed ${data.streak} quizzes in a row! Keep up the great work!`,
        data,
      };

    default:
      return {
        title: '📚 Quiz Notification',
        body: 'You have a quiz notification',
        data,
      };
  }
}

/**
 * Get notification preference type
 */
function getNotificationPreferenceType(
  type: QuizNotificationType
): 'quizAvailable' | 'pendingReminders' | 'deadlineWarnings' | 'achievementCelebrations' | 'streakMilestones' {
  switch (type) {
    case QuizNotificationType.QUIZ_AVAILABLE:
      return 'quizAvailable';
    case QuizNotificationType.PENDING_REMINDER:
      return 'pendingReminders';
    case QuizNotificationType.DEADLINE_APPROACHING:
      return 'deadlineWarnings';
    case QuizNotificationType.ACHIEVEMENT_CELEBRATION:
      return 'achievementCelebrations';
    case QuizNotificationType.STREAK_MILESTONE:
      return 'streakMilestones';
    default:
      return 'quizAvailable';
  }
}

/**
 * Get notification channel ID for Android
 */
function getNotificationChannelId(type: QuizNotificationType): string {
  switch (type) {
    case QuizNotificationType.ACHIEVEMENT_CELEBRATION:
    case QuizNotificationType.STREAK_MILESTONE:
      return 'achievement-notifications';
    default:
      return 'quiz-notifications';
  }
}

/**
 * Get notification category ID
 */
function getNotificationCategoryId(type: QuizNotificationType): string {
  return getNotificationChannelId(type);
}