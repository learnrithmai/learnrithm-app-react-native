import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

/**
 * The device's IANA timezone (e.g. "Africa/Lagos"). The backend uses this from
 * the /notifications/expo-token registration to resolve the user's LOCAL day for
 * streak boundaries, quiet hours, and the streak-at-risk evening window. Without
 * it, TZ-aware notifications fire at the wrong local time.
 */
function getDeviceTimezone(): string | undefined {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && typeof tz === 'string' ? tz : undefined;
  } catch {
    return undefined;
  }
}
// Central axios client — attaches the bearer token from AsyncStorage, runs the
// shared retry/Sentry/perf interceptors, and normalizes 401 handling. Routing
// the notification calls through it means we never hand-roll auth here.
import apiClient from '@/lib/api/client';

/**
 * Storage keys constants
 */
const STORAGE_KEYS = {
  EXPO_TOKEN: 'expo_token',
  PENDING_TOKEN_UPLOAD: 'pending_token_upload',
  TOKEN_UPLOAD_ERROR: 'token_upload_error',
} as const;

/**
 * Validate Expo push token format.
 * Accepts format: ExponentPushToken[xxxxxxxxxx] where x is alphanumeric.
 * Exported so the hook/tests can reuse the same rule.
 */
export function isValidExpoToken(token: string): boolean {
  const expoTokenPattern = /^ExponentPushToken\[([A-Za-z0-9]+)\]$/;
  return expoTokenPattern.test(token);
}

/**
 * Clear token error storage
 */
async function clearTokenError(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.PENDING_TOKEN_UPLOAD,
      STORAGE_KEYS.TOKEN_UPLOAD_ERROR,
    ]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NotificationService] Failed to clear error storage:', errorMessage);
  }
}

/**
 * A request abort/cancel (AbortController or axios CanceledError) is normal
 * during the app lifecycle (e.g. fast logout / remount). These are not real
 * failures and must not be reported as such.
 */
function isCancellation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const name = error.name || '';
  const msg = error.message || '';
  return (
    name === 'AbortError' ||
    name === 'CanceledError' ||
    msg.toLowerCase().includes('cancel')
  );
}

/**
 * Run a network call as a best-effort, never-rejecting operation. Used for the
 * analytics / deregistration endpoints where a failure must never break UX or
 * surface to the user. Always resolves; logs (non-cancel) failures at warn.
 */
async function bestEffort(label: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error: unknown) {
    if (isCancellation(error)) return;
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.warn(`[NotificationService] ${label} failed (best-effort):`, msg);
  }
}

/**
 * Register Expo token with backend (POST /notifications/expo-token).
 *
 * Kept shape-compatible with the previous raw-fetch implementation
 * ({success, error?, hasPendingUpload?}) so existing callers — _layout and
 * retryPendingTokenUpload — keep working. Routed through the shared axios
 * client so auth/retry/Sentry are handled centrally.
 */
export async function registerExpoToken(
  token: string,
  userId: string
): Promise<{ success: boolean; error?: string; hasPendingUpload?: boolean }> {
  try {
    const API_URL = process.env.EXPO_PUBLIC_API_URL;

    if (!API_URL) {
      const errorMessage = 'EXPO_PUBLIC_API_URL environment variable is not set';
      console.error('[NotificationService]', errorMessage);
      return { success: false, error: errorMessage };
    }

    console.log('[NotificationService] Attempting to register token with:', {
      API_URL,
      userId,
    });

    // Validate token format before hitting the network.
    if (!isValidExpoToken(token)) {
      return {
        success: false,
        error: 'Invalid Expo token format. Expected format: ExponentPushToken[xxxxxxxxxx]',
      };
    }

    try {
      const response = await apiClient.post('/notifications/expo-token', {
        expoToken: token,
        platform: Platform.OS,
        timezone: getDeviceTimezone(),
        appVersion: Constants.expoConfig?.version,
        bundleId:
          Constants.expoConfig?.ios?.bundleIdentifier ||
          Constants.expoConfig?.android?.package,
        timestamp: new Date().toISOString(),
      });

      console.log('[NotificationService] Response status:', response.status);

      const result = response.data || {};

      if (result.success) {
        await clearTokenError();
        return { success: true, ...result };
      }

      return { success: false, error: 'Registration unsuccessful', ...result };
    } catch (innerError: unknown) {
      if (isCancellation(innerError)) {
        console.log('[NotificationService] Request cancelled (normal during app lifecycle)');
        return { success: false, error: 'Request cancelled', hasPendingUpload: true };
      }
      throw innerError;
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Only log unexpected errors.
    console.error('[NotificationService] Registration failed:', errorMessage);

    // Persist the token so a later retry can succeed.
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PENDING_TOKEN_UPLOAD, token);
      await AsyncStorage.setItem(
        STORAGE_KEYS.TOKEN_UPLOAD_ERROR,
        JSON.stringify({ timestamp: Date.now(), error: errorMessage })
      );
    } catch (persistError) {
      console.error(
        '[NotificationService] Failed to persist pending token:',
        persistError instanceof Error ? persistError.message : persistError
      );
    }

    return { success: false, error: errorMessage, hasPendingUpload: true };
  }
}

/**
 * Deregister an Expo push token (DELETE /notifications/expo-token).
 * Called on logout. Best-effort — never throws.
 */
export function deregisterExpoToken(expoToken: string): Promise<void> {
  if (!expoToken || typeof expoToken !== 'string') return Promise.resolve();
  return bestEffort('deregisterExpoToken', () =>
    apiClient.delete('/notifications/expo-token', { data: { expoToken } })
  );
}

/**
 * Report that a notification was opened / tapped (POST /notifications/open).
 * Best-effort — never throws.
 */
export function reportNotificationOpen(notificationId: string): Promise<void> {
  if (!notificationId) return Promise.resolve();
  return bestEffort('reportNotificationOpen', () =>
    apiClient.post('/notifications/open', { notificationId })
  );
}

/**
 * Report that a notification was dismissed (POST /notifications/dismiss).
 * Best-effort — never throws.
 */
export function reportNotificationDismiss(notificationId: string): Promise<void> {
  if (!notificationId) return Promise.resolve();
  return bestEffort('reportNotificationDismiss', () =>
    apiClient.post('/notifications/dismiss', { notificationId })
  );
}

/**
 * Report a conversion attributed to a notification (POST /notifications/convert).
 * Best-effort — never throws.
 */
export function reportNotificationConvert(notificationId: string): Promise<void> {
  if (!notificationId) return Promise.resolve();
  return bestEffort('reportNotificationConvert', () =>
    apiClient.post('/notifications/convert', { notificationId })
  );
}

/**
 * Handle token refresh
 */
export async function handleTokenRefresh(newToken: string): Promise<boolean> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.EXPO_TOKEN, newToken);
    // Re-registration will happen automatically via auth state.
    return true;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NotificationService] Token refresh failed:', errorMessage);
    return false;
  }
}

/**
 * Retry pending token uploads
 */
export async function retryPendingTokenUpload(userId?: string): Promise<boolean> {
  try {
    const pendingToken = await AsyncStorage.getItem(STORAGE_KEYS.PENDING_TOKEN_UPLOAD);

    if (pendingToken && userId) {
      const result = await registerExpoToken(pendingToken, userId);

      if (result.success) {
        await clearTokenError();
        console.log('[NotificationService] Pending token uploaded successfully');
        return true;
      }
    }
    return false;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NotificationService] Retry failed:', errorMessage);
    return false;
  }
}
