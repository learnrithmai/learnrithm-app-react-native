import { useState, useEffect, useCallback } from 'react';
import {
  badgeService,
  QuizNotificationType,
  QuizNotification,
  BadgeState
} from '@/services/badgeNotificationService';
import { AppState, AppStateStatus } from 'react-native';

/**
 * Hook for badge notification system
 */
export interface UseBadgeNotificationsReturn {
  badgeCount: number;
  notifications: QuizNotification[];
  unreadNotifications: QuizNotification[];
  isLoading: boolean;
  addNotification: (notification: Omit<QuizNotification, 'id' | 'timestamp' | 'read'>) => Promise<void>;
  addMultipleNotifications: (notifications: Array<Omit<QuizNotification, 'id' | 'timestamp' | 'read'>>) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearAll: () => Promise<void>;
  clearByQuizId: (quizId: string) => Promise<number>;
  clearByType: (type: QuizNotificationType) => Promise<number>;
  refresh: () => Promise<void>;
  getNotificationsByType: (type: QuizNotificationType) => Promise<QuizNotification[]>;
  getNotificationsByQuizId: (quizId: string) => Promise<QuizNotification[]>;
}

export function useBadgeNotifications(): UseBadgeNotificationsReturn {
  const [badgeCount, setBadgeCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<QuizNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState<QuizNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  /**
   * Load initial data
   */
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [count, allNotifs, unreadNotifs] = await Promise.all([
        badgeService.getBadgeCount(),
        badgeService.getNotifications(),
        badgeService.getUnreadNotifications()
      ]);

      setBadgeCount(count);
      setNotifications(allNotifs);
      setUnreadNotifications(unreadNotifs);
    } catch (error) {
      console.error('[useBadgeNotifications] Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Add a single notification
   */
  const addNotification = useCallback(async (
    notification: Omit<QuizNotification, 'id' | 'timestamp' | 'read'>
  ) => {
    await badgeService.addQuizNotification(notification);
    await loadData();
  }, [loadData]);

  /**
   * Add multiple notifications
   */
  const addMultipleNotifications = useCallback(async (
    notifications: Array<Omit<QuizNotification, 'id' | 'timestamp' | 'read'>>
  ) => {
    await badgeService.addMultipleNotifications(notifications);
    await loadData();
  }, [loadData]);

  /**
   * Mark a notification as read
   */
  const markAsRead = useCallback(async (notificationId: string) => {
    await badgeService.markAsRead(notificationId);
    await loadData();
  }, [loadData]);

  /**
   * Mark all notifications as read
   */
  const markAllAsRead = useCallback(async () => {
    await badgeService.markAllAsRead();
    await loadData();
  }, [loadData]);

  /**
   * Clear all notifications
   */
  const clearAll = useCallback(async () => {
    await badgeService.clearAllNotifications();
    await loadData();
  }, [loadData]);

  /**
   * Clear notifications by quiz ID
   */
  const clearByQuizId = useCallback(async (quizId: string) => {
    const result = await badgeService.clearByQuizId(quizId);
    await loadData();
    return result;
  }, [loadData]);

  /**
   * Clear notifications by type
   */
  const clearByType = useCallback(async (type: QuizNotificationType) => {
    const result = await badgeService.clearByType(type);
    await loadData();
    return result;
  }, [loadData]);

  /**
   * Refresh badge data
   */
  const refresh = useCallback(async () => {
    await badgeService.refreshBadgeCount();
    await loadData();
  }, [loadData]);

  /**
   * Get notifications by type
   */
  const getNotificationsByType = useCallback(async (type: QuizNotificationType) => {
    return await badgeService.getNotificationsByType(type);
  }, []);

  /**
   * Get notifications by quiz ID
   */
  const getNotificationsByQuizId = useCallback(async (quizId: string) => {
    return await badgeService.getNotificationsByQuizId(quizId);
  }, []);

  /**
   * Handle app state changes (refresh when app comes to foreground)
   */
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        refresh();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [refresh]);

  /**
   * Load initial data
   */
  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    badgeCount,
    notifications,
    unreadNotifications,
    isLoading,
    addNotification,
    addMultipleNotifications,
    markAsRead,
    markAllAsRead,
    clearAll,
    clearByQuizId,
    clearByType,
    refresh,
    getNotificationsByType,
    getNotificationsByQuizId
  };
}