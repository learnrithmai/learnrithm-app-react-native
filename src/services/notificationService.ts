import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Storage keys constants
 */
const STORAGE_KEYS = {
  EXPO_TOKEN: 'expo_token',
  PENDING_TOKEN_UPLOAD: 'pending_token_upload',
  TOKEN_UPLOAD_ERROR: 'token_upload_error',
  AUTH_ACCESS_TOKEN: 'auth_access_token'
} as const;

/**
 * Validate Expo push token format
 */
function isValidExpoToken(token: string): boolean {
  // Basic validation for Expo push token format
  // Accepts format: ExponentPushToken[xxxxxxxxxx] where x is alphanumeric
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
      STORAGE_KEYS.TOKEN_UPLOAD_ERROR
    ]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NotificationService] Failed to clear error storage:', errorMessage);
  }
}

/**
 * Register Expo token with backend
 */
export async function registerExpoToken(
  token: string,
  userId: string
): Promise<{success: boolean; error?: string; hasPendingUpload?: boolean}> {

  try {
    const API_URL = process.env.EXPO_PUBLIC_API_URL;

    if (!API_URL) {
      const errorMessage = 'EXPO_PUBLIC_API_URL environment variable is not set';
      console.error('[NotificationService]', errorMessage);

      return {
        success: false,
        error: errorMessage
      };
    }

    console.log('[NotificationService] Attempting to register token with:', { API_URL, userId });

    // Validate token format
    if (!isValidExpoToken(token)) {
      return {
        success: false,
        error: 'Invalid Expo token format. Expected format: ExponentPushToken[xxxxxxxxxx]'
      };
    }

    // Add timeout handling
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    try {
      const accessToken = await getAccessToken();
      console.log('[NotificationService] Access token:', accessToken ? 'Present' : 'Missing');

      const response = await fetch(`${API_URL}/notifications/expo-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          expoToken: token,
          platform: Platform.OS,
          timestamp: new Date().toISOString()
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      console.log('[NotificationService] Response status:', response.status);

      if (!response.ok) {
        throw new Error(`Registration failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        await clearTokenError();
        return {
          success: true,
          ...result
        };
      }

      return {
        success: false,
        error: 'Registration unsuccessful',
        ...result
      };

    } catch (error: unknown) {
      clearTimeout(timeoutId);

      // Handle timeout specifically
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timeout after 10 seconds');
      }

      throw error;
    }

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Don't log cancellation errors - they're normal during app lifecycle
    if (error instanceof Error && (
      error.name === 'AbortError' ||
      errorMessage.includes('canceled') ||
      errorMessage.includes('cancelled')
    )) {
      console.log('[NotificationService] Request cancelled (normal during app lifecycle)');
      return {
        success: false,
        error: 'Request cancelled',
        hasPendingUpload: true
      };
    }

    // Only log unexpected errors
    console.error('[NotificationService] Registration failed:', errorMessage);

    // Store token for retry
    await AsyncStorage.setItem(STORAGE_KEYS.PENDING_TOKEN_UPLOAD, token);
    await AsyncStorage.setItem(STORAGE_KEYS.TOKEN_UPLOAD_ERROR, JSON.stringify({
      timestamp: Date.now(),
      error: errorMessage
    }));

    return {
      success: false,
      error: errorMessage,
      hasPendingUpload: true
    };
  }
}

/**
 * Handle token refresh
 */
export async function handleTokenRefresh(newToken: string): Promise<boolean> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.EXPO_TOKEN, newToken);
    // Re-registration will happen automatically via auth state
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

/**
 * Get access token from storage
 */
async function getAccessToken(): Promise<string> {
  try {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_ACCESS_TOKEN);
    return token || '';
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NotificationService] Failed to get access token:', errorMessage);
    return '';
  }
}
