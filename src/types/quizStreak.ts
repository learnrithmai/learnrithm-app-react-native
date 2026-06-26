/**
 * Quiz Streak Tracking Types
 *
 * Comprehensive types for streak tracking, freeze power-ups, and bonus rewards.
 * Tracks consecutive correct answers with gamification elements.
 */

// ============================================================================
// STREAK STATE TYPES
// ============================================================================

export interface QuizStreakState {
  currentStreak: number;
  bestStreak: number;
  streakStartedAt: number | null;
  streakTier: StreakTier;
  totalBonusPoints: number;
  lastAnswerCorrect: boolean;
  lastAnswerTime: number | null;
  freezeActive: boolean;
  freezeRemainingTurns: number;
  totalFreezesUsed: number;
  streakHistory: StreakHistoryEntry[];
  todayStreakCount: number;
  allTimeBestStreak: number;
}

export type StreakTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';

export interface StreakHistoryEntry {
  streakLength: number;
  endedAt: number;
  bonusEarned: number;
  wasFrozen: boolean;
}

// ============================================================================
// STREAK FREEZE POWER-UP TYPES
// ============================================================================

export interface StreakFreeze {
  freezeId: string;
  name: string;
  description: string;
  duration: number; // Number of wrong answers protected
  icon: string;
  rarity: FreezeRarity;
  cost: number;
  quantity: number;
  isActive: boolean;
  activatedAt: number | null;
  expiresAt: number | null;
  cooldown: number; // Cooldown in milliseconds
  lastUsed: number | null;
}

export type FreezeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface FreezeInventory {
  availableFreezes: StreakFreeze[];
  activeFreeze: StreakFreeze | null;
  totalFreezesEarned: number;
  totalFreezesUsed: number;
  lastFreezeReward: number | null;
}

// ============================================================================
// STREAK BONUS TYPES
// ============================================================================

export interface StreakBonus {
  bonusId: string;
  name: string;
  description: string;
  tierRequirement: StreakTier;
  streakRequirement: number;
  bonusMultiplier: number;
  pointsBonus: number;
  icon: string;
  isUnlocked: boolean;
  unlockedAt: number | null;
}

export interface StreakReward {
  points: number;
  multiplier: number;
  tier: StreakTier;
  message: string;
  animationType: 'confetti' | 'stars' | 'fireworks' | 'sparkle';
}

export interface StreakTierBonus {
  tier: StreakTier;
  minStreak: number;
  bonusMultiplier: number;
  specialRewards: string[];
  color: string;
}

// ============================================================================
// STREAK TRACKING CONFIGURATION
// ============================================================================

export interface StreakConfig {
  enableStreakTracking: boolean;
  enableStreakFreezes: boolean;
  enableTierSystem: boolean;
  resetStreakOnWrongAnswer: boolean;
  freezeDurationDefault: number;
  maxFreezesInInventory: number;
  tierThresholds: Record<StreakTier, number>;
  tierBonuses: Record<StreakTier, StreakTierBonus>;
  dailyStreakResetTime: number; // Hour of day (0-23)
}

// ============================================================================
// STREAK ANALYTICS TYPES
// ============================================================================

export interface StreakAnalytics {
  totalStreaksStarted: number;
  totalStreaksCompleted: number;
  averageStreakLength: number;
  longestStreak: number;
  currentDayStreak: number;
  currentWeekStreak: number;
  currentMonthStreak: number;
  totalBonusPointsEarned: number;
  totalFreezesUsed: number;
  mostCommonBreakPoint: number;
  streakCompletionRate: number;
}

export interface StreakSession {
  sessionId: string;
  startTime: number;
  endTime: number | null;
  maxStreak: number;
  finalStreak: number;
  bonusesEarned: number;
  freezesUsed: number;
  questionsAnswered: number;
  correctAnswers: number;
  wrongAnswers: number;
  accuracy: number;
}

// ============================================================================
// STREAK EVENT TYPES
// ============================================================================

export interface StreakEvent {
  eventType: 'streak_started' | 'streak_ended' | 'streak_updated' | 'freeze_activated' | 'freeze_expired' | 'tier_unlocked' | 'bonus_earned';
  timestamp: number;
  streakValue: number;
  tier: StreakTier;
  bonusPoints: number;
  metadata?: Record<string, any>;
}

export interface StreakFreezeActivatedEvent extends StreakEvent {
  eventType: 'freeze_activated';
  freezeType: FreezeRarity;
  duration: number;
}

export interface StreakTierUnlockedEvent extends StreakEvent {
  eventType: 'tier_unlocked';
  newTier: StreakTier;
  previousTier: StreakTier;
  rewards: string[];
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

export interface StreakCalculationResult {
  newStreak: number;
  tier: StreakTier;
  bonusMultiplier: number;
  bonusPoints: number;
  isTierUpgrade: boolean;
  previousTier: StreakTier | null;
}

export interface FreezeActivationResult {
  success: boolean;
  message: string;
  remainingTurns: number;
  activeFreeze: StreakFreeze | null;
}

export const DEFAULT_STREAK_CONFIG: StreakConfig = {
  enableStreakTracking: true,
  enableStreakFreezes: true,
  enableTierSystem: true,
  resetStreakOnWrongAnswer: true,
  freezeDurationDefault: 1,
  maxFreezesInInventory: 5,
  dailyStreakResetTime: 0,
  tierThresholds: {
    bronze: 3,
    silver: 7,
    gold: 12,
    platinum: 20,
    diamond: 30,
  },
  tierBonuses: {
    bronze: {
      tier: 'bronze',
      minStreak: 3,
      bonusMultiplier: 1.2,
      specialRewards: ['Bronze Badge'],
      color: '#CD7F32',
    },
    silver: {
      tier: 'silver',
      minStreak: 7,
      bonusMultiplier: 1.5,
      specialRewards: ['Silver Badge', 'Extra Freeze'],
      color: '#C0C0C0',
    },
    gold: {
      tier: 'gold',
      minStreak: 12,
      bonusMultiplier: 2.0,
      specialRewards: ['Gold Badge', '2x Freeze', 'Bonus Points'],
      color: '#FFD700',
    },
    platinum: {
      tier: 'platinum',
      minStreak: 20,
      bonusMultiplier: 2.5,
      specialRewards: ['Platinum Badge', '3x Freeze', 'Mega Bonus'],
      color: '#E5E4E2',
    },
    diamond: {
      tier: 'diamond',
      minStreak: 30,
      bonusMultiplier: 3.0,
      specialRewards: ['Diamond Badge', 'Unlimited Freeze', 'Ultra Bonus'],
      color: '#B9F2FF',
    },
  },
};

export const INITIAL_STREAK_STATE: QuizStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  streakStartedAt: null,
  streakTier: 'bronze',
  totalBonusPoints: 0,
  lastAnswerCorrect: false,
  lastAnswerTime: null,
  freezeActive: false,
  freezeRemainingTurns: 0,
  totalFreezesUsed: 0,
  streakHistory: [],
  todayStreakCount: 0,
  allTimeBestStreak: 0,
};

export const INITIAL_FREEZE_INVENTORY: FreezeInventory = {
  availableFreezes: [],
  activeFreeze: null,
  totalFreezesEarned: 0,
  totalFreezesUsed: 0,
  lastFreezeReward: null,
};
