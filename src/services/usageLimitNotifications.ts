/**
 * Usage Limit Notifications Service
 *
 * Sends Gen Z-friendly push notifications when free tier users
 * approach their usage limits for quizzes and courses.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadPermissionData, shouldShowPermissionRequest } from './notificationPermissionManager';

interface UsageStats {
  coursesGenerated: number;
  quizQuestionsGenerated: number;
  isPro: boolean;
  remainingCourses: number;
  remainingQuizQuestions: number;
}

interface LimitNotificationConfig {
  type: 'quiz' | 'course';
  currentUsage: number;
  remaining: number;
  totalLimit: number;
  percentageUsed: number;
}

// Storage keys to track which notifications have been sent
const QUIZ_WARNING_SENT_KEY = '@quiz_limit_warning_sent';
const COURSE_WARNING_SENT_KEY = '@course_limit_warning_sent';

/**
 * Calculate usage percentage
 */
const calculateUsagePercentage = (used: number, total: number): number => {
  if (total <= 0) return 100;
  return Math.round((used / total) * 100);
};

/**
 * Generate Gen Z-friendly messages based on usage level
 */
const generateGenZMessage = (config: LimitNotificationConfig): { title: string; body: string } => {
  const { type, currentUsage, remaining, totalLimit, percentageUsed } = config;

  if (type === 'quiz') {
    if (percentageUsed >= 90) {
      return {
        title: '⚠️ Quiz stash running low!',
        body: `${remaining} questions left. Time to upgrade or get creative with what you got! No cap, you've been crushing it! 🎯`
      };
    } else if (percentageUsed >= 80) {
      return {
        title: '📢 Heads up! Quiz limit approaching',
        body: `${remaining} questions remaining. You're lowkey killing it - consider upgrading to keep the streak alive! 🔥`
      };
    } else if (percentageUsed >= 50) {
      return {
        title: '✨ Halfway there!',
        body: `${remaining} questions left in your free tier. You're slaying so far! Level up time? 💅`
      };
    }
  } else if (type === 'course') {
    if (remaining === 1) {
      return {
        title: '⚠️ Last course alert!',
        body: '1 course left. You\'ve been absolutely cooking! Upgrade to keep the learning streak going or make this last one count! 🚀'
      };
    } else if (remaining === 2) {
      return {
        title: '📢 Course stash getting low!',
        body: '2 courses remaining. You\'re lowkey crushing it! Pro tip: Upgrade now to unlock unlimited learning! 💫'
      };
    } else if (percentageUsed >= 60) {
      return {
        title: '✨ Course game strong!',
        body: `${remaining} courses left. You\'re absolutely slaying your learning journey! Keep it up! 📚`
      };
    }
  }

  // Default messages
  return {
    title: `${type === 'quiz' ? 'Quiz' : 'Course'} limit update`,
    body: `${remaining} ${type === 'quiz' ? 'questions' : 'courses'} remaining. Keep grinding! 💪`
  };
};

/**
 * Check if we should send a warning notification
 */
const shouldSendWarning = async (
  type: 'quiz' | 'course',
  percentageUsed: number,
  remaining: number
): Promise<boolean> => {
  // Don't send if already pro
  const permissionData = await loadPermissionData();

  // Check if notification permission was granted
  const permissionState = await AsyncStorage.getItem('@notification_permission_modal_state');
  if (!permissionState) return false;

  const state = JSON.parse(permissionState);
  if (state.status !== 'granted') return false;

  const storageKey = type === 'quiz' ? QUIZ_WARNING_SENT_KEY : COURSE_WARNING_SENT_KEY;
  const lastWarningSent = await AsyncStorage.getItem(storageKey);

  // Quiz warnings: at 80%, 90%
  if (type === 'quiz') {
    if (percentageUsed >= 90 && lastWarningSent !== '90%') {
      await AsyncStorage.setItem(storageKey, '90%');
      return true;
    } else if (percentageUsed >= 80 && lastWarningSent !== '80%') {
      await AsyncStorage.setItem(storageKey, '80%');
      return true;
    } else if (percentageUsed >= 50 && (!lastWarningSent || lastWarningSent === '0%')) {
      await AsyncStorage.setItem(storageKey, '50%');
      return true;
    }
  }

  // Course warnings: when 2 or 1 remaining
  if (type === 'course') {
    if (remaining === 2 && lastWarningSent !== '2') {
      await AsyncStorage.setItem(storageKey, '2');
      return true;
    } else if (remaining === 1 && lastWarningSent !== '1') {
      await AsyncStorage.setItem(storageKey, '1');
      return true;
    }
  }

  return false;
};

/**
 * Send usage limit notification
 */
const sendUsageLimitNotification = async (config: LimitNotificationConfig): Promise<void> => {
  try {
    // Dynamic import to avoid issues when expo-notifications isn't available
    const Notifications = require('expo-notifications');

    // Check if notifications are available
    if (!Notifications) {
      console.log('[UsageLimitNotifications] expo-notifications not available');
      return;
    }

    // Check if user has granted permission - if not, try to request it
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) {
      console.log('[UsageLimitNotifications] Notification permissions not granted, requesting...');

      // Try to request permissions
      const { status: newStatus } = await Notifications.requestPermissionsAsync();

      if (newStatus !== 'granted') {
        console.log('[UsageLimitNotifications] Notification permissions denied');
        // Store that we should show the permission modal next time
        await AsyncStorage.setItem('@show_notification_permission_modal', 'true');
        return;
      }
    }

    const { title, body } = generateGenZMessage(config);

    // Schedule the notification
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: {
          type: 'usage_limit_warning',
          limitType: config.type,
          currentUsage: config.currentUsage.toString(),
          remaining: config.remaining.toString(),
          percentageUsed: config.percentageUsed.toString(),
        },
        sound: 'default',
      },
      trigger: { seconds: 1, channelId: 'default' }, // Show in 1 second
    });

    console.log('[UsageLimitNotifications] Usage limit notification scheduled:', title);
  } catch (error) {
    console.error('[UsageLimitNotifications] Failed to send usage limit notification:', error);
    // Don't break the app if notification fails
  }
};

/**
 * Check and send usage limit warnings
 * Call this when users generate quizzes or courses
 */
export const checkAndSendUsageWarning = async (
  usageStats: UsageStats | null,
  type: 'quiz' | 'course',
  requestedAmount?: number
): Promise<void> => {
  if (!usageStats || usageStats.isPro) {
    return; // Don't send warnings for pro users
  }

  let config: LimitNotificationConfig;

  if (type === 'quiz') {
    const currentUsage = usageStats.quizQuestionsGenerated + (requestedAmount || 0);
    const totalLimit = currentUsage + usageStats.remainingQuizQuestions;
    const percentageUsed = calculateUsagePercentage(currentUsage, totalLimit);

    config = {
      type: 'quiz',
      currentUsage,
      remaining: usageStats.remainingQuizQuestions,
      totalLimit,
      percentageUsed,
    };
  } else {
    // Course
    const currentUsage = usageStats.coursesGenerated;
    const totalLimit = 5; // Free tier gets 5 courses
    const percentageUsed = calculateUsagePercentage(currentUsage, totalLimit);

    config = {
      type: 'course',
      currentUsage,
      remaining: usageStats.remainingCourses,
      totalLimit,
      percentageUsed,
    };
  }

  // Check if we should send a warning
  const shouldSend = await shouldSendWarning(
    config.type,
    config.percentageUsed,
    config.remaining
  );

  if (shouldSend) {
    await sendUsageLimitNotification(config);
  }
};

/**
 * Reset warning tracking (call after user upgrades to pro)
 */
export const resetUsageWarnings = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(QUIZ_WARNING_SENT_KEY);
    await AsyncStorage.removeItem(COURSE_WARNING_SENT_KEY);
    console.log('[UsageLimitNotifications] Usage warnings reset');
  } catch (error) {
    console.error('[UsageLimitNotifications] Failed to reset warnings:', error);
  }
};

/**
 * Send pro upgrade celebration notification
 * Call this when user successfully upgrades to pro plan
 */
export const sendProUpgradeNotification = async (): Promise<void> => {
  try {
    // Dynamic import to avoid issues when expo-notifications isn't available
    const Notifications = require('expo-notifications');

    // Check if notifications are available
    if (!Notifications) {
      console.log('[ProUpgradeNotification] expo-notifications not available');
      return;
    }

    // Check if user has granted permission - if not, try to request it
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) {
      console.log('[ProUpgradeNotification] Notification permissions not granted, requesting...');

      // Try to request permissions
      const { status: newStatus } = await Notifications.requestPermissionsAsync();

      if (newStatus !== 'granted') {
        console.log('[ProUpgradeNotification] Notification permissions denied');
        return;
      }
    }

    // Array of celebratory Gen Z messages
    const celebratoryMessages = [
      {
        title: '🎉 WELCOME TO PRO LEVEL!',
        body: 'You just unlocked unlimited learning! No cap, you\'re absolutely crushing it! Let\'s gooo! 🔥'
      },
      {
        title: '💪 BOSS MOVE! Pro activated',
        body: 'Unlimited quizzes, unlimited courses, zero limits. You\'re lowkey unstoppable now! 🚀'
      },
      {
        title: '⚡ LEVEL UP COMPLETE!',
        body: 'Pro status secured! Time to absolutely slay your learning journey! Let\'s get it! 🌟'
      },
      {
        title: '🔓 UNLIMITED POWER!',
        body: 'No more limits, just pure learning freedom. You chose wisely, fam! 💫'
      },
      {
        title: '🏆 PRO PLAYER MOMENT!',
        body: 'Welcome to the big leagues! You just invested in yourself - that\'s a major W! 🎯'
      }
    ];

    // Pick a random message for variety
    const randomMessage = celebratoryMessages[Math.floor(Math.random() * celebratoryMessages.length)];

    // Schedule the notification
    await Notifications.scheduleNotificationAsync({
      content: {
        title: randomMessage.title,
        body: randomMessage.body,
        data: {
          type: 'pro_upgrade',
          timestamp: Date.now().toString(),
        },
        sound: 'default',
      },
      trigger: { seconds: 1, channelId: 'default' }, // Show in 1 second
    });

    console.log('[ProUpgradeNotification] Pro upgrade notification scheduled:', randomMessage.title);

    // Also reset any usage limit warnings since they're now pro
    await resetUsageWarnings();
  } catch (error) {
    console.error('[ProUpgradeNotification] Failed to send pro upgrade notification:', error);
    // Don't break the app if notification fails
  }
};

/**
 * Send limit reached notification
 * Call this when user has reached their usage limit and cannot proceed
 */
export const sendLimitReachedNotification = async (type: 'quiz' | 'course'): Promise<void> => {
  try {
    // Dynamic import to avoid issues when expo-notifications isn't available
    const Notifications = require('expo-notifications');

    // Check if notifications are available
    if (!Notifications) {
      console.log('[LimitReachedNotification] expo-notifications not available');
      return;
    }

    // Check if user has granted permission - if not, try to request it
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) {
      console.log('[LimitReachedNotification] Notification permissions not granted, requesting...');

      // Try to request permissions
      const { status: newStatus } = await Notifications.requestPermissionsAsync();

      if (newStatus !== 'granted') {
        console.log('[LimitReachedNotification] Notification permissions denied');
        // Store that we should show the permission modal next time
        await AsyncStorage.setItem('@show_notification_permission_modal', 'true');
        return;
      }
    }

    let message: { title: string; body: string };

    if (type === 'quiz') {
      message = {
        title: '⛔ Quiz limit reached! No cap, you\'ve been grinding!',
        body: 'Free tier quiz stash empty. Upgrade to Pro for unlimited quizzes and keep the streak alive! Let\'s gooo! 🚀'
      };
    } else {
      message = {
        title: '⛔ Course limit hit! You\'ve been cooking!',
        body: 'Free tier courses maxed out. Upgrade to Pro for unlimited courses and keep leveling up! 💪'
      };
    }

    // Schedule the notification
    await Notifications.scheduleNotificationAsync({
      content: {
        title: message.title,
        body: message.body,
        data: {
          type: 'limit_reached',
          limitType: type,
          action: 'upgrade_to_pro',
          timestamp: Date.now().toString(),
        },
        sound: 'default',
      },
      trigger: { seconds: 1, channelId: 'default' }, // Show in 1 second
    });

    console.log('[LimitReachedNotification] Limit reached notification scheduled for:', type);
  } catch (error) {
    console.error('[LimitReachedNotification] Failed to send limit reached notification:', error);
    // Don't break the app if notification fails
  }
};
