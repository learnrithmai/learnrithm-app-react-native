/** Ids to create in App Store Connect (docs/achievements-setup.md). */
export const GAME_CENTER_ACHIEVEMENT_PREFIX = 'learnrithm.ach.';
export const LEADERBOARD_WEEKLY_XP = 'learnrithm.lb.weekly_xp';
export const LEADERBOARD_LONGEST_STREAK = 'learnrithm.lb.longest_streak';

export function platformAchievementId(id: string): string {
  return `${GAME_CENTER_ACHIEVEMENT_PREFIX}${id}`;
}
