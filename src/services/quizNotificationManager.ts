/**
 * Quiz Notification Manager (reduced)
 *
 * Previously the central quiz-notification scheduling service. That scheduling
 * layer was confirmed dead code (no live consumers) and has been removed; the
 * new cross-cutting notification engine owns scheduling now.
 *
 * What remains is the Android notification-channel setup, which app startup
 * (`src/app/_layout.tsx`) calls via `initializeQuizNotificationManager()`.
 * Keeping the channel registration here avoids a bare-metal change to
 * `_layout.tsx` (owned by another workstream) and preserves the channel IDs
 * that local notifications reference.
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Initialize notification manager.
 *
 * Sets up Android notification channels. No-ops on iOS / web. Safe to call on
 * every cold start. Never throws — channel setup failures are logged only.
 */
export async function initializeQuizNotificationManager(): Promise<void> {
  try {
    console.log('[QuizNotificationManager] Initializing...');

    if (Platform.OS === 'android') {
      await setupAndroidChannels();
    }

    console.log('[QuizNotificationManager] Initialized successfully');
  } catch (error) {
    // Non-fatal: notifications still work on a best-effort basis without
    // pre-registered channels (Android falls back to a default channel).
    console.error('[QuizNotificationManager] Initialization failed:', error);
  }
}

/**
 * Set up Android notification channels.
 *
 * Channel IDs here must match those referenced by locally-scheduled
 * notifications (e.g. 'default', 'quiz-notifications', 'achievement-notifications',
 * 'daily-challenges'). Renaming an ID after release creates a new channel and
 * leaves the old one dangling — keep these stable.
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
