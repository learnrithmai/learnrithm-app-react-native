/**
 * Daily Challenge Notification Service
 *
 * Handles all daily challenge-related notification scheduling and management:
 * - Notify when daily challenge is available
 * - Remind about pending daily challenges
 * - Celebrate challenge completion
 * - Warn about streak expiry
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  SCHEDULED_CHALLENGES: '@daily_challenge_scheduled',
  CHALLENGE_HISTORY: '@daily_challenge_history',
  USER_PREFERENCES: '@daily_challenge_preferences',
} as const;

/**
 * Default timing configuration
 */
const DEFAULT_TIMING_CONFIG = {
  challengeAvailableTime: 9 * 60 * 60 * 1000, // 9:00 AM
  challengeReminderIntervals: [
    1000 * 60 * 60 * 12, // 12 hours
    1000 * 60 * 60 * 20, // 20 hours (8 PM)
  ],
  celebrationDelay: 1000 * 30, // 30 seconds after completion
  maxReminders: 3,
};

/**
 * Notification content templates
 */
const NOTIFICATION_TEMPLATES = {
  CHALLENGE_AVAILABLE: (data: any) => ({
    title: '🎯 New Daily Challenge!',
    body: data.challengeTitle
      ? `${data.challengeTitle} is ready for you today!`
      : 'A new daily challenge is ready for you to attempt!',
    data,
  }),

  CHALLENGE_REMINDER: (data: any) => ({
    title: '⏰ Don\'t Miss Today\'s Challenge!',
    body: data.challengeTitle
      ? `Complete ${data.challengeTitle} before it expires!`
      : 'Your daily challenge is waiting to be completed!',
    data,
  }),

  STREAK_EXPIRY_WARNING: (data: any) => {
    const hoursLeft = data.expiryTime
      ? Math.floor((new Date(data.expiryTime).getTime() - Date.now()) / (1000 * 60 * 60))
      : 0;

    let timeText = 'soon';
    if (hoursLeft > 24) {
      timeText = `${Math.floor(hoursLeft / 24)} days`;
    } else if (hoursLeft > 0) {
      timeText = `${hoursLeft} hours`;
    }

    return {
      title: '🔥 Streak Expiring Soon!',
      body: data.streak
        ? `Your ${data.streak}-day streak expires ${timeText}. Complete a challenge to keep it alive!`
        : `Your streak expires ${timeText}. Complete a challenge to keep it alive!`,
      data,
    };
  },

  COMPLETION_CELEBRATION: (data: any) => ({
    title: '🎉 Challenge Complete!',
    body: data.score
      ? `You scored ${data.score}% on today's challenge!`
      : 'Great job completing today\'s challenge!',
    data,
  }),
};

/**
 * Daily Challenge Notification Service Class
 */
class DailyChallengeNotificationService {
  private state = {
    scheduledChallenges: new Map<string, any>(),
    isInitialized: false,
    hasPermission: false,
  };

  private timingConfig = DEFAULT_TIMING_CONFIG;

  /**
   * Initialize the notification service
   */
  async initialize(): Promise<void> {
    try {
      console.log('[DailyChallengeNotificationService] Initializing...');

      // Load user preferences
      const preferences = await this.loadUserPreferences();
      if (preferences.enabled === false) {
        console.log('[DailyChallengeNotificationService] Notifications disabled by user preference');
        return;
      }

      // Check notification permissions
      const permissions = await Notifications.getPermissionsAsync();
      this.state.hasPermission = permissions.granted;

      if (!this.state.hasPermission) {
        console.log('[DailyChallengeNotificationService] No notification permissions');
        return;
      }

      // Load scheduled challenges from storage
      await this.loadScheduledChallenges();

      // Clean up expired/cancelled notifications
      await this.cleanupExpiredNotifications();

      this.state.isInitialized = true;
      console.log('[DailyChallengeNotificationService] Initialized successfully');
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Schedule daily challenge available notification
   */
  async scheduleDailyChallengeNotification(params: {
    challengeId: string;
    challengeTitle?: string;
    challengeType?: string;
    difficulty?: string;
    scheduledTime?: number;
    topicsCovered?: string[];
  }): Promise<{
    success: boolean;
    notificationId?: string;
    error?: string;
  }> {
    if (!this.state.isInitialized) {
      await this.initialize();
    }

    if (!this.state.hasPermission) {
      return {
        success: false,
        error: 'No notification permissions',
      };
    }

    try {
      const { challengeId, challengeTitle, challengeType, difficulty, scheduledTime, topicsCovered } = params;

      // Check if we're in quiet hours
      const notificationTime = scheduledTime || (Date.now() + this.timingConfig.challengeAvailableTime);
      if (await this.isInQuietHours(notificationTime)) {
        return {
          success: false,
          error: 'Scheduled time is in quiet hours',
        };
      }

      // Check if similar notification already exists
      const existingId = this.findExistingNotification('challenge_available', challengeId, notificationTime);
      if (existingId) {
        return {
          success: true,
          notificationId: existingId,
        };
      }

      // Generate notification content
      const content = NOTIFICATION_TEMPLATES.CHALLENGE_AVAILABLE({
        challengeId,
        challengeTitle,
        challengeType,
        difficulty,
        topicsCovered,
      });

      // Create trigger
      const trigger: Notifications.NotificationTriggerInput = {
        seconds: Math.floor((notificationTime - Date.now()) / 1000),
      };

      // Schedule notification
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: content.title,
          body: content.body,
          data: content.data,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger,
      });

      // Store in state
      this.state.scheduledChallenges.set(notificationId, {
        id: notificationId,
        type: 'challenge_available',
        challengeId,
        scheduledTime: notificationTime,
        data: content.data,
        trigger,
      });

      // Save to storage
      await this.saveScheduledChallenges();

      return {
        success: true,
        notificationId,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[DailyChallengeNotificationService] Failed to schedule notification:', errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Schedule streak expiry warning notifications
   */
  async scheduleStreakExpiryWarning(params: {
    streak: number;
    expiryTime: string; // ISO timestamp
    warningHours: number[];
  }): Promise<{
    success: boolean;
    totalScheduled: number;
    notificationId?: string;
    errors: string[];
  }> {
    if (!this.state.isInitialized) {
      await this.initialize();
    }

    if (!this.state.hasPermission) {
      return {
        success: false,
        totalScheduled: 0,
        errors: ['No notification permissions'],
      };
    }

    const results = {
      success: true,
      totalScheduled: 0,
      errors: [] as string[],
    };

    try {
      const { streak, expiryTime, warningHours } = params;
      const expiryDate = new Date(expiryTime);

      // Check if streak is already expired
      if (expiryDate.getTime() < Date.now()) {
        return {
          success: false,
          totalScheduled: 0,
          errors: ['Streak already expired'],
        };
      }

      for (const hours of warningHours) {
        const warningTime = expiryDate.getTime() - hours * 60 * 60 * 1000;

        // Only schedule if warning time is in the future
        if (warningTime > Date.now()) {
          const content = NOTIFICATION_TEMPLATES.STREAK_EXPIRY_WARNING({
            streak,
            expiryTime,
            hoursUntilExpiry: hours,
          });

          const trigger: Notifications.NotificationTriggerInput = {
            seconds: Math.floor((warningTime - Date.now()) / 1000),
          };

          try {
            const notificationId = await Notifications.scheduleNotificationAsync({
              content: {
                title: content.title,
                body: content.body,
                data: content.data,
                sound: true,
                priority: Notifications.AndroidNotificationPriority.HIGH,
              },
              trigger,
            });

            // Store in state
            this.state.scheduledChallenges.set(notificationId, {
              id: notificationId,
              type: 'streak_expiry_warning',
              challengeId: `streak-${streak}`,
              scheduledTime: warningTime,
              data: content.data,
              trigger,
            });

            results.totalScheduled++;
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            results.errors.push(errorMessage);
          }
        }
      }

      // Save to storage
      await this.saveScheduledChallenges();

      if (results.errors.length > 0) {
        results.success = false;
      }

      return results;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[DailyChallengeNotificationService] Failed to schedule streak warnings:', errorMessage);
      return {
        success: false,
        totalScheduled: 0,
        errors: [errorMessage],
      };
    }
  }

  /**
   * Cancel all notifications for a specific challenge
   */
  async cancelDailyChallengeNotifications(challengeId: string): Promise<number> {
    let cancelledCount = 0;

    try {
      const notifications = Array.from(this.state.scheduledChallenges.values());
      const challengeNotifications = notifications.filter((n) => n.challengeId === challengeId);

      for (const notification of challengeNotifications) {
        await Notifications.cancelScheduledNotificationAsync(notification.id);
        this.state.scheduledChallenges.delete(notification.id);
        cancelledCount++;
      }

      await this.saveScheduledChallenges();
      console.log(`[DailyChallengeNotificationService] Cancelled ${cancelledCount} notifications for challenge ${challengeId}`);
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to cancel notifications:', error);
    }

    return cancelledCount;
  }

  /**
   * Cancel specific streak warning
   */
  async cancelStreakWarning(notificationId: string): Promise<boolean> {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      this.state.scheduledChallenges.delete(notificationId);
      await this.saveScheduledChallenges();
      return true;
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to cancel notification:', error);
      return false;
    }
  }

  /**
   * Update user preferences
   */
  async updateUserPreferences(preferences: {
    enabled?: boolean;
    dailyChallengesEnabled?: boolean;
    streakWarningsEnabled?: boolean;
    quietHoursStart?: number;
    quietHoursEnd?: number;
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
    dailyChallengesEnabled: boolean;
    streakWarningsEnabled: boolean;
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
      this.state.scheduledChallenges.clear();
      await this.saveScheduledChallenges();
      console.log('[DailyChallengeNotificationService] All notifications cancelled');
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to cancel all notifications:', error);
    }
  }

  /**
   * Find existing notification
   */
  private findExistingNotification(
    type: string,
    challengeId: string,
    scheduledTime: number
  ): string | null {
    const notifications = Array.from(this.state.scheduledChallenges.values());
    const existing = notifications.find(
      (n) => n.type === type && n.challengeId === challengeId && Math.abs(n.scheduledTime - scheduledTime) < 1000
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
   * Load scheduled challenges from storage
   */
  private async loadScheduledChallenges(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SCHEDULED_CHALLENGES);
      if (data) {
        const parsed = JSON.parse(data);
        this.state.scheduledChallenges = new Map(
          Object.entries(parsed).map(([id, challenge]) => [id, challenge])
        );
      }
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to load scheduled challenges:', error);
    }
  }

  /**
   * Save scheduled challenges to storage
   */
  private async saveScheduledChallenges(): Promise<void> {
    try {
      const data = Object.fromEntries(this.state.scheduledChallenges);
      await AsyncStorage.setItem(STORAGE_KEYS.SCHEDULED_CHALLENGES, JSON.stringify(data));
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to save scheduled challenges:', error);
    }
  }

  /**
   * Load user preferences
   */
  private async loadUserPreferences(): Promise<{
    enabled: boolean;
    dailyChallengesEnabled: boolean;
    streakWarningsEnabled: boolean;
    quietHoursStart?: number;
    quietHoursEnd?: number;
  }> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.USER_PREFERENCES);
      if (data) {
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to load user preferences:', error);
    }
    return {
      enabled: true,
      dailyChallengesEnabled: true,
      streakWarningsEnabled: true,
    };
  }

  /**
   * Clean up expired notifications
   */
  private async cleanupExpiredNotifications(): Promise<void> {
    try {
      const notifications = Array.from(this.state.scheduledChallenges.values());
      const now = Date.now();

      for (const notification of notifications) {
        if (notification.scheduledTime < now) {
          this.state.scheduledChallenges.delete(notification.id);
        }
      }

      await this.saveScheduledChallenges();
    } catch (error) {
      console.error('[DailyChallengeNotificationService] Failed to cleanup expired notifications:', error);
    }
  }
}

/**
 * Singleton instance
 */
let dailyChallengeNotificationServiceInstance: DailyChallengeNotificationService | null = null;

/**
 * Get daily challenge notification service instance
 */
export function getDailyChallengeNotificationService(): DailyChallengeNotificationService {
  if (!dailyChallengeNotificationServiceInstance) {
    dailyChallengeNotificationServiceInstance = new DailyChallengeNotificationService();
  }
  return dailyChallengeNotificationServiceInstance;
}

/**
 * Export service functions for convenience
 */
export async function initializeDailyChallengeNotifications(): Promise<void> {
  const service = getDailyChallengeNotificationService();
  await service.initialize();
}

export async function scheduleDailyChallengeNotification(params: {
  challengeId: string;
  challengeTitle?: string;
  challengeType?: string;
  difficulty?: string;
  scheduledTime?: number;
  topicsCovered?: string[];
}) {
  const service = getDailyChallengeNotificationService();
  return service.scheduleDailyChallengeNotification(params);
}

export async function scheduleStreakExpiryWarning(params: {
  streak: number;
  expiryTime: string;
  warningHours: number[];
}) {
  const service = getDailyChallengeNotificationService();
  return service.scheduleStreakExpiryWarning(params);
}

export async function cancelDailyChallengeNotifications(challengeId: string): Promise<number> {
  const service = getDailyChallengeNotificationService();
  return service.cancelDailyChallengeNotifications(challengeId);
}
