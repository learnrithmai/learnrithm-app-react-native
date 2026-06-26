/**
 * Quiz XP Utilities
 *
 * Specialized utilities for XP calculation, reward distribution, and level management
 * for quiz gamification features.
 */

import {
  QuizXPReward,
  XPCalculationParams,
  XPBreakdown,
  LevelUpCelebration,
  GamificationConfig,
  DEFAULT_GAMIFICATION_CONFIG,
} from '@/types/quizGamification';

// ============================================================================
// XP CONSTANTS
// ============================================================================

export const XP_PER_LEVEL = 500;
export const BASE_XP_PER_QUESTION = 10;
export const PERFECT_SCORE_BONUS = 50;
export const MAX_STREAK_BONUS = 50;

// ============================================================================
// XP CALCULATION
// ============================================================================

/**
 * Calculate XP rewards for quiz completion with detailed breakdown
 */
export function calculateQuizXP(
  params: XPCalculationParams,
  config: GamificationConfig = DEFAULT_GAMIFICATION_CONFIG
): QuizXPReward {
  const {
    totalQuestions,
    correctAnswers,
    timeSpent,
    difficulty,
    currentStreak,
    isPerfectScore,
  } = params;

  const xpConfig = config.xp;

  // Base XP from correct answers
  const baseTotal = correctAnswers * xpConfig.baseXPPerQuestion;

  // Difficulty bonus
  const difficultyMultiplier = xpConfig.difficultyMultipliers[difficulty];
  const difficultyBonus = Math.round(baseTotal * (difficultyMultiplier - 1));

  // Speed bonus (if enabled)
  let speedBonus = 0;
  let actualTimePerQuestion = 0;
  if (xpConfig.speedBonus.enabled && totalQuestions > 0) {
    actualTimePerQuestion = timeSpent / totalQuestions;
    if (actualTimePerQuestion < xpConfig.speedBonus.threshold) {
      const timeSaved = (xpConfig.speedBonus.threshold - actualTimePerQuestion) * totalQuestions;
      speedBonus = Math.round(timeSaved * xpConfig.speedBonus.bonusPerSecond);
    }
  }

  // Streak bonus (if enabled)
  let streakBonus = 0;
  if (xpConfig.streakBonus.enabled && currentStreak > 0) {
    streakBonus = Math.min(
      currentStreak * xpConfig.streakBonus.bonusPerStreak,
      xpConfig.streakBonus.maxStreakBonus
    );
  }

  // Perfect score bonus
  const perfectScoreBonus = isPerfectScore ? xpConfig.perfectScoreBonus : 0;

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
        perQuestion: xpConfig.baseXPPerQuestion,
        total: baseTotal,
      },
      difficulty: {
        multiplier: difficultyMultiplier,
        bonus: difficultyBonus,
      },
      speed: {
        threshold: xpConfig.speedBonus.threshold,
        actualTime: actualTimePerQuestion,
        bonus: speedBonus,
      },
      streak: {
        currentStreak,
        bonusPerStreak: xpConfig.streakBonus.bonusPerStreak,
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
 * Calculate XP needed for next level
 */
export function getXPForNextLevel(currentLevel: number, xpPerLevel: number = XP_PER_LEVEL): number {
  return currentLevel * xpPerLevel;
}

/**
 * Calculate XP progress towards current level
 */
export function getLevelProgress(currentXP: number, xpPerLevel: number = XP_PER_LEVEL): number {
  const progress = currentXP % xpPerLevel;
  return (progress / xpPerLevel) * 100;
}

/**
 * Get level from total XP
 */
export function getLevelFromXP(xp: number, xpPerLevel: number = XP_PER_LEVEL): number {
  return Math.floor(xp / xpPerLevel) + 1;
}

/**
 * Check if user leveled up and return celebration data
 */
export function checkLevelUp(
  currentXP: number,
  newXP: number,
  currentLevel: number,
  xpPerLevel: number = XP_PER_LEVEL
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

    // Generate rewards for milestone levels
    const rewards = generateLevelRewards(newLevel);

    // Identify what was unlocked at this level
    const unlockedAtLevel = rewards.map(r => r.name);

    return {
      previousLevel,
      newLevel,
      totalXP: newXP,
      xpForNextLevel: newLevel * xpPerLevel,
      progressPercentage,
      rewards,
      animationType,
      unlockedAtLevel,
    };
  }

  return null;
}

/**
 * Calculate time bonus for fast completion
 */
export function calculateTimeBonus(
  timeSpent: number,
  totalQuestions: number,
  threshold: number = 30,
  bonusPerSecond: number = 0.5
): number {
  if (totalQuestions === 0) return 0;

  const timePerQuestion = timeSpent / totalQuestions;
  if (timePerQuestion >= threshold) return 0;

  const timeSaved = (threshold - timePerQuestion) * totalQuestions;
  return Math.round(timeSaved * bonusPerSecond);
}

/**
 * Calculate streak bonus
 */
export function calculateStreakBonus(
  currentStreak: number,
  bonusPerStreak: number = 5,
  maxBonus: number = MAX_STREAK_BONUS
): number {
  if (currentStreak <= 0) return 0;
  return Math.min(currentStreak * bonusPerStreak, maxBonus);
}

/**
 * Calculate difficulty bonus
 */
export function calculateDifficultyBonus(
  baseXP: number,
  difficulty: 'easy' | 'medium' | 'hard',
  multipliers: { easy: number; medium: number; hard: number } = {
    easy: 1.0,
    medium: 1.5,
    hard: 2.0,
  }
): number {
  const multiplier = multipliers[difficulty];
  return Math.round(baseXP * (multiplier - 1));
}

/**
 * Get milestone levels for special rewards
 */
export function getMilestoneLevels(): number[] {
  return [5, 10, 15, 20, 25, 50, 75, 100];
}

/**
 * Check if level is a milestone
 */
export function isMilestoneLevel(level: number): boolean {
  return getMilestoneLevels().includes(level);
}

// ============================================================================
// LEVEL REWARDS
// ============================================================================

/**
 * Generate rewards for reaching a specific level
 */
function generateLevelRewards(level: number) {
  const rewards = [];

  if (level % 5 === 0) {
    rewards.push({
      type: 'badge' as const,
      id: `level-${level}-badge`,
      name: `Level ${level} Badge`,
      description: `Unlocked for reaching level ${level}`,
      rarity: level >= 20 ? 'epic' : level >= 10 ? 'rare' : 'common' as const,
    });
  }

  if (level === 10) {
    rewards.push({
      type: 'title' as const,
      id: 'veteran-learner',
      name: 'Veteran Learner',
      description: 'Unlocked for reaching level 10',
      rarity: 'rare' as const,
    });
  }

  if (level === 25) {
    rewards.push({
      type: 'color' as const,
      id: 'gold-theme',
      name: 'Gold Theme',
      description: 'Unlocked for reaching level 25',
      rarity: 'epic' as const,
    });
  }

  if (level === 50) {
    rewards.push({
      type: 'title' as const,
      id: 'master-learner',
      name: 'Master Learner',
      description: 'Unlocked for reaching level 50',
      rarity: 'legendary' as const,
    });
  }

  return rewards;
}

/**
 * Get reward description for display
 */
export function getRewardDescription(reward: { type: string; name: string }): string {
  switch (reward.type) {
    case 'badge':
      return `Badge: ${reward.name}`;
    case 'title':
      return `Title: ${reward.name}`;
    case 'color':
      return `Theme: ${reward.name}`;
    case 'powerup':
      return `Power-up: ${reward.name}`;
    default:
      return reward.name;
  }
}

// ============================================================================
// XP FORMATTING
// ============================================================================

/**
 * Format XP number for display
 */
export function formatXP(xp: number): string {
  return xp.toLocaleString();
}

/**
 * Format XP progress for display
 */
export function formatXPProgress(current: number, required: number): string {
  return `${formatXP(current)} / ${formatXP(required)} XP`;
}

/**
 * Get XP bar color based on progress
 */
export function getXPBarColor(progress: number): string {
  if (progress >= 100) return '#FFD700'; // Gold
  if (progress >= 75) return '#10B981'; // Green
  if (progress >= 50) return '#3B82F6'; // Blue
  if (progress >= 25) return '#8B5CF6'; // Purple
  return '#6B7280'; // Gray
}

// ============================================================================
// XP VALIDATION
// ============================================================================

/**
 * Validate XP calculation parameters
 */
export function validateXPParams(params: XPCalculationParams): boolean {
  const {
    totalQuestions,
    correctAnswers,
    timeSpent,
    difficulty,
    currentStreak,
    isPerfectScore,
  } = params;

  if (totalQuestions < 0) return false;
  if (correctAnswers < 0 || correctAnswers > totalQuestions) return false;
  if (timeSpent < 0) return false;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) return false;
  if (currentStreak < 0) return false;
  if (typeof isPerfectScore !== 'boolean') return false;

  return true;
}

/**
 * Calculate minimum and maximum possible XP for a quiz
 */
export function getXPRange(params: XPCalculationParams): { min: number; max: number } {
  const { totalQuestions, difficulty } = params;

  // Minimum: no correct answers
  const minParams = { ...params, correctAnswers: 0, isPerfectScore: false, currentStreak: 0 };
  const minResult = calculateQuizXP(minParams);

  // Maximum: all correct with all bonuses
  const maxParams = {
    ...params,
    correctAnswers: totalQuestions,
    isPerfectScore: true,
    currentStreak: 100, // High streak for max bonus
    timeSpent: 1, // Very fast for max speed bonus
  };
  const maxResult = calculateQuizXP(maxParams);

  return {
    min: minResult.totalXP,
    max: maxResult.totalXP,
  };
}
