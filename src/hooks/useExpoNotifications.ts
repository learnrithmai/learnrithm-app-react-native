import { useState, useEffect, useCallback, useRef } from 'react';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { router } from 'expo-router';

// Import expo modules with better error handling
let Notifications: any = null;
let Device: any = null;

// Try to load modules at module load time
try {
  // Use Expo's module loader
  const expoNotifications = require('expo-notifications');
  if (expoNotifications && typeof expoNotifications.getPermissionsAsync === 'function') {
    Notifications = expoNotifications;
    console.log('[Expo] ✅ expo-notifications loaded successfully');
  } else {
    console.log('[Expo] ❌ expo-notifications loaded but invalid');
  }
} catch (error) {
  console.log('[Expo] ❌ expo-notifications not available:', error?.message || error);
}

try {
  const expoDevice = require('expo-device');
  if (expoDevice && expoDevice.isDevice !== undefined) {
    Device = expoDevice;
    console.log('[Expo] ✅ expo-device loaded successfully');
  } else {
    console.log('[Expo] ❌ expo-device loaded but invalid');
  }
} catch (error) {
  console.log('[Expo] ❌ expo-device not available:', error?.message || error);
}

// TypeScript Interfaces
interface NotificationPermissions {
  granted: boolean;
  canAskAgain?: boolean;
  status?: string;
}

interface PermissionResult {
  granted: boolean;
  token?: string;
  reason?: 'simulator_not_supported' | 'user_denied' | 'permanently_denied' | 'token_generation_failed' | 'system_error';
  error?: string;
  canShowAgain?: boolean;
}

interface UseExpoNotificationsReturn {
  isInitialized: boolean;
  token: string | null;
  error: string | null;
  initialize: () => Promise<void>;
  requestPermissions: () => Promise<PermissionResult>;
  getExpoToken: () => Promise<string | null>;
}

// Notification Types Enum
export enum NotificationType {
  COURSE = 'course',
  QUIZ = 'quiz',
  STREAK_REMINDER = 'streak_reminder',
  STREAK_MILESTONE = 'streak_milestone',
  WELCOME_PRO = 'welcome_pro',
  LIMIT_WARNING = 'limit_warning',
  LIMIT_REACHED = 'limit_reached',
}

export function useExpoNotifications(): UseExpoNotificationsReturn {
  const [isInitialized, setIsInitialized] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Store cleanup function for event listeners
  const cleanupRef = useRef<(() => void) | null>(null);

  /**
   * Set up Android notification channels
   */
  const setupAndroidChannel = useCallback(async () => {
    if (!Notifications) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }
  }, []);

  /**
   * Set up notification handlers
   */
  const setupEventListeners = useCallback(() => {
    if (!Notifications) return () => {};

    // Set foreground notification handler
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    // Listen for notifications received
    const notificationListener = Notifications.addNotificationReceivedListener((notification) => {
      console.log('[Expo] Notification received:', notification);
    });

    // Listen for notification responses
    const responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
      try {
        const data = response.notification.request.content.data as Record<string, string>;

        switch (data?.type) {
          case NotificationType.COURSE:
            if (data?.courseId) {
              router.push(`/course/detail/${data.courseId}`);
            }
            break;

          case NotificationType.QUIZ:
            if (data?.quizId) {
              router.push(`/quiz/${data.quizId}`);
            }
            break;

          case NotificationType.STREAK_REMINDER:
          case NotificationType.STREAK_MILESTONE:
          case NotificationType.WELCOME_PRO:
            router.push('/dashboard');
            break;

          case NotificationType.LIMIT_WARNING:
          case NotificationType.LIMIT_REACHED:
            router.push('/pricing');
            break;

          default:
            router.push('/dashboard');
        }
      } catch (error) {
        console.error('[Expo] Navigation error:', error);
      }
    });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, []);

  /**
   * Get current Expo token
   */
  const getExpoToken = useCallback(async (): Promise<string | null> => {
    if (!Notifications) {
      console.log('[Expo] expo-notifications not available');
      return null;
    }

    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        console.error('[Expo] Missing EAS project ID in app.config.js');
        return null;
      }

      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
      return token || null;
    } catch (error) {
      console.error('[Expo] Failed to get token:', error);
      return null;
    }
  }, []);

  /**
   * Request notification permissions
   */
  const requestPermissions = useCallback(async (): Promise<PermissionResult> => {
    if (!Notifications) {
      console.log('[Expo] expo-notifications not available');
      return {
        granted: false,
        reason: 'system_error',
        error: 'expo-notifications not available in this environment'
      };
    }

    try {
      // Skip Device.isDevice check - Device module may not load properly but user is on physical device
      // User confirmed they're on a physical device, so proceed with permission request
      console.log('[Expo] Requesting permissions (Device check bypassed)...');

      // Check current status
      const existingStatus = await Notifications.getPermissionsAsync();
      console.log('[Expo] Current permission status:', existingStatus);

      // Check if user previously permanently denied permissions
      if ((existingStatus as any).status === 'denied') {
        console.log('[Expo] Permissions previously permanently denied - cannot show native dialog again');
        setError('Permissions permanently denied');
        return {
          granted: false,
          reason: 'permanently_denied',
          error: 'You previously denied notifications. Please enable them in Settings.',
          canShowAgain: false
        };
      }

      let finalStatus = existingStatus;

      // Request if not already granted
      if (!(existingStatus as NotificationPermissions).granted) {
        console.log('[Expo] Requesting permissions from user...');
        finalStatus = await Notifications.requestPermissionsAsync();
        console.log('[Expo] Permission request result:', finalStatus);
      }

      if (!(finalStatus as NotificationPermissions).granted) {
        setError('Notification permission denied');
        return {
          granted: false,
          reason: 'user_denied',
          canShowAgain: true
        };
      }

      // Get Expo token
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        setError('Missing EAS project ID');
        return {
          granted: false,
          reason: 'token_generation_failed',
          error: 'Missing EAS project ID in app.config.js'
        };
      }

      const { data: expoToken } = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      if (!expoToken) {
        setError('Failed to get Expo token');
        return {
          granted: false,
          reason: 'token_generation_failed',
          error: 'Failed to get Expo token'
        };
      }

      setToken(expoToken);
      return { granted: true, token: expoToken };

    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return {
        granted: false,
        reason: 'system_error',
        error: errorMessage
      };
    }
  }, []);

  /**
   * Initialize Expo Notifications
   */
  const initialize = useCallback(async (): Promise<void> => {
    try {
      await setupAndroidChannel();

      // Clean up previous listeners if any
      if (cleanupRef.current) {
        cleanupRef.current();
      }

      // Store cleanup function for later use
      cleanupRef.current = setupEventListeners();
      setIsInitialized(true);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
    }
  }, [setupAndroidChannel, setupEventListeners]);

  // Clean up event listeners when component unmounts
  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  return {
    isInitialized,
    token,
    error,
    initialize,
    requestPermissions,
    getExpoToken,
  } as UseExpoNotificationsReturn;
}
