/**
 * Push hygiene: token sync (timezone + rotation), legacy local-notification
 * cleanup, and in-app (not OS) notices for usage limits / XP.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  const api = {
    getItem: jest.fn(async (k: string) => (store.has(k) ? store.get(k)! : null)),
    setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    removeItem: jest.fn(async (k: string) => void store.delete(k)),
    multiRemove: jest.fn(async (ks: string[]) => ks.forEach((k) => store.delete(k))),
    clear: jest.fn(async () => store.clear()),
  };
  return { __esModule: true, default: api, ...api };
});

const mockPost = jest.fn(() => Promise.resolve({ status: 200, data: { success: true } }));
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: (...a: any[]) => (mockPost as any)(...a), delete: jest.fn(() => Promise.resolve({})) },
}));

const mockSchedule = jest.fn();
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a: any[]) => mockSchedule(...a),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0', extra: { eas: { projectId: 'proj' } }, ios: { bundleIdentifier: 'x' } } },
}));

import { registerExpoToken } from '../notificationService';
import { startPushTokenSync, syncPushTokenIfChanged } from '../pushTokenSync';
import { cancelLegacyLocalNotifications } from '../legacyLocalNotificationCleanup';
import { checkAndSendUsageWarning, sendProUpgradeNotification } from '../usageLimitNotifications';
import { subscribeInAppNotices } from '../inAppNotice';

const TOKEN = 'ExponentPushToken[abc123]';
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(async () => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
  await AsyncStorage.clear();
});

describe('token registration', () => {
  it('sends the device timezone', async () => {
    await registerExpoToken(TOKEN, 'u1');
    const body = (mockPost.mock.calls[0] as any[])[1];
    expect((mockPost.mock.calls[0] as any[])[0]).toBe('/notifications/expo-token');
    expect(body.timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(body.expoToken).toBe(TOKEN);
  });

  function fakeNotifications(token: string) {
    let tokenCb: (() => void) | null = null;
    const removeToken = jest.fn();
    return {
      api: {
        getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
        getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: token })),
        addPushTokenListener: jest.fn((cb: () => void) => {
          tokenCb = cb;
          return { remove: removeToken };
        }),
      },
      fireRotation: () => tokenCb && tokenCb(),
      removeToken,
    };
  }

  it('never subscribes to the push-token listener (it loops on iOS), one registration per foreground, stops on cleanup', async () => {
    const n = fakeNotifications('ExponentPushToken[rotated1]');
    // iOS behaviour: fetching the token fires the push-token listener.
    n.api.getExpoPushTokenAsync.mockImplementation(() => {
      n.fireRotation();
      return Promise.resolve({ data: 'ExponentPushToken[rotated1]' });
    });
    let appCb: ((s: string) => void) | null = null;
    const removeApp = jest.fn();
    const appState = { addEventListener: jest.fn((_t: any, cb: any) => ((appCb = cb), { remove: removeApp })) };

    const stop = startPushTokenSync('u1', { notifications: n.api, appState });
    expect(n.api.addPushTokenListener).not.toHaveBeenCalled();
    appCb!('background');
    appCb!('active');
    appCb!('background');
    appCb!('active'); // a second foreground while the first sync is running
    for (let i = 0; i < 6; i++) await flush();
    expect(mockPost).toHaveBeenCalledTimes(1);
    const body = (mockPost.mock.calls[0] as any[])[1];
    expect(body.expoToken).toBe('ExponentPushToken[rotated1]');
    expect(body.timezone).toBeTruthy();

    stop();
    expect(removeApp).toHaveBeenCalled();
  });

  it('on foreground, re-registers only when the stored token differs', async () => {
    const n = fakeNotifications(TOKEN);
    await AsyncStorage.setItem('expo_token', TOKEN);
    await AsyncStorage.setItem('expo_token_timezone', Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(await syncPushTokenIfChanged('u1', n.api)).toBe(false);
    expect(mockPost).not.toHaveBeenCalled();

    await AsyncStorage.setItem('expo_token', 'ExponentPushToken[old]');
    expect(await syncPushTokenIfChanged('u1', n.api)).toBe(true);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});

describe('legacy local notification cleanup', () => {
  it('cancels streak / daily-tasks / fake-push schedules and keeps others', async () => {
    const cancel = jest.fn(() => Promise.resolve());
    const n = {
      getAllScheduledNotificationsAsync: jest.fn(() =>
        Promise.resolve([
          { identifier: 'a', content: { data: { type: 'streak_expiry_warning' } } },
          { identifier: 'b', content: { data: { type: 'daily_tasks_reminder' } } },
          { identifier: 'c', content: { data: { type: 'quiz_completion' } } },
          { identifier: 'd', content: { data: { type: 'usage_limit_warning' } } },
          { identifier: 'e', content: { data: { type: 'user_study_reminder' } } },
          { identifier: 'f', content: { data: {} } },
        ])
      ),
      cancelScheduledNotificationAsync: cancel,
    };
    await AsyncStorage.setItem('@daily_tasks_reminder_id', 'b');
    const count = await cancelLegacyLocalNotifications(n);
    expect(count).toBe(4);
    expect(cancel.mock.calls.map((c: any[]) => c[0]).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(await AsyncStorage.getItem('@daily_tasks_reminder_id')).toBeNull();
  });
});

describe('in-app notices instead of OS notifications', () => {
  it('usage-limit warning shows in-app and never schedules a notification', async () => {
    const seen: any[] = [];
    const unsub = subscribeInAppNotices((n) => seen.push(n));
    await checkAndSendUsageWarning(
      { coursesGenerated: 3, quizQuestionsGenerated: 90, isPro: false, remainingCourses: 2, remainingQuizQuestions: 5 },
      'quiz'
    );
    unsub();
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(seen).toHaveLength(1);
    expect(seen[0].kind).toBe('usage_limit_warning');
    expect(seen[0].route).toBe('/pricing');
  });

  it('pro upgrade welcome is in-app', async () => {
    const seen: any[] = [];
    const unsub = subscribeInAppNotices((n) => seen.push(n));
    await sendProUpgradeNotification();
    unsub();
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(seen[0].kind).toBe('pro_upgrade');
  });

  it('XP celebration no longer schedules OS notifications', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.join(__dirname, '..', '..');
    expect(fs.existsSync(path.join(root, 'services', 'xpCelebrationNotificationService.ts'))).toBe(false);
    const quizScreen = fs.readFileSync(path.join(root, 'app', 'quiz', '[quizId].tsx'), 'utf8');
    expect(quizScreen).not.toMatch(/scheduleNotificationAsync|xpCelebrationNotification/);
  });
});
