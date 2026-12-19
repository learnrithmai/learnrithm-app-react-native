/**
 * Haptic "moments" that must happen once, not on every render or revisit:
 * the streak celebration for a given day, and moving up the leaderboard.
 * Small AsyncStorage-backed memory; every function is safe to call blindly.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { haptic } from './index';

const STREAK_KEY = 'haptics_streak_moment';
const RANK_KEY = 'haptics_leaderboard_rank';

const dayStamp = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

export type StreakMoment = 'extended' | 'at-risk' | 'none';

/**
 * Streak screen opened. Celebrates the first time today's extended streak
 * (or milestone) is seen; warns once a day while the streak is at risk.
 */
export const playStreakMoment = async (params: {
  streak: number;
  activeToday: boolean;
  atRisk: boolean;
}): Promise<StreakMoment> => {
  try {
    const { streak, activeToday, atRisk } = params;
    const moment: StreakMoment =
      streak > 0 && activeToday ? 'extended' : streak > 0 && atRisk ? 'at-risk' : 'none';
    if (moment === 'none') return 'none';

    const stamp = `${dayStamp()}:${moment}:${streak}`;
    const seen = await AsyncStorage.getItem(STREAK_KEY);
    if (seen === stamp) return 'none';
    await AsyncStorage.setItem(STREAK_KEY, stamp);

    if (moment === 'extended') haptic.celebrate();
    else haptic.warning();
    return moment;
  } catch {
    return 'none';
  }
};

/**
 * Leaderboard loaded with the user's rank. Celebrates when the rank is
 * better (a smaller number) than the last one we saw. Returns true if so.
 */
export const playRankMoment = async (rank: number | null | undefined): Promise<boolean> => {
  try {
    if (!rank || rank < 1) return false;
    const raw = await AsyncStorage.getItem(RANK_KEY);
    const previous = raw ? Number(raw) : NaN;
    if (previous !== rank) await AsyncStorage.setItem(RANK_KEY, String(rank));
    if (Number.isFinite(previous) && rank < previous) {
      haptic.celebrate();
      return true;
    }
    return false;
  } catch {
    return false;
  }
};
