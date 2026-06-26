/**
 * Notification Tap Handler
 *
 * Handles user taps on notifications and navigates to appropriate screens:
 * - Quiz notification taps
 * - Daily challenge notification taps
 * - Streak warning notification taps
 * - Achievement celebration taps
 */

import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

/**
 * Notification types
 */
export enum NotificationType {
  QUIZ_AVAILABLE = 'quiz_available',
  PENDING_REMINDER = 'pending_reminder',
  DEADLINE_APPROACHING = 'deadline_approaching',
  ACHIEVEMENT_CELEBRATION = 'achievement_celebration',
  STREAK_MILESTONE = 'streak_milestone',
  DAILY_CHALLENGE = 'daily_challenge',
  STREAK_EXPIRY_WARNING = 'streak_expiry_warning',
  CHALLENGE_COMPLETION = 'challenge_completion',
}

/**
 * Extract notification data from notification event
 */
export function extractNotificationData(notificationEvent: any): any {
  try {
    const data = notificationEvent?.notification?.request?.content?.data;
    return data || {};
  } catch (error) {
    console.error('[NotificationTapHandler] Failed to extract notification data:', error);
    return {};
  }
}

/**
 * Handle notification tap and navigate to appropriate screen
 */
export function handleNotificationTap(response: any): void {
  try {
    const router = useRouter();
    const data = extractNotificationData(response);
    const type = data.type as NotificationType;

    switch (type) {
      case NotificationType.QUIZ_AVAILABLE:
      case NotificationType.PENDING_REMINDER:
      case NotificationType.DEADLINE_APPROACHING:
        // Navigate to quiz screen
        if (data.quizId) {
          router.push(`/quiz/${data.quizId}`);
        } else {
          router.push('/dashboard');
        }
        break;

      case NotificationType.ACHIEVEMENT_CELEBRATION:
        // Navigate to quiz result screen
        if (data.quizId) {
          router.push(`/quiz-result/${data.quizId}`);
        } else {
          router.push('/dashboard');
        }
        break;

      case NotificationType.STREAK_MILESTONE:
      case NotificationType.DAILY_CHALLENGE:
      case NotificationType.STREAK_EXPIRY_WARNING:
      case NotificationType.CHALLENGE_COMPLETION:
        // Navigate to dashboard
        router.push('/dashboard');
        break;

      default:
        // Unknown notification type, navigate to dashboard
        console.warn('[NotificationTapHandler] Unknown notification type:', type);
        router.push('/dashboard');
        break;
    }
  } catch (error) {
    console.error('[NotificationTapHandler] Failed to handle notification tap:', error);
    // Fallback to dashboard
    const router = useRouter();
    router.push('/dashboard');
  }
}

/**
 * Setup notification tap handler listener
 */
export function setupNotificationTapHandler(): any {
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      handleNotificationTap(response);
    }
  );

  console.log('[NotificationTapHandler] Notification tap handler setup');
  return subscription;
}

/**
 * Remove notification tap handler listener
 */
export function removeNotificationTapHandler(subscription: any): void {
  if (subscription && subscription.remove) {
    subscription.remove();
    console.log('[NotificationTapHandler] Notification tap handler removed');
  }
}
