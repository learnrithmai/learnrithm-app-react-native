/**
 * Quiz Gamification Utilities
 *
 * Core utility functions for quiz gamification features:
 * - XP calculation and rewards
 * - Level-up detection
 * - Achievement checking
 * - Daily challenge generation
 * - Challenge progress tracking
 */

import {
  QuizXPReward,
  XPCalculationParams,
  XPBreakdown,
  LevelUpCelebration,
  QuizAchievement,
  DailyChallenge,
  ChallengeType,
  QuizResult,
  AchievementUnlockEvent,
  DEFAULT_GAMIFICATION_CONFIG,
  GamificationConfig,
  ChallengeProgress,
} from '@/types/quizGamification';

// ============================================================================
// XP CALCULATION
// ============================================================================

/**
 * Calculate XP rewards for quiz completion
 */
export function calculateQuizXP(params: XPCalculationParams, config = DEFAULT_GAMIFICATION_CONFIG.xp): QuizXPReward {
  const {
    totalQuestions,
    correctAnswers,
    timeSpent,
    difficulty,
    currentStreak,
    isPerfectScore,
  } = params;

  // Base XP from correct answers
  const baseTotal = correctAnswers * config.baseXPPerQuestion;

  // Difficulty bonus
  const difficultyMultiplier = config.difficultyMultipliers[difficulty];
  const difficultyBonus = Math.round(baseTotal * (difficultyMultiplier - 1));

  // Speed bonus (if enabled)
  let speedBonus = 0;
  if (config.speedBonus.enabled) {
    const timePerQuestion = timeSpent / totalQuestions;
    if (timePerQuestion < config.speedBonus.threshold) {
      const timeSaved = (config.speedBonus.threshold - timePerQuestion) * totalQuestions;
      speedBonus = Math.round(timeSaved * config.speedBonus.bonusPerSecond);
    }
  }

  // Streak bonus (if enabled)
  let streakBonus = 0;
  if (config.streakBonus.enabled && currentStreak > 0) {
    streakBonus = Math.min(
      currentStreak * config.streakBonus.bonusPerStreak,
      config.streakBonus.maxStreakBonus
    );
  }

  // Perfect score bonus
  const perfectScoreBonus = isPerfectScore ? config.perfectScoreBonus : 0;

  const totalXP = baseTotal + difficultyBonus + speedBonus + streakBonus + perfectScoreBonus;

  return {
    baseXP: baseTotal,
    difficultyBonus,
    speedBonus,
    streakBonus,
    perfectScoreBonus,
    totalXP,
    breakdown: {
      base: {
        perQuestion: config.baseXPPerQuestion,
        total: baseTotal,
      },
      difficulty: {
        multiplier: difficultyMultiplier,
        bonus: difficultyBonus,
      },
      speed: {
        threshold: config.speedBonus.threshold,
        actualTime: timeSpent / totalQuestions,
        bonus: speedBonus,
      },
      streak: {
        currentStreak,
        bonusPerStreak: config.streakBonus.bonusPerStreak,
        total: streakBonus,
      },
      perfectScore: {
        achieved: isPerfectScore,
        bonus: perfectScoreBonus,
      },
    },
  };
}

/**
 * Check if user leveled up and return celebration data
 */
export function checkLevelUp(
  currentXP: number,
  newXP: number,
  currentLevel: number,
  xpPerLevel = 500
): LevelUpCelebration | null {
  const previousLevel = Math.floor(currentXP / xpPerLevel) + 1;
  const newLevel = Math.floor(newXP / xpPerLevel) + 1;

  if (newLevel > previousLevel) {
    const progressInNewLevel = newXP % xpPerLevel;
    const progressPercentage = (progressInNewLevel / xpPerLevel) * 100;

    // Determine animation type based on level
    let animationType: 'standard' | 'epic' | 'legendary' = 'standard';
    if (newLevel >= 10) animationType = 'legendary';
    else if (newLevel >= 5) animationType = 'epic';

    return {
      previousLevel,
      newLevel,
      totalXP: newXP,
      xpForNextLevel: newLevel * xpPerLevel,
      progressPercentage,
      rewards: generateLevelRewards(newLevel),
      animationType,
      unlockedAtLevel: [],
    };
  }

  return null;
}

/**
 * Generate rewards for reaching a specific level
 */
function generateLevelRewards(level: number) {
  const rewards = [];

  if (level % 5 === 0) {
    rewards.push({
      type: 'badge',
      id: `level-${level}-badge`,
      name: `Level ${level} Badge`,
      description: `Unlocked for reaching level ${level}`,
      rarity: level >= 20 ? 'epic' : level >= 10 ? 'rare' : 'common',
    });
  }

  if (level === 10) {
    rewards.push({
      type: 'title',
      id: 'veteran-learner',
      name: 'Veteran Learner',
      description: 'Unlocked for reaching level 10',
      rarity: 'rare',
    });
  }

  if (level === 25) {
    rewards.push({
      type: 'color',
      id: 'gold-theme',
      name: 'Gold Theme',
      description: 'Unlocked for reaching level 25',
      rarity: 'epic',
    });
  }

  return rewards;
}

// ============================================================================
// ACHIEVEMENT CHECKING
// ============================================================================

/**
 * Check and unlock achievements based on quiz results
 */
export function checkAchievements(
  quizResult: QuizResult,
  allAchievements: QuizAchievement[],
  currentStreak: number
): AchievementUnlockEvent[] {
  const unlockedEvents: AchievementUnlockEvent[] = [];
  const now = new Date().toISOString();

  // Clone achievements to avoid mutating original
  const updatedAchievements = allAchievements.map(a => ({ ...a }));

  // First Quiz Achievement
  const firstQuizAchievement = updatedAchievements.find(a => a.id === 'first-quiz');
  if (firstQuizAchievement && !firstQuizAchievement.unlocked) {
    firstQuizAchievement.unlocked = true;
    firstQuizAchievement.unlockedAt = now;
    unlockedEvents.push({
      achievement: firstQuizAchievement,
      unlockedAt: now,
      xpEarned: 10,
      celebrationShown: false,
    });
  }

  // Perfect Score Achievement
  const perfectScoreAchievement = updatedAchievements.find(a => a.id === 'perfect-score');
  if (perfectScoreAchievement && !perfectScoreAchievement.unlocked && quizResult.isPerfectScore) {
    perfectScoreAchievement.unlocked = true;
    perfectScoreAchievement.unlockedAt = now;
    unlockedEvents.push({
      achievement: perfectScoreAchievement,
      unlockedAt: now,
      xpEarned: 50,
      celebrationShown: false,
    });
  }

  // Speed Demon Achievement (complete quiz in under 2 minutes)
  const speedDemonAchievement = updatedAchievements.find(a => a.id === 'speed-demon');
  if (speedDemonAchievement && !speedDemonAchievement.unlocked && quizResult.timeSpent < 120) {
    speedDemonAchievement.unlocked = true;
    speedDemonAchievement.unlockedAt = now;
    unlockedEvents.push({
      achievement: speedDemonAchievement,
      unlockedAt: now,
      xpEarned: 25,
      celebrationShown: false,
    });
  }

  // Streak Master Achievement
  const streakMasterAchievement = updatedAchievements.find(a => a.id === 'streak-master');
  if (streakMasterAchievement && !streakMasterAchievement.unlocked && currentStreak >= 5) {
    streakMasterAchievement.unlocked = true;
    streakMasterAchievement.unlockedAt = now;
    streakMasterAchievement.progress = {
      current: currentStreak,
      required: 5,
      percentage: 100,
    };
    unlockedEvents.push({
      achievement: streakMasterAchievement,
      unlockedAt: now,
      xpEarned: 30,
      celebrationShown: false,
    });
  }

  // Update progress for locked achievements
  updatedAchievements.forEach(achievement => {
    if (achievement.id === 'streak-master' && !achievement.unlocked) {
      achievement.progress = {
        current: currentStreak,
        required: 5,
        percentage: Math.min((currentStreak / 5) * 100, 100),
      };
    }
  });

  return unlockedEvents;
}

// ============================================================================
// DAILY CHALLENGES
// ============================================================================

const CHALLENGE_TYPES: ChallengeType[] = [
  'perfect_score',
  'speed_run',
  'streak_master',
  'accuracy_king',
  'daily_quiz',
];

/**
 * Generate a new daily challenge
 */
export function generateDailyChallenge(date: Date, streak = 0): DailyChallenge {
  const challengeIndex = Math.floor(Math.random() * CHALLENGE_TYPES.length);
  const type = CHALLENGE_TYPES[challengeIndex];

  const challenge = createChallengeByType(type, streak);

  // Set expiration to midnight of next day
  const expiresAt = new Date(date);
  expiresAt.setHours(24, 0, 0, 0);

  return {
    ...challenge,
    id: `daily-${date.getTime()}-${type}`,
    date: date.toISOString(),
    expiresAt: expiresAt.toISOString(),
    timeRemaining: Math.floor((expiresAt.getTime() - date.getTime()) / 1000),
  };
}

/**
 * Create challenge configuration by type
 */
function createChallengeByType(type: ChallengeType, streak: number): Omit<DailyChallenge, 'id' | 'date' | 'expiresAt' | 'timeRemaining'> {
  const baseChallenge = {
    attemptsUsed: 0,
    maxAttempts: 3,
  };

  // Scale difficulty based on streak
  const streakBasedDifficulty = streak >= 10 ? 'hard' : streak >= 5 ? 'medium' : 'easy';

  // Override specific challenge types with their inherent difficulty
  const typeBasedDifficulty: Record<ChallengeType, string> = {
    'perfect_score': difficulty,
    'speed_run': 'medium',
    'streak_master': 'hard',
    'accuracy_king': 'medium',
    'daily_quiz': 'easy',
    'topic_specific': difficulty,
    'endurance': difficulty,
  };

  switch (type) {
    case 'perfect_score':
      return {
        ...baseChallenge,
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz today',
        difficulty: streakBasedDifficulty,
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
          achievements: ['perfect-score'],
        },
        status: 'available',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
      };

    case 'speed_run':
      return {
        ...baseChallenge,
        type: 'speed_run',
        title: 'Speed Run Challenge',
        description: 'Complete any quiz in under 2 minutes',
        difficulty: 'medium',
        requirements: {
          timeLimit: 120,
        },
        rewards: {
          xp: 75,
          achievements: ['speed-demon'],
        },
        status: 'available',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
      };

    case 'streak_master':
      return {
        ...baseChallenge,
        type: 'streak_master',
        title: 'Streak Master Challenge',
        description: 'Maintain a 5-quiz streak',
        difficulty: 'hard',
        requirements: {
          maintainStreak: 5,
        },
        rewards: {
          xp: 150,
          achievements: ['streak-master'],
        },
        status: 'available',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 5,
        },
      };

    case 'accuracy_king':
      return {
        ...baseChallenge,
        type: 'accuracy_king',
        title: 'Accuracy King Challenge',
        description: 'Achieve 90%+ accuracy on any quiz',
        difficulty: streakBasedDifficulty >= 'medium' ? streakBasedDifficulty : 'medium',
        requirements: {
          minAccuracy: 90,
        },
        rewards: {
          xp: 80,
        },
        status: 'available',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 90,
          currentStreak: 0,
          requiredStreak: 0,
        },
      };

    case 'daily_quiz':
    default:
      return {
        ...baseChallenge,
        type: 'daily_quiz',
        title: 'Daily Quiz Challenge',
        description: 'Complete any quiz today',
        difficulty: streakBasedDifficulty,
        requirements: {
          minQuestions: 5,
        },
        rewards: {
          xp: 50,
        },
        status: 'available',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
      };
  }
}

/**
 * Update challenge progress
 */
export function updateChallengeProgress(
  challenge: DailyChallenge,
  progressUpdate: Partial<ChallengeProgress>
): DailyChallenge {
  const updatedProgress = {
    ...challenge.progress,
    ...progressUpdate,
  };

  let newStatus = challenge.status;

  // Check if challenge should be marked as completed
  if (challenge.status === 'in_progress' || challenge.status === 'available') {
    if (challenge.type === 'perfect_score' && updatedProgress.bestScore >= 100) {
      newStatus = 'completed';
    } else if (challenge.type === 'speed_run' && updatedProgress.completedQuizzes > 0) {
      newStatus = 'completed';
    } else if (challenge.type === 'streak_master' && updatedProgress.currentStreak >= 5) {
      newStatus = 'completed';
    } else if (challenge.type === 'accuracy_king' && updatedProgress.bestScore >= 90) {
      newStatus = 'completed';
    } else if (challenge.type === 'daily_quiz' && updatedProgress.completedQuizzes >= 1) {
      newStatus = 'completed';
    }
  }

  // Increment attempts used
  const newAttemptsUsed = challenge.attemptsUsed + 1;

  // Check if attempts exhausted
  if (newAttemptsUsed >= challenge.maxAttempts && newStatus !== 'completed') {
    newStatus = 'expired';
  }

  return {
    ...challenge,
    progress: updatedProgress,
    status: newStatus,
    attemptsUsed: newAttemptsUsed,
  };
}

/**
 * Check if a challenge is expired
 */
export function isChallengeExpired(challenge: DailyChallenge): boolean {
  const now = new Date().getTime();
  const expiresAt = new Date(challenge.expiresAt).getTime();
  return now >= expiresAt;
}

/**
 * Get remaining time for challenge (in seconds)
 */
export function getChallengeTimeRemaining(challenge: DailyChallenge): number {
  const now = new Date().getTime();
  const expiresAt = new Date(challenge.expiresAt).getTime();
  return Math.max(0, Math.floor((expiresAt - now) / 1000));
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Format time remaining as readable string
 */
export function formatTimeRemaining(seconds: number): string {
  if (seconds <= 0) return 'Expired';

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
}

/**
 * Calculate XP needed for next level
 */
export function getXPForNextLevel(currentLevel: number, xpPerLevel = 500): number {
  return currentLevel * xpPerLevel;
}

/**
 * Calculate level progress percentage
 */
export function getLevelProgress(currentXP: number, xpPerLevel = 500): number {
  const progress = currentXP % xpPerLevel;
  return (progress / xpPerLevel) * 100;
}

/**
 * Get total level from XP
 */
export function getLevelFromXP(xp: number, xpPerLevel = 500): number {
  return Math.floor(xp / xpPerLevel) + 1;
}
