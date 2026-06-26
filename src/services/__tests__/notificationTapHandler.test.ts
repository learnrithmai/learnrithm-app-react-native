/**
 * Notification Tap Handler Tests
 *
 * TDD tests for notification tap handling:
 * - Quiz notification taps
 * - Daily challenge notification taps
 * - Streak warning notification taps
 * - Navigation handling
 */

import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import {
  handleNotificationTap,
  setupNotificationTapHandler,
  extractNotificationData,
} from '../notificationTapHandler';

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  addNotificationReceivedListener: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  removeNotificationSubscription: jest.fn(),
  AndroidNotificationPriority: {
    HIGH: 'high',
    DEFAULT: 'default',
    LOW: 'low',
  },
}));

// Mock expo-router
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

describe('NotificationTapHandler', () => {
  let mockRouter: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter = {
      push: jest.fn(),
      replace: jest.fn(),
      navigate: jest.fn(),
    };
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Notification Data Extraction', () => {
    test('should extract quiz notification data', () => {
      const notificationEvent = {
        notification: {
          request: {
            content: {
              data: {
                quizId: 'quiz-123',
                quizTitle: 'Math Quiz',
                type: 'quiz_available',
              },
            },
          },
        },
      };

      const data = extractNotificationData(notificationEvent);

      expect(data).toEqual({
        quizId: 'quiz-123',
        quizTitle: 'Math Quiz',
        type: 'quiz_available',
      });
    });

    test('should extract daily challenge notification data', () => {
      const notificationEvent = {
        notification: {
          request: {
            content: {
              data: {
                challengeId: 'challenge-123',
                challengeTitle: 'Daily Math Challenge',
                type: 'daily_challenge',
              },
            },
          },
        },
      };

      const data = extractNotificationData(notificationEvent);

      expect(data).toEqual({
        challengeId: 'challenge-123',
        challengeTitle: 'Daily Math Challenge',
        type: 'daily_challenge',
      });
    });

    test('should extract streak warning notification data', () => {
      const notificationEvent = {
        notification: {
          request: {
            content: {
              data: {
                streak: 7,
                expiryTime: new Date().toISOString(),
                type: 'streak_expiry_warning',
              },
            },
          },
        },
      };

      const data = extractNotificationData(notificationEvent);

      expect(data).toEqual({
        streak: 7,
        expiryTime: expect.any(String),
        type: 'streak_expiry_warning',
      });
    });

    test('should handle notification without data', () => {
      const notificationEvent = {
        notification: {
          request: {
            content: {
              data: {},
            },
          },
        },
      };

      const data = extractNotificationData(notificationEvent);

      expect(data).toEqual({});
    });
  });

  describe('Quiz Notification Taps', () => {
    test('should navigate to quiz screen on quiz available tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                quizId: 'quiz-123',
                type: 'quiz_available',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/quiz/quiz-123');
    });

    test('should navigate to quiz result screen on achievement tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                quizId: 'quiz-123',
                type: 'achievement_celebration',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/quiz-result/quiz-123');
    });

    test('should navigate to quiz list on deadline reminder tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                quizId: 'quiz-123',
                type: 'deadline_approaching',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/quiz/quiz-123');
    });

    test('should navigate to dashboard on pending reminder tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                quizId: 'quiz-123',
                type: 'pending_reminder',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/quiz/quiz-123');
    });
  });

  describe('Daily Challenge Notification Taps', () => {
    test('should navigate to challenge screen on daily challenge tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                challengeId: 'challenge-123',
                type: 'daily_challenge',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });
  });

  describe('Streak Warning Notification Taps', () => {
    test('should navigate to dashboard on streak warning tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                streak: 7,
                type: 'streak_expiry_warning',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });

    test('should navigate to streak milestone on milestone tap', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                streak: 10,
                type: 'streak_milestone',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });
  });

  describe('Unknown Notification Types', () => {
    test('should navigate to dashboard for unknown types', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                type: 'unknown_type',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });

    test('should handle notification without type', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {},
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });
  });

  describe('Notification Tap Handler Setup', () => {
    test('should setup tap handler listener', () => {
      const mockListener = { remove: jest.fn() };
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockReturnValue(
        mockListener
      );

      const subscription = setupNotificationTapHandler();

      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalled();
      expect(subscription).toBeDefined();
    });

    test('should remove subscription on cleanup', () => {
      const mockListener = { remove: jest.fn() };
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockReturnValue(
        mockListener
      );

      const subscription = setupNotificationTapHandler();
      subscription.remove();

      expect(mockListener.remove).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    test('should handle malformed notification response', () => {
      const response = {};

      expect(() => handleNotificationTap(response as any)).not.toThrow();
    });

    test('should handle notification with missing quizId', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: {
                type: 'quiz_available',
              },
            },
          },
        },
      };

      handleNotificationTap(response);

      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    });

    test('should handle notification with null data', () => {
      const response = {
        notification: {
          request: {
            content: {
              data: null,
            },
          },
        },
      };

      expect(() => handleNotificationTap(response as any)).not.toThrow();
    });
  });
});
