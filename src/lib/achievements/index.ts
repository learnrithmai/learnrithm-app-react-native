/**
 * Achievements: one catalogue, one entry point.
 *
 *   import { reportProgress } from '@/lib/achievements';
 *   reportProgress({ type: 'qotd_answered' });
 *   reportProgress({ type: 'study_lock_session_completed' });
 *
 * reportProgress() updates counters, unlocks each achievement once (the
 * celebration is the existing AchievementUnlockModal, mounted by
 * AchievementUnlockHost), and mirrors progress to Game Center when the build
 * includes it and the student connected it. It never throws.
 */
export { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID, COMEBACK_GAP_DAYS } from './catalogue';
export { listProgress, nextUp, progressFor } from './engine';
export {
  reportProgress,
  getAchievementsState,
  subscribeToAchievements,
  subscribeToUnlocks,
  connectPlatformGames,
  resetAchievementsSession,
} from './store';
export { platformGames } from './platform';
export { attachAchievementTracking, eventFromApiResponse } from './apiEvents';
export {
  LEADERBOARD_WEEKLY_XP,
  LEADERBOARD_LONGEST_STREAK,
  platformAchievementId,
} from './platformIds';
export type * from './types';
