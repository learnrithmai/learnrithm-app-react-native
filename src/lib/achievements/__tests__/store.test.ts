import AsyncStorage from '@react-native-async-storage/async-storage';

const mockNative = {
  isSupported: jest.fn(() => true),
  isAuthenticated: jest.fn(() => false),
  authenticate: jest.fn(async (_interactive: boolean) => true),
  reportAchievement: jest.fn(async () => true),
  submitScore: jest.fn(async () => true),
  showDashboard: jest.fn(async () => true),
};
let mockNativePresent = false;
let mockOs = 'ios';

jest.mock('react-native', () => ({
  Platform: {
    get OS() {
      return mockOs;
    },
  },
}));
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: (name: string) =>
    mockNativePresent && name === 'LearnrithmGameCenter' ? mockNative : null,
}));

import { __resetPlatformForTests, platformGames } from '../platform';
import {
  __resetAchievementsForTests,
  connectPlatformGames,
  getAchievementsState,
  reportProgress,
  resetAchievementsSession,
  subscribeToUnlocks,
} from '../store';
import { LEADERBOARD_LONGEST_STREAK, LEADERBOARD_WEEKLY_XP } from '../platformIds';

const storage = new Map<string, string>();
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  storage.clear();
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => storage.get(k) ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    storage.set(k, v);
  });
  Object.values(mockNative).forEach((fn) => fn.mockClear());
  mockNative.isAuthenticated.mockImplementation(() => false);
  mockNative.authenticate.mockImplementation(async () => true);
  mockNativePresent = false;
  mockOs = 'ios';
  __resetPlatformForTests();
  __resetAchievementsForTests();
});

describe('reportProgress', () => {
  it('unlocks an achievement exactly once and notifies listeners', async () => {
    const seen: string[] = [];
    subscribeToUnlocks((n) => seen.push(...n.map((x) => x.definition.id)));

    const first = await reportProgress({ type: 'quiz_created' });
    const second = await reportProgress({ type: 'quiz_created' });

    expect(first.map((n) => n.definition.id)).toEqual(['quiz_first']);
    expect(second).toEqual([]);
    expect(seen).toEqual(['quiz_first']);
    const state = await getAchievementsState();
    expect(state.stats.quizzesCreated).toBe(2);
    expect(Object.keys(state.unlocked)).toEqual(['quiz_first']);
  });

  it('persists per user and survives a restart', async () => {
    storage.set('auth_user_data', JSON.stringify({ id: 'user-1' }));
    await reportProgress({ type: 'course_created' });
    expect(storage.has('achievements_state_v1:user-1')).toBe(true);

    __resetAchievementsForTests();
    const again = await reportProgress({ type: 'course_created' });
    expect(again).toEqual([]); // still unlocked from the stored copy
    expect((await getAchievementsState()).stats.coursesCreated).toBe(2);
  });

  it('keeps accounts apart after sign-out', async () => {
    storage.set('auth_user_data', JSON.stringify({ id: 'user-1' }));
    await reportProgress({ type: 'quiz_created' });
    resetAchievementsSession();
    storage.set('auth_user_data', JSON.stringify({ id: 'user-2' }));
    const state = await getAchievementsState();
    expect(state.stats.quizzesCreated).toBe(0);
    expect(state.unlocked).toEqual({});
  });

  it('grants streaks earned before this feature quietly on the first sync, then celebrates new ones', async () => {
    const seen: string[] = [];
    subscribeToUnlocks((n) => seen.push(...n.map((x) => x.definition.id)));

    const first = await reportProgress({ type: 'progress_synced', currentStreak: 13, bestStreak: 13 });
    expect(first).toEqual([]);
    expect(seen).toEqual([]);
    expect(Object.keys((await getAchievementsState()).unlocked).sort()).toEqual(['streak_3', 'streak_7']);

    const next = await reportProgress({ type: 'progress_synced', currentStreak: 14, bestStreak: 14 });
    expect(next.map((n) => n.definition.id)).toEqual(['streak_14']);
    expect(seen).toEqual(['streak_14']);
  });

  it('holds unlocks until the celebration host subscribes', async () => {
    await reportProgress({ type: 'quiz_created' });
    const seen: string[] = [];
    subscribeToUnlocks((n) => seen.push(...n.map((x) => x.definition.id)));
    expect(seen).toEqual(['quiz_first']);
  });

  it('applies concurrent events in order without losing any', async () => {
    await Promise.all(Array.from({ length: 5 }, () => reportProgress({ type: 'quiz_created' })));
    const state = await getAchievementsState();
    expect(state.stats.quizzesCreated).toBe(5);
    expect(Object.keys(state.unlocked).sort()).toEqual(['quiz_5', 'quiz_first']);
  });

  it('still works when storage fails', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('disk'));
    (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('disk'));
    const unlocked = await reportProgress({ type: 'quiz_created' });
    expect(unlocked.map((n) => n.definition.id)).toEqual(['quiz_first']);
  });
});

describe('platform game services', () => {
  it('no-ops without the native module', async () => {
    expect(platformGames.isAvailable()).toBe(false);
    expect(platformGames.serviceName()).toBeNull();
    expect(await platformGames.authenticate(true)).toBe(false);
    expect(await platformGames.reportAchievement('x', 50)).toBe(false);
    expect(await platformGames.submitScore('x', 5)).toBe(false);
    expect(await platformGames.showDashboard('achievements')).toBe(false);
    expect(await connectPlatformGames()).toBe(false);
    await reportProgress({ type: 'quiz_created' });
    await flush();
    expect(mockNative.reportAchievement).not.toHaveBeenCalled();
  });

  it('no-ops on Android even if a module of that name existed', async () => {
    mockOs = 'android';
    mockNativePresent = true;
    __resetPlatformForTests();
    expect(platformGames.isAvailable()).toBe(false);
  });

  it('treats a stub build (isSupported false) as unavailable', async () => {
    mockNativePresent = true;
    mockNative.isSupported.mockReturnValueOnce(false);
    expect(platformGames.isAvailable()).toBe(false);
  });

  it('never signs in or reports before the student connects', async () => {
    mockNativePresent = true;
    await reportProgress({ type: 'quiz_created' });
    await flush();
    expect(mockNative.authenticate).not.toHaveBeenCalled();
    expect(mockNative.reportAchievement).not.toHaveBeenCalled();
  });

  it('uploads everything on connect, then mirrors progress with percentComplete', async () => {
    mockNativePresent = true;
    await reportProgress({ type: 'quiz_created' });
    await reportProgress({ type: 'progress_synced', currentStreak: 4, bestStreak: 4, totalXp: 100 });

    mockNative.authenticate.mockImplementation(async () => {
      mockNative.isAuthenticated.mockImplementation(() => true);
      return true;
    });
    expect(await connectPlatformGames()).toBe(true);
    expect(mockNative.authenticate).toHaveBeenCalledWith(true);
    expect(mockNative.reportAchievement).toHaveBeenCalledWith('learnrithm.ach.quiz_first', 100, false);
    expect(mockNative.reportAchievement).toHaveBeenCalledWith('learnrithm.ach.quiz_5', 20, false);
    expect(mockNative.submitScore).toHaveBeenCalledWith(LEADERBOARD_LONGEST_STREAK, 4);

    mockNative.reportAchievement.mockClear();
    mockNative.submitScore.mockClear();
    await reportProgress({ type: 'quiz_created' });
    await flush();
    // Only what changed: quiz_5/25/100 moved, quiz_first did not.
    const reported = mockNative.reportAchievement.mock.calls.map((c: any[]) => c[0]);
    expect(reported).toEqual(['learnrithm.ach.quiz_5', 'learnrithm.ach.quiz_25', 'learnrithm.ach.quiz_100']);
    expect(mockNative.reportAchievement).toHaveBeenCalledWith('learnrithm.ach.quiz_5', 40, false);
    expect(mockNative.submitScore).not.toHaveBeenCalled();

    await reportProgress({ type: 'progress_synced', currentStreak: 5, bestStreak: 5, totalXp: 160 });
    await flush();
    expect(mockNative.submitScore).toHaveBeenCalledWith(LEADERBOARD_LONGEST_STREAK, 5);
    expect(mockNative.submitScore).toHaveBeenCalledWith(LEADERBOARD_WEEKLY_XP, 60);
  });

  it('signs in silently on later launches once connected, and survives native errors', async () => {
    mockNativePresent = true;
    mockNative.authenticate.mockImplementation(async () => {
      mockNative.isAuthenticated.mockImplementation(() => true);
      return true;
    });
    await connectPlatformGames();

    // "Relaunch": memory cleared, native not yet authenticated.
    __resetAchievementsForTests();
    mockNative.isAuthenticated.mockImplementation(() => false);
    mockNative.authenticate.mockClear();
    mockNative.reportAchievement.mockRejectedValue(new Error('offline'));
    await expect(reportProgress({ type: 'quiz_created' })).resolves.toHaveLength(1);
    await flush();
    expect(mockNative.authenticate).toHaveBeenCalledTimes(1);
    expect(mockNative.authenticate).toHaveBeenCalledWith(false);
  });
});
