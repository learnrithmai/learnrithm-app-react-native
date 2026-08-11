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
 */
function fetchProgress(force = false): Promise<UserProgress> {
  const now = Date.now();
  if (!force && _cache && now - _lastFetch < STALE_MS) {
    return Promise.resolve(_cache);
  }
  if (_inflight) {
    return _inflight;
  }
  _inflight = quizApi
    .getUserProgress()
    .then((p) => {
      _cache = p;
      _lastFetch = Date.now();
      notify(p);
      return p;
    })
    .catch((error) => {
      console.error('[useUserProgress] fetch failed:', error);
      // Preserve whatever we last knew (or defaults) — never throw to callers.
      const fallback = _cache ?? DEFAULT_PROGRESS;
      return fallback;
    })
    .finally(() => {
      _inflight = null;
    });
  return _inflight;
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

    // Initial fetch (no-op within staleness window).
    fetchProgress()
      .then((p) => {
        if (mountedRef.current) {
          setProgress(p);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mountedRef.current) setIsLoading(false);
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
  await fetchProgress(true);
});
