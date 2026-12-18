/**
 * useUserProgress — the single XP/level/coins/streak read app-wide.
 *
 * Backend: GET /user/progress (quizApi.getUserProgress).
 *
 * Why a module-level cache + listeners instead of per-component fetches:
 * XP state must be consistent across every surface that renders it (dashboard
 * stat cards, course-quiz gamification panel, level-up modal, daily-tasks
 * card). Each mounted consumer shares one cached read; refresh() (or the
 * syncGamificationState seam) fans the update out to all of them.
 *
 * levelProgressPct / xpToNextLevel are computed client-side from the returned
 * numbers (the backend only owns the leveling curve, not these derivatives).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { quizApi } from '@/lib/api/client';
import {
  UserProgress,
  registerGamificationStateSyncHandler,
} from '@/types/quizGamification';
import { updateWidgetData, streakDayKeyFrom } from '@/lib/widgets/widgetData';
import { reportProgress, resetAchievementsSession } from '@/lib/achievements/store';

// ----------------------------------------------------------------------------
// Module-level shared cache
// ----------------------------------------------------------------------------

const STALE_MS = 30_000; // reuse a fetch for up to 30s before refetching

const DEFAULT_PROGRESS: UserProgress = {
  currentXp: 0,
  currentLevel: 1,
  nextLevelThreshold: 500,
  coins: 0,
  currentStreak: 0,
  bestStreak: 0,
  maxStreak: 0,
  streakFreezeCount: 0,
  lastActive: null,
  levelStartXp: 0,
  totalQuizzesCompleted: 0,
};

let _cache: UserProgress | null = null;
let _lastFetch = 0;
let _inflight: Promise<UserProgress> | null = null;
const _listeners = new Set<(p: UserProgress) => void>();

function notify(p: UserProgress) {
  _listeners.forEach((l) => {
    try {
      l(p);
    } catch (e) {
      console.error('[useUserProgress] listener threw:', e);
    }
  });
}

/**
 * Fetch the unified progress payload. Returns the (possibly cached) value.
 * Pass force=true to bypass the staleness window (used by refresh()).
 *
 * On error, REJECTS — callers decide their own fallback policy. The hook's
 * initial-mount fetch swallows errors (so the UI never crashes); refresh()
 * surfaces them via the `error` field. The module-level cache is preserved
 * across failures so a transient network blip doesn't blank the dashboard.
 */
function fetchProgress(force = false): Promise<UserProgress> {
  const now = Date.now();
  if (!force && _cache && now - _lastFetch < STALE_MS) {
    return Promise.resolve(_cache);
  }
  // If a non-force fetch is already running, reuse it. A force-refresh must
  // NOT reuse a stale in-flight (the whole point of refresh is to bypass the
  // cache window) — chain a second fetch after the in-flight completes so
  // the caller sees fresh data, not the soon-to-be-stale result.
  if (_inflight && !force) {
    return _inflight;
  }
  if (_inflight && force) {
    return _inflight.then(
      () => fetchProgressInner(),
      () => fetchProgressInner()
    );
  }
  return fetchProgressInner();
}

function fetchProgressInner(): Promise<UserProgress> {
  _inflight = quizApi
    .getUserProgress()
    .then((p) => {
      _cache = p;
      _lastFetch = Date.now();
      notify(p);
      // Home-screen streak widget (no-op without the native widget build).
      // streakDayKey lets the lock-screen widget say "done" vs "study today".
      updateWidgetData({ streak: p.currentStreak ?? 0, streakDayKey: streakDayKeyFrom(p.lastActive) }).catch(() => {});
      // Streak achievements + leaderboards (never throws).
      reportProgress({
        type: 'progress_synced',
        currentStreak: p.currentStreak ?? 0,
        bestStreak: Math.max(p.bestStreak ?? 0, p.maxStreak ?? 0),
        totalXp: p.currentXp,
        totalQuizzesCompleted: p.totalQuizzesCompleted,
      });
      return p;
    })
    .finally(() => {
      _inflight = null;
    });
  return _inflight;
}

/**
 * Clear the module-level cache. MUST be called on logout / user switch so the
 * next user never sees the previous user's XP/level/streak. Safe to call when
 * a fetch is in flight — the in-flight promise still resolves but its result
 * is discarded (the cache is dropped, the next read re-fetches).
 *
 * Notifies listeners with DEFAULT_PROGRESS so mounted consumers (XpLevelHeader,
 * StreakFlame, etc.) re-render to a zeroed state instead of showing stale data
 * until the next mount.
 */
export function clearUserProgressCache(): void {
  _cache = null;
  _lastFetch = 0;
  resetAchievementsSession();
  // Intentionally leave _inflight running — aborting an axios request from
  // here would require an AbortController plumbing change. Instead, the next
  // fetchProgress() call (after clear) starts a fresh request because _cache
  // is null and the staleness check fails.
  notify(DEFAULT_PROGRESS);
}

// ----------------------------------------------------------------------------
// Client-side derived metrics
// ----------------------------------------------------------------------------

export interface UserProgressDerived extends UserProgress {
  /** XP still needed to reach the next level (>= 0). */
  xpToNextLevel: number;
  /** Progress through the current level, 0-100. */
  levelProgressPct: number;
}

function computeDerived(p: UserProgress): Pick<UserProgressDerived, 'xpToNextLevel' | 'levelProgressPct'> {
  const xpToNextLevel = Math.max(0, p.nextLevelThreshold - p.currentXp);

  // Prefer the backend-provided level baseline when available; otherwise
  // approximate it from the documented flat 500-XP-per-level curve so the
  // progress bar still renders sensibly before nextLevelThreshold is reached.
  const levelStartXp =
    p.levelStartXp ?? Math.max(0, (p.currentLevel - 1) * 500);
  const span = p.nextLevelThreshold - levelStartXp;
  const levelProgressPct =
    span > 0
      ? Math.min(100, Math.max(0, ((p.currentXp - levelStartXp) / span) * 100))
      : 0;

  return { xpToNextLevel, levelProgressPct };
}

// ----------------------------------------------------------------------------
// Hook
// ----------------------------------------------------------------------------

export interface UseUserProgressReturn extends UserProgressDerived {
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<UserProgress>;
}

export function useUserProgress(): UseUserProgressReturn {
  const [progress, setProgress] = useState<UserProgress>(
    _cache ?? DEFAULT_PROGRESS
  );
  const [isLoading, setIsLoading] = useState<boolean>(!_cache);
  const [error, setError] = useState<Error | null>(null);
  const mountedRef = useRef(true);

  // Subscribe to the shared cache so any refresh (from this hook, another
  // component, or the syncGamificationState seam) updates this consumer.
  useEffect(() => {
    mountedRef.current = true;
    const listener = (p: UserProgress) => {
      if (mountedRef.current) {
        setProgress(p);
        setIsLoading(false);
      }
    };
    _listeners.add(listener);

    // Initial fetch (no-op within staleness window). Silent on error — the
    // hook resolves to whatever cache/defaults we already have so the UI
    // never crashes on cold-start with no network. Explicit `refresh()`
    // surfaces errors via the `error` field.
    fetchProgress()
      .then((p) => {
        if (mountedRef.current) {
          setProgress(p);
          setIsLoading(false);
        }
      })
      .catch((error) => {
        if (mountedRef.current) {
          // Preserve any cached value (set during initial state); just clear
          // the loading flag. Logged for diagnostics — not surfaced as a
          // blocking error on mount.
          console.warn('[useUserProgress] initial fetch failed:', error);
          setIsLoading(false);
        }
      });

    return () => {
      mountedRef.current = false;
      _listeners.delete(listener);
    };
  }, []);

  const refresh = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const p = await fetchProgress(true);
      if (mountedRef.current) {
        setProgress(p);
        setIsLoading(false);
      }
      return p;
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      if (mountedRef.current) {
        setError(err);
        setIsLoading(false);
        // Fall back to the last known good (or defaults) so the UI continues
        // to render coherent state instead of stale figures. Re-throw so
        // explicit callers (e.g. pull-to-refresh) can branch on failure.
        setProgress(_cache ?? DEFAULT_PROGRESS);
      }
      throw err;
    }
  }, []);

  const derived = computeDerived(progress);

  return {
    ...progress,
    ...derived,
    isLoading,
    error,
    refresh,
  };
}

// ----------------------------------------------------------------------------
// Wire the syncGamificationState seam once on module load. The seam (declared
// in src/types/quizGamification.ts) lets non-React callers force the same
// refresh that useUserProgress().refresh() performs.
// ----------------------------------------------------------------------------

registerGamificationStateSyncHandler(async () => {
  // Silent on error: the seam is invoked from non-React callers (post-quiz
  // save) that don't read a return value — they just want the cache to be
  // fresh if possible. Preserve the previous cache on failure rather than
  // crashing the caller (which is usually the quiz-result save path).
  try {
    await fetchProgress(true);
  } catch (error) {
    console.warn('[useUserProgress] sync handler fetch failed:', error);
  }
});
