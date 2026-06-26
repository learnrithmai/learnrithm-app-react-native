/**
 * Quiz Gamification Types
 *
 * Comprehensive types for quiz-specific gamification features including:
 * - XP rewards and calculations
 * - Level-up celebrations
 * - Achievement unlocks
 * - Daily challenges
 * - Leaderboard integration
 */

// ============================================================================
// XP REWARD TYPES
// ============================================================================

export interface QuizXPReward {
  baseXP: number;
  difficultyBonus: number;
  speedBonus: number;
  streakBonus: number;
  perfectScoreBonus: number;
  totalXP: number;
  breakdown: XPBreakdown;
}

export interface XPBreakdown {
  base: {
    perQuestion: number;
    total: number;
  };
  difficulty: {
    multiplier: number;
    bonus: number;
  };
  speed: {
    threshold: number; // seconds
    actualTime: number; // seconds
    bonus: number;
  };
  streak: {
    currentStreak: number;
    bonusPerStreak: number;
    total: number;
  };
  perfectScore: {
    achieved: boolean;
    bonus: number;
  };
}

export interface LevelUpCelebration {
  previousLevel: number;
  newLevel: number;
  totalXP: number;
  xpForNextLevel: number;
  progressPercentage: number;
  rewards: LevelReward[];
  animationType: 'standard' | 'epic' | 'legendary';
  unlockedAtLevel: string[];
}

export interface LevelReward {
  type: 'badge' | 'title' | 'color' | 'powerup';
  id: string;
  name: string;
  description: string;
  icon?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface XPCalculationParams {
  quizId: string;
  totalQuestions: number;
  correctAnswers: number;
  timeSpent: number; // seconds
  difficulty: 'easy' | 'medium' | 'hard';
  currentStreak: number;
  isPerfectScore: boolean;
  previousAttempts: number;
}

// ============================================================================
// ACHIEVEMENT TYPES
// ============================================================================

export interface QuizAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'completion' | 'performance' | 'streak' | 'speed' | 'social';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlocked: boolean;
  unlockedAt?: string;
  progress: AchievementProgress;
  rewards: AchievementReward[];
  hidden?: boolean; // Secret achievements
}

export interface AchievementProgress {
  current: number;
  required: number;
  percentage: number;
  description?: string;
}

export interface AchievementReward {
  type: 'xp' | 'badge' | 'title' | 'powerup' | 'theme';
  amount?: number;
  id: string;
  name: string;
}

export interface AchievementUnlockEvent {
  achievement: QuizAchievement;
  unlockedAt: string;
  xpEarned: number;
  celebrationShown: boolean;
}

// ============================================================================
// DAILY CHALLENGE TYPES
// ============================================================================

export interface DailyChallenge {
  id: string;
  date: string; // ISO date string
  type: ChallengeType;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  requirements: ChallengeRequirements;
  rewards: ChallengeRewards;
  status: 'available' | 'in_progress' | 'completed' | 'expired';
  progress: ChallengeProgress;
  expiresAt: string;
  timeRemaining: number; // seconds
  attemptsUsed: number;
  maxAttempts: number;
}

export type ChallengeType =
  | 'perfect_score'
  | 'speed_run'
  | 'streak_master'
  | 'topic_specific'
  | 'accuracy_king'
  | 'endurance'
  | 'daily_quiz';

export interface ChallengeRequirements {
  quizId?: string;
  topicId?: string;
  targetScore?: number;
  timeLimit?: number; // seconds
  minAccuracy?: number; // percentage
  minQuestions?: number;
  maxWrongAnswers?: number;
  maintainStreak?: number;
}

export interface ChallengeRewards {
  xp: number;
  achievements?: string[];
  badges?: string[];
  powerups?: string[];
}

export interface ChallengeProgress {
  completedQuizzes: number;
  requiredQuizzes: number;
  bestScore: number;
  targetScore: number;
  currentStreak: number;
  requiredStreak: number;
}

export interface DailyChallengeHistory {
  completed: string[];
  streak: number; // consecutive days completed
  totalCompleted: number;
  bestStreak: number;
  lastCompletedDate?: string;
}

// ============================================================================
// LEADERBOARD INTEGRATION TYPES
// ============================================================================

export interface QuizLeaderboardEntry {
  userId: string;
  userName: string;
  userAvatar?: string;
  quizId: string;
  score: number;
  accuracy: number;
  timeSpent: number;
  completedAt: string;
  rank: number;
  xpEarned: number;
  level: number;
  badges: LeaderboardBadge[];
  trend?: 'up' | 'down' | 'stable' | 'new';
  previousRank?: number;
}

export interface LeaderboardBadge {
  type: 'top_performer' | 'fastest' | 'most_accurate' | 'streak' | 'improvement' | 'level_up';
  title: string;
  description: string;
  icon?: string;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface QuizLeaderboardComparison {
  currentUser: QuizLeaderboardEntry;
  averagePerformance: {
    score: number;
    accuracy: number;
    timeSpent: number;
  };
  topPerformer: QuizLeaderboardEntry;
  rank: number;
  totalParticipants: number;
  percentile: number;
  usersAhead: number;
  usersBehind: number;
  improvement?: {
    previousRank: number;
    currentRank: number;
    change: number;
  };
}

// ============================================================================
// GAMIFICATION STATE TYPES
// ============================================================================

export interface QuizGamificationState {
  // XP & Leveling
  totalXP: number;
  currentLevel: number;
  levelProgress: number;
  xpHistory: XPTransaction[];

  // Achievements
  achievements: QuizAchievement[];
  recentlyUnlocked: AchievementUnlockEvent[];

  // Daily Challenges
  dailyChallenge: DailyChallenge | null;
  challengeHistory: DailyChallengeHistory;

  // Leaderboard
  leaderboardPosition: QuizLeaderboardEntry | null;
  leaderboardComparison: QuizLeaderboardComparison | null;

  // Streak
  currentStreak: number;
  bestStreak: number;
  lastQuizDate: string | null;

  // Stats
  totalQuizzesCompleted: number;
  totalCorrectAnswers: number;
  totalQuestionsAnswered: number;
  averageAccuracy: number;
  totalTimeSpent: number;
}

export interface XPTransaction {
  id: string;
  amount: number;
  source: 'quiz' | 'achievement' | 'challenge' | 'streak' | 'bonus';
  description: string;
  timestamp: string;
  quizId?: string;
  balanceAfter: number;
}

// ============================================================================
// GAMIFICATION ACTIONS
// ============================================================================

export interface GamificationActions {
  // XP Actions
  calculateQuizXP: (params: XPCalculationParams) => QuizXPReward;
  awardXP: (reward: QuizXPReward, quizId: string) => void;
  checkLevelUp: () => LevelUpCelebration | null;

  // Achievement Actions
  checkAchievements: (quizResult: QuizResult) => AchievementUnlockEvent[];
  unlockAchievement: (achievementId: string) => void;
  updateAchievementProgress: (achievementId: string, progress: number) => void;

  // Daily Challenge Actions
  startDailyChallenge: (challengeId: string) => void;
  updateChallengeProgress: (progress: Partial<ChallengeProgress>) => void;
  completeDailyChallenge: (challengeId: string, score: number) => void;
  refreshDailyChallenge: () => void;

  // Leaderboard Actions
  submitToLeaderboard: (quizResult: QuizResult) => Promise<void>;
  fetchLeaderboard: (quizId: string) => Promise<void>;
  fetchLeaderboardComparison: (quizId: string) => Promise<void>;

  // State Actions
  resetDailyProgress: () => void;
  syncGamificationState: () => Promise<void>;
}

export interface QuizResult {
  quizId: string;
  score: number;
  accuracy: number;
  timeSpent: number;
  correctAnswers: number;
  totalQuestions: number;
  difficulty: 'easy' | 'medium' | 'hard';
  isPerfectScore: boolean;
  completedAt: string;
}

// ============================================================================
// GAMIFICATION CONFIGURATION
// ============================================================================

export interface GamificationConfig {
  xp: {
    baseXPPerQuestion: number;
    difficultyMultipliers: {
      easy: number;
      medium: number;
      hard: number;
    };
    speedBonus: {
      enabled: boolean;
      threshold: number; // seconds per question
      bonusPerSecond: number;
    };
    streakBonus: {
      enabled: boolean;
      bonusPerStreak: number;
      maxStreakBonus: number;
    };
    perfectScoreBonus: number;
  };
  levels: {
    xpPerLevel: number;
    milestoneLevels: number[];
    milestoneRewards: LevelReward[];
  };
  achievements: {
    autoUnlockEnabled: boolean;
    celebrationDuration: number; // milliseconds
  };
  dailyChallenges: {
    refreshHour: number; // 0-23
    challengesPerDay: number;
    difficultyScaling: boolean;
  };
  leaderboards: {
    enabled: boolean;
    updateFrequency: number; // milliseconds
    cacheDuration: number; // milliseconds
  };
}

export const DEFAULT_GAMIFICATION_CONFIG: GamificationConfig = {
  xp: {
    baseXPPerQuestion: 10,
    difficultyMultipliers: {
      easy: 1.0,
      medium: 1.5,
      hard: 2.0,
    },
    speedBonus: {
      enabled: true,
      threshold: 30,
      bonusPerSecond: 0.5,
    },
    streakBonus: {
      enabled: true,
      bonusPerStreak: 5,
      maxStreakBonus: 50,
    },
    perfectScoreBonus: 50,
  },
  levels: {
    xpPerLevel: 500,
    milestoneLevels: [5, 10, 15, 20, 25, 50, 75, 100],
    milestoneRewards: [],
  },
  achievements: {
    autoUnlockEnabled: true,
    celebrationDuration: 3000,
  },
  dailyChallenges: {
    refreshHour: 0,
    challengesPerDay: 1,
    difficultyScaling: true,
  },
  leaderboards: {
    enabled: true,
    updateFrequency: 60000,
    cacheDuration: 300000,
  },
};
