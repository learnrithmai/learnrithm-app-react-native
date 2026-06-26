import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Dynamic import for expo-notifications to avoid module loading issues
let Notifications: any = null;

try {
  const expoNotifications = require('expo-notifications');
  if (expoNotifications && typeof expoNotifications.getBadgeCountAsync === 'function') {
    Notifications = expoNotifications;
  }
} catch (error) {
  console.log('[BadgeService] expo-notifications not available:', error?.message || error);
}

/**
 * Storage keys for badge system
 */
const STORAGE_KEYS = {
  BADGE_COUNT: 'badge_count',
  QUIZ_NOTIFICATIONS: 'quiz_notifications',
  LAST_CLEARED: 'badge_last_cleared',
  NOTIFICATION_HISTORY: 'notification_history'
} as const;

/**
 * Quiz notification types for badge counting
 */
export enum QuizNotificationType {
  QUIZ_AVAILABLE = 'quiz_available',
  QUIZ_REMINDER = 'quiz_reminder',
  QUIZ_DEADLINE = 'quiz_deadline',
  QUIZ_RESULT = 'quiz_result',
  STREAK_MILESTONE = 'streak_milestone',
  ACHIEVEMENT = 'achievement'
}

/**
 * Quiz notification data structure
 */
export interface QuizNotification {
  id: string;
  type: QuizNotificationType;
  quizId?: string;
  quizTitle?: string;
  timestamp: number;
  read: boolean;
  data?: Record<string, any>;
}

/**
 * Badge state interface
 */
export interface BadgeState {
  count: number;
  lastCleared: number | null;
  notifications: QuizNotification[];
}

/**
 * Badge service for managing app icon badges
 */
class BadgeNotificationService {
  private static instance: BadgeNotificationService;
  private currentState: BadgeState = {
    count: 0,
    lastCleared: null,
    notifications: []
  };

  private constructor() {
    this.initialize();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): BadgeNotificationService {
    if (!BadgeNotificationService.instance) {
      BadgeNotificationService.instance = new BadgeNotificationService();
    }
    return BadgeNotificationService.instance;
  }

  /**
   * Initialize badge service
   */
  private async initialize(): Promise<void> {
    try {
      await this.loadState();
      await this.syncBadgeCount();
    } catch (error) {
      console.error('[BadgeService] Initialization failed:', error);
    }
  }

  /**
   * Load badge state from storage
   */
  private async loadState(): Promise<void> {
    try {
      const [countStr, lastClearedStr, notificationsStr] = await AsyncStorage.multiGet([
        STORAGE_KEYS.BADGE_COUNT,
        STORAGE_KEYS.LAST_CLEARED,
        STORAGE_KEYS.QUIZ_NOTIFICATIONS
      ]);

      this.currentState.count = parseInt(countStr[1] || '0', 10);
      this.currentState.lastCleared = lastClearedStr[1] ? parseInt(lastClearedStr[1], 10) : null;
      this.currentState.notifications = notificationsStr[1] ? JSON.parse(notificationsStr[1]) : [];

      console.log('[BadgeService] State loaded:', this.currentState);
    } catch (error) {
      console.error('[BadgeService] Failed to load state:', error);
    }
  }

  /**
   * Save badge state to storage
   */
  private async saveState(): Promise<void> {
    try {
      await AsyncStorage.multiSet([
        [STORAGE_KEYS.BADGE_COUNT, this.currentState.count.toString()],
        [STORAGE_KEYS.LAST_CLEARED, this.currentState.lastCleared?.toString() || ''],
        [STORAGE_KEYS.QUIZ_NOTIFICATIONS, JSON.stringify(this.currentState.notifications)]
      ]);
    } catch (error) {
      console.error('[BadgeService] Failed to save state:', error);
    }
  }

  /**
   * Sync badge count with system
   */
  private async syncBadgeCount(): Promise<void> {
    if (!Notifications) {
      console.log('[BadgeService] expo-notifications not available');
      return;
    }

    try {
      if (Platform.OS === 'ios') {
        await Notifications.setBadgeCountAsync(this.currentState.count);
        console.log('[BadgeService] Badge count updated:', this.currentState.count);
      }
    } catch (error) {
      console.error('[BadgeService] Failed to sync badge count:', error);
    }
  }

  /**
   * Add a quiz notification and increment badge
   */
  public async addQuizNotification(notification: Omit<QuizNotification, 'id' | 'timestamp' | 'read'>): Promise<void> {
    try {
      const newNotification: QuizNotification = {
        ...notification,
        id: `quiz_notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        read: false
      };

      this.currentState.notifications.push(newNotification);
      this.currentState.count++;

      await this.saveState();
      await this.syncBadgeCount();

      console.log('[BadgeService] Quiz notification added:', newNotification);
    } catch (error) {
      console.error('[BadgeService] Failed to add notification:', error);
    }
  }

  /**
   * Add multiple quiz notifications at once
   */
  public async addMultipleNotifications(notifications: Array<Omit<QuizNotification, 'id' | 'timestamp' | 'read'>>): Promise<void> {
    try {
      const newNotifications: QuizNotification[] = notifications.map(notification => ({
        ...notification,
        id: `quiz_notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        read: false
      }));

      this.currentState.notifications.push(...newNotifications);
      this.currentState.count += newNotifications.length;

      await this.saveState();
      await this.syncBadgeCount();

      console.log('[BadgeService] Multiple notifications added:', newNotifications.length);
    } catch (error) {
      console.error('[BadgeService] Failed to add multiple notifications:', error);
    }
  }

  /**
   * Mark a specific notification as read
   */
  public async markAsRead(notificationId: string): Promise<void> {
    try {
      const notification = this.currentState.notifications.find(n => n.id === notificationId);

      if (notification && !notification.read) {
        notification.read = true;
        this.currentState.count = Math.max(0, this.currentState.count - 1);

        await this.saveState();
        await this.syncBadgeCount();

        console.log('[BadgeService] Notification marked as read:', notificationId);
      }
    } catch (error) {
      console.error('[BadgeService] Failed to mark as read:', error);
    }
  }

  /**
   * Mark all notifications as read
   */
  public async markAllAsRead(): Promise<void> {
    try {
      this.currentState.notifications.forEach(n => n.read = true);
      this.currentState.count = 0;

      await this.saveState();
      await this.syncBadgeCount();

      console.log('[BadgeService] All notifications marked as read');
    } catch (error) {
      console.error('[BadgeService] Failed to mark all as read:', error);
    }
  }

  /**
   * Clear all notifications (used when user explicitly clears them)
   */
  public async clearAllNotifications(): Promise<void> {
    try {
      this.currentState.notifications = [];
      this.currentState.count = 0;
      this.currentState.lastCleared = Date.now();

      await this.saveState();
      await this.syncBadgeCount();

      console.log('[BadgeService] All notifications cleared');
    } catch (error) {
      console.error('[BadgeService] Failed to clear notifications:', error);
    }
  }

  /**
   * Clear notifications by quiz ID
   */
  public async clearByQuizId(quizId: string): Promise<number> {
    try {
      const beforeCount = this.currentState.notifications.length;
      this.currentState.notifications = this.currentState.notifications.filter(n => n.quizId !== quizId);
      const removedCount = beforeCount - this.currentState.notifications.length;

      if (removedCount > 0) {
        this.currentState.count = Math.max(0, this.currentState.count - removedCount);
        await this.saveState();
        await this.syncBadgeCount();
      }

      console.log('[BadgeService] Cleared', removedCount, 'notifications for quiz:', quizId);
      return removedCount;
    } catch (error) {
      console.error('[BadgeService] Failed to clear by quiz ID:', error);
      return 0;
    }
  }

  /**
   * Clear notifications by type
   */
  public async clearByType(type: QuizNotificationType): Promise<number> {
    try {
      const beforeCount = this.currentState.notifications.length;
      this.currentState.notifications = this.currentState.notifications.filter(n => n.type !== type);
      const removedCount = beforeCount - this.currentState.notifications.length;

      if (removedCount > 0) {
        this.currentState.count = Math.max(0, this.currentState.count - removedCount);
        await this.saveState();
        await this.syncBadgeCount();
      }

      console.log('[BadgeService] Cleared', removedCount, 'notifications of type:', type);
      return removedCount;
    } catch (error) {
      console.error('[BadgeService] Failed to clear by type:', error);
      return 0;
    }
  }

  /**
   * Get current badge count
   */
  public async getBadgeCount(): Promise<number> {
    return this.currentState.count;
  }

  /**
   * Get all notifications
   */
  public async getNotifications(): Promise<QuizNotification[]> {
    return [...this.currentState.notifications];
  }

  /**
   * Get unread notifications
   */
  public async getUnreadNotifications(): Promise<QuizNotification[]> {
    return this.currentState.notifications.filter(n => !n.read);
  }

  /**
   * Get notifications by type
   */
  public async getNotificationsByType(type: QuizNotificationType): Promise<QuizNotification[]> {
    return this.currentState.notifications.filter(n => n.type === type);
  }

  /**
   * Get notifications by quiz ID
   */
  public async getNotificationsByQuizId(quizId: string): Promise<QuizNotification[]> {
    return this.currentState.notifications.filter(n => n.quizId === quizId);
  }

  /**
   * Get badge state
   */
  public async getBadgeState(): Promise<BadgeState> {
    return { ...this.currentState };
  }

  /**
   * Force refresh badge count (call when app resumes)
   */
  public async refreshBadgeCount(): Promise<void> {
    try {
      await this.loadState();
      await this.syncBadgeCount();
      console.log('[BadgeService] Badge count refreshed');
    } catch (error) {
      console.error('[BadgeService] Failed to refresh badge count:', error);
    }
  }

  /**
   * Reset badge service (useful for testing or logout)
   */
  public async reset(): Promise<void> {
    try {
      this.currentState = {
        count: 0,
        lastCleared: null,
        notifications: []
      };

      await AsyncStorage.multiRemove([
        STORAGE_KEYS.BADGE_COUNT,
        STORAGE_KEYS.QUIZ_NOTIFICATIONS,
        STORAGE_KEYS.LAST_CLEARED,
        STORAGE_KEYS.NOTIFICATION_HISTORY
      ]);

      await this.syncBadgeCount();

      console.log('[BadgeService] Badge service reset');
    } catch (error) {
      console.error('[BadgeService] Failed to reset:', error);
    }
  }
}

// Export singleton instance
export const badgeService = BadgeNotificationService.getInstance();

// Export class for testing
export default BadgeNotificationService;