/**
 * Streak Tracker Utility Functions
 *
 * Core utilities for streak tracking, bonus calculation, freeze management,
 * and tier progression.
 */

import {
  QuizStreakState,
  StreakTier,
  StreakFreeze,
  FreezeInventory,
  StreakConfig,
  StreakCalculationResult,
  FreezeActivationResult,
  StreakReward,
  StreakTierBonus,
  StreakHistoryEntry,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';

// ============================================================================
// STREAK CALCULATION FUNCTIONS
// ============================================================================

/**
 * Calculate the new streak value after a quiz answer
 */
export function calculateStreakUpdate(
  currentStreak: number,
  isCorrect: boolean,
  freezeActive: boolean
): number {
  if (isCorrect) {
    return currentStreak + 1;
  }

  // Wrong answer handling
  if (freezeActive) {
    // Streak is protected by freeze - doesn't reset
    return currentStreak;
  }

  // Wrong answer without freeze - streak resets
  return 0;
}

/**
 * Calculate streak tier based on current streak value
 */
export function calculateStreakTier(streak: number, config: StreakConfig = DEFAULT_STREAK_CONFIG): StreakTier {
  const { tierThresholds } = config;

  if (streak >= tierThresholds.diamond) return 'diamond';
  if (streak >= tierThresholds.platinum) return 'platinum';
  if (streak >= tierThresholds.gold) return 'gold';
  if (streak >= tierThresholds.silver) return 'silver';
  return 'bronze';
}

/**
 * Check if streak tier has upgraded
 */
export function hasTierUpgrade(
  newTier: StreakTier,
  previousTier: StreakTier
): boolean {
  const tierOrder: StreakTier[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
  const newIndex = tierOrder.indexOf(newTier);
  const previousIndex = tierOrder.indexOf(previousTier);
  return newIndex > previousIndex;
}

/**
 * Calculate comprehensive streak update result
 */
export function calculateStreakResult(
  currentStreak: number,
  isCorrect: boolean,
  currentTier: StreakTier,
  freezeActive: boolean,
  config: StreakConfig = DEFAULT_STREAK_CONFIG
): StreakCalculationResult {
  const newStreak = calculateStreakUpdate(currentStreak, isCorrect, freezeActive);
  const tier = calculateStreakTier(newStreak, config);
  const tierBonus = config.tierBonuses[tier];
  const isTierUpgrade = hasTierUpgrade(tier, currentTier);

  return {
    newStreak,
    tier,
    bonusMultiplier: tierBonus.bonusMultiplier,
    bonusPoints: 0, // Will be calculated based on base points
    isTierUpgrade,
    previousTier: isTierUpgrade ? currentTier : null,
  };
}

// ============================================================================
// BONUS CALCULATION FUNCTIONS
// ============================================================================

/**
 * Calculate bonus points for a streak
 */
export function calculateBonusPoints(
  basePoints: number,
  streak: number,
  tier: StreakTier,
  config: StreakConfig = DEFAULT_STREAK_CONFIG
): number {
  const tierBonus = config.tierBonuses[tier];
  const streakMultiplier = 1 + (streak * 0.1); // 10% bonus per streak point
  const totalMultiplier = tierBonus.bonusMultiplier * streakMultiplier;
  return Math.round(basePoints * (totalMultiplier - 1)); // Return bonus amount only
}

/**
 * Calculate total points including streak bonus
 */
export function calculateTotalPoints(
  basePoints: number,
  streak: number,
  tier: StreakTier,
  config: StreakConfig = DEFAULT_STREAK_CONFIG
): number {
  const tierBonus = config.tierBonuses[tier];
  const streakMultiplier = 1 + (streak * 0.1);
  const totalMultiplier = tierBonus.bonusMultiplier * streakMultiplier;
  return Math.round(basePoints * totalMultiplier);
}

/**
 * Generate streak reward object
 */
export function generateStreakReward(
  streak: number,
  tier: StreakTier,
  basePoints: number,
  config: StreakConfig = DEFAULT_STREAK_CONFIG
): StreakReward {
  const tierBonus = config.tierBonuses[tier];
  const bonusPoints = calculateBonusPoints(basePoints, streak, tier, config);
  const totalPoints = calculateTotalPoints(basePoints, streak, tier, config);

  // Determine animation type based on tier
  const animationTypes = {
    bronze: 'confetti' as const,
    silver: 'stars' as const,
    gold: 'fireworks' as const,
    platinum: 'sparkle' as const,
    diamond: 'fireworks' as const,
  };

  return {
    points: totalPoints,
    multiplier: tierBonus.bonusMultiplier,
    tier,
    message: generateStreakMessage(streak, tier),
    animationType: animationTypes[tier],
  };
}

/**
 * Generate congratulatory message for streak
 */
export function generateStreakMessage(streak: number, tier: StreakTier): string {
  if (streak === 0) return 'Keep going!';

  const tierMessages = {
    bronze: ['Nice streak!', 'Keep it up!', 'You\'re on fire!'],
    silver: ['Impressive!', 'Fantastic!', 'Amazing run!'],
    gold: ['Incredible!', 'Unstoppable!', 'Masterful!'],
    platinum: ['Legendary!', 'Phenomenal!', 'Godlike!'],
    diamond: ['Divine!', 'Transcendent!', 'Unreal!'],
  };

  const messages = tierMessages[tier];
  return messages[Math.floor(Math.random() * messages.length)];
}

// ============================================================================
// FREEZE MANAGEMENT FUNCTIONS
// ============================================================================

/**
 * Check if a freeze can be activated
 */
export function canActivateFreeze(
  inventory: FreezeInventory,
  freezeId?: string
): FreezeActivationResult {
  // Check if freeze is already active
  if (inventory.activeFreeze) {
    return {
      success: false,
      message: 'A freeze is already active',
      remainingTurns: inventory.activeFreeze.duration,
      activeFreeze: inventory.activeFreeze,
    };
  }

  // Find the freeze to activate
  const freezeToActivate = freezeId
    ? inventory.availableFreezes.find((f) => f.freezeId === freezeId)
    : inventory.availableFreezes[0];

  if (!freezeToActivate) {
    return {
      success: false,
      message: 'No freezes available',
      remainingTurns: 0,
      activeFreeze: null,
    };
  }

  // Check cooldown
  if (freezeToActivate.lastUsed && freezeToActivate.cooldown > 0) {
    const timeSinceLastUse = Date.now() - freezeToActivate.lastUsed;
    if (timeSinceLastUse < freezeToActivate.cooldown) {
      return {
        success: false,
        message: `Freeze on cooldown. Available in ${Math.ceil((freezeToActivate.cooldown - timeSinceLastUse) / 1000)} seconds`,
        remainingTurns: 0,
        activeFreeze: null,
      };
    }
  }

  return {
    success: true,
    message: 'Freeze activated successfully',
    remainingTurns: freezeToActivate.duration,
    activeFreeze: freezeToActivate,
  };
}

/**
 * Activate a streak freeze
 */
export function activateFreeze(
  inventory: FreezeInventory,
  freezeId?: string
): { success: boolean; inventory: FreezeInventory; result: FreezeActivationResult } {
  const activationResult = canActivateFreeze(inventory, freezeId);

  if (!activationResult.success || !activationResult.activeFreeze) {
    return { success: false, inventory, result: activationResult };
  }

  const updatedFreezes = inventory.availableFreezes.map((freeze) => {
    if (freeze.freezeId === activationResult.activeFreeze!.freezeId) {
      return {
        ...freeze,
        isActive: true,
        activatedAt: Date.now(),
        quantity: freeze.quantity - 1,
      };
    }
    return freeze;
  });

  const updatedInventory: FreezeInventory = {
    ...inventory,
    availableFreezes: updatedFreezes.filter((f) => f.quantity > 0),
    activeFreeze: {
      ...activationResult.activeFreeze,
      isActive: true,
      activatedAt: Date.now(),
    },
  };

  return {
    success: true,
    inventory: updatedInventory,
    result: activationResult,
  };
}

/**
 * Process a wrong answer with freeze active
 */
export function processWrongAnswerWithFreeze(
  inventory: FreezeInventory
): { inventory: FreezeInventory; freezeExpired: boolean } {
  if (!inventory.activeFreeze) {
    return { inventory, freezeExpired: false };
  }

  const remainingTurns = inventory.activeFreeze.duration - 1;

  if (remainingTurns <= 0) {
    // Freeze expires
    return {
      inventory: {
        ...inventory,
        activeFreeze: null,
        totalFreezesUsed: inventory.totalFreezesUsed + 1,
      },
      freezeExpired: true,
    };
  }

  // Decrease remaining turns
  return {
    inventory: {
      ...inventory,
      activeFreeze: {
        ...inventory.activeFreeze,
        duration: remainingTurns,
      },
    },
    freezeExpired: false,
  };
}

/**
 * Award a streak freeze power-up
 */
export function awardFreeze(
  inventory: FreezeInventory,
  freeze: StreakFreeze
): FreezeInventory {
  // Check if freeze already exists in inventory
  const existingFreezeIndex = inventory.availableFreezes.findIndex(
    (f) => f.freezeId === freeze.freezeId
  );

  let updatedFreezes: StreakFreeze[];

  if (existingFreezeIndex >= 0) {
    // Update existing freeze quantity
    updatedFreezes = inventory.availableFreezes.map((f, index) =>
      index === existingFreezeIndex
        ? { ...f, quantity: f.quantity + 1 }
        : f
    );
  } else {
    // Add new freeze
    updatedFreezes = [...inventory.availableFreezes, { ...freeze, quantity: 1 }];
  }

  return {
    ...inventory,
    availableFreezes: updatedFreezes,
    totalFreezesEarned: inventory.totalFreezesEarned + 1,
  };
}

// ============================================================================
// STREAK VALIDATION FUNCTIONS
// ============================================================================

/**
 * Check if streak should be reset based on time
 */
export function shouldResetStreak(lastAnswerTime: number | null, maxInactivity: number = 24 * 60 * 60 * 1000): boolean {
  if (!lastAnswerTime) return false;
  return Date.now() - lastAnswerTime > maxInactivity;
}

/**
 * Check if daily streak should reset
 */
export function shouldResetDailyStreak(lastAnswerTime: number | null, resetHour: number = 0): boolean {
  if (!lastAnswerTime) return false;

  const lastAnswerDate = new Date(lastAnswerTime);
  const currentDate = new Date();

  // Check if we're on a different day
  if (lastAnswerDate.getDate() !== currentDate.getDate()) {
    return true;
  }

  // Check if it's past the reset hour on the same day
  if (currentDate.getHours() >= resetHour && lastAnswerDate.getHours() < resetHour) {
    return true;
  }

  return false;
}

// ============================================================================
// STREAK HISTORY FUNCTIONS
// ============================================================================

/**
 * Create a streak history entry
 */
export function createStreakHistoryEntry(
  streakLength: number,
  wasFrozen: boolean,
  bonusEarned: number
): StreakHistoryEntry {
  return {
    streakLength,
    endedAt: Date.now(),
    bonusEarned,
    wasFrozen,
  };
}

/**
 * Calculate streak statistics from history
 */
export function calculateStreakStats(history: StreakHistoryEntry[]) {
  if (history.length === 0) {
    return {
      totalStreaks: 0,
      averageStreakLength: 0,
      longestStreak: 0,
      totalBonusesEarned: 0,
      frozenStreaks: 0,
    };
  }

  const totalStreaks = history.length;
  const averageStreakLength = history.reduce((sum, entry) => sum + entry.streakLength, 0) / totalStreaks;
  const longestStreak = Math.max(...history.map((entry) => entry.streakLength));
  const totalBonusesEarned = history.reduce((sum, entry) => sum + entry.bonusEarned, 0);
  const frozenStreaks = history.filter((entry) => entry.wasFrozen).length;

  return {
    totalStreaks,
    averageStreakLength,
    longestStreak,
    totalBonusesEarned,
    frozenStreaks,
  };
}

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

export const streakUtils = {
  calculateStreakUpdate,
  calculateStreakTier,
  hasTierUpgrade,
  calculateStreakResult,
  calculateBonusPoints,
  calculateTotalPoints,
  generateStreakReward,
  generateStreakMessage,
  canActivateFreeze,
  activateFreeze,
  processWrongAnswerWithFreeze,
  awardFreeze,
  shouldResetStreak,
  shouldResetDailyStreak,
  createStreakHistoryEntry,
  calculateStreakStats,
};
