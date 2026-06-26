/**
 * useQuizNotifications Hook
 *
 * Provides easy integration of quiz notifications throughout the app.
 * Handles automatic notification scheduling for quiz lifecycle events.
 */

import { useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  getQuizNotificationService,
  scheduleQuizNotifications,
  scheduleAchievementNotification,
  cancelQuizNotifications,
  getQuizNotifications,
  getNotificationStats,
  type NotificationSchedulingOptions,
  type ScheduledNotification,
} from '@/services/quizNotificationService';
import { QuizNotificationType } from '@/types/quizNotifications';

/**
 * Quiz notification hook result
 */
export interface UseQuizNotificationsResult {
  /**
   * Schedule notifications for a new quiz
   */
  scheduleQuiz: (options: NotificationSchedulingOptions) => Promise<void>;

  /**
   * Schedule achievement celebration notification
   */
  celebrateAchievement: (options: NotificationSchedulingOptions) => Promise<void>;

  /**
   * Cancel all notifications for a quiz
   */
  cancelQuiz: (quizId: string) => Promise<void>;

  /**
   * Get all notifications for a specific quiz
   */
  getQuizNotificationList: (quizId: string) => ScheduledNotification[];

  /**
   * Get notification statistics
   */
  getStats: () => ReturnType<typeof getNotificationStats>;

  /**
   * Whether the notification service is initialized
   */
  isInitialized: boolean;

  /**
   * Whether notifications are enabled for the user
   */
  isEnabled: boolean;
}

/**
 * Hook state
 */
interface HookState {
  isInitialized: boolean;
  isEnabled: boolean;
  currentQuizId: string | null;
}

/**
 * useQuizNotifications hook
 */
export function useQuizNotifications(): UseQuizNotificationsResult {
  const { user, isAuthenticated } = useAuth();
  const service = getQuizNotificationService();
  const stateRef = useRef<HookState>({
    isInitialized: false,
    isEnabled: false,
    currentQuizId: null,
  });

  /**
   * Initialize notification service
   */
  useEffect(() => {
    let mounted = true;

    const initializeService = async () => {
      try {
        if (!isAuthenticated || !user?.id) {
          console.log('[useQuizNotifications] Skipping initialization - not authenticated');
          return;
        }

        console.log('[useQuizNotifications] Initializing notification service...');

        // Initialize the service
        await service.initialize();

        if (mounted) {
          stateRef.current.isInitialized = true;

          // Check user preferences
          const preferences = await service.getUserPreferences();
          stateRef.current.isEnabled = preferences.enabled;

          console.log('[useQuizNotifications] Service initialized', {
            isInitialized: true,
            isEnabled: preferences.enabled,
          });
        }
      } catch (error) {
        console.error('[useQuizNotifications] Initialization failed:', error);
      }
    };

    initializeService();

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.id, service]);

  /**
   * Schedule notifications for a quiz
   */
  const scheduleQuiz = useCallback(
    async (options: NotificationSchedulingOptions) => {
      if (!stateRef.current.isInitialized) {
        console.warn('[useQuizNotifications] Service not initialized');
        return;
      }

      if (!stateRef.current.isEnabled) {
        console.log('[useQuizNotifications] Notifications disabled by user preference');
        return;
      }

      console.log('[useQuizNotifications] Scheduling notifications for quiz:', options.quizId);

      try {
        const result = await service.scheduleQuizNotifications(options);

        console.log('[useQuizNotifications] Scheduling complete:', {
          total: result.total,
          successful: result.successful,
          failed: result.failed,
        });

        // Store current quiz ID
        stateRef.current.currentQuizId = options.quizId;
      } catch (error) {
        console.error('[useQuizNotifications] Failed to schedule notifications:', error);
      }
    },
    [service]
  );

  /**
   * Schedule achievement celebration notification
   */
  const celebrateAchievement = useCallback(
    async (options: NotificationSchedulingOptions) => {
      if (!stateRef.current.isInitialized) {
        console.warn('[useQuizNotifications] Service not initialized');
        return;
      }

      if (!stateRef.current.isEnabled) {
        console.log('[useQuizNotifications] Notifications disabled by user preference');
        return;
      }

      console.log('[useQuizNotifications] Celebrating achievement for quiz:', options.quizId);

      try {
        const result = await service.scheduleAchievementNotification(options);

        if (result.success) {
          console.log('[useQuizNotifications] Achievement notification scheduled');
        } else {
          console.warn('[useQuizNotifications] Failed to schedule achievement notification:', result.error);
        }
      } catch (error) {
        console.error('[useQuizNotifications] Failed to celebrate achievement:', error);
      }
    },
    [service]
  );

  /**
   * Cancel all notifications for a quiz
   */
  const cancelQuiz = useCallback(
    async (quizId: string) => {
      if (!stateRef.current.isInitialized) {
        console.warn('[useQuizNotifications] Service not initialized');
        return;
      }

      console.log('[useQuizNotifications] Cancelling notifications for quiz:', quizId);

      try {
        const cancelledCount = await service.cancelQuizNotifications(quizId);
        console.log('[useQuizNotifications] Cancelled', cancelledCount, 'notifications');

        // Clear current quiz ID if it matches
        if (stateRef.current.currentQuizId === quizId) {
          stateRef.current.currentQuizId = null;
        }
      } catch (error) {
        console.error('[useQuizNotifications] Failed to cancel notifications:', error);
      }
    },
    [service]
  );

  /**
   * Get all notifications for a specific quiz
   */
  const getQuizNotificationList = useCallback(
    (quizId: string): ScheduledNotification[] => {
      if (!stateRef.current.isInitialized) {
        console.warn('[useQuizNotifications] Service not initialized');
        return [];
      }

      return service.getQuizNotifications(quizId);
    },
    [service]
  );

  /**
   * Get notification statistics
   */
  const getStats = useCallback(() => {
    if (!stateRef.current.isInitialized) {
      console.warn('[useQuizNotifications] Service not initialized');
      return {
        total: 0,
        byType: {} as Record<QuizNotificationType, number>,
        byQuiz: {} as Record<string, number>,
      };
    }

    return service.getNotificationStats();
  }, [service]);

  return {
    scheduleQuiz,
    celebrateAchievement,
    cancelQuiz,
    getQuizNotificationList,
    getStats,
    isInitialized: stateRef.current.isInitialized,
    isEnabled: stateRef.current.isEnabled,
  };
}

/**
 * Hook for automatic quiz notification scheduling
 * Use this in quiz creation/initialization screens
 */
export function useAutoQuizNotifications(quizOptions: NotificationSchedulingOptions | null) {
  const { scheduleQuiz, isInitialized, isEnabled } = useQuizNotifications();

  useEffect(() => {
    if (!quizOptions || !isInitialized || !isEnabled) {
      return;
    }

    console.log('[useAutoQuizNotifications] Auto-scheduling notifications for quiz:', quizOptions.quizId);

    scheduleQuiz(quizOptions);
  }, [quizOptions, isInitialized, isEnabled, scheduleQuiz]);
}

/**
 * Hook for automatic achievement celebration
 * Use this in quiz result screens
 */
export function useAutoAchievementCelebration(
  quizResult: NotificationSchedulingOptions | null,
  delay: number = 1000
) {
  const { celebrateAchievement, isInitialized, isEnabled } = useQuizNotifications();

  useEffect(() => {
    if (!quizResult || !isInitialized || !isEnabled) {
      return;
    }

    const timer = setTimeout(() => {
      console.log('[useAutoAchievementCelebration] Auto-celebrating achievement for quiz:', quizResult.quizId);
      celebrateAchievement(quizResult);
    }, delay);

    return () => clearTimeout(timer);
  }, [quizResult, isInitialized, isEnabled, celebrateAchievement, delay]);
}

/**
 * Hook for automatic notification cleanup
 * Use this when a quiz is completed/cancelled
 */
export function useAutoCleanupNotifications(quizId: string | null, shouldCleanup: boolean = false) {
  const { cancelQuiz, isInitialized } = useQuizNotifications();

  useEffect(() => {
    if (!quizId || !shouldCleanup || !isInitialized) {
      return;
    }

    console.log('[useAutoCleanupNotifications] Auto-cleaning up notifications for quiz:', quizId);
    cancelQuiz(quizId);
  }, [quizId, shouldCleanup, isInitialized, cancelQuiz]);
}
