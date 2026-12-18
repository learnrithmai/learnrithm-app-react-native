import { useEffect, useMemo, useState } from 'react';
import { listProgress, nextUp } from '@/lib/achievements/engine';
import { getAchievementsState, subscribeToAchievements } from '@/lib/achievements/store';
import type { AchievementProgressView, AchievementsState } from '@/lib/achievements/types';

export interface UseAchievementsReturn {
  loading: boolean;
  state: AchievementsState | null;
  all: AchievementProgressView[];
  /** The locked achievements closest to unlocking. */
  next: AchievementProgressView[];
  unlockedCount: number;
}

export function useAchievements(nextCount = 3): UseAchievementsReturn {
  const [state, setState] = useState<AchievementsState | null>(null);

  useEffect(() => {
    let alive = true;
    getAchievementsState().then((s) => {
      if (alive) setState(s);
    });
    const unsubscribe = subscribeToAchievements((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return useMemo(() => {
    const all = state ? listProgress(state) : [];
    return {
      loading: state === null,
      state,
      all,
      next: state ? nextUp(state, nextCount) : [],
      unlockedCount: all.filter((a) => a.unlocked).length,
    };
  }, [state, nextCount]);
}
