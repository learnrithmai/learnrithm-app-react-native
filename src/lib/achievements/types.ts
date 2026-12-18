/**
 * Achievements layer types. See index.ts for the public surface.
 */

/** Counters every achievement rule reads from. Persisted per user. */
export interface AchievementStats {
  quizzesCreated: number;
  quizzesCompleted: number;
  perfectScores: number;
  coursesCreated: number;
  coursesCompleted: number;
  /** Daily learning streak as reported by the backend. */
  currentStreak: number;
  bestStreak: number;
  /** Consecutive days with at least one exam-prep (past-question) quiz. */
  examPrepStreak: number;
  bestExamPrepStreak: number;
  /** Consecutive days the question of the day was answered. */
  qotdStreak: number;
  bestQotdStreak: number;
  onTimeAssignments: number;
  studyLockSessions: number;
  /** Times the student came back after COMEBACK_GAP_DAYS or more away. */
  comebacks: number;
}

export type AchievementStatKey = keyof AchievementStats;

export type AchievementCategory =
  | 'quizzes'
  | 'courses'
  | 'streaks'
  | 'exam-prep'
  | 'assignments'
  | 'daily'
  | 'focus';

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  /** Ionicons glyph name (grid tiles). */
  icon: string;
  /** Emoji shown by the existing AchievementUnlockModal. */
  emoji: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  /** Progress rule: unlocked when stats[stat] >= target. */
  stat: AchievementStatKey;
  target: number;
  /** Game Center point value (1-100, catalogue total must stay <= 1000). */
  points: number;
}

export interface AchievementProgressView extends AchievementDefinition {
  current: number;
  /** 0..1 */
  fraction: number;
  unlocked: boolean;
  unlockedAt?: string;
}

/** Things the app tells the achievements layer about. */
export type AchievementEvent =
  | { type: 'quiz_created'; examPrep?: boolean }
  | { type: 'quiz_completed'; score: number; total: number; examPrep?: boolean }
  | { type: 'course_created' }
  | { type: 'course_completed'; courseId?: string }
  | { type: 'assignment_submitted'; onTime: boolean }
  | { type: 'qotd_answered' }
  | { type: 'study_lock_session_completed' }
  | {
      type: 'progress_synced';
      currentStreak: number;
      bestStreak?: number;
      totalXp?: number;
      totalQuizzesCompleted?: number;
    };

/** Everything persisted for one user. */
export interface AchievementsState {
  version: 1;
  stats: AchievementStats;
  /** achievement id -> ISO unlock time */
  unlocked: Record<string, string>;
  /** False until the first backend sync; unlocks before/at it are silent. */
  seeded: boolean;
  lastActiveDay?: string;
  lastExamPrepDay?: string;
  lastQotdDay?: string;
  completedCourseIds: string[];
  /** Weekly XP leaderboard bookkeeping. */
  weekKey?: string;
  weekStartXp?: number;
  weeklyXp: number;
  /** The student connected Game Center from the Achievements screen. */
  platformOptIn: boolean;
}

export interface UnlockNotice {
  definition: AchievementDefinition;
  unlockedAt: string;
}
