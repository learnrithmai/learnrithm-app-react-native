/**
 * Notification Permission Manager
 *
 * Manages notification permission requests strategically across the app:
 * - Shows permission requests at optimal moments
 * - Tracks user responses and timing
 * - Provides reminders for users who declined permissions
 * - Prevents spam by enforcing cooldown periods
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const PERMISSION_STORAGE_KEY = '@notification_permissions';
const SHOW_ON_STARTUP = 'show_on_startup';
const SHOW_AFTER_SIGNUP = 'show_after_signup';
const LAST_REQUEST_TIME = 'last_request_time';
const REQUEST_COUNT = 'request_count';
const USER_RESPONSE = 'user_response'; // 'granted', 'declined', 'dismissed'
const LAST_DECLINED_TIME = 'last_declined_time';

export type PermissionStatus = 'granted' | 'declined' | 'dismissed' | 'not_requested';

export interface PermissionData {
  showOnStartup: boolean;
  showAfterSignup: boolean;
  lastRequestTime: number;
  requestCount: number;
  userResponse: PermissionStatus;
  lastDeclinedTime: number;
  // NEW: First Action Trigger fields
  firstActionCompleted?: boolean;
  firstActionType?: 'quiz' | 'course';
  firstActionTimestamp?: number;
  firstActionId?: string; // quizId or courseId
}

// Default permission data
const DEFAULT_PERMISSION_DATA: PermissionData = {
  showOnStartup: true,
  showAfterSignup: true,
  lastRequestTime: 0,
  requestCount: 0,
  userResponse: 'not_requested',
  lastDeclinedTime: 0,
  // NEW: First action fields with safe defaults
  firstActionCompleted: false,
  firstActionType: undefined,
  firstActionTimestamp: undefined,
  firstActionId: undefined,
};

/**
 * Load permission data from AsyncStorage
 */
export async function loadPermissionData(): Promise<PermissionData> {
  try {
    const data = await AsyncStorage.getItem(PERMISSION_STORAGE_KEY);
    if (data) {
      return {
        ...DEFAULT_PERMISSION_DATA,
        ...JSON.parse(data),
      };
    }
  } catch (error) {
    console.error('[PermissionManager] Failed to load permission data:', error);
  }
  return DEFAULT_PERMISSION_DATA;
}

/**
 * Save permission data to AsyncStorage
 */
export async function savePermissionData(data: PermissionData): Promise<void> {
  try {
    await AsyncStorage.setItem(PERMISSION_STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('[PermissionManager] Failed to save permission data:', error);
  }
}

/**
 * Check if we should show permission request based on timing and history
 */
export async function shouldShowPermissionRequest(): Promise<boolean> {
  const data = await loadPermissionData();

  // If user already granted, don't show again
  if (data.userResponse === 'granted') {
    return false;
  }

  // Check native OS permissions directly
  try {
    const Notifications = require('expo-notifications');
    if (Notifications?.getPermissionsAsync) {
      const perms = await Notifications.getPermissionsAsync();
      if (perms?.granted || perms?.status === 'granted') {
        await recordPermissionGranted();
        return false;
      }
    }
  } catch {}

  // NEW: Require first action completion before showing
  if (!data.firstActionCompleted) {
    return false;
  }

  const now = Date.now();

  // If user declined, show again after 7 days
  if (data.userResponse === 'declined') {
    const daysSinceDeclined = (now - data.lastDeclinedTime) / (1000 * 60 * 60 * 24);
    return daysSinceDeclined >= 7;
  }

  // If user dismissed, show again after 3 days
  if (data.userResponse === 'dismissed') {
    const daysSinceRequest = (now - data.lastRequestTime) / (1000 * 60 * 60 * 24);
    return daysSinceRequest >= 3;
  }

  // Never shown before, show it
  return true;
}

/**
 * Check if we should show on startup (first time app opens)
 */
export async function shouldShowOnStartup(): Promise<boolean> {
  const data = await loadPermissionData();
  return data.showOnStartup && data.userResponse === 'not_requested';
}

/**
 * Check if we should show after signup
 */
export async function shouldShowAfterSignup(): Promise<boolean> {
  const data = await loadPermissionData();
  return data.showAfterSignup && data.userResponse === 'not_requested';
}

/**
 * Record that user granted permission
 */
export async function recordPermissionGranted(): Promise<void> {
  const data = await loadPermissionData();
  await savePermissionData({
    ...data,
    userResponse: 'granted',
    lastRequestTime: Date.now(),
    requestCount: data.requestCount + 1,
  });
}

/**
 * Record that user declined permission
 */
export async function recordPermissionDeclined(): Promise<void> {
  const data = await loadPermissionData();
  await savePermissionData({
    ...data,
    userResponse: 'declined',
    lastDeclinedTime: Date.now(),
    lastRequestTime: Date.now(),
    requestCount: data.requestCount + 1,
  });
}

/**
 * Record that user dismissed the modal
 */
export async function recordPermissionDismissed(): Promise<void> {
  const data = await loadPermissionData();
  await savePermissionData({
    ...data,
    userResponse: 'dismissed',
    lastRequestTime: Date.now(),
    requestCount: data.requestCount + 1,
  });
}

/**
 * Mark startup permission request as shown
 */
export async function markStartupShown(): Promise<void> {
  const data = await loadPermissionData();
  await savePermissionData({
    ...data,
    showOnStartup: false,
  });
}

/**
 * Mark signup permission request as shown
 */
export async function markSignupShown(): Promise<void> {
  const data = await loadPermissionData();
  await savePermissionData({
    ...data,
    showAfterSignup: false,
  });
}

/**
 * Reset all permission data (for testing or if user changes mind)
 */
export async function resetPermissionData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PERMISSION_STORAGE_KEY);
  } catch (error) {
    console.error('[PermissionManager] Failed to reset permission data:', error);
  }
}

/**
 * Mark first action as completed (quiz or course)
 * This enables the "after first success" permission strategy
 */
export async function markFirstActionCompleted(
  actionType: 'quiz' | 'course',
  actionId?: string
): Promise<void> {
  try {
    const currentData = await loadPermissionData();

    // Idempotent check
    if (currentData.firstActionCompleted) {
      console.log('[PermissionManager] First action already marked as completed');
      return;
    }

    await savePermissionData({
      ...currentData,
      firstActionCompleted: true,
      firstActionType: actionType,
      firstActionTimestamp: Date.now(),
      firstActionId: actionId
    });

    console.log(`[PermissionManager] First action marked: ${actionType}${actionId ? ` (${actionId})` : ''}`);
  } catch (error) {
    console.error('[PermissionManager] Failed to mark first action completed:', error);
  }
}

/**
 * Clear first action completion flag (for logout or testing)
 */
export async function clearFirstActionCompletion(): Promise<void> {
  try {
    const currentData = await loadPermissionData();
    await savePermissionData({
      ...currentData,
      firstActionCompleted: false,
      firstActionType: undefined,
      firstActionTimestamp: undefined,
      firstActionId: undefined,
    });
    console.log('[PermissionManager] First action completion cleared');
  } catch (error) {
    console.error('[PermissionManager] Failed to clear first action completion:', error);
  }
}

/**
 * Get user-friendly message based on permission history
 */
export async function getPermissionReminderMessage(): Promise<string> {
  const data = await loadPermissionData();

  if (data.userResponse === 'not_requested') {
    return "Stay in the loop with notifications about your courses, quizzes, and learning progress!";
  } else if (data.userResponse === 'declined') {
    return "We noticed you declined notifications. You can enable them anytime to get updates about your learning journey!";
  } else if (data.userResponse === 'dismissed') {
    return "Don't miss out on learning reminders and progress updates!";
  }

  return "Get notified about your courses, quizzes, and learning progress!";
}