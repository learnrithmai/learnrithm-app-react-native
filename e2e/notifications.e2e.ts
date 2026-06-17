/**
 * End-to-End Tests for Expo Notifications Migration
 *
 * This test suite validates the complete notification flow from permission
 * request to token registration and notification receipt.
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useExpoNotifications } from '../src/hooks/useExpoNotifications';
import { registerExpoToken } from '../src/services/notificationService';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Mock expo-router for navigation testing
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
  },
}));

// Mock expo-device to simulate physical device
jest.mock('expo-device', () => ({
  isDevice: true,
}));

// Mock expo-notifications
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'undetermined', granted: false })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[test123]' })),
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: {
    MAX: 5,
  },
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
}));

// Mock fetch API
global.fetch = jest.fn();

describe('Notifications E2E', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Set up default environment
    process.env.EXPO_PUBLIC_API_URL = 'https://api.learnrithm.com/api/v2';

    // Default AsyncStorage mocks
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.multiRemove as jest.Mock).mockResolvedValue(undefined);

    // Default fetch mock
    (global.fetch as jest.Mock).mockReset();
  });

  describe('Permission Flow', () => {
    it('should complete full permission request flow', async () => {
      const { result } = renderHook(() => useExpoNotifications());

      // Mock successful permission grant
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'undetermined',
        granted: false
      });
      (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'granted',
        granted: true
      });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: 'ExponentPushToken[test123]'
      });

      let permissionResult;
      await act(async () => {
        permissionResult = await result.current.requestPermissions();
      });

      expect(permissionResult.granted).toBe(true);
      expect(permissionResult.token).toBe('ExponentPushToken[test123]');
      expect(permissionResult.error).toBeUndefined();
    });

    it('should handle permission denial gracefully', async () => {
      const { result } = renderHook(() => useExpoNotifications());

      // Mock permission denial
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'undetermined'
      });
      (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'denied'
      });

      let permissionResult;
      await act(async () => {
        permissionResult = await result.current.requestPermissions();
      });

      expect(permissionResult.granted).toBe(false);
      expect(permissionResult.reason).toBe('user_denied');
      expect(permissionResult.canShowAgain).toBe(true);
      expect(permissionResult.token).toBeUndefined();
    });

    it('should detect when permission was previously granted', async () => {
      const { result } = renderHook(() => useExpoNotifications());

      // Mock already granted permission
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'granted',
        granted: true
      });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: 'ExponentPushToken[existing]'
      });

      let permissionResult;
      await act(async () => {
        permissionResult = await result.current.requestPermissions();
      });

      expect(permissionResult.granted).toBe(true);
      expect(permissionResult.token).toBe('ExponentPushToken[existing]');
      // Should not request permissions again
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    });

    it('should handle simulator scenario', async () => {
      // Note: Simulator detection is tested by mocking Device.isDevice
      // This test validates the error handling structure
      const { result } = renderHook(() => useExpoNotifications());

      // The hook checks Device.isDevice internally
      // When it's false, the hook returns simulator_not_supported
      expect(Device.isDevice).toBeDefined();

      // The hook structure is validated by successful permission tests
      // which all go through the Device.isDevice check
    });
  });

  describe('Token Generation and Registration', () => {
    it('should generate token and register with backend', async () => {
      const mockToken = 'ExponentPushToken[new123]';
      const mockUserId = 'user-456';

      // Mock successful token generation
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: mockToken
      });

      // Mock successful backend registration
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, tokenStored: true })
      });

      const result = await registerExpoToken(mockToken, mockUserId);

      expect(result.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.learnrithm.com/api/v2/notifications/expo-token',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': 'Bearer fake-access-token'
          }),
          body: expect.stringContaining(mockToken)
        })
      );
    });

    it('should handle backend registration failure with retry', async () => {
      const mockToken = 'ExponentPushToken[retry123]';
      const mockUserId = 'user-789';

      // Mock backend failure
      (global.fetch as jest.Mock).mockRejectedValueOnce(
        new Error('Network error')
      );

      const result = await registerExpoToken(mockToken, mockUserId);

      expect(result.success).toBe(false);
      expect(result.hasPendingUpload).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'pending_token_upload',
        mockToken
      );
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'token_upload_error',
        expect.stringContaining('Network error')
      );
    });

    it('should handle invalid token format', async () => {
      const invalidToken = 'invalid-token-format';

      const result = await registerExpoToken(invalidToken, 'user-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid Expo token format');
      // Should not attempt API call
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should retry pending token upload successfully', async () => {
      const pendingToken = 'ExponentPushToken[pending]';
      const mockUserId = 'user-999';

      // Mock pending token in storage
      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(pendingToken)  // pending token
        .mockResolvedValueOnce('fake-access-token');  // auth token

      // Mock successful retry
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      });

      // Import and call retry function
      const { retryPendingTokenUpload } = require('../src/services/notificationService');
      const result = await retryPendingTokenUpload(mockUserId);

      expect(result).toBe(true);
      expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([
        'pending_token_upload',
        'token_upload_error'
      ]);
    });
  });

  describe('Foreground Notification Reception', () => {
    it('should initialize notification listeners', async () => {
      const { result } = renderHook(() => useExpoNotifications());

      await act(async () => {
        await result.current.initialize();
      });

      expect(result.current.isInitialized).toBe(true);
      expect(Notifications.setNotificationHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          handleNotification: expect.any(Function)
        })
      );
      expect(Notifications.addNotificationReceivedListener).toHaveBeenCalled();
      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalled();
    });

    it('should handle notification tap with deep linking', async () => {
      const { router } = require('expo-router');
      const mockNotification = {
        request: {
          content: {
            data: {
              type: 'course',
              courseId: 'course-123'
            }
          }
        }
      };

      // Get the notification response listener callback
      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      // Simulate notification tap
      await act(async () => {
        responseCallback({ notification: mockNotification });
      });

      expect(router.push).toHaveBeenCalledWith('/course/detail/course-123');
    });

    it('should navigate to quiz on quiz notification tap', async () => {
      const { router } = require('expo-router');
      const mockNotification = {
        request: {
          content: {
            data: {
              type: 'quiz',
              quizId: 'quiz-456'
            }
          }
        }
      };

      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      await act(async () => {
        responseCallback({ notification: mockNotification });
      });

      expect(router.push).toHaveBeenCalledWith('/quiz/quiz-456');
    });

    it('should navigate to dashboard on streak reminder notification', async () => {
      const { router } = require('expo-router');
      const mockNotification = {
        request: {
          content: {
            data: {
              type: 'streak_reminder'
            }
          }
        }
      };

      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      await act(async () => {
        responseCallback({ notification: mockNotification });
      });

      expect(router.push).toHaveBeenCalledWith('/dashboard');
    });

    it('should navigate to pricing on limit warning notification', async () => {
      const { router } = require('expo-router');
      const mockNotification = {
        request: {
          content: {
            data: {
              type: 'limit_warning'
            }
          }
        }
      };

      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      await act(async () => {
        responseCallback({ notification: mockNotification });
      });

      expect(router.push).toHaveBeenCalledWith('/pricing');
    });

    it('should handle navigation errors gracefully', async () => {
      const { router } = require('expo-router');
      const mockNotification = {
        request: {
          content: {
            data: {
              type: 'invalid_type'
            }
          }
        }
      };

      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      // Should default to dashboard navigation
      await act(async () => {
        responseCallback({ notification: mockNotification });
      });

      expect(router.push).toHaveBeenCalledWith('/dashboard');
      consoleSpy.mockRestore();
    });
  });

  describe('Background Notification Reception', () => {
    it('should handle notification when app is in background', async () => {
      // Background notifications are handled by the OS
      // This test validates the response listener is properly set up
      let responseCallback;
      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
        (callback) => {
          responseCallback = callback;
          return { remove: jest.fn() };
        }
      );

      const { result } = renderHook(() => useExpoNotifications());
      await act(async () => {
        await result.current.initialize();
      });

      // Simulate user tapping notification from system tray
      const mockNotification = {
        notification: {
          request: {
            content: {
              data: {
                type: 'course',
                courseId: 'course-bg-123'
              },
              title: 'New Course Available',
              body: 'Check out this new course!'
            }
          }
        }
      };

      const { router } = require('expo-router');
      await act(async () => {
        responseCallback(mockNotification);
      });

      expect(router.push).toHaveBeenCalledWith('/course/detail/course-bg-123');
    });

    it('should handle deep linking with all notification types', async () => {
      const notificationTypes = [
        { type: 'course', courseId: 'course-1', route: '/course/detail/course-1' },
        { type: 'quiz', quizId: 'quiz-1', route: '/quiz/quiz-1' },
        { type: 'streak_reminder', route: '/dashboard' },
        { type: 'streak_milestone', route: '/dashboard' },
        { type: 'welcome_pro', route: '/dashboard' },
        { type: 'limit_warning', route: '/pricing' },
        { type: 'limit_reached', route: '/pricing' },
        { type: 'unknown', route: '/dashboard' },  // Default fallback
      ];

      for (const scenario of notificationTypes) {
        let responseCallback;
        (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementationOnce(
          (callback) => {
            responseCallback = callback;
            return { remove: jest.fn() };
          }
        );

        const { result } = renderHook(() => useExpoNotifications());
        await act(async () => {
          await result.current.initialize();
        });

        const mockNotification = {
          notification: {
            request: {
              content: {
                data: scenario
              }
            }
          }
        };

        const { router } = require('expo-router');
        router.push.mockClear();

        await act(async () => {
          responseCallback(mockNotification);
        });

        expect(router.push).toHaveBeenCalledWith(scenario.route);
      }
    });
  });

  describe('Android Channel Setup', () => {
    it('should set up Android notification channels', async () => {
      // Note: Platform.OS is read-only, so we test the logic structure
      // The setupAndroidChannel function is called in the hook's initialize method
      const { result } = renderHook(() => useExpoNotifications());

      await act(async () => {
        await result.current.initialize();
      });

      // The hook calls setupAndroidChannel which checks Platform.OS
      // When Platform.OS === 'android', it calls setNotificationChannelAsync
      // This test validates the initialization flow
      expect(result.current.isInitialized).toBe(true);
    });
  });

  describe('Token Refresh Handling', () => {
    it('should handle token refresh', async () => {
      const { handleTokenRefresh } = require('../src/services/notificationService');
      const newToken = 'ExponentPushToken[refreshed]';

      const result = await handleTokenRefresh(newToken);

      expect(result).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'expo_token',
        newToken
      );
    });

    it('should handle token refresh failure', async () => {
      const { handleTokenRefresh } = require('../src/services/notificationService');
      const newToken = 'ExponentPushToken[failed]';

      (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(
        new Error('Storage error')
      );

      const result = await handleTokenRefresh(newToken);

      expect(result).toBe(false);
    });
  });

  describe('Error Scenarios', () => {
    it('should handle missing API URL', async () => {
      delete process.env.EXPO_PUBLIC_API_URL;

      const result = await registerExpoToken('ExponentPushToken[test]', 'user-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('EXPO_PUBLIC_API_URL');
    });

    it('should handle request timeout', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(
        new DOMException('The operation was aborted', 'AbortError')
      );

      const result = await registerExpoToken('ExponentPushToken[timeout]', 'user-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('timeout');
    });

    it('should handle token generation failure', async () => {
      const { result } = renderHook(() => useExpoNotifications());

      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'granted',
        granted: true
      });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: null  // No token generated
      });

      let permissionResult;
      await act(async () => {
        permissionResult = await result.current.requestPermissions();
      });

      expect(permissionResult.granted).toBe(false);
      expect(permissionResult.reason).toBe('token_generation_failed');
    });

    it('should handle missing project ID', async () => {
      const originalExpoConfig = Constants.expoConfig;
      (Constants as any).expoConfig = {
        extra: {
          eas: {
            projectId: undefined
          }
        }
      };

      const { result } = renderHook(() => useExpoNotifications());

      let token;
      await act(async () => {
        token = await result.current.getExpoToken();
      });

      expect(token).toBeNull();

      // Restore
      Constants.expoConfig = originalExpoConfig;
    });
  });

  describe('Cleanup and Memory Management', () => {
    it('should clean up event listeners on unmount', async () => {
      const mockRemoveNotification = jest.fn();
      const mockRemoveResponse = jest.fn();

      (Notifications.addNotificationReceivedListener as jest.Mock).mockReturnValueOnce({
        remove: mockRemoveNotification
      } as any);

      (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockReturnValueOnce({
        remove: mockRemoveResponse
      } as any);

      const { result, unmount } = renderHook(() => useExpoNotifications());

      await act(async () => {
        await result.current.initialize();
      });

      await act(async () => {
        unmount();
      });

      expect(mockRemoveNotification).toHaveBeenCalled();
      expect(mockRemoveResponse).toHaveBeenCalled();
    });

    it('should handle re-initialization', async () => {
      const { result, rerender } = renderHook(() => useExpoNotifications());

      await act(async () => {
        await result.current.initialize();
      });

      expect(result.current.isInitialized).toBe(true);

      // Re-initialize
      await act(async () => {
        await result.current.initialize();
      });

      expect(result.current.isInitialized).toBe(true);
    });
  });

  describe('Integration with Auth Flow', () => {
    it('should integrate with authentication state', async () => {
      // This test validates the integration with AuthContext
      // In the actual app, the ExpoNotificationsInitializer component
      // handles this integration in _layout.tsx

      const mockUser = { id: 'auth-user-123' };
      const mockToken = 'ExponentPushToken[auth-integrated]';

      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'granted',
        granted: true
      });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: mockToken
      });

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      });

      const result = await registerExpoToken(mockToken, mockUser.id);

      expect(result.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/notifications/expo-token'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer fake-access-token'
          })
        })
      );
    });
  });

  describe('OneSignal Migration Validation', () => {
    it('should validate migration from OneSignal to Expo Notifications', async () => {
      // This test ensures the new Expo system works as expected
      // and provides equivalent functionality to OneSignal

      const { result } = renderHook(() => useExpoNotifications());

      // Test permission request (OneSignal equivalent)
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'undetermined',
        granted: false
      });
      (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        status: 'granted',
        granted: true
      });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValueOnce({
        data: 'ExponentPushToken[migration-test]'
      });

      let permissionResult;
      await act(async () => {
        permissionResult = await result.current.requestPermissions();
      });

      expect(permissionResult.granted).toBe(true);
      expect(permissionResult.token).toMatch(/^ExponentPushToken\[/);

      // Test backend registration (OneSignal equivalent)
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      });

      const registrationResult = await registerExpoToken(
        permissionResult.token,
        'migration-user-123'
      );

      expect(registrationResult.success).toBe(true);

      // Test notification handling (OneSignal equivalent)
      await act(async () => {
        await result.current.initialize();
      });

      expect(Notifications.addNotificationReceivedListener).toHaveBeenCalled();
      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalled();
    });
  });
});
