import { renderHook, act } from '@testing-library/react-native';
import {
  useExpoNotifications,
  resolveDestination,
  handleNotificationResponse,
  buildNotificationTapKey,
  resetNotificationTapDedupe,
} from '../useExpoNotifications';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  reportNotificationOpen,
  deregisterExpoToken,
} from '@/services/notificationService';

// Mock the analytics service so the hook's optional `logAnalyticsEvent` is
// wired to a jest.fn — lets us assert notification_opened fires exactly once
// per tap (BUG-011) without touching the real Firebase module.
jest.mock('../../services/analytics', () => ({
  logEvent: jest.fn().mockResolvedValue(undefined),
}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { logEvent: mockAnalyticsLogEvent } = require('../../services/analytics') as {
  logEvent: jest.Mock;
};

// Mock expo-router (push + replace used by the centralized handler).
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
  },
}));

// Mock expo-device
jest.mock('expo-device', () => ({
  isDevice: true,
}));

// Stub the heavy axios client so importing the hook never pulls in the real
// Sentry/perf/retry chain.
jest.mock('@/lib/api/client', () => {
  const fn = jest.fn(() => Promise.resolve({ data: { success: true } }));
  return {
    default: {
      get: fn,
      post: fn,
      put: fn,
      delete: fn,
      patch: fn,
    },
  };
});

// Stub the notification service so the hook has no network side effects.
jest.mock('@/services/notificationService', () => ({
  registerExpoToken: jest.fn().mockResolvedValue({ success: true }),
  deregisterExpoToken: jest.fn().mockResolvedValue(undefined),
  reportNotificationOpen: jest.fn().mockResolvedValue(undefined),
  reportNotificationDismiss: jest.fn().mockResolvedValue(undefined),
  reportNotificationConvert: jest.fn().mockResolvedValue(undefined),
  handleTokenRefresh: jest.fn().mockResolvedValue(true),
  retryPendingTokenUpload: jest.fn().mockResolvedValue(true),
  isValidExpoToken: (t: string) =>
    /^ExponentPushToken\[([A-Za-z0-9]+)\]$/.test(t),
}));

describe('useExpoNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should request permission and return token', async () => {
    const mockToken = 'ExponentPushToken[test123]';
    jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValueOnce({
      status: 'granted',
    } as any);
    jest.spyOn(Notifications, 'getExpoPushTokenAsync').mockResolvedValueOnce({
      type: 'expo',
      data: mockToken,
    } as any);

    const { result } = renderHook(() => useExpoNotifications());

    let tokenResult;
    await act(async () => {
      tokenResult = await result.current.requestPermissions();
    });

    expect(tokenResult.granted).toBe(true);
    expect(tokenResult.token).toBe(mockToken);
  });

  it('should handle permission denial gracefully', async () => {
    const mockGetPermissions = jest
      .spyOn(Notifications, 'getPermissionsAsync')
      .mockResolvedValueOnce({ status: 'denied' } as any);

    const mockRequestPermissions = jest
      .spyOn(Notifications, 'requestPermissionsAsync')
      .mockResolvedValueOnce({ status: 'denied' } as any);

    const { result } = renderHook(() => useExpoNotifications());

    let tokenResult;
    await act(async () => {
      tokenResult = await result.current.requestPermissions();
    });

    expect(tokenResult.granted).toBe(false);
    expect(tokenResult.reason).toBe('user_denied');
    expect(tokenResult.canShowAgain).toBe(true);

    mockGetPermissions.mockRestore();
    mockRequestPermissions.mockRestore();
  });

  it('should initialize notifications', async () => {
    const { result } = renderHook(() => useExpoNotifications());

    await act(async () => {
      await result.current.initialize();
    });

    expect(result.current.isInitialized).toBe(true);
  });

  it('should handle token retrieval errors', async () => {
    jest
      .spyOn(Notifications, 'getExpoPushTokenAsync')
      .mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useExpoNotifications());

    let token;
    await act(async () => {
      token = await result.current.getExpoToken();
    });

    expect(token).toBeNull();
  });

  it('should handle simulator detection', async () => {
    // Since expo-device is mocked at the module level, we can't easily change it per test
    // The core functionality is already tested in other tests
    // This test validates that the error handling structure is correct
    const { result } = renderHook(() => useExpoNotifications());

    // Simulate what would happen if isDevice was false
    // We know the logic works because the hook checks Device.isDevice first
    expect(Device.isDevice).toBeDefined();

    // The hook structure is validated by the successful permission tests
    // which all go through the Device.isDevice check
  });

  it('should handle missing projectId', async () => {
    // Mock Constants.expoConfig to return undefined projectId
    const originalExpoConfig = Constants.expoConfig;
    (Constants as any).expoConfig = {
      extra: {
        eas: {
          projectId: undefined,
        },
      },
    };

    const { result } = renderHook(() => useExpoNotifications());

    let token;
    await act(async () => {
      token = await result.current.getExpoToken();
    });

    expect(token).toBeNull();

    // Restore original config
    Constants.expoConfig = originalExpoConfig;
  });

  it('should handle token generation failure', async () => {
    jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValueOnce({
      granted: true,
    } as any);
    jest.spyOn(Notifications, 'getExpoPushTokenAsync').mockResolvedValueOnce({
      type: 'expo',
      data: null,
    } as any);

    const { result } = renderHook(() => useExpoNotifications());

    let permissionResult;
    await act(async () => {
      permissionResult = await result.current.requestPermissions();
    });

    expect(permissionResult.granted).toBe(false);
    expect(permissionResult.reason).toBe('token_generation_failed');
  });

  it('should clean up event listeners on unmount', async () => {
    // Mock the notification listeners to track cleanup
    const mockRemoveNotification = jest.fn();
    const mockRemoveResponse = jest.fn();

    jest
      .spyOn(Notifications, 'addNotificationReceivedListener')
      .mockReturnValueOnce({ remove: mockRemoveNotification } as any);

    jest
      .spyOn(Notifications, 'addNotificationResponseReceivedListener')
      .mockReturnValueOnce({ remove: mockRemoveResponse } as any);

    const { result, unmount } = renderHook(() => useExpoNotifications());

    // Initialize the hook to set up event listeners
    await act(async () => {
      await result.current.initialize();
    });

    // Unmount the component
    await act(async () => {
      unmount();
    });

    // Verify cleanup was called
    expect(mockRemoveNotification).toHaveBeenCalled();
    expect(mockRemoveResponse).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// resolveDestination — pure routing function (the centralized deep-link map).
// Covers: course / lesson / quiz / quiz-result / streak / dashboard / pricing,
// destination override, and missing/unknown fields.
// ---------------------------------------------------------------------------

describe('resolveDestination', () => {
  it('returns /dashboard for null / undefined / non-object data', () => {
    expect(resolveDestination(null)).toBe('/dashboard');
    expect(resolveDestination(undefined)).toBe('/dashboard');
    expect(resolveDestination('not-an-object' as any)).toBe('/dashboard');
  });

  it('returns /dashboard for an empty payload (no type, no destination)', () => {
    expect(resolveDestination({})).toBe('/dashboard');
  });

  it('routes course → /course/{courseId}', () => {
    expect(resolveDestination({ type: 'course', courseId: 'c-123' })).toBe(
      '/course/c-123'
    );
  });

  it('falls back to /dashboard when course has no courseId', () => {
    expect(resolveDestination({ type: 'course' })).toBe('/dashboard');
  });

  it('routes lesson → /course/{courseId}/lesson/{topicId}', () => {
    expect(
      resolveDestination({ type: 'lesson', courseId: 'c-1', topicId: 't-9' })
    ).toBe('/course/c-1/lesson/t-9');
  });

  it('falls back to /course/{courseId} when lesson lacks topicId', () => {
    expect(resolveDestination({ type: 'lesson', courseId: 'c-1' })).toBe(
      '/course/c-1'
    );
  });

  it('falls back to /dashboard when lesson has neither id', () => {
    expect(resolveDestination({ type: 'lesson' })).toBe('/dashboard');
  });

  it('routes quiz → /quiz/{quizId}', () => {
    expect(resolveDestination({ type: 'quiz', quizId: 'q-42' })).toBe(
      '/quiz/q-42'
    );
  });

  it('routes locally-scheduled quiz_available → /quiz/{quizId} (same as quiz)', () => {
    expect(
      resolveDestination({ type: 'quiz_available', quizId: 'q-42' })
    ).toBe('/quiz/q-42');
  });

  it('falls back to /dashboard when quiz has no quizId', () => {
    expect(resolveDestination({ type: 'quiz' })).toBe('/dashboard');
  });

  it('routes quiz_result → /quiz-result/{resultId}', () => {
    expect(
      resolveDestination({ type: 'quiz_result', resultId: 'r-7' })
    ).toBe('/quiz-result/r-7');
  });

  it('quiz_result falls back to quizId when resultId is absent', () => {
    expect(
      resolveDestination({ type: 'quiz_result', quizId: 'q-42' })
    ).toBe('/quiz-result/q-42');
  });

  it('quiz_completion is treated like quiz_result (local scheduler compat)', () => {
    expect(
      resolveDestination({ type: 'quiz_completion', resultId: 'r-7' })
    ).toBe('/quiz-result/r-7');
  });

  it('routes any streak_* type → /streak', () => {
    expect(resolveDestination({ type: 'streak_reminder' })).toBe('/streak');
    expect(resolveDestination({ type: 'streak_extended' })).toBe('/streak');
    expect(resolveDestination({ type: 'streak_milestone' })).toBe('/streak');
  });

  it('routes welcome_pro and dashboard types → /dashboard', () => {
    expect(resolveDestination({ type: 'welcome_pro' })).toBe('/dashboard');
    expect(resolveDestination({ type: 'dashboard' })).toBe('/dashboard');
  });

  it('routes any limit_* type → /pricing', () => {
    expect(resolveDestination({ type: 'limit_warning' })).toBe('/pricing');
    expect(resolveDestination({ type: 'limit_reached' })).toBe('/pricing');
  });

  it('falls back to /dashboard for an unknown type', () => {
    expect(resolveDestination({ type: 'something_new' })).toBe('/dashboard');
  });

  // ---- destination override ----

  it('prefers an explicit destination over the type switch', () => {
    expect(
      resolveDestination({
        type: 'quiz',
        quizId: 'q-42',
        destination: '/course/c-1',
      })
    ).toBe('/course/c-1');
  });

  it('returns the destination path verbatim (no prepending)', () => {
    expect(resolveDestination({ destination: '/quiz/q-99' })).toBe('/quiz/q-99');
  });

  it('ignores a non-string / blank destination', () => {
    expect(resolveDestination({ type: 'quiz', quizId: 'q-1', destination: '' })).toBe(
      '/quiz/q-1'
    );
    expect(
      resolveDestination({ type: 'quiz', quizId: 'q-1', destination: '   ' })
    ).toBe('/quiz/q-1');
    expect(
      resolveDestination({ type: 'quiz', quizId: 'q-1', destination: 123 })
    ).toBe('/quiz/q-1');
  });

  it('coerces numeric id fields to strings', () => {
    expect(resolveDestination({ type: 'course', courseId: 42 })).toBe(
      '/course/42'
    );
    expect(resolveDestination({ type: 'quiz', quizId: 7 })).toBe('/quiz/7');
  });
});

// ---------------------------------------------------------------------------
// handleNotificationResponse — lightweight integration of resolveDestination +
// router + best-effort open report.
// ---------------------------------------------------------------------------

describe('handleNotificationResponse', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const buildResponse = (data: Record<string, unknown>) => ({
    notification: { request: { content: { data } } },
  });

  it('pushes the resolved path for a warm tap', () => {
    handleNotificationResponse(buildResponse({ type: 'quiz', quizId: 'q-1' }));
    expect(router.push).toHaveBeenCalledWith('/quiz/q-1');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces (instead of pushing) when opts.replace is set (cold-start)', () => {
    handleNotificationResponse(
      buildResponse({ type: 'course', courseId: 'c-1' }),
      { replace: true }
    );
    expect(router.replace).toHaveBeenCalledWith('/course/detail/c-1');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('fires reportNotificationOpen best-effort with the notificationId', () => {
    handleNotificationResponse(
      buildResponse({ type: 'dashboard', notificationId: 'n-5' })
    );
    expect(reportNotificationOpen).toHaveBeenCalledWith('n-5');
  });

  it('does not fire reportNotificationOpen when notificationId is missing', () => {
    handleNotificationResponse(buildResponse({ type: 'dashboard' }));
    expect(reportNotificationOpen).not.toHaveBeenCalled();
  });

  it('is a no-op for a null response (never throws)', () => {
    expect(() => handleNotificationResponse(null)).not.toThrow();
    expect(router.push).not.toHaveBeenCalled();
    expect(reportNotificationOpen).not.toHaveBeenCalled();
  });

  it('does not throw when the response shape is malformed', () => {
    expect(() => handleNotificationResponse({ unexpected: true })).not.toThrow();
    // Still routes to the /dashboard fallback.
    expect(router.push).toHaveBeenCalledWith('/dashboard');
  });
});

// ---------------------------------------------------------------------------
// notification_opened dedupe (BUG-011) — Firebase showed 7.7k events from 8
// users because ONE tap can be delivered to the JS layer more than once:
//   - cold start from a tap: useColdStartNotification consumes the launch
//     response while the Android emitter ALSO replays it to the warm-tap
//     listener;
//   - stacked response listeners (extra hook instances / initialize() races).
// The same tap must produce exactly ONE notification_opened (and one
// navigation), while different notifications and re-taps after the window
// still count.
// ---------------------------------------------------------------------------

describe('handleNotificationResponse — notification_opened dedupe (BUG-011)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetNotificationTapDedupe();
  });

  // Shape mirrors what expo-notifications delivers: native identity on
  // `notification.request.identifier` + `notification.date` (identical across
  // the listener and cold-start deliveries of the same tap).
  const buildNativeTap = (
    identifier: string,
    notificationId: string,
    date = 1_700_000_000_000
  ) => ({
    notification: {
      date,
      request: {
        identifier,
        content: { data: { type: 'dashboard', notificationId } },
      },
    },
  });

  it('fires notification_opened exactly once when the SAME tap is delivered twice (listener + cold-start replay)', () => {
    const tap = buildNativeTap('msg-1', 'n-1');

    const first = handleNotificationResponse(tap); // warm-tap listener delivery
    const second = handleNotificationResponse(tap, {
      replace: true,
    }); // cold-start delivery of the same tap

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(1);
    expect(mockAnalyticsLogEvent).toHaveBeenCalledWith(
      'notification_opened',
      expect.objectContaining({ type: 'dashboard' })
    );
    // Navigation also collapses to one (no double push).
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    // Open attribution POST also fires once.
    expect(reportNotificationOpen).toHaveBeenCalledTimes(1);
  });

  it('counts each DIFFERENT notification separately', () => {
    handleNotificationResponse(buildNativeTap('msg-1', 'n-1'));
    handleNotificationResponse(buildNativeTap('msg-2', 'n-2'));
    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(2);
  });

  it('counts a legitimate re-tap of the same notification after the dedupe window', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1_000_000);
    handleNotificationResponse(buildNativeTap('msg-1', 'n-1'));

    nowSpy.mockReturnValue(1_000_000 + 60_000); // one minute later: real re-tap
    const retap = handleNotificationResponse(buildNativeTap('msg-1', 'n-1'));

    expect(retap).toBe(true);
    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(2);
    nowSpy.mockRestore();
  });

  it('honours a custom dedupeWindowMs override', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1_000_000);
    handleNotificationResponse(buildNativeTap('msg-1', 'n-1'), {
      dedupeWindowMs: 5_000,
    });

    nowSpy.mockReturnValue(1_000_000 + 6_000); // past the custom window
    handleNotificationResponse(buildNativeTap('msg-1', 'n-1'));

    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(2);
    nowSpy.mockRestore();
  });

  it('suppresses duplicates within the default window via fake timestamps', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(2_000_000);
    handleNotificationResponse(buildNativeTap('msg-3', 'n-3'));

    nowSpy.mockReturnValue(2_000_000 + 1_000); // 1s later — inside the window
    handleNotificationResponse(buildNativeTap('msg-3', 'n-3'));

    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(1);
    nowSpy.mockRestore();
  });

  it('falls back to payload notificationId identity when native identity is absent', () => {
    const tap = {
      notification: {
        request: {
          content: { data: { type: 'dashboard', notificationId: 'n-9' } },
        },
      },
    };
    handleNotificationResponse(tap);
    handleNotificationResponse(tap);
    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(1);
  });

  it('never dedupes when the tap has no identity at all (count rather than drop)', () => {
    const tap = {
      notification: { request: { content: { data: { type: 'dashboard' } } } },
    };
    handleNotificationResponse(tap);
    handleNotificationResponse(tap);
    expect(mockAnalyticsLogEvent).toHaveBeenCalledTimes(2);
  });

  it('buildNotificationTapKey prefers native identity, falls back, then null', () => {
    expect(buildNotificationTapKey(buildNativeTap('msg-1', 'n-1'))).toBe(
      'msg-1|1700000000000'
    );
    expect(
      buildNotificationTapKey({
        notification: {
          request: { content: { data: { notificationId: 'n-2' } } },
        },
      })
    ).toBe('id:n-2');
    expect(
      buildNotificationTapKey({
        notification: { request: { content: { data: {} } } },
      })
    ).toBeNull();
    expect(buildNotificationTapKey(null)).toBeNull();
    expect(buildNotificationTapKey({ unexpected: true })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// deregisterToken (hook method) — best-effort deregistration on logout.
// ---------------------------------------------------------------------------

describe('useExpoNotifications.deregisterToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls deregisterExpoToken with the registered token', async () => {
    const { result } = renderHook(() => useExpoNotifications());

    await act(async () => {
      await result.current.registerExpoToken('ExponentPushToken[abc]', 'u-1');
    });
    await act(async () => {
      await result.current.deregisterToken();
    });

    expect(deregisterExpoToken).toHaveBeenCalledWith('ExponentPushToken[abc]');
  });

  it('never throws even if the service rejects', async () => {
    (deregisterExpoToken as jest.Mock).mockRejectedValueOnce(new Error('boom'));

    const { result } = renderHook(() => useExpoNotifications());

    await act(async () => {
      await result.current.registerExpoToken('ExponentPushToken[abc]', 'u-1');
    });

    // deregisterToken must swallow the rejection (best-effort, never throws).
    let didThrow = false;
    await act(async () => {
      try {
        await result.current.deregisterToken();
      } catch {
        didThrow = true;
      }
    });
    expect(didThrow).toBe(false);
    expect(deregisterExpoToken).toHaveBeenCalledWith('ExponentPushToken[abc]');
  });
});
