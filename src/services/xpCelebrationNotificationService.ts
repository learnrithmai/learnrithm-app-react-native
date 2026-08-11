/**
 * XP Celebration Notification Service
 *
 * Fires a LOCAL expo-notifications celebration when a quiz awards meaningful XP
 * — specifically when the user levels up OR earns >= 50 XP in a single result.
 *
 * Modeled on src/services/dailyChallengeNotificationService.ts and
 * src/services/quizNotificationSchedule.ts (module-guard + permission check +
 * `trigger: { seconds, channelId }`), with a short dedup window so back-to-back
 * high-XP quizzes don't stack notifications.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@xp_celebration_last_fired';
const DEDUP_WINDOW_MS = 30 * 1000; // min 30s between celebration notifications

// Lazy-load so the service never crashes when expo-notifications isn't in the
// build (e.g. Expo Go / web), mirroring quizNotificationSchedule.ts.
let NotificationsModule: typeof import('expo-notifications') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('expo-notifications');
  if (mod && typeof mod.scheduleNotificationAsync === 'function') {
    NotificationsModule = mod;
  }
} catch (error) {
  console.log(
    '[XpCelebration] expo-notifications not available:',
    (error as Error)?.message || error
  );
}

export interface XpCelebrationParams {
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
}

/**
 * Fire a local celebration notification. No-op (not an error) when permissions
 * are missing or the notifications module isn't available.
 */
export async function scheduleXpCelebrationNotification(
  params: XpCelebrationParams
): Promise<void> {
  const { xpEarned, leveledUp, newLevel } = params;

  // Only celebrate meaningful gains — leveled up, or a sizable XP award.
  if (!leveledUp && xpEarned < 50) {
    return;
  }

  if (!NotificationsModule) {
    return;
  }

  try {
    const permissions = await NotificationsModule.getPermissionsAsync();
    if (!permissions.granted) {
      return;
    }

    // Dedup: avoid stacking notifications for rapid-fire completions.
    const lastFiredRaw = await AsyncStorage.getItem(STORAGE_KEY);
    const lastFired = lastFiredRaw ? Number(lastFiredRaw) : 0;
    if (Date.now() - lastFired < DEDUP_WINDOW_MS) {
      return;
    }

    const title = leveledUp
      ? '🎉 Level Up!'
      : `⚡ +${xpEarned} XP Earned!`;

    const body = leveledUp
      ? `You reached level ${newLevel}. Keep that streak going!`
      : `Nice run — ${xpEarned} XP added to your total.`;

    await NotificationsModule.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: {
          type: 'xp_celebration',
          xpEarned,
          leveledUp,
          newLevel,
        },
        sound: 'default',
      },
      trigger: { seconds: 1, channelId: 'default' },
    });

    await AsyncStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch (error) {
    console.error('[XpCelebration] failed to schedule notification:', error);
  }
}
