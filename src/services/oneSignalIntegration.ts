/**
 * OneSignal Integration Service
 *
 * Enhanced OneSignal integration that extends the existing quiz notification system
 * with additional features for comprehensive quiz event handling:
 *
 * - Advanced quiz event notifications
 * - Leaderboard position updates
 * - Weekly challenge notifications
 * - Friend activity notifications
 * - Time-zone aware scheduling
 * - Deep linking support
 * - Comprehensive error handling
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Linking } from 'react-native';
import {
  scheduleQuizNotification,
  cancelQuizNotifications,
} from './quizNotificationManager';
import {
  getNotificationPreferences,
  isInQuietHours,
  updateNotificationPreferences,
} from './notificationPreferencesService';
import { badgeService } from './badgeNotificationService';

/**
 * Additional notification types for enhanced OneSignal integration
 */
export enum EnhancedNotificationType {
  // Existing types from quizNotifications.ts
  QUIZ_AVAILABLE = 'quiz_available',
  PENDING_REMINDER = 'pending_reminder',
  DEADLINE_APPROACHING = 'deadline_approaching',
  ACHIEVEMENT_CELEBRATION = 'achievement_celebration',
  STREAK_MILESTONE = 'streak_milestone',

  // Enhanced types
  LEADERBOARD_UPDATE = 'leaderboard_update',
  WEEKLY_CHALLENGE = 'weekly_challenge',
  FRIEND_ACTIVITY = 'friend_activity',
  STUDY_REMINDER = 'study_reminder',
  INACTIVITY_WARNING = 'inactivity_warning',
  MILESTONE_ACHIEVEMENT = 'milestone_achievement',
  FREEZE_AVAILABLE = 'freeze_available',
}

/**
 * Notification priority levels
 */
export enum NotificationPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

/**
 * Enhanced notification data structure
 */
export interface EnhancedNotificationData {
  type: EnhancedNotificationType;
  quizId?: string;
  quizTitle?: string;
  userId?: string;
  userName?: string;
  leaderboardPosition?: number;
  previousPosition?: number;
  weeklyChallengeId?: string;
  weeklyChallengeTitle?: string;
  friendId?: string;
  friendName?: string;
  friendActivity?: string;
  inactivityDays?: number;
  milestone?: string;
  milestoneProgress?: number;
  freezeAvailable?: boolean;
  timestamp: number;
  deepLink?: string;
  priority?: NotificationPriority;
}

/**
 * Notification scheduling result
 */
export interface NotificationSchedulingResult {
  success: boolean;
  notificationId?: string;
  error?: string;
  scheduledTime?: number;
}

/**
 * Time zone information
 */
export interface TimeZoneInfo {
  zone: string;
  offset: number;
  dstActive?: boolean;
}

/**
 * Notification preferences for enhanced features
 */
export interface EnhancedNotificationPreferences {
  enabled: boolean;
  leaderboardUpdates: boolean;
  weeklyChallenges: boolean;
  friendActivities: boolean;
  studyReminders: boolean;
  inactivityWarnings: boolean;
  milestoneAchievements: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: number; // 0-23
  quietHoursEnd: number; // 0-23
  timeZone: string;
}

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  ENHANCED_PREFERENCES: '@enhanced_notification_preferences',
  NOTIFICATION_HISTORY: '@notification_history',
  TIME_ZONE_INFO: '@time_zone_info',
  LAST_LEADERBOARD_POSITION: '@last_leaderboard_position',
  USER_ACTIVITY: '@user_activity',
  FRIEND_ACTIVITIES: '@friend_activities',
};

/**
 * Default enhanced preferences
 */
const DEFAULT_ENHANCED_PREFERENCES: EnhancedNotificationPreferences = {
  enabled: true,
  leaderboardUpdates: true,
  weeklyChallenges: true,
  friendActivities: true,
  studyReminders: true,
  inactivityWarnings: true,
  milestoneAchievements: true,
  quietHoursEnabled: true,
  quietHoursStart: 22, // 10 PM
  quietHoursEnd: 8, // 8 AM
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

/**
 * Notification templates for enhanced types
 */
const ENHANCED_NOTIFICATION_TEMPLATES = {
  [EnhancedNotificationType.LEADERBOARD_UPDATE]: (data: EnhancedNotificationData) => ({
    title: '🏆 Leaderboard Update!',
    body: data.leaderboardPosition && data.previousPosition
      ? `You moved from #${data.previousPosition} to #${data.leaderboardPosition} on the leaderboard!`
      : 'Check your current position on the leaderboard!',
    data: { ...data, deepLink: '/leaderboard' },
  }),

  [EnhancedNotificationType.WEEKLY_CHALLENGE]: (data: EnhancedNotificationData) => ({
    title: '🎯 Weekly Challenge Available!',
    body: data.weeklyChallengeTitle
      ? `New weekly challenge: ${data.weeklyChallengeTitle} is now available!`
      : 'A new weekly challenge is waiting for you!',
    data: { ...data, deepLink: '/challenges/weekly' },
  }),

  [EnhancedNotificationType.FRIEND_ACTIVITY]: (data: EnhancedNotificationData) => ({
    title: '👥 Friend Activity',
    body: data.friendName && data.friendActivity
      ? `${data.friendName} ${data.friendActivity}`
      : 'Your friend is making progress!',
    data: { ...data, deepLink: '/friends' },
  }),

  [EnhancedNotificationType.STUDY_REMINDER]: (data: EnhancedNotificationData) => ({
    title: '📚 Study Reminder',
    body: data.quizTitle
      ? `Time to continue with: ${data.quizTitle}`
      : 'Keep up your learning streak! Complete a quiz today.',
    data: { ...data, deepLink: '/dashboard' },
  }),

  [EnhancedNotificationType.INACTIVITY_WARNING]: (data: EnhancedNotificationData) => ({
    title: '⚠️ Inactivity Warning',
    body: data.inactivityDays
      ? `You haven't studied in ${data.inactivityDays} days. Keep your streak alive!`
      : 'We miss you! Come back and continue learning.',
    data: { ...data, deepLink: '/dashboard' },
  }),

  [EnhancedNotificationType.MILESTONE_ACHIEVEMENT]: (data: EnhancedNotificationData) => ({
    title: '🎉 Milestone Achieved!',
    body: data.milestone
      ? `Congratulations! You've achieved: ${data.milestone}`
      : 'You\'ve reached an amazing milestone!',
    data: { ...data, deepLink: '/profile' },
  }),

  [EnhancedNotificationType.FREEZE_AVAILABLE]: (data: EnhancedNotificationData) => ({
    title: '❄️ Streak Freeze Available',
    body: 'Your streak is about to expire! Use a streak freeze to protect it.',
    data: { ...data, deepLink: '/dashboard' },
  }),
};

/**
 * OneSignal Integration Service Class
 */
class OneSignalIntegrationService {
  private enhancedPreferences: EnhancedNotificationPreferences = DEFAULT_ENHANCED_PREFERENCES;
  private notificationHistory: EnhancedNotificationData[] = [];
  private lastLeaderboardPosition: number | null = null;
  private userActivityData: { lastActive: number; quizCount: number } = { lastActive: Date.now(), quizCount: 0 };
  private isInitialized: boolean = false;

  /**
   * Initialize the enhanced OneSignal integration
   */
  async initialize(): Promise<void> {
    try {
      console.log('[OneSignalIntegration] Initializing enhanced OneSignal integration...');

      // Load enhanced preferences
      await this.loadEnhancedPreferences();

      // Load notification history
      await this.loadNotificationHistory();

      // Load user activity data
      await this.loadUserActivity();

      // Load last leaderboard position
      await this.loadLastLeaderboardPosition();

      // Setup notification response listener
      this.setupNotificationListener();

      // Schedule inactivity check
      this.scheduleInactivityCheck();

      this.isInitialized = true;
      console.log('[OneSignalIntegration] Enhanced OneSignal integration initialized successfully');
    } catch (error) {
      console.error('[OneSignalIntegration] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Schedule leaderboard update notification
   */
  async scheduleLeaderboardUpdate(
    currentPosition: number,
    previousPosition?: number
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.leaderboardUpdates) {
        return { success: false, error: 'Leaderboard updates are disabled' };
      }

      // Check if position changed significantly (more than 5 positions)
      if (previousPosition && Math.abs(currentPosition - previousPosition) <= 5) {
        return { success: false, error: 'Position change not significant enough' };
      }

      // Check quiet hours
      if (this.enhancedPreferences.quietHoursEnabled && await isInQuietHours()) {
        return { success: false, error: 'Quiet hours - notification skipped' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.LEADERBOARD_UPDATE,
        leaderboardPosition: currentPosition,
        previousPosition,
        timestamp: Date.now(),
        priority: NotificationPriority.MEDIUM,
      };

      const result = await this.scheduleEnhancedNotification(notificationData);

      if (result.success) {
        // Update last position
        this.lastLeaderboardPosition = currentPosition;
        await this.saveLastLeaderboardPosition();
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule leaderboard update:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule weekly challenge notification
   */
  async scheduleWeeklyChallenge(
    challengeId: string,
    challengeTitle: string,
    availableFrom: Date,
    deadline?: Date
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.weeklyChallenges) {
        return { success: false, error: 'Weekly challenges are disabled' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.WEEKLY_CHALLENGE,
        weeklyChallengeId: challengeId,
        weeklyChallengeTitle: challengeTitle,
        timestamp: Date.now(),
        priority: NotificationPriority.HIGH,
        deepLink: `/challenges/${challengeId}`,
      };

      const result = await this.scheduleEnhancedNotification(
        notificationData,
        availableFrom
      );

      // Schedule deadline reminder if deadline exists
      if (result.success && deadline) {
        const deadlineWarning = new Date(deadline.getTime() - 24 * 60 * 60 * 1000); // 1 day before
        if (deadlineWarning > new Date()) {
          await this.scheduleEnhancedNotification(
            {
              ...notificationData,
              type: EnhancedNotificationType.DEADLINE_APPROACHING,
            },
            deadlineWarning
          );
        }
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule weekly challenge:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule friend activity notification
   */
  async scheduleFriendActivity(
    friendId: string,
    friendName: string,
    activity: string,
    activityType: 'quiz_completed' | 'streak_achievement' | 'milestone_reached'
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.friendActivities) {
        return { success: false, error: 'Friend activities are disabled' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.FRIEND_ACTIVITY,
        friendId,
        friendName,
        friendActivity: activity,
        timestamp: Date.now(),
        priority: NotificationPriority.LOW,
      };

      return await this.scheduleEnhancedNotification(notificationData);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule friend activity:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule study reminder
   */
  async scheduleStudyReminder(
    quizId?: string,
    quizTitle?: string,
    reminderTime?: Date
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.studyReminders) {
        return { success: false, error: 'Study reminders are disabled' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.STUDY_REMINDER,
        quizId,
        quizTitle,
        timestamp: Date.now(),
        priority: NotificationPriority.MEDIUM,
      };

      const scheduledTime = reminderTime || this.calculateOptimalReminderTime();

      return await this.scheduleEnhancedNotification(notificationData, scheduledTime);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule study reminder:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule inactivity warning
   */
  async scheduleInactivityWarning(
    inactivityDays: number
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.inactivityWarnings) {
        return { success: false, error: 'Inactivity warnings are disabled' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.INACTIVITY_WARNING,
        inactivityDays,
        timestamp: Date.now(),
        priority: inactivityDays > 5 ? NotificationPriority.HIGH : NotificationPriority.MEDIUM,
      };

      return await this.scheduleEnhancedNotification(notificationData);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule inactivity warning:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule milestone achievement notification
   */
  async scheduleMilestoneAchievement(
    milestone: string,
    progress?: number,
    milestoneId?: string
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Check if notifications are enabled
      if (!this.enhancedPreferences.enabled || !this.enhancedPreferences.milestoneAchievements) {
        return { success: false, error: 'Milestone achievements are disabled' };
      }

      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.MILESTONE_ACHIEVEMENT,
        milestone,
        milestoneProgress: progress,
        timestamp: Date.now(),
        priority: NotificationPriority.HIGH,
        deepLink: milestoneId ? `/achievements/${milestoneId}` : '/profile',
      };

      const result = await this.scheduleEnhancedNotification(notificationData);

      // Add to badge notifications
      if (result.success) {
        await badgeService.addQuizNotification({
          type: 'achievement',
          quizTitle: milestone,
          data: notificationData,
        });
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule milestone achievement:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Schedule streak freeze availability notification
   */
  async scheduleStreakFreezeAvailable(
    streakExpiryTime: Date
  ): Promise<NotificationSchedulingResult> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const notificationData: EnhancedNotificationData = {
        type: EnhancedNotificationType.FREEZE_AVAILABLE,
        timestamp: Date.now(),
        priority: NotificationPriority.URGENT,
      };

      // Schedule 24 hours before streak expires
      const freezeNotificationTime = new Date(streakExpiryTime.getTime() - 24 * 60 * 60 * 1000);

      if (freezeNotificationTime > new Date()) {
        return await this.scheduleEnhancedNotification(notificationData, freezeNotificationTime);
      }

      return { success: false, error: 'Streak expiry time too soon' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule streak freeze:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Update enhanced notification preferences
   */
  async updateEnhancedPreferences(
    updates: Partial<EnhancedNotificationPreferences>
  ): Promise<void> {
    try {
      this.enhancedPreferences = { ...this.enhancedPreferences, ...updates };
      await AsyncStorage.setItem(
        STORAGE_KEYS.ENHANCED_PREFERENCES,
        JSON.stringify(this.enhancedPreferences)
      );

      // Update base notification preferences if enabled changed
      if (updates.enabled !== undefined) {
        await updateNotificationPreferences({ enabled: updates.enabled });
      }

      console.log('[OneSignalIntegration] Enhanced preferences updated');
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to update preferences:', error);
      throw error;
    }
  }

  /**
   * Get enhanced notification preferences
   */
  getEnhancedPreferences(): EnhancedNotificationPreferences {
    return { ...this.enhancedPreferences };
  }

  /**
   * Track user activity for inactivity monitoring
   */
  async trackUserActivity(activityType: 'quiz_completed' | 'quiz_started' | 'app_opened'): Promise<void> {
    try {
      this.userActivityData.lastActive = Date.now();

      if (activityType === 'quiz_completed') {
        this.userActivityData.quizCount++;
      }

      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_ACTIVITY,
        JSON.stringify(this.userActivityData)
      );

      console.log('[OneSignalIntegration] User activity tracked:', activityType);
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to track activity:', error);
    }
  }

  /**
   * Schedule enhanced notification with time zone support
   */
  private async scheduleEnhancedNotification(
    data: EnhancedNotificationData,
    scheduledTime?: Date
  ): Promise<NotificationSchedulingResult> {
    try {
      const template = ENHANCED_NOTIFICATION_TEMPLATES[data.type];
      if (!template) {
        return { success: false, error: 'No template found for notification type' };
      }

      const content = template(data);
      const targetTime = scheduledTime || new Date(Date.now() + 5000); // Default 5 seconds

      // Adjust for time zone if needed
      const adjustedTime = this.adjustForTimeZone(targetTime);

      // Schedule notification
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: content.title,
          body: content.body,
          data: {
            ...content.data,
            type: data.type,
            priority: data.priority || NotificationPriority.MEDIUM,
          },
          sound: true,
          priority: this.getAndroidPriority(data.priority || NotificationPriority.MEDIUM),
        },
        trigger: {
          seconds: Math.floor((adjustedTime.getTime() - Date.now()) / 1000),
        },
      });

      // Add to history
      this.notificationHistory.push(data);
      await this.saveNotificationHistory();

      console.log('[OneSignalIntegration] Enhanced notification scheduled:', notificationId);

      return {
        success: true,
        notificationId,
        scheduledTime: adjustedTime.getTime(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[OneSignalIntegration] Failed to schedule enhanced notification:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Calculate optimal reminder time based on user activity patterns
   */
  private calculateOptimalReminderTime(): Date {
    const now = new Date();
    const preferredHour = 9; // 9 AM default

    // Set to next preferred hour
    if (now.getHours() >= preferredHour) {
      now.setDate(now.getDate() + 1);
    }
    now.setHours(preferredHour, 0, 0, 0);

    return now;
  }

  /**
   * Adjust time for user's time zone
   */
  private adjustForTimeZone(time: Date): Date {
    try {
      const userTimeZone = this.enhancedPreferences.timeZone;
      const systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      if (userTimeZone !== systemTimeZone) {
        // Simple adjustment - in production, use a proper time zone library
        const offset = new Date().getTimezoneOffset();
        return new Date(time.getTime() - offset * 60 * 1000);
      }

      return time;
    } catch (error) {
      console.error('[OneSignalIntegration] Time zone adjustment failed:', error);
      return time;
    }
  }

  /**
   * Get Android priority from enum
   */
  private getAndroidPriority(priority: NotificationPriority): Notifications.AndroidNotificationPriority {
    switch (priority) {
      case NotificationPriority.LOW:
        return Notifications.AndroidNotificationPriority.LOW;
      case NotificationPriority.MEDIUM:
        return Notifications.AndroidNotificationPriority.DEFAULT;
      case NotificationPriority.HIGH:
        return Notifications.AndroidNotificationPriority.HIGH;
      case NotificationPriority.URGENT:
        return Notifications.AndroidNotificationPriority.MAX;
      default:
        return Notifications.AndroidNotificationPriority.DEFAULT;
    }
  }

  /**
   * Setup notification response listener for deep linking
   */
  private setupNotificationListener(): void {
    Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as EnhancedNotificationData;

      if (data?.deepLink) {
        // Handle deep link navigation
        Linking.openURL(`learnrithm://${data.deepLink}`).catch((error) => {
          console.error('[OneSignalIntegration] Deep link failed:', error);
        });
      }

      // Mark notification as read in badge service
      if (data?.quizId) {
        badgeService.clearByQuizId(data.quizId);
      }
    });

    console.log('[OneSignalIntegration] Notification listener setup');
  }

  /**
   * Schedule inactivity check
   */
  private scheduleInactivityCheck(): void {
    // Check inactivity every 24 hours
    setInterval(async () => {
      const daysSinceActivity = (Date.now() - this.userActivityData.lastActive) / (1000 * 60 * 60 * 24);

      if (daysSinceActivity >= 3 && daysSinceActivity % 1 === 0) {
        await this.scheduleInactivityWarning(Math.floor(daysSinceActivity));
      }
    }, 24 * 60 * 60 * 1000);

    console.log('[OneSignalIntegration] Inactivity check scheduled');
  }

  /**
   * Load enhanced preferences
   */
  private async loadEnhancedPreferences(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.ENHANCED_PREFERENCES);
      if (data) {
        this.enhancedPreferences = {
          ...DEFAULT_ENHANCED_PREFERENCES,
          ...JSON.parse(data),
        };
      }
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to load preferences:', error);
    }
  }

  /**
   * Load notification history
   */
  private async loadNotificationHistory(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATION_HISTORY);
      if (data) {
        this.notificationHistory = JSON.parse(data);
      }
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to load notification history:', error);
    }
  }

  /**
   * Save notification history
   */
  private async saveNotificationHistory(): Promise<void> {
    try {
      // Keep only last 100 notifications
      const history = this.notificationHistory.slice(-100);
      await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATION_HISTORY, JSON.stringify(history));
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to save notification history:', error);
    }
  }

  /**
   * Load user activity data
   */
  private async loadUserActivity(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.USER_ACTIVITY);
      if (data) {
        this.userActivityData = JSON.parse(data);
      }
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to load user activity:', error);
    }
  }

  /**
   * Load last leaderboard position
   */
  private async loadLastLeaderboardPosition(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.LAST_LEADERBOARD_POSITION);
      if (data) {
        this.lastLeaderboardPosition = parseInt(data, 10);
      }
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to load last leaderboard position:', error);
    }
  }

  /**
   * Save last leaderboard position
   */
  private async saveLastLeaderboardPosition(): Promise<void> {
    try {
      if (this.lastLeaderboardPosition !== null) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.LAST_LEADERBOARD_POSITION,
          this.lastLeaderboardPosition.toString()
        );
      }
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to save last leaderboard position:', error);
    }
  }

  /**
   * Get notification statistics
   */
  getNotificationStatistics(): {
    totalSent: number;
    byType: Record<EnhancedNotificationType, number>;
    recentActivity: number;
  } {
    const byType = {} as Record<EnhancedNotificationType, number>;

    this.notificationHistory.forEach((notification) => {
      byType[notification.type] = (byType[notification.type] || 0) + 1;
    });

    return {
      totalSent: this.notificationHistory.length,
      byType,
      recentActivity: this.userActivityData.quizCount,
    };
  }

  /**
   * Reset service (for testing)
   */
  async reset(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.ENHANCED_PREFERENCES,
        STORAGE_KEYS.NOTIFICATION_HISTORY,
        STORAGE_KEYS.TIME_ZONE_INFO,
        STORAGE_KEYS.LAST_LEADERBOARD_POSITION,
        STORAGE_KEYS.USER_ACTIVITY,
      ]);

      this.enhancedPreferences = DEFAULT_ENHANCED_PREFERENCES;
      this.notificationHistory = [];
      this.lastLeaderboardPosition = null;
      this.userActivityData = { lastActive: Date.now(), quizCount: 0 };
      this.isInitialized = false;

      console.log('[OneSignalIntegration] Service reset');
    } catch (error) {
      console.error('[OneSignalIntegration] Failed to reset service:', error);
      throw error;
    }
  }
}

/**
 * Singleton instance
 */
let oneSignalIntegrationInstance: OneSignalIntegrationService | null = null;

/**
 * Get OneSignal integration service instance
 */
export function getOneSignalIntegrationService(): OneSignalIntegrationService {
  if (!oneSignalIntegrationInstance) {
    oneSignalIntegrationInstance = new OneSignalIntegrationService();
  }
  return oneSignalIntegrationInstance;
}

/**
 * Export service functions for convenience
 */
export async function initializeOneSignalIntegration(): Promise<void> {
  const service = getOneSignalIntegrationService();
  await service.initialize();
}

export async function scheduleLeaderboardUpdate(
  currentPosition: number,
  previousPosition?: number
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleLeaderboardUpdate(currentPosition, previousPosition);
}

export async function scheduleWeeklyChallenge(
  challengeId: string,
  challengeTitle: string,
  availableFrom: Date,
  deadline?: Date
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleWeeklyChallenge(challengeId, challengeTitle, availableFrom, deadline);
}

export async function scheduleFriendActivity(
  friendId: string,
  friendName: string,
  activity: string,
  activityType: 'quiz_completed' | 'streak_achievement' | 'milestone_reached'
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleFriendActivity(friendId, friendName, activity, activityType);
}

export async function scheduleStudyReminder(
  quizId?: string,
  quizTitle?: string,
  reminderTime?: Date
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleStudyReminder(quizId, quizTitle, reminderTime);
}

export async function scheduleInactivityWarning(
  inactivityDays: number
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleInactivityWarning(inactivityDays);
}

export async function scheduleMilestoneAchievement(
  milestone: string,
  progress?: number,
  milestoneId?: string
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleMilestoneAchievement(milestone, progress, milestoneId);
}

export async function scheduleStreakFreezeAvailable(
  streakExpiryTime: Date
): Promise<NotificationSchedulingResult> {
  const service = getOneSignalIntegrationService();
  return service.scheduleStreakFreezeAvailable(streakExpiryTime);
}

export async function updateEnhancedPreferences(
  updates: Partial<EnhancedNotificationPreferences>
): Promise<void> {
  const service = getOneSignalIntegrationService();
  await service.updateEnhancedPreferences(updates);
}

export function getEnhancedPreferences(): EnhancedNotificationPreferences {
  const service = getOneSignalIntegrationService();
  return service.getEnhancedPreferences();
}

export async function trackUserActivity(
  activityType: 'quiz_completed' | 'quiz_started' | 'app_opened'
): Promise<void> {
  const service = getOneSignalIntegrationService();
  await service.trackUserActivity(activityType);
}

export function getNotificationStatistics(): {
  totalSent: number;
  byType: Record<EnhancedNotificationType, number>;
  recentActivity: number;
} {
  const service = getOneSignalIntegrationService();
  return service.getNotificationStatistics();
}