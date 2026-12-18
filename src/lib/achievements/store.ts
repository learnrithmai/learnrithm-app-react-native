/**
 * Achievements store: persisted per user in AsyncStorage, in-memory cache,
 * subscriptions, and the single reportProgress() entry point.
 *
 * reportProgress never throws and never blocks the caller's flow on native
 * or storage work; call sites fire and forget.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACHIEVEMENTS } from './catalogue';
import { applyEvent, createInitialState, findNewUnlocks, progressFor } from './engine';
import { platformGames } from './platform';
import {
  LEADERBOARD_LONGEST_STREAK,
  LEADERBOARD_WEEKLY_XP,
  platformAchievementId,
} from './platformIds';
import type { AchievementEvent, AchievementsState, UnlockNotice } from './types';

const STORAGE_PREFIX = 'achievements_state_v1:';
const USER_DATA_KEY = 'auth_user_data';

let state: AchievementsState | null = null;
let storageKey: string | null = null;
let queue: Promise<unknown> = Promise.resolve();
let platformAuthTried = false;

const stateListeners = new Set<(s: AchievementsState) => void>();
const unlockListeners = new Set<(notices: UnlockNotice[]) => void>();
/** Unlocks nobody was listening for yet (host not mounted). */
let pendingNotices: UnlockNotice[] = [];

async function resolveStorageKey(): Promise<string> {
  let userId = 'anonymous';
  try {
    const raw = await AsyncStorage.getItem(USER_DATA_KEY);
    const user = raw ? JSON.parse(raw) : null;
    const id = user?.id ?? user?._id ?? user?.userId ?? user?.email;
    if (id) userId = String(id);
  } catch {
    // fall through to the anonymous bucket
  }
  return `${STORAGE_PREFIX}${userId}`;
}

async function load(): Promise<AchievementsState> {
  if (state) return state;
  storageKey = await resolveStorageKey();
  let loaded: AchievementsState | null = null;
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.version === 1) {
      const base = createInitialState();
      loaded = { ...base, ...parsed, stats: { ...base.stats, ...parsed.stats } };
    }
  } catch {
    loaded = null;
  }
  state = loaded ?? createInitialState();
  return state;
}

async function persist(next: AchievementsState): Promise<void> {
  state = next;
  try {
    if (storageKey) await AsyncStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Storage full/unavailable: keep the in-memory copy.
  }
  stateListeners.forEach((l) => {
    try {
      l(next);
    } catch {}
  });
}

function emitUnlocks(notices: UnlockNotice[]): void {
  if (notices.length === 0) return;
  if (unlockListeners.size === 0) {
    pendingNotices.push(...notices);
    return;
  }
  unlockListeners.forEach((l) => {
    try {
      l(notices);
    } catch {}
  });
}

/**
 * Sign in to the platform service without UI, at most once per launch, and
 * only for students who connected it from the Achievements screen.
 */
async function platformReady(current: AchievementsState): Promise<boolean> {
  if (!platformGames.isAvailable() || !current.platformOptIn) return false;
  if (platformGames.isAuthenticated()) return true;
  if (platformAuthTried) return false;
  platformAuthTried = true;
  return platformGames.authenticate(false);
}

async function pushToPlatform(
  before: AchievementsState | null,
  after: AchievementsState,
  event: AchievementEvent | null
): Promise<void> {
  if (!(await platformReady(after))) return;
  for (const def of ACHIEVEMENTS) {
    const now = progressFor(def, after);
    const was = before ? progressFor(def, before) : null;
    if (was && was.fraction === now.fraction) continue;
    if (now.fraction <= 0) continue;
    await platformGames.reportAchievement(platformAchievementId(def.id), now.fraction * 100);
  }
  if (!event || event.type === 'progress_synced') {
    if (after.stats.bestStreak > 0) {
      await platformGames.submitScore(LEADERBOARD_LONGEST_STREAK, after.stats.bestStreak);
    }
    if (after.weeklyXp > 0) {
      await platformGames.submitScore(LEADERBOARD_WEEKLY_XP, after.weeklyXp);
    }
  }
}

function enqueue<T>(task: () => Promise<T>, fallback: T): Promise<T> {
  const run = queue.then(task).catch(() => fallback);
  queue = run;
  return run;
}

/**
 * Tell the achievements layer something happened. Updates counters, unlocks
 * in-app (once each), and mirrors progress to Game Center when connected.
 * Resolves with the achievements unlocked by this event.
 */
export function reportProgress(event: AchievementEvent, now: Date = new Date()): Promise<UnlockNotice[]> {
  return enqueue(async () => {
    const before = await load();
    const applied = applyEvent(before, event, now);
    const unlockedAt = now.toISOString();
    const fresh = findNewUnlocks(applied);
    fresh.forEach((def) => {
      applied.unlocked[def.id] = unlockedAt;
    });
    // Whatever a returning student already earned before this feature
    // existed is granted quietly on the first backend sync, not as a burst
    // of celebration modals.
    const silent = !before.seeded && event.type === 'progress_synced';
    if (event.type === 'progress_synced') applied.seeded = true;
    await persist(applied);
    const notices = fresh.map((definition) => ({ definition, unlockedAt }));
    if (!silent) emitUnlocks(notices);
    pushToPlatform(before, applied, event).catch(() => {});
    return silent ? [] : notices;
  }, []);
}

export function getAchievementsState(): Promise<AchievementsState> {
  return enqueue(load, createInitialState());
}

export function subscribeToAchievements(listener: (s: AchievementsState) => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

/** Unlock celebrations. Delivers anything unlocked before the first subscriber. */
export function subscribeToUnlocks(listener: (notices: UnlockNotice[]) => void): () => void {
  unlockListeners.add(listener);
  if (pendingNotices.length > 0) {
    const backlog = pendingNotices;
    pendingNotices = [];
    try {
      listener(backlog);
    } catch {}
  }
  return () => {
    unlockListeners.delete(listener);
  };
}

/**
 * Called from the Achievements screen: signs in to the platform service
 * (showing its UI if needed), remembers the choice and uploads everything
 * earned so far. Resolves false when unavailable or the student declined.
 */
export function connectPlatformGames(): Promise<boolean> {
  return enqueue(async () => {
    if (!platformGames.isAvailable()) return false;
    const ok = platformGames.isAuthenticated() || (await platformGames.authenticate(true));
    if (!ok) return false;
    const current = await load();
    const next = current.platformOptIn ? current : { ...current, platformOptIn: true };
    if (next !== current) await persist(next);
    await pushToPlatform(null, next, null);
    return true;
  }, false);
}

/** Drop the in-memory copy on sign-out; the next read loads the new user's. */
export function resetAchievementsSession(): void {
  queue = queue.then(() => {
    state = null;
    storageKey = null;
    pendingNotices = [];
    platformAuthTried = false;
  });
}

/** Test hook. */
export function __resetAchievementsForTests(): void {
  state = null;
  storageKey = null;
  queue = Promise.resolve();
  pendingNotices = [];
  platformAuthTried = false;
  stateListeners.clear();
  unlockListeners.clear();
}
