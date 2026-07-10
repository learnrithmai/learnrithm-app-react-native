/**
 * Quiz Notification Scheduling Service
 *
 * Handles proper timing for quiz-related notifications:
 * - Quiz ready notifications (5 minutes after quiz creation)
 * - Quiz completion notifications (30 seconds after quiz completion)
 * - Prevents duplicate or mistimed notifications
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Storage keys for tracking notification state
 */
const STORAGE_KEYS = {
  QUIZ_READY_NOTIFICATIONS: '@quiz_ready_notifications',
  COMPLETION_NOTIFICATIONS: '@quiz_completion_notifications',
  LAST_QUIZ_COMPLETION: '@last_quiz_completion',
};

/**
 * Schedule "quiz is ready" notification (5 minutes after quiz creation)
 */
export async function scheduleQuizReadyNotification(
  quizId: string,
  quizTitle: string = 'New Quiz'
): Promise<void> {
  try {
    console.log('[QuizNotificationSchedule] Scheduling quiz ready notification for:', quizId);

    // Check if notification was already scheduled for this quiz
    const existingNotifications = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    const scheduledNotifications = existingNotifications ? JSON.parse(existingNotifications) : {};

    if (scheduledNotifications[quizId]) {
      const scheduled = scheduledNotifications[quizId];
      const timeUntilNotification = scheduled.scheduledTime - Date.now();

      // If notification is scheduled within the next 5 minutes, don't reschedule
      if (timeUntilNotification > 0 && timeUntilNotification < (5 * 60 * 1000)) {
        console.log('[QuizNotificationSchedule] Quiz ready notification already scheduled for:', quizId);
        console.log('[QuizNotificationSchedule] Time until notification:', Math.round(timeUntilNotification / 1000), 'seconds');
        return;
      }
    }

    // Require expo-notifications
    let NotificationsModule;
    try {
      NotificationsModule = require('expo-notifications');
      if (!NotificationsModule || typeof NotificationsModule.scheduleNotificationAsync !== 'function') {
        console.log('[QuizNotificationSchedule] ❌ expo-notifications not available');
        return;
      }
    } catch (error) {
      console.log('[QuizNotificationSchedule] ❌ expo-notifications not available:', error?.message || error);
      return;
    }

    // Check permissions
    const permissions = await NotificationsModule.getPermissionsAsync();
    if (!permissions.granted) {
      console.log('[QuizNotificationSchedule] ❌ No notification permissions');
      return;
    }

    // Calculate delay (5 minutes from now)
    const delaySeconds = 5 * 60; // 5 minutes

    // Schedule the notification
    const notificationId = await NotificationsModule.scheduleNotificationAsync({
      content: {
        title: '🎯 New Quiz Available!',
        body: quizTitle
          ? `${quizTitle} is ready for you to attempt.`
          : 'A new quiz is ready for you to attempt!',
        data: {
          type: 'quiz_available',
          quizId: quizId,
          quizTitle: quizTitle,
        },
        sound: 'default',
      },
      trigger: { seconds: delaySeconds, channelId: 'default' },
    });

    console.log('[QuizNotificationSchedule] ✅ Quiz ready notification scheduled:', notificationId);

    // Store that we've scheduled this notification with both quizId and notificationId
    const scheduledNotifications = existingNotifications ? JSON.parse(existingNotifications) : {};
    scheduledNotifications[quizId] = {
      notificationId: notificationId,
      scheduledTime: Date.now() + (delaySeconds * 1000),
      quizTitle: quizTitle
    };
    await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS, JSON.stringify(scheduledNotifications));

  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to schedule quiz ready notification:', error);
  }
}

/**
 * Schedule quiz completion achievement notification (30 seconds after completion)
 */
export async function scheduleQuizCompletionNotification(
  quizId: string,
  quizTitle: string,
  score: number,
  accuracy: number,
  totalQuestions: number
): Promise<void> {
  try {
    console.log('[QuizNotificationSchedule] Scheduling quiz completion notification for:', quizId);

    // Check if we just completed this quiz (prevent duplicate notifications)
    const lastCompletion = await AsyncStorage.getItem(STORAGE_KEYS.LAST_QUIZ_COMPLETION);
    if (lastCompletion) {
      const completionData = JSON.parse(lastCompletion);
      const timeSinceCompletion = Date.now() - completionData.timestamp;

      // If we completed this quiz less than 1 minute ago, skip
      if (completionData.quizId === quizId && timeSinceCompletion < 60000) {
        console.log('[QuizNotificationSchedule] Quiz completion notification already sent for:', quizId);
        return;
      }
    }

    // Require expo-notifications
    let NotificationsModule;
    try {
      NotificationsModule = require('expo-notifications');
      if (!NotificationsModule || typeof NotificationsModule.scheduleNotificationAsync !== 'function') {
        console.log('[QuizNotificationSchedule] ❌ expo-notifications not available');
        return;
      }
    } catch (error) {
      console.log('[QuizNotificationSchedule] ❌ expo-notifications not available:', error?.message || error);
      return;
    }

    // Check permissions
    const permissions = await NotificationsModule.getPermissionsAsync();
    if (!permissions.granted) {
      console.log('[QuizNotificationSchedule] ❌ No notification permissions');
      return;
    }

    // Calculate delay (30 seconds from now)
    const delaySeconds = 30;

    // Generate performance-based message
    let performanceTitle = '';
    let performanceMessage = '';

    if (accuracy >= 90) {
      performanceTitle = 'You absolutely slayed! 🔥';
      performanceMessage = `${score}/${totalQuestions} (${accuracy}%) - no cap, that's a W!`;
    } else if (accuracy >= 80) {
      performanceTitle = 'You crushed it! 💅';
      performanceMessage = `${score}/${totalQuestions} (${accuracy}%) - lowkey impressive!`;
    } else if (accuracy >= 70) {
      performanceTitle = 'Solid work! ⚡';
      performanceMessage = `${score}/${totalQuestions} (${accuracy}%) - keep that energy up!`;
    } else if (accuracy >= 50) {
      performanceTitle = 'We move! 📈';
      performanceMessage = `${score}/${totalQuestions} (${accuracy}%) - you got this, just practice a bit more!`;
    } else {
      performanceTitle = 'Be Better! 💪';
      performanceMessage = `${score}/${totalQuestions} (${accuracy}%) - every L is a W!`;
    }

    // Schedule the notification
    const notificationId = await NotificationsModule.scheduleNotificationAsync({
      content: {
        title: performanceTitle,
        body: performanceMessage,
        data: {
          type: 'quiz_completion',
          quizId: quizId,
          quizTitle: quizTitle,
          score: score,
          accuracy: accuracy,
          totalQuestions: totalQuestions,
        },
        sound: 'default',
      },
      trigger: { seconds: delaySeconds, channelId: 'default' },
    });

    console.log('[QuizNotificationSchedule] ✅ Quiz completion notification scheduled:', notificationId);

    // Store that we completed this quiz
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_QUIZ_COMPLETION, JSON.stringify({
      quizId: quizId,
      timestamp: Date.now(),
    }));

  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to schedule quiz completion notification:', error);
  }
}

/**
 * Cancel quiz ready notification for a specific quiz
 */
export async function cancelQuizReadyNotification(quizId: string): Promise<void> {
  try {
    console.log('[QuizNotificationSchedule] Canceling quiz ready notification for:', quizId);

    // Get the notification details
    const existingNotifications = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    if (existingNotifications) {
      const scheduledNotifications = JSON.parse(existingNotifications);
      const notificationData = scheduledNotifications[quizId];

      if (notificationData && notificationData.notificationId) {
        // Cancel the actual notification
        try {
          const NotificationsModule = require('expo-notifications');
          await NotificationsModule.cancelScheduledNotificationAsync(notificationData.notificationId);
          console.log('[QuizNotificationSchedule] ✅ Notification cancelled:', notificationData.notificationId);
        } catch (error) {
          console.log('[QuizNotificationSchedule] Notification may have already been delivered or expired');
        }
      }

      // Remove from storage
      delete scheduledNotifications[quizId];
      await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS, JSON.stringify(scheduledNotifications));
      console.log('[QuizNotificationSchedule] Quiz ready notification cancelled for:', quizId);
    }

  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to cancel quiz ready notification:', error);
  }
}

/**
 * Clear old quiz ready notifications (cleanup function)
 */
export async function clearOldQuizReadyNotifications(): Promise<void> {
  try {
    const existingNotifications = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    if (existingNotifications) {
      const scheduledNotifications = JSON.parse(existingNotifications);
      const now = Date.now();
      const cleanedNotifications = {};

      // Keep only notifications that are still in the future (within 10 minutes)
      for (const [quizId, data] of Object.entries(scheduledNotifications)) {
        const timeUntilNotification = data.scheduledTime - now;
        if (timeUntilNotification > 0 && timeUntilNotification < (10 * 60 * 1000)) {
          cleanedNotifications[quizId] = data;
        }
      }

      await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS, JSON.stringify(cleanedNotifications));
      console.log('[QuizNotificationSchedule] Cleaned old quiz ready notifications');
    }
  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to clear old notifications:', error);
  }
}

/**
 * Get all scheduled quiz ready notifications
 */
export async function getScheduledQuizReadyNotifications(): Promise<Record<string, any>> {
  try {
    const existingNotifications = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    return existingNotifications ? JSON.parse(existingNotifications) : {};
  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to get scheduled notifications:', error);
    return {};
  }
}

/**
 * Check if a quiz ready notification is scheduled
 */
export async function isQuizReadyNotificationScheduled(quizId: string): Promise<boolean> {
  try {
    const scheduledNotifications = await getScheduledQuizReadyNotifications();
    return !!scheduledNotifications[quizId];
  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to check scheduled notification:', error);
    return false;
  }
}