/**
 * Quiz Notification Service
 *
 * Handles all quiz-related notification scheduling and management:
 * - Notify when quiz available
 * - Remind about pending quizzes
 * - Notify quiz deadline approaching
 * - Celebrate quiz achievements
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  QuizNotificationType,
  QuizNotificationData,
  ScheduledNotification,
  NotificationSchedulingOptions,
  NotificationTimingConfig,
  NotificationContentTemplates,
  SchedulingResult,
  BatchSchedulingResult,
  NotificationSchedulerState,
} from '@/types/quizNotifications';

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  SCHEDULED_NOTIFICATIONS: '@quiz_scheduled_notifications',
  NOTIFICATION_HISTORY: '@quiz_notification_history',
  USER_PREFERENCES: '@quiz_notification_preferences',
} as const;

/**
 * Default notification timing configuration
 */
const DEFAULT_TIMING_CONFIG: Required<NotificationTimingConfig> = {
  quizAvailableDelay: 1000 * 60 * 5, // 5 minutes after quiz creation
  pendingReminderIntervals: [
    1000 * 60 * 60 * 24, // 1 day
    1000 * 60 * 60 * 72, // 3 days
    1000 * 60 * 60 * 168, // 7 days
  ],
  deadlineWarningHours: [24, 6, 1], // 1 day, 6 hours, 1 hour before deadline
  celebrationDelay: 1000 * 30, // 30 seconds after completion
  maxReminders: 5,
};

/**
 * Notification content templates
 */
const NOTIFICATION_TEMPLATES: Record<
  QuizNotificationType,
  (data: QuizNotificationData) => NotificationContentTemplates
> = {
  [QuizNotificationType.QUIZ_AVAILABLE]: (data) => ({
    title: '🎯 New Quiz Available!',
    body: data.quizTitle
      ? `${data.quizTitle} is ready for you to attempt.`
      : 'A new quiz is ready for you to attempt!',
    data,
  }),

  [QuizNotificationType.PENDING_REMINDER]: (data) => ({
    title: '⏰ Don\'t Forget Your Quiz!',
    body: data.quizTitle
      ? `You have a pending quiz: ${data.quizTitle}`
      : 'You have a pending quiz waiting to be completed.',
    data,
  }),

  [QuizNotificationType.DEADLINE_APPROACHING]: (data) => {
    const hoursLeft = data.deadline
      ? Math.floor((new Date(data.deadline).getTime() - Date.now()) / (1000 * 60 * 60))
      : 0;

    let timeText = 'soon';
    if (hoursLeft > 24) {
      timeText = `${Math.floor(hoursLeft / 24)} days`;
    } else if (hoursLeft > 0) {
      timeText = `${hoursLeft} hours`;
    }

    return {
      title: '⏳ Quiz Deadline Approaching!',
      body: data.quizTitle
        ? `${data.quizTitle} is due ${timeText}. Complete it now!`
        : `You have a quiz due ${timeText}. Complete it now!`,
      data,
    };
  },

  [QuizNotificationType.ACHIEVEMENT_CELEBRATION]: (data) => ({
    title: '🎉 Congratulations!',
    body: data.score && data.accuracy
      ? `You scored ${data.score}% with ${data.accuracy}% accuracy!`
      : 'Great job completing your quiz!',
    data,
  }),

  [QuizNotificationType.STREAK_MILESTONE]: (data) => ({
    title: '🔥 Amazing Streak!',
    body: data.streak
      ? `You've completed ${data.streak} quizzes in a row! Keep it up!`
      : 'Keep up the great work with your quizzes!',
    data,
  }),
};

/**
 * Quiz Notification Service Class
 */
class QuizNotificationService {
  private state: NotificationSchedulerState = {
    scheduledNotifications: new Map(),
    isInitialized: false,
    hasPermission: false,
  };

  private timingConfig: Required<NotificationTimingConfig> = DEFAULT_TIMING_CONFIG;

  /**
   * Initialize the notification service
   */
  async initialize(config?: Partial<NotificationTimingConfig>): Promise<void> {
    try {
      console.log('[QuizNotificationService] Initializing...');

      // Load timing configuration
      if (config) {
        this.timingConfig = { ...this.timingConfig, ...config };
      }

      // Load user preferences
      const preferences = await this.loadUserPreferences();
      if (preferences.enabled === false) {
        console.log('[QuizNotificationService] Notifications disabled by user preference');
        return;
      }

      // Check notification permissions
      const permissions = await Notifications.getPermissionsAsync();
      this.state.hasPermission = permissions.granted;

      if (!this.state.hasPermission) {
        console.log('[QuizNotificationService] No notification permissions');
        return;
      }

      // Load scheduled notifications from storage
      await this.loadScheduledNotifications();

      // Clean up expired/cancelled notifications
      await this.cleanupExpiredNotifications();

      this.state.isInitialized = true;
      console.log('[QuizNotificationService] Initialized successfully');
    } catch (error) {
      console.error('[QuizNotificationService] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Schedule notifications for a new quiz
   */
  async scheduleQuizNotifications(
    options: NotificationSchedulingOptions
  ): Promise<BatchSchedulingResult> {
    if (!this.state.isInitialized) {
      await this.initialize();
    }

    if (!this.state.hasPermission) {
      return {
        total: 0,
        successful: 0,
        failed: 0,
        results: new Map(),
      };
    }

    const results = new Map<string, SchedulingResult>();
    let successful = 0;
    let failed = 0;
    let total = 0;

    const { quizId, quizTitle, quizType, deadline, remindBeforeDeadline, topicsCovered } = options;

    // 1. Schedule quiz available notification
    if (this.shouldScheduleQuizAvailable()) {
      total++;
      const quizAvailableResult = await this.scheduleNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId,
        scheduledTime: Date.now() + this.timingConfig.quizAvailableDelay,
        data: {
          quizId,
          quizTitle,
          quizType,
          topicsCovered,
        },
      });

      if (quizAvailableResult.success) {
        successful++;
        results.set('quiz_available', quizAvailableResult);
      } else {
        failed++;
        results.set('quiz_available', quizAvailableResult);
      }
    }

    // 2. Schedule pending quiz reminders
    if (this.shouldSchedulePendingReminders()) {
      for (const interval of this.timingConfig.pendingReminderIntervals) {
        if (successful + failed >= this.timingConfig.maxReminders) break;

        total++;
        const reminderResult = await this.scheduleNotification({
          type: QuizNotificationType.PENDING_REMINDER,
          quizId,
          scheduledTime: Date.now() + interval,
          data: {
            quizId,
            quizTitle,
            quizType,
            topicsCovered,
          },
        });

        if (reminderResult.success) {
          successful++;
          results.set(`pending_reminder_${interval}`, reminderResult);
        } else {
          failed++;
          results.set(`pending_reminder_${interval}`, reminderResult);
        }
      }
    }

    // 3. Schedule deadline warnings
    if (deadline && this.shouldScheduleDeadlineWarnings()) {
      const deadlineHours = remindBeforeDeadline || this.timingConfig.deadlineWarningHours;

      for (const hours of deadlineHours) {
        total++;
        const deadlineTime = new Date(deadline).getTime() - hours * 60 * 60 * 1000;

        // Only schedule if deadline is in the future
        if (deadlineTime > Date.now()) {
          const deadlineResult = await this.scheduleNotification({
            type: QuizNotificationType.DEADLINE_APPROACHING,
            quizId,
            scheduledTime: deadlineTime,
            data: {
              quizId,
              quizTitle,
              quizType,
              deadline: deadline.toISOString(),
              topicsCovered,
            },
          });

          if (deadlineResult.success) {
            successful++;
            results.set(`deadline_${hours}h`, deadlineResult);
          } else {
            failed++;
            results.set(`deadline_${hours}h`, deadlineResult);
          }
        } else {
          failed++;
          results.set(`deadline_${hours}h`, {
            success: false,
            error: 'Deadline time is in the past',
          });
        }
      }
    }

    // Save scheduled notifications to storage
    await this.saveScheduledNotifications();

    console.log('[QuizNotificationService] Batch scheduling complete:', {
      total,
      successful,
      failed,
    });

    return {
      total,
      successful,
      failed,
      results,
    };
  }

  /**
   * Schedule achievement celebration notification
   */
  async scheduleAchievementNotification(
    options: NotificationSchedulingOptions
  ): Promise<SchedulingResult> {
    if (!this.state.isInitialized) {
      await this.initialize();
    }

    if (!this.state.hasPermission || !options.achievementData) {
      return {
        success: false,
        error: 'No permissions or achievement data',
      };
    }

    const { quizId, quizTitle, achievementData, topicsCovered } = options;

    const result = await this.scheduleNotification({
      type: QuizNotificationType.ACHIEVEMENT_CELEBRATION,
      quizId,
      scheduledTime: Date.now() + this.timingConfig.celebrationDelay,
      data: {
        quizId,
        quizTitle,
        ...achievementData,
        topicsCovered,
      },
    });

    if (result.success) {
      await this.saveScheduledNotifications();

      // Schedule streak milestone notification if applicable
      if (achievementData.streak && achievementData.streak % 5 === 0) {
        await this.scheduleNotification({
          type: QuizNotificationType.STREAK_MILESTONE,
          quizId,
          scheduledTime: Date.now() + this.timingConfig.celebrationDelay * 2,
          data: {
            quizId,
            streak: achievementData.streak,
            topicsCovered,
          },
        });
      }
    }

    return result;
  }

  /**
   * Cancel all notifications for a specific quiz
   */
  async cancelQuizNotifications(quizId: string): Promise<number> {
    let cancelledCount = 0;

    try {
      const notifications = Array.from(this.state.scheduledNotifications.values());
      const quizNotifications = notifications.filter((n) => n.quizId === quizId);

      for (const notification of quizNotifications) {
        await Notifications.cancelScheduledNotificationAsync(notification.id);
        this.state.scheduledNotifications.delete(notification.id);
        cancelledCount++;
      }

      await this.saveScheduledNotifications();
      console.log(`[QuizNotificationService] Cancelled ${cancelledCount} notifications for quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizNotificationService] Failed to cancel notifications:', error);
    }

    return cancelledCount;
  }

  /**
   * Cancel a specific notification
   */
  async cancelNotification(notificationId: string): Promise<boolean> {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      this.state.scheduledNotifications.delete(notificationId);
      await this.saveScheduledNotifications();
      return true;
    } catch (error) {
      console.error('[QuizNotificationService] Failed to cancel notification:', error);
      return false;
    }
  }

  /**
   * Get all scheduled notifications for a quiz
   */
  getQuizNotifications(quizId: string): ScheduledNotification[] {
    const notifications = Array.from(this.state.scheduledNotifications.values());
    return notifications.filter((n) => n.quizId === quizId);
  }

  /**
   * Get notification statistics
   */
  getNotificationStats(): {
    total: number;
    byType: Record<QuizNotificationType, number>;
    byQuiz: Record<string, number>;
  } {
    const notifications = Array.from(this.state.scheduledNotifications.values());
    const byType = {} as Record<QuizNotificationType, number>;
    const byQuiz = {} as Record<string, number>;

    notifications.forEach((notification) => {
      byType[notification.type] = (byType[notification.type] || 0) + 1;
      byQuiz[notification.quizId] = (byQuiz[notification.quizId] || 0) + 1;
    });

    return {
      total: notifications.length,
      byType,
      byQuiz,
    };
  }

  /**
   * Update user preferences
   */
  async updateUserPreferences(preferences: {
    enabled?: boolean;
    quietHoursStart?: number; // 0-23
    quietHoursEnd?: number; // 0-23
  }): Promise<void> {
    const currentPreferences = await this.loadUserPreferences();
    const newPreferences = { ...currentPreferences, ...preferences };
    await AsyncStorage.setItem(STORAGE_KEYS.USER_PREFERENCES, JSON.stringify(newPreferences));

    if (preferences.enabled === false) {
      await this.cancelAllNotifications();
    }
  }

  /**
   * Get user preferences
   */
  async getUserPreferences(): Promise<{
    enabled: boolean;
    quietHoursStart?: number;
    quietHoursEnd?: number;
  }> {
    return this.loadUserPreferences();
  }

  /**
   * Cancel all scheduled notifications
   */
  async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      this.state.scheduledNotifications.clear();
      await this.saveScheduledNotifications();
      console.log('[QuizNotificationService] All notifications cancelled');
    } catch (error) {
      console.error('[QuizNotificationService] Failed to cancel all notifications:', error);
    }
  }

  /**
   * Schedule a single notification
   */
  private async scheduleNotification(params: {
    type: QuizNotificationType;
    quizId: string;
    scheduledTime: number;
    data: QuizNotificationData;
  }): Promise<SchedulingResult> {
    try {
      const { type, quizId, scheduledTime, data } = params;

      // Check if we're in quiet hours
      if (await this.isInQuietHours(scheduledTime)) {
        return {
          success: false,
          error: 'Scheduled time is in quiet hours',
        };
      }

      // Check if similar notification already exists
      const existingId = this.findExistingNotification(type, quizId, scheduledTime);
      if (existingId) {
        return {
          success: true,
          notificationId: existingId,
        };
      }

      // Generate notification content
      const content = NOTIFICATION_TEMPLATES[type](data);

      // Create trigger
      const trigger: Notifications.NotificationTriggerInput = {
        seconds: Math.floor((scheduledTime - Date.now()) / 1000),
      };

      // Schedule notification
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: content.title,
          body: content.body,
          // Inject `type` so tap-handler routing (useExpoNotifications) can
          // deep-link. Without it, data.type is undefined and taps fall through
          // to the default /dashboard route.
          data: { ...content.data, type },
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger,
      });

      // Store in state
      this.state.scheduledNotifications.set(notificationId, {
        id: notificationId,
        type,
        quizId,
        scheduledTime,
        data,
        trigger,
      });

      return {
        success: true,
        notificationId,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[QuizNotificationService] Failed to schedule notification:', errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Find existing notification
   */
  private findExistingNotification(
    type: QuizNotificationType,
    quizId: string,
    scheduledTime: number
  ): string | null {
    const notifications = Array.from(this.state.scheduledNotifications.values());
    const existing = notifications.find(
      (n) => n.type === type && n.quizId === quizId && Math.abs(n.scheduledTime - scheduledTime) < 1000
    );
    return existing?.id || null;
  }

  /**
   * Check if time is in quiet hours
   */
  private async isInQuietHours(scheduledTime: number): Promise<boolean> {
    const preferences = await this.loadUserPreferences();
    if (preferences.quietHoursStart === undefined || preferences.quietHoursEnd === undefined) {
      return false;
    }

    const hour = new Date(scheduledTime).getHours();
    const { quietHoursStart, quietHoursEnd } = preferences;

    if (quietHoursStart < quietHoursEnd) {
      return hour >= quietHoursStart && hour < quietHoursEnd;
    } else {
      // Handle overnight quiet hours (e.g., 22:00 to 06:00)
      return hour >= quietHoursStart || hour < quietHoursEnd;
    }
  }

  /**
   * Check if quiz available should be scheduled
   */
  private shouldScheduleQuizAvailable(): boolean {
    return true;
  }

  /**
   * Check if pending reminders should be scheduled
   */
  private shouldSchedulePendingReminders(): boolean {
    return true;
  }

  /**
   * Check if deadline warnings should be scheduled
   */
  private shouldScheduleDeadlineWarnings(): boolean {
    return true;
  }

  /**
   * Load scheduled notifications from storage
   */
  private async loadScheduledNotifications(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SCHEDULED_NOTIFICATIONS);
      if (data) {
        const parsed = JSON.parse(data);
        this.state.scheduledNotifications = new Map(
          Object.entries(parsed).map(([id, notification]) => [
            id,
            notification as ScheduledNotification,
          ])
        );
      }
    } catch (error) {
      console.error('[QuizNotificationService] Failed to load scheduled notifications:', error);
    }
  }

  /**
   * Save scheduled notifications to storage
   */
  private async saveScheduledNotifications(): Promise<void> {
    try {
      const data = Object.fromEntries(this.state.scheduledNotifications);
      await AsyncStorage.setItem(STORAGE_KEYS.SCHEDULED_NOTIFICATIONS, JSON.stringify(data));
    } catch (error) {
      console.error('[QuizNotificationService] Failed to save scheduled notifications:', error);
    }
  }

  /**
   * Load user preferences
   */
  private async loadUserPreferences(): Promise<{
    enabled: boolean;
    quietHoursStart?: number;
    quietHoursEnd?: number;
  }> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.USER_PREFERENCES);
      if (data) {
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizNotificationService] Failed to load user preferences:', error);
    }
    return { enabled: true };
  }

  /**
   * Clean up expired notifications
   */
  private async cleanupExpiredNotifications(): Promise<void> {
    try {
      const notifications = Array.from(this.state.scheduledNotifications.values());
      const now = Date.now();

      for (const notification of notifications) {
        if (notification.scheduledTime < now) {
          this.state.scheduledNotifications.delete(notification.id);
        }
      }

      await this.saveScheduledNotifications();
    } catch (error) {
      console.error('[QuizNotificationService] Failed to cleanup expired notifications:', error);
    }
  }
}

/**
 * Singleton instance
 */
let quizNotificationServiceInstance: QuizNotificationService | null = null;

/**
 * Get quiz notification service instance
 */
export function getQuizNotificationService(): QuizNotificationService {
  if (!quizNotificationServiceInstance) {
    quizNotificationServiceInstance = new QuizNotificationService();
  }
  return quizNotificationServiceInstance;
}

/**
 * Export service functions for convenience
 */
export async function initializeQuizNotifications(
  config?: Partial<NotificationTimingConfig>
): Promise<void> {
  const service = getQuizNotificationService();
  await service.initialize(config);
}

export async function scheduleQuizNotifications(
  options: NotificationSchedulingOptions
): Promise<BatchSchedulingResult> {
  const service = getQuizNotificationService();
  return service.scheduleQuizNotifications(options);
}

export async function scheduleAchievementNotification(
  options: NotificationSchedulingOptions
): Promise<SchedulingResult> {
  const service = getQuizNotificationService();
  return service.scheduleAchievementNotification(options);
}

export async function cancelQuizNotifications(quizId: string): Promise<number> {
  const service = getQuizNotificationService();
  return service.cancelQuizNotifications(quizId);
}

export async function cancelAllQuizNotifications(): Promise<void> {
  const service = getQuizNotificationService();
  await service.cancelAllNotifications();
}

export function getQuizNotifications(quizId: string): ScheduledNotification[] {
  const service = getQuizNotificationService();
  return service.getQuizNotifications(quizId);
}

export function getNotificationStats() {
  const service = getQuizNotificationService();
  return service.getNotificationStats();
}
