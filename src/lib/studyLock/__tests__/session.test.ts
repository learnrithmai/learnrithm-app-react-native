import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn((k: string) => Promise.resolve(store.has(k) ? store.get(k)! : null)),
      setItem: jest.fn((k: string, v: string) => {
        store.set(k, v);
        return Promise.resolve();
      }),
      removeItem: jest.fn((k: string) => {
        store.delete(k);
        return Promise.resolve();
      }),
      clear: jest.fn(() => {
        store.clear();
        return Promise.resolve();
      }),
    },
  };
});

const mockCompleteDailyTask = jest.fn((_type: string) => Promise.resolve({ success: true }));
const mockReportProgress = jest.fn(async (_event: unknown) => []);
jest.mock('@/lib/achievements/store', () => ({ reportProgress: (event: unknown) => mockReportProgress(event) }));

jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: jest.fn(() => Promise.resolve({})) },
  quizApi: { completeDailyTask: (type: string) => mockCompleteDailyTask(type) },
}));

const mockLock = {
  isSupported: jest.fn(() => true),
  start: jest.fn(),
  end: jest.fn(),
  getActive: jest.fn((): any => null),
  authorizationStatus: jest.fn(() => 'approved'),
  requestAuthorization: jest.fn(() => Promise.resolve('approved')),
  selectionSummary: jest.fn(() => ({ apps: 2, categories: 1, websites: 0 })),
  pickApps: jest.fn(() => Promise.resolve({ apps: 3, categories: 0, websites: 0 })),
  hasDndAccess: jest.fn(() => true),
  openDndSettings: jest.fn(() => true),
  requestAddTile: jest.fn(() => Promise.resolve(true)),
};
const mockLive = {
  areActivitiesEnabled: jest.fn(() => true),
  startStudySession: jest.fn(() => 'act-study'),
  endStudySession: jest.fn(() => Promise.resolve(true)),
};
let mockNative = true;
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn((name: string) => {
    if (!mockNative) return null;
    return name === 'LearnrithmStudyLock' ? mockLock : name === 'LearnrithmLiveActivity' ? mockLive : null;
  }),
}));

import {
  STUDY_SESSION_KEY,
  __resetStudyLockForTests,
  chooseAppsToBlock,
  completeStudySession,
  describeSelection,
  formatCountdown,
  getBlockedSelection,
  getCurrentStudySession,
  getStudyLockCapabilities,
  giveUpStudySession,
  finishGuidedStudySession,
  hasDndAccess,
  isSessionFinished,
  remainingMs,
  requestAddQuickTile,
  startStudySession,
  xpForMinutes,
} from '../session';

const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const T0 = new Date(2026, 11, 18, 10, 0, 0).getTime();
const MIN = 60_000;

describe('study lock bridge', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    __resetStudyLockForTests();
    mockNative = true;
    setOS('ios');
    mockLock.isSupported.mockReturnValue(true);
    mockLock.getActive.mockReturnValue(null);
    mockLock.authorizationStatus.mockReturnValue('approved');
    mockLock.start.mockImplementation((_id: string, minutes: number) => ({
      ok: true,
      shielding: true,
      endsAt: (T0 + minutes * MIN) / 1000,
    }));
  });

  describe('helpers', () => {
    it('pays 10 / 30 / 60 XP for 10 / 25 / 45 minutes', () => {
      expect([10, 25, 45].map(xpForMinutes)).toEqual([10, 30, 60]);
      expect(xpForMinutes(0)).toBe(0);
      expect(xpForMinutes(NaN)).toBe(0);
    });

    it('formats the countdown and the picked apps', () => {
      expect(formatCountdown(12 * MIN + 5000)).toBe('12:05');
      expect(formatCountdown(-5)).toBe('0:00');
      expect(describeSelection({ apps: 1, categories: 2, websites: 0 })).toBe('1 app, 2 categories');
      expect(describeSelection({ apps: 0, categories: 0, websites: 0 })).toBe('Choose apps to block');
      expect(describeSelection(null)).toBe('Choose apps to block');
    });

    it('knows when a session is over', () => {
      const s = { endsAt: T0 + 10 * MIN };
      expect(remainingMs(s, T0)).toBe(10 * MIN);
      expect(remainingMs(s, T0 + 11 * MIN)).toBe(0);
      expect(isSessionFinished(s, T0 + 5 * MIN)).toBe(false);
      expect(isSessionFinished(s, T0 + 10 * MIN)).toBe(true);
    });
  });

  describe('without the native module', () => {
    beforeEach(() => {
      mockNative = false;
    });

    it('reports no capabilities and every native helper no-ops', async () => {
      expect(getStudyLockCapabilities()).toEqual({ native: false, appBlocking: false, androidFocus: false });
      expect(getBlockedSelection()).toBeNull();
      expect(await chooseAppsToBlock()).toBeNull();
      expect(hasDndAccess()).toBe(false);
      expect(await requestAddQuickTile()).toBe(false);
    });

    it('still runs a full session as a plain timer', async () => {
      const session = await startStudySession({ minutes: 25, courseTitle: ' Biology ' }, T0);
      expect(session).toMatchObject({
        minutes: 25,
        startedAt: T0,
        endsAt: T0 + 25 * MIN,
        courseTitle: 'Biology',
        shielding: false,
        dnd: false,
      });
      expect(mockLock.start).not.toHaveBeenCalled();
      expect(mockLive.startStudySession).not.toHaveBeenCalled();
      expect((await getCurrentStudySession())?.id).toBe(session.id);

      expect(await completeStudySession(T0 + 10 * MIN)).toBeNull();
      const result = await completeStudySession(T0 + 25 * MIN);
      expect(result).toMatchObject({ awarded: true, xp: 30 });
      expect(mockLock.end).not.toHaveBeenCalled();
      expect(await getCurrentStudySession()).toBeNull();
      // Achievements hear about a finished session exactly once.
      expect(mockReportProgress.mock.calls).toEqual([[{ type: 'study_lock_session_completed' }]]);
    });

    it('does not throw on web', async () => {
      setOS('web');
      const session = await startStudySession({ minutes: 10 }, T0);
      expect(session.endsAt).toBe(T0 + 10 * MIN);
      await expect(giveUpStudySession()).resolves.toBeUndefined();
    });
  });

  describe('iOS', () => {
    it('starts the shield and the Live Activity on one clock', async () => {
      expect(getStudyLockCapabilities()).toEqual({ native: true, appBlocking: true, androidFocus: false });
      const session = await startStudySession({ minutes: 10, courseTitle: 'Biology', courseId: 'c1' }, T0);
      expect(mockLock.start).toHaveBeenCalledWith(session.id, 10, 'Biology');
      expect(session.shielding).toBe(true);
      expect(session.endsAt).toBe(T0 + 10 * MIN);
      expect(mockLive.startStudySession).toHaveBeenCalledWith(
        session.id,
        'Studying Biology',
        Math.floor((T0 + 10 * MIN) / 1000)
      );
      const stored = JSON.parse((await AsyncStorage.getItem(STUDY_SESSION_KEY))!);
      expect(stored.id).toBe(session.id);
      expect(stored.courseId).toBe('c1');
    });

    it('runs as a timer when shielding is unavailable or native start throws', async () => {
      mockLock.start.mockReturnValueOnce({ ok: true, shielding: false, reason: 'noSelection', endsAt: (T0 + 25 * MIN) / 1000 });
      expect((await startStudySession({ minutes: 25 }, T0)).shielding).toBe(false);
      mockLock.start.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      const s = await startStudySession({ minutes: 25 }, T0);
      expect(s.shielding).toBe(false);
      expect(s.endsAt).toBe(T0 + 25 * MIN);
    });

    it('asks for Screen Time access before showing the picker', async () => {
      mockLock.authorizationStatus.mockReturnValue('notDetermined');
      expect(await chooseAppsToBlock()).toEqual({ apps: 3, categories: 0, websites: 0 });
      expect(mockLock.requestAuthorization).toHaveBeenCalledTimes(1);

      mockLock.requestAuthorization.mockResolvedValueOnce('denied');
      mockLock.pickApps.mockClear();
      expect(await chooseAppsToBlock()).toBe('denied');
      expect(mockLock.pickApps).not.toHaveBeenCalled();
    });

    it('awards XP exactly once, even when completion races', async () => {
      const session = await startStudySession({ minutes: 45 }, T0);
      const after = T0 + 45 * MIN;
      const [a, b] = await Promise.all([completeStudySession(after), completeStudySession(after)]);
      const awarded = [a, b].filter((r) => r?.awarded);
      expect(awarded).toHaveLength(1);
      expect(awarded[0]!.xp).toBe(60);
      await Promise.all([a?.credited, b?.credited]);

      // Session is gone: nothing more to credit.
      expect(await completeStudySession(after + MIN)).toBeNull();

      // Even if the native side still reports the same finished session.
      mockLock.getActive.mockReturnValue({
        sessionId: session.id,
        startedAt: T0 / 1000,
        endsAt: after / 1000,
        course: '',
        expired: true,
      });
      const again = await completeStudySession(after + 2 * MIN);
      expect(again?.awarded).toBe(false);
      await again?.credited;

      expect(mockCompleteDailyTask).toHaveBeenCalledTimes(1);
      expect(mockCompleteDailyTask).toHaveBeenCalledWith('daily_login');
      expect(mockLock.end).toHaveBeenCalledWith();
      expect(mockLive.endStudySession).toHaveBeenCalledWith(true);
    });

    it('still awards when the server credit fails', async () => {
      mockCompleteDailyTask.mockRejectedValueOnce(new Error('offline'));
      await startStudySession({ minutes: 10 }, T0);
      const result = await completeStudySession(T0 + 10 * MIN);
      expect(result?.awarded).toBe(true);
      await expect(result!.credited).resolves.toBeUndefined();
    });

    it('guided session: passing the exit quiz lifts the lock early, counted once, no second check-in', async () => {
      const session = await startStudySession({ minutes: 25, courseTitle: 'Electrolysis' }, T0);
      expect(await finishGuidedStudySession(session.id)).toBe(true);
      expect(mockLock.end).toHaveBeenCalledWith();
      expect(mockLive.endStudySession).toHaveBeenCalledWith(true);
      expect(await getCurrentStudySession()).toBeNull();
      expect(mockReportProgress).toHaveBeenCalledTimes(1);
      expect(mockReportProgress).toHaveBeenCalledWith({ type: 'study_lock_session_completed' });
      // the server credited the day already
      expect(mockCompleteDailyTask).not.toHaveBeenCalled();
      expect(await finishGuidedStudySession(session.id)).toBe(false);
      expect(mockReportProgress).toHaveBeenCalledTimes(1);
    });

    it('guided session: a failed exit quiz keeps the lock on, and the timer does not pay it twice', async () => {
      const session = await startStudySession({ minutes: 25 }, T0);
      mockLock.end.mockClear();
      expect(await finishGuidedStudySession(session.id, { keepLock: true })).toBe(true);
      expect(mockLock.end).not.toHaveBeenCalled();
      expect((await getCurrentStudySession())?.id).toBe(session.id);
      const result = await completeStudySession(T0 + 25 * MIN);
      expect(result?.awarded).toBe(false);
      expect(mockCompleteDailyTask).not.toHaveBeenCalled();
      expect(mockReportProgress).toHaveBeenCalledTimes(1);
    });

    it('giving up lifts the lock and earns nothing', async () => {
      await startStudySession({ minutes: 25 }, T0);
      await giveUpStudySession();
      expect(mockLock.end).toHaveBeenCalledWith();
      expect(mockLive.endStudySession).toHaveBeenCalledWith(false);
      expect(await getCurrentStudySession()).toBeNull();
      expect(await completeStudySession(T0 + 60 * MIN)).toBeNull();
      expect(mockCompleteDailyTask).not.toHaveBeenCalled();
    });
  });

  describe('Android', () => {
    beforeEach(() => {
      setOS('android');
      mockLock.start.mockImplementation((_id: string, minutes: number, _course: string | null, useDnd: boolean) => ({
        ok: true,
        pinned: true,
        dnd: useDnd,
        endsAt: (T0 + minutes * MIN) / 1000,
      }));
    });

    it('passes Do Not Disturb through and never starts a Live Activity', async () => {
      expect(getStudyLockCapabilities()).toEqual({ native: true, appBlocking: false, androidFocus: true });
      const session = await startStudySession({ minutes: 25, useDnd: true }, T0);
      expect(mockLock.start).toHaveBeenCalledWith(session.id, 25, null, true);
      expect(session.dnd).toBe(true);
      expect(session.shielding).toBe(false);
      expect(mockLive.startStudySession).not.toHaveBeenCalled();
      await giveUpStudySession();
      expect(mockLock.end).toHaveBeenCalledWith(false);
    });

    it('adopts a session started from the Quick Settings tile and credits it once', async () => {
      mockLock.getActive.mockReturnValue({
        sessionId: 'tile-1',
        startedAt: T0 / 1000,
        endsAt: (T0 + 10 * MIN) / 1000,
        course: '',
        source: 'tile',
        expired: false,
        dnd: false,
      });
      const adopted = await getCurrentStudySession();
      expect(adopted).toMatchObject({ id: 'tile-1', minutes: 10, source: 'tile', endsAt: T0 + 10 * MIN });

      const result = await completeStudySession(T0 + 10 * MIN);
      expect(result).toMatchObject({ awarded: true, xp: 10 });
      expect(mockLock.end).toHaveBeenCalledWith(true);
      mockLock.getActive.mockReturnValue(null);
      expect(await completeStudySession(T0 + 11 * MIN)).toBeNull();
    });
  });
});
