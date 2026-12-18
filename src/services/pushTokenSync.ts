/**
 * Keeps the server's copy of this device's Expo push token current.
 *
 *  - Notifications.addPushTokenListener fires when APNs/FCM rotate the native
 *    device token (reinstall/restore, OS refresh). The Expo push token is
 *    derived from it, so we fetch the Expo token again and re-register it.
 *  - When the app returns to the foreground we compare the current Expo token
 *    with the one we last registered and re-register if it changed.
 *
 * Every registration carries the device timezone (see registerExpoToken), so a
 * student who travels gets their streak reminders in the new local time too.
 */
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { registerExpoToken } from './notificationService';

const EXPO_TOKEN_KEY = 'expo_token';
const TIMEZONE_KEY = 'expo_token_timezone';

function currentTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export interface PushTokenSyncDeps {
  notifications?: any;
  appState?: { addEventListener: (type: 'change', cb: (s: string) => void) => { remove: () => void } };
}

/**
 * Re-register the current Expo token when it (or the device timezone) differs
 * from what we last sent. Returns true when a registration was sent.
 */
export async function syncPushTokenIfChanged(
  userId: string,
  notifications: any,
  opts: { force?: boolean } = {}
): Promise<boolean> {
  if (!userId || !notifications || typeof notifications.getExpoPushTokenAsync !== 'function') {
    return false;
  }
  try {
    const permissions = await notifications.getPermissionsAsync?.();
    if (permissions && permissions.granted === false) return false;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    if (!token) return false;

    const [stored, storedTz] = await Promise.all([
      AsyncStorage.getItem(EXPO_TOKEN_KEY),
      AsyncStorage.getItem(TIMEZONE_KEY),
    ]);
    const tz = currentTimezone();
    if (!opts.force && stored === token && storedTz === tz) return false;

    const result = await registerExpoToken(token, userId);
    if (result?.success) {
      await AsyncStorage.setItem(EXPO_TOKEN_KEY, token);
      await AsyncStorage.setItem(TIMEZONE_KEY, tz);
      return true;
    }
  } catch (error) {
    console.warn('[PushTokenSync] sync failed:', error);
  }
  return false;
}

/** Record what we registered so the foreground check doesn't resend it. */
export async function rememberRegisteredToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(EXPO_TOKEN_KEY, token);
    await AsyncStorage.setItem(TIMEZONE_KEY, currentTimezone());
  } catch {
    /* ignore */
  }
}

/**
 * Start listening for token rotation and foreground changes. Returns a stop
 * function — call it on logout/unmount.
 */
export function startPushTokenSync(userId: string, deps: PushTokenSyncDeps = {}): () => void {
  let notifications = deps.notifications;
  if (!notifications) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      notifications = require('expo-notifications');
    } catch {
      return () => {};
    }
  }
  const appState = deps.appState ?? AppState;
  const subs: { remove: () => void }[] = [];

  // NO addPushTokenListener here. On iOS, getExpoPushTokenAsync (called by
  // the sync) fires the push-token listener, which synced again, which fired
  // it again: an endless loop that flooded POST /notifications/expo-token and
  // starved every other request (screens showed no data). A rotated token is
  // picked up by the foreground check below and at every launch instead.

  let lastState = 'active';
  let syncing = false;
  subs.push(
    appState.addEventListener('change', (next: string) => {
      if (next === 'active' && lastState !== 'active' && !syncing) {
        syncing = true;
        syncPushTokenIfChanged(userId, notifications)
          .catch(() => {})
          .finally(() => {
            syncing = false;
          });
      }
      lastState = next;
    })
  );

  return () => {
    subs.forEach((s) => {
      try {
        s.remove();
      } catch {
        /* ignore */
      }
    });
  };
}
