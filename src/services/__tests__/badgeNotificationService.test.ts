import AsyncStorage from '@react-native-async-storage/async-storage';
import { BadgeNotificationService, QuizNotificationType } from '../badgeNotificationService';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  setBadgeCountAsync: jest.fn(),
}));

describe('BadgeNotificationService', () => {
  let badgeService: BadgeNotificationService;

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();

    // Create a fresh instance for each test
    badgeService = BadgeNotificationService.getInstance();

    // Reset the service state
    badgeService['currentState'] = {
      count: 0,
      lastCleared: null,
      notifications: []
    };
  });

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = BadgeNotificationService.getInstance();
      const instance2 = BadgeNotificationService.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('Adding Notifications', () => {
    it('should add a single notification and increment badge count', async () => {
      const notification = {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-123',
        quizTitle: 'Test Quiz'
      };

      await badgeService.addQuizNotification(notification);

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(1);
    });

    it('should add multiple notifications and update badge count', async () => {
      const notifications = [
        {
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-1',
          quizTitle: 'Quiz 1'
        },
        {
          type: QuizNotificationType.QUIZ_REMINDER,
          quizId: 'quiz-2',
          quizTitle: 'Quiz 2'
        }
      ];

      await badgeService.addMultipleNotifications(notifications);

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(2);
    });

    it('should generate unique IDs for notifications', async () => {
      const notification1 = {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      };
      const notification2 = {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-2'
      };

      await badgeService.addQuizNotification(notification1);
      await badgeService.addQuizNotification(notification2);

      const notifications = await badgeService.getNotifications();
      expect(notifications[0].id).not.toBe(notifications[1].id);
    });

    it('should set timestamp on new notifications', async () => {
      const beforeTime = Date.now();

      await badgeService.addQuizNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      });

      const notifications = await badgeService.getNotifications();
      expect(notifications[0].timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(notifications[0].timestamp).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('Marking as Read', () => {
    beforeEach(async () => {
      // Add some test notifications
      await badgeService.addMultipleNotifications([
        {
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-1',
          quizTitle: 'Quiz 1'
        },
        {
          type: QuizNotificationType.QUIZ_REMINDER,
          quizId: 'quiz-2',
          quizTitle: 'Quiz 2'
        }
      ]);
    });

    it('should mark a specific notification as read and decrement count', async () => {
      const notifications = await badgeService.getNotifications();
      const firstId = notifications[0].id;

      await badgeService.markAsRead(firstId);

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(1);
    });

    it('should not decrement count if notification already read', async () => {
      const notifications = await badgeService.getNotifications();
      const firstId = notifications[0].id;

      await badgeService.markAsRead(firstId);
      await badgeService.markAsRead(firstId); // Try to mark as read again

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(1);
    });

    it('should mark all notifications as read', async () => {
      await badgeService.markAllAsRead();

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);

      const notifications = await badgeService.getNotifications();
      notifications.forEach(notification => {
        expect(notification.read).toBe(true);
      });
    });
  });

  describe('Clearing Notifications', () => {
    beforeEach(async () => {
      await badgeService.addMultipleNotifications([
        {
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-1',
          quizTitle: 'Quiz 1'
        },
        {
          type: QuizNotificationType.QUIZ_REMINDER,
          quizId: 'quiz-2',
          quizTitle: 'Quiz 2'
        },
        {
          type: QuizNotificationType.QUIZ_DEADLINE,
          quizId: 'quiz-1',
          quizTitle: 'Quiz 1'
        }
      ]);
    });

    it('should clear all notifications', async () => {
      await badgeService.clearAllNotifications();

      const notifications = await badgeService.getNotifications();
      expect(notifications).toHaveLength(0);

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);
    });

    it('should clear notifications by quiz ID', async () => {
      const removedCount = await badgeService.clearByQuizId('quiz-1');

      expect(removedCount).toBe(2); // quiz-1 had 2 notifications

      const notifications = await badgeService.getNotifications();
      expect(notifications).toHaveLength(1);
      expect(notifications[0].quizId).toBe('quiz-2');
    });

    it('should clear notifications by type', async () => {
      const removedCount = await badgeService.clearByType(QuizNotificationType.QUIZ_AVAILABLE);

      expect(removedCount).toBe(1);

      const notifications = await badgeService.getNotifications();
      expect(notifications).toHaveLength(2);
      expect(notifications.every(n => n.type !== QuizNotificationType.QUIZ_AVAILABLE)).toBe(true);
    });
  });

  describe('Getting Notifications', () => {
    beforeEach(async () => {
      await badgeService.addMultipleNotifications([
        {
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-1',
          quizTitle: 'Quiz 1'
        },
        {
          type: QuizNotificationType.QUIZ_REMINDER,
          quizId: 'quiz-2',
          quizTitle: 'Quiz 2'
        }
      ]);

      // Mark first as read
      const notifications = await badgeService.getNotifications();
      await badgeService.markAsRead(notifications[0].id);
    });

    it('should get all notifications', async () => {
      const notifications = await badgeService.getNotifications();
      expect(notifications).toHaveLength(2);
    });

    it('should get unread notifications only', async () => {
      const unreadNotifications = await badgeService.getUnreadNotifications();
      expect(unreadNotifications).toHaveLength(1);
      expect(unreadNotifications[0].read).toBe(false);
    });

    it('should get notifications by type', async () => {
      const availableNotifications = await badgeService.getNotificationsByType(
        QuizNotificationType.QUIZ_AVAILABLE
      );
      expect(availableNotifications).toHaveLength(1);
      expect(availableNotifications[0].type).toBe(QuizNotificationType.QUIZ_AVAILABLE);
    });

    it('should get notifications by quiz ID', async () => {
      const quizNotifications = await badgeService.getNotificationsByQuizId('quiz-1');
      expect(quizNotifications).toHaveLength(1);
      expect(quizNotifications[0].quizId).toBe('quiz-1');
    });
  });

  describe('Badge State', () => {
    it('should return complete badge state', async () => {
      await badgeService.addQuizNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1',
        quizTitle: 'Quiz 1'
      });

      const state = await badgeService.getBadgeState();
      expect(state.count).toBe(1);
      expect(state.notifications).toHaveLength(1);
      expect(state.lastCleared).toBeNull();
    });

    it('should update lastCleared timestamp', async () => {
      await badgeService.clearAllNotifications();

      const state = await badgeService.getBadgeState();
      expect(state.lastCleared).toBeTruthy();
      expect(state.lastCleared).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('Refresh and Reset', () => {
    it('should refresh badge count', async () => {
      await badgeService.addQuizNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      });

      await badgeService.refreshBadgeCount();

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(1);
    });

    it('should reset badge service', async () => {
      await badgeService.addMultipleNotifications([
        {
          type: QuizNotificationType.QUIZ_AVAILABLE,
          quizId: 'quiz-1'
        },
        {
          type: QuizNotificationType.QUIZ_REMINDER,
          quizId: 'quiz-2'
        }
      ]);

      await badgeService.reset();

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);

      const notifications = await badgeService.getNotifications();
      expect(notifications).toHaveLength(0);
    });
  });

  describe('Storage Integration', () => {
    it('should save state to AsyncStorage', async () => {
      const mockMultiSet = AsyncStorage.multiSet as jest.Mock;
      mockMultiSet.mockResolvedValue(undefined);

      await badgeService.addQuizNotification({
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: 'quiz-1'
      });

      expect(mockMultiSet).toHaveBeenCalled();
    });

    it('should load state from AsyncStorage', async () => {
      const mockMultiGet = AsyncStorage.multiGet as jest.Mock;
      mockMultiGet.mockResolvedValue([
        ['badge_count', '5'],
        ['badge_last_cleared', Date.now().toString()],
        ['quiz_notifications', JSON.stringify([
          {
            id: 'test-notification',
            type: QuizNotificationType.QUIZ_AVAILABLE,
            quizId: 'quiz-1',
            timestamp: Date.now(),
            read: false
          }
        ])]
      ]);

      await badgeService['loadState']();

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(5);
    });
  });

  describe('Edge Cases', () => {
    it('should handle marking non-existent notification as read', async () => {
      await badgeService.markAsRead('non-existent-id');

      // Should not throw error and count should remain 0
      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);
    });

    it('should prevent negative badge count', async () => {
      // This test verifies the count doesn't go negative
      // even if operations are performed incorrectly
      await badgeService.clearAllNotifications();

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);
      expect(count).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty notification arrays', async () => {
      await badgeService.addMultipleNotifications([]);

      const count = await badgeService.getBadgeCount();
      expect(count).toBe(0);
    });
  });
});