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
    const scheduledQuizIds = existingNotifications ? JSON.parse(existingNotifications) : [];

    if (scheduledQuizIds.includes(quizId)) {
      console.log('[QuizNotificationSchedule] Quiz ready notification already scheduled for:', quizId);
      return;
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

    // Store that we've scheduled this notification
    scheduledQuizIds.push(quizId);
    await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS, JSON.stringify(scheduledQuizIds));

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

    // Remove from scheduled list
    const existingNotifications = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    if (existingNotifications) {
      const scheduledQuizIds = JSON.parse(existingNotifications);
      const updatedQuizIds = scheduledQuizIds.filter((id: string) => id !== quizId);
      await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS, JSON.stringify(updatedQuizIds));
    }

    // Note: We can't cancel specific notifications without their IDs,
    // but this prevents the system from thinking one is still scheduled
    console.log('[QuizNotificationSchedule] Quiz ready notification cancelled for:', quizId);

  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to cancel quiz ready notification:', error);
  }
}

/**
 * Clear old quiz ready notifications (cleanup function)
 */
export async function clearOldQuizReadyNotifications(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.QUIZ_READY_NOTIFICATIONS);
    console.log('[QuizNotificationSchedule] Cleared old quiz ready notifications');
  } catch (error) {
    console.error('[QuizNotificationSchedule] Failed to clear old notifications:', error);
  }
}