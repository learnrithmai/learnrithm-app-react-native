/**
 * OneSignal Service - React Native SDK Version
 *
 * Uses react-native-onesignal for push notifications
 * Handles both modern and legacy OneSignal API versions
 */

import { OneSignal as OneSignalSDK } from 'react-native-onesignal';

type OneSignalLegacyDeviceState = {
  userId?: string;
  pushToken?: string;
  isSubscribed?: boolean;
  isPushDisabled?: boolean;
};

type OneSignalLegacyApi = {
  setAppId?: (appId: string) => void;
  setNotificationOpenedHandler?: (handler: (event: any) => void) => void;
  setNotificationWillShowInForegroundHandler?: (handler: (event: any) => void) => void;
  promptForPushNotificationsWithUserResponse?: () => Promise<{ accepted: boolean }>;
  getDeviceState?: () => Promise<OneSignalLegacyDeviceState>;
  setExternalUserId?: (userId: string) => Promise<void>;
  removeExternalUserId?: () => Promise<void>;
  disablePush?: () => Promise<void>;
  enablePush?: () => Promise<void>;
};

const OneSignal = OneSignalSDK as typeof OneSignalSDK & OneSignalLegacyApi;

// Enhanced module detection
// Check which OneSignal API version is available
const isNewAPI = typeof OneSignal.initialize === 'function';
const isOldAPI = typeof OneSignal.setAppId === 'function';
const isModuleAvailable = isNewAPI || isOldAPI;

/**
 * Initialize OneSignal SDK
 * Must be called early in the app lifecycle (e.g., in _layout.tsx)
 */
export async function initializeOneSignal(): Promise<void> {
  try {
    const appId = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID;

    if (!appId) {
      console.warn('[OneSignal] EXPO_PUBLIC_ONESIGNAL_APP_ID not set, skipping initialization');
      return;
    }

    // Use modern API if available
    if (isNewAPI) {
      OneSignal.initialize(appId);
    } else if (isOldAPI) {
      OneSignal.setAppId(appId);
    } else {
      console.warn('[OneSignal] No supported API found - native module may not be linked');
      return;
    }

    // Configure notification opened handler
    if (typeof OneSignal.Notifications?.addEventListener === 'function') {
      OneSignal.Notifications.addEventListener('click', (event: any) => {
        handleNotificationOpened(event);
      });
    } else if (typeof OneSignal.setNotificationOpenedHandler === 'function') {
      OneSignal.setNotificationOpenedHandler((event: any) => {
        handleNotificationOpened(event);
      });
    }

    // Configure notification received handler (foreground)
    if (typeof OneSignal.Notifications?.addEventListener === 'function') {
      OneSignal.Notifications.addEventListener('foregroundWillDisplay', (event: any) => {
        // Notification will show automatically in React Native
        // No need to call event.complete() like in web
      });
    } else if (typeof OneSignal.setNotificationWillShowInForegroundHandler === 'function') {
      OneSignal.setNotificationWillShowInForegroundHandler((event: any) => {
        // Notification will show automatically in React Native
        // No need to call event.complete() like in web
      });
    }

    // Get current device state after a short delay
    setTimeout(async () => {
      try {
        let deviceState: any = null;

        if (typeof OneSignal.User?.getOnesignalId === 'function') {
          const playerId = await OneSignal.User.getOnesignalId();
          const pushToken = await OneSignal.User.pushSubscription.getTokenAsync?.();
          const subscribed = await OneSignal.User.pushSubscription.getOptedInAsync?.();

          deviceState = {
            playerId,
            pushToken,
            subscribed,
          };
        } else if (typeof OneSignal.getDeviceState === 'function') {
          deviceState = await OneSignal.getDeviceState();
        }

        if (!deviceState) {
          console.warn('[OneSignal] Could not get device state');
        }
      } catch (error) {
        console.warn('[OneSignal] Could not get device state:', error);
      }
    }, 1000);
  } catch (error) {
    console.error('[OneSignal] ❌ Initialization failed:', error);
  }
}

/**
 * Request push notification permission from user
 * Should be called at an appropriate time in the user journey
 */
export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  playerId?: string;
}> {
  try {
    let deviceState: any = null;
    let granted = false;
    let playerId: string | undefined;

    // Modern API
    if (typeof OneSignal.Notifications?.requestPermission === 'function') {
      granted = await OneSignal.Notifications.requestPermission(true);
      playerId = (await OneSignal.User.getOnesignalId?.()) ?? undefined;
      deviceState = { playerId };
    }
    // Legacy API
    else if (typeof OneSignal.promptForPushNotificationsWithUserResponse === 'function') {
      const { accepted } = await OneSignal.promptForPushNotificationsWithUserResponse();
      deviceState = await OneSignal.getDeviceState?.();
      granted = accepted;
      playerId = deviceState?.userId;
    }

    if (granted && (playerId || deviceState)) {
      const resolvedPlayerId =
        playerId || deviceState?.playerId || deviceState?.id || deviceState?.userId || undefined;
      return { granted: true, playerId: resolvedPlayerId };
    } else {
      return { granted: false };
    }
  } catch (error) {
    console.error('[OneSignal] Error requesting permission:', error);
    return {
      granted: false,
    };
  }
}

/**
 * Set External User ID for OneSignal
 * Links OneSignal Player ID to your app's user ID
 * Call this after user authentication
 */
export async function setExternalUserId(userId: string): Promise<void> {
  try {
    // Modern API
    if (typeof OneSignal.login === 'function') {
      await OneSignal.login(userId);
    }
    // Legacy API
    else if (typeof OneSignal.setExternalUserId === 'function') {
      await OneSignal.setExternalUserId(userId);
    }

    // Sync Player ID to backend
    await syncPlayerIdToBackend();
  } catch (error) {
    console.error('[OneSignal] Error setting External User ID:', error);
  }
}

/**
 * Remove External User ID (logout)
 * Call this when user logs out
 */
export async function removeExternalUserId(): Promise<void> {
  try {
    // Modern API
    if (typeof OneSignal.logout === 'function') {
      await OneSignal.logout();
    }
    // Legacy API
    else if (typeof OneSignal.removeExternalUserId === 'function') {
      await OneSignal.removeExternalUserId();
    }
  } catch (error) {
    console.error('[OneSignal] Error removing External User ID:', error);
  }
}

/**
 * Get current OneSignal Player ID
 */
export async function getPlayerId(): Promise<string | null> {
  try {
    let playerId: string | null = null;

    // Modern API
    if (typeof OneSignal.User?.getOnesignalId === 'function') {
      playerId = await OneSignal.User.getOnesignalId();
    }
    // Legacy API
    else if (typeof OneSignal.getDeviceState === 'function') {
      const deviceState = await OneSignal.getDeviceState();
      playerId = deviceState?.userId || null;
    }

    return playerId;
  } catch (error) {
    console.error('[OneSignal] Error getting Player ID:', error);
    return null;
  }
}

/**
 * Sync Player ID to backend
 * Stores the OneSignal Player ID in your database
 */
async function syncPlayerIdToBackend(): Promise<void> {
  try {
    const playerId = await getPlayerId();
    if (!playerId) {
      return;
    }

    // Get user token from storage
    const accessToken = await getAccessToken();
    if (!accessToken) {
      return;
    }

    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/onesignal/player-id`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        playerId,
        enabled: true,
      }),
    });

    if (!response.ok) {
      console.error('[OneSignal] Failed to sync Player ID:', await response.text());
    }
  } catch (error) {
    console.error('[OneSignal] Error syncing Player ID to backend:', error);
  }
}

/**
 * Get access token from storage
 */
async function getAccessToken(): Promise<string | null> {
  try {
    const module = await import('@/lib/api/authService');
    const service = module.authService ?? module.default;

    if (!service?.getAccessToken) {
      console.warn('[OneSignal] authService.getAccessToken not available');
      return null;
    }

    return await service.getAccessToken();
  } catch (error) {
    console.error('[OneSignal] Error getting access token:', error);
    return null;
  }
}

/**
 * Handle notification opened event
 * Routes user to appropriate screen based on notification data
 */
function handleNotificationOpened(event: any): void {
  try {
    const { notification } = event;
    const data = notification.additionalData as Record<string, string>;

    // Import router dynamically to avoid circular dependencies
    import('expo-router').then(({ router }) => {
      switch (data?.type) {
        case 'course':
          if (data?.courseId) {
            router.push(`/course/detail/${data.courseId}`);
          }
          break;

        case 'quiz':
          if (data?.quizId) {
            router.push(`/quiz/${data.quizId}`);
          }
          break;

        case 'streak_reminder':
        case 'streak_milestone':
        case 'welcome_pro':
          router.push('/dashboard');
          break;

        case 'limit_warning':
        case 'limit_reached':
          router.push('/pricing');
          break;

        default:
          // Default to dashboard
          router.push('/dashboard');
      }
    });
  } catch (error) {
    console.error('[OneSignal] Error handling notification opened:', error);
  }
}

/**
 * Check if notifications are enabled for current user
 */
export async function areNotificationsEnabled(): Promise<boolean> {
  try {
    let enabled = false;

    // Modern API
    if (typeof OneSignal.User?.pushSubscription?.getOptedInAsync === 'function') {
      enabled = await OneSignal.User.pushSubscription.getOptedInAsync();
    }
    // Legacy API
    else if (typeof OneSignal.getDeviceState === 'function') {
      const deviceState = await OneSignal.getDeviceState();
      enabled = !deviceState?.isPushDisabled;
    }

    return enabled;
  } catch (error) {
    console.error('[OneSignal] Error checking notification status:', error);
    return false;
  }
}

/**
 * Disable notifications for current user
 */
export async function disableNotifications(): Promise<void> {
  try {
    // Modern API
    if (typeof OneSignal.User?.pushSubscription?.optOut === 'function') {
      await OneSignal.User.pushSubscription.optOut();
    }
    // Legacy API
    else if (typeof OneSignal.disablePush === 'function') {
      await OneSignal.disablePush();
    }
  } catch (error) {
    console.error('[OneSignal] Error disabling notifications:', error);
  }
}

/**
 * Enable notifications for current user
 */
export async function enableNotifications(): Promise<void> {
  try {
    // Modern API
    if (typeof OneSignal.User?.pushSubscription?.optIn === 'function') {
      await OneSignal.User.pushSubscription.optIn();
    }
    // Legacy API
    else if (typeof OneSignal.enablePush === 'function') {
      await OneSignal.enablePush();
    }
  } catch (error) {
    console.error('[OneSignal] Error enabling notifications:', error);
  }
}