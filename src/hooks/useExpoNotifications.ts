import { useState, useEffect, useCallback, useRef } from 'react';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { router } from 'expo-router';

// Dynamic imports to handle Expo Go gracefully
let Notifications: any = null;
let Device: any = null;

try {
  Notifications = require('expo-notifications');
} catch (error) {
  console.log('[Expo] expo-notifications not available (running in Expo Go or web)');
}

try {
  Device = require('expo-device');
} catch (error) {
  console.log('[Expo] expo-device not available (running in Expo Go or web)');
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
  reason?: 'simulator_not_supported' | 'user_denied' | 'token_generation_failed' | 'system_error';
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
//
// These string values must match the `data.type` payload that notification
// senders actually carry:
//   - QUIZ ('quiz')            → backend OneSignal `notifyQuizGenerated`
//                                 (backend/src/services/oneSignalService.ts)
//   - QUIZ_AVAILABLE           → local `quizNotificationSchedule.ts`
//                                 (scheduleQuizReadyNotification)
//   - QUIZ_COMPLETION          → local `quizNotificationSchedule.ts`
//                                 (scheduleQuizCompletionNotification)
// Keep both QUIZ and QUIZ_AVAILABLE so backend pushes and locally scheduled
// "new quiz" notifications both deep-link to the quiz screen.
export enum NotificationType {
  COURSE = 'course',
  QUIZ = 'quiz',
  QUIZ_AVAILABLE = 'quiz_available',
  QUIZ_COMPLETION = 'quiz_completion',
  STREAK_REMINDER = 'streak_reminder',
  STREAK_MILESTONE = 'streak_milestone',
  // Backend streak pushes carry one of these two `data.type` values:
  //   streak_extended  → fired after a quiz bump that extended the streak
  //   streak_reminder  → ambient "keep your streak" nudge
  STREAK_EXTENDED = 'streak_extended',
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

  // Push capability is stripped from the native build when the app is built
  // without the aps-environment entitlement (e.g. free Apple Developer account).
  // In that mode any native push call throws, so we short-circuit everything.
  const pushEnabled = Constants.expoConfig?.extra?.pushNotificationsEnabled !== false;

  /**
   * Set up Android notification channels
   */
  const setupAndroidChannel = useCallback(async () => {
    if (!Notifications) return; // Skip if expo-notifications not available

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
    if (!Notifications) return () => { }; // Return empty cleanup if not available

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

          case NotificationType.QUIZ_AVAILABLE:
            // Locally scheduled "new quiz ready" notifications carry
            // type='quiz_available'; backend OneSignal pushes carry 'quiz'.
            // Both should land on the quiz screen.
          case NotificationType.QUIZ:
            if (data?.quizId) {
              router.push(`/quiz/${data.quizId}`);
            }
            break;

          case NotificationType.QUIZ_COMPLETION: {
            // Quiz-completion / results notifications. The local scheduler
            // (quizNotificationSchedule.ts) only carries quizId — it does not
            // know the backend resultId. Prefer resultId when present; fall
            // back to quizId. The /quiz-result/[resultId] screen reconciles a
            // non-matching id by landing on the user's most recent result.
            const resultTarget = data?.resultId || data?.quizId;
            if (resultTarget) {
              router.push(`/quiz-result/${resultTarget}`);
            }
            break;
          }

          case NotificationType.STREAK_EXTENDED:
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
    if (!Notifications || !pushEnabled) {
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
  }, [pushEnabled]);

  /**
   * Request notification permissions
   */
  const requestPermissions = useCallback(async (): Promise<PermissionResult> => {
    if (!Notifications || !pushEnabled) {
      console.log('[Expo] expo-notifications not available');
      return {
        granted: false,
        reason: 'system_error',
        error: 'expo-notifications not available in this environment'
      };
    }

    try {
      if (!Device || !Device.isDevice) {
        console.warn('[Expo] Push notifications only work on physical devices');
        return {
          granted: false,
          reason: 'simulator_not_supported',
          error: 'Push notifications only work on physical devices'
        };
      }

      // Check current status
      const existingStatus = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      // Request if not already granted
      if (!(existingStatus as NotificationPermissions).granted) {
        finalStatus = await Notifications.requestPermissionsAsync();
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
  }, [pushEnabled]);

  /**
   * Initialize Expo Notifications
   */
  const initialize = useCallback(async (): Promise<void> => {
    // No-op when push capability is stripped from the native build
    if (!pushEnabled) {
      console.log('[Expo] Push notifications disabled in build config; skipping init');
      setIsInitialized(true);
      return;
    }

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
  }, [setupAndroidChannel, setupEventListeners, pushEnabled]);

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
