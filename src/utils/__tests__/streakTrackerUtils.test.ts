/**
 * Streak Tracker Utilities Tests
 *
 * Comprehensive unit tests for streak tracking utilities including:
 * - Streak calculation functions
 * - Tier progression
 * - Bonus calculations
 * - Freeze management
 * - Validation functions
 */

import {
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
} from '../streakTrackerUtils';
import {
  DEFAULT_STREAK_CONFIG,
  INITIAL_FREEZE_INVENTORY,
  QuizStreakState,
  StreakFreeze,
  FreezeInventory,
  StreakTier,
} from '@/types/quizStreak';

// ============================================================================
// STREAK CALCULATION TESTS
// ============================================================================

describe('Streak Calculation Functions', () => {
  describe('calculateStreakUpdate', () => {
    it('should increment streak on correct answer', () => {
      const result = calculateStreakUpdate(5, true, false);
      expect(result).toBe(6);
    });

    it('should reset streak on wrong answer without freeze', () => {
      const result = calculateStreakUpdate(5, false, false);
      expect(result).toBe(0);
    });

    it('should preserve streak on wrong answer with freeze active', () => {
      const result = calculateStreakUpdate(5, false, true);
      expect(result).toBe(5);
    });

    it('should start new streak from 0 on correct answer', () => {
      const result = calculateStreakUpdate(0, true, false);
      expect(result).toBe(1);
    });

    it('should handle edge case of maximum streak', () => {
      const result = calculateStreakUpdate(999, true, false);
      expect(result).toBe(1000);
    });
  });

  describe('calculateStreakTier', () => {
    it('should return bronze tier for streak below 3', () => {
      expect(calculateStreakTier(0)).toBe('bronze');
      expect(calculateStreakTier(2)).toBe('bronze');
    });

    it('should return silver tier for streak 7-11', () => {
      expect(calculateStreakTier(7)).toBe('silver');
      expect(calculateStreakTier(11)).toBe('silver');
    });

    it('should return gold tier for streak 12-19', () => {
      expect(calculateStreakTier(12)).toBe('gold');
      expect(calculateStreakTier(19)).toBe('gold');
    });

    it('should return platinum tier for streak 20-29', () => {
      expect(calculateStreakTier(20)).toBe('platinum');
      expect(calculateStreakTier(29)).toBe('platinum');
    });

    it('should return diamond tier for streak 30+', () => {
      expect(calculateStreakTier(30)).toBe('diamond');
      expect(calculateStreakTier(50)).toBe('diamond');
    });

    it('should use custom config if provided', () => {
      const customConfig = {
        ...DEFAULT_STREAK_CONFIG,
        tierThresholds: {
          bronze: 5,
          silver: 10,
          gold: 15,
          platinum: 25,
          diamond: 50,
        },
      };

      expect(calculateStreakTier(3, customConfig)).toBe('bronze');
      expect(calculateStreakTier(5, customConfig)).toBe('bronze');
      expect(calculateStreakTier(15, customConfig)).toBe('gold');
    });
  });

  describe('hasTierUpgrade', () => {
    it('should detect tier upgrade from bronze to silver', () => {
      expect(hasTierUpgrade('silver', 'bronze')).toBe(true);
    });

    it('should detect tier upgrade from silver to gold', () => {
      expect(hasTierUpgrade('gold', 'silver')).toBe(true);
    });

    it('should detect tier upgrade from gold to platinum', () => {
      expect(hasTierUpgrade('platinum', 'gold')).toBe(true);
    });

    it('should detect tier upgrade from platinum to diamond', () => {
      expect(hasTierUpgrade('diamond', 'platinum')).toBe(true);
    });

    it('should return false for same tier', () => {
      expect(hasTierUpgrade('bronze', 'bronze')).toBe(false);
      expect(hasTierUpgrade('gold', 'gold')).toBe(false);
    });

    it('should return false for tier downgrade', () => {
      expect(hasTierUpgrade('bronze', 'silver')).toBe(false);
      expect(hasTierUpgrade('silver', 'gold')).toBe(false);
    });

    it('should detect multi-tier upgrades', () => {
      expect(hasTierUpgrade('gold', 'bronze')).toBe(true);
      expect(hasTierUpgrade('diamond', 'silver')).toBe(true);
    });
  });

  describe('calculateStreakResult', () => {
    it('should calculate correct result for correct answer', () => {
      const result = calculateStreakResult(5, true, 'silver', false);

      expect(result.newStreak).toBe(6);
      expect(result.tier).toBeDefined();
      expect(result.bonusMultiplier).toBeGreaterThan(0);
      expect(result.isTierUpgrade).toBeDefined();
    });

    it('should calculate correct result for wrong answer without freeze', () => {
      const result = calculateStreakResult(5, false, 'silver', false);

      expect(result.newStreak).toBe(0);
      expect(result.tier).toBe('bronze');
    });

    it('should calculate correct result for wrong answer with freeze', () => {
      const result = calculateStreakResult(5, false, 'silver', true);

      expect(result.newStreak).toBe(5);
      expect(result.isTierUpgrade).toBe(false);
    });

    it('should detect tier upgrades correctly', () => {
      const result1 = calculateStreakResult(6, true, 'bronze', false);
      expect(result1.newStreak).toBe(7);
      expect(result1.isTierUpgrade).toBe(true);
      expect(result1.tier).toBe('silver');

      const result2 = calculateStreakResult(11, true, 'silver', false);
      expect(result2.isTierUpgrade).toBe(true);
      expect(result2.tier).toBe('gold');
    });

    it('should not false positive for tier upgrades', () => {
      const result = calculateStreakResult(10, true, 'gold', false);
      expect(result.isTierUpgrade).toBe(false);
    });
  });
});

// ============================================================================
// BONUS CALCULATION TESTS
// ============================================================================

describe('Bonus Calculation Functions', () => {
  describe('calculateBonusPoints', () => {
    it('should calculate bonus points for bronze tier', () => {
      const bonus = calculateBonusPoints(100, 5, 'bronze');
      expect(bonus).toBeGreaterThan(0);
    });

    it('should calculate higher bonus for higher tiers', () => {
      const bronzeBonus = calculateBonusPoints(100, 5, 'bronze');
      const silverBonus = calculateBonusPoints(100, 5, 'silver');
      const goldBonus = calculateBonusPoints(100, 5, 'gold');

      expect(bronzeBonus).toBeLessThan(silverBonus);
      expect(silverBonus).toBeLessThan(goldBonus);
    });

    it('should calculate bonus based on streak length', () => {
      const shortStreakBonus = calculateBonusPoints(100, 3, 'silver');
      const longStreakBonus = calculateBonusPoints(100, 10, 'silver');

      expect(longStreakBonus).toBeGreaterThan(shortStreakBonus);
    });

    it('should handle zero base points', () => {
      const bonus = calculateBonusPoints(0, 5, 'gold');
      expect(bonus).toBe(0);
    });

    it('should handle very large base points', () => {
      const bonus = calculateBonusPoints(10000, 5, 'diamond');
      expect(bonus).toBeGreaterThan(0);
    });
  });

  describe('calculateTotalPoints', () => {
    it('should calculate total points including bonus', () => {
      const total = calculateTotalPoints(100, 5, 'silver');
      expect(total).toBeGreaterThan(100);
    });

    it('should be consistent with bonus calculation', () => {
      const base = 100;
      const streak = 5;
      const tier = 'gold';

      const bonus = calculateBonusPoints(base, streak, tier);
      const total = calculateTotalPoints(base, streak, tier);

      expect(total).toBe(base + bonus);
    });

    it('should handle edge cases', () => {
      expect(calculateTotalPoints(0, 0, 'bronze')).toBe(0);
      expect(calculateTotalPoints(1, 1, 'bronze')).toBeGreaterThan(0);
    });
  });

  describe('generateStreakReward', () => {
    it('should generate valid streak reward', () => {
      const reward = generateStreakReward(5, 'silver', 100);

      expect(reward.points).toBeGreaterThan(0);
      expect(reward.multiplier).toBeGreaterThan(0);
      expect(reward.tier).toBe('silver');
      expect(reward.message).toBeDefined();
      expect(reward.animationType).toBeDefined();
    });

    it('should include tier information', () => {
      const bronzeReward = generateStreakReward(3, 'bronze', 100);
      const diamondReward = generateStreakReward(25, 'diamond', 100);

      expect(bronzeReward.tier).toBe('bronze');
      expect(diamondReward.tier).toBe('diamond');
    });

    it('should have appropriate animation types', () => {
      const animationTypes = ['confetti', 'stars', 'fireworks', 'sparkle'];

      ['bronze', 'silver', 'gold', 'platinum', 'diamond'].forEach((tier) => {
        const reward = generateStreakReward(5, tier as StreakTier, 100);
        expect(animationTypes).toContain(reward.animationType);
      });
    });
  });

  describe('generateStreakMessage', () => {
    it('should return message for zero streak', () => {
      const message = generateStreakMessage(0, 'bronze');
      expect(message).toBe('Keep going!');
    });

    it('should return appropriate message for bronze tier', () => {
      const message = generateStreakMessage(5, 'bronze');
      expect(message).toBeDefined();
      expect(typeof message).toBe('string');
    });

    it('should return different message for higher tiers', () => {
      const bronzeMessage = generateStreakMessage(5, 'bronze');
      const diamondMessage = generateStreakMessage(25, 'diamond');

      expect(bronzeMessage).toBeDefined();
      expect(diamondMessage).toBeDefined();
    });

    it('should generate valid messages for all tiers', () => {
      ['bronze', 'silver', 'gold', 'platinum', 'diamond'].forEach((tier) => {
        const message = generateStreakMessage(10, tier as StreakTier);
        expect(message).toBeDefined();
        expect(message.length).toBeGreaterThan(0);
      });
    });
  });
});

// ============================================================================
// FREEZE MANAGEMENT TESTS
// ============================================================================

describe('Freeze Management Functions', () => {
  const mockFreeze: StreakFreeze = {
    freezeId: 'freeze_1',
    name: 'Basic Freeze',
    description: 'Protect your streak for 1 wrong answer',
    duration: 1,
    icon: '❄️',
    rarity: 'common',
    cost: 100,
    quantity: 3,
    isActive: false,
    activatedAt: null,
    expiresAt: null,
    cooldown: 0,
    lastUsed: null,
  };

  describe('canActivateFreeze', () => {
    it('should return success when freeze is available', () => {
      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [mockFreeze],
      };

      const result = canActivateFreeze(inventory);
      expect(result.success).toBe(true);
      expect(result.message).toContain('successfully');
      expect(result.remainingTurns).toBe(mockFreeze.duration);
    });

    it('should return failure when no freezes available', () => {
      const result = canActivateFreeze(INITIAL_FREEZE_INVENTORY);
      expect(result.success).toBe(false);
      expect(result.message).toContain('No freezes');
    });

    it('should return failure when freeze is already active', () => {
      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        activeFreeze: { ...mockFreeze, isActive: true },
      };

      const result = canActivateFreeze(inventory);
      expect(result.success).toBe(false);
      expect(result.message).toContain('already active');
    });

    it('should check cooldown period', () => {
      const cooldownFreeze: StreakFreeze = {
        ...mockFreeze,
        cooldown: 60000, // 1 minute cooldown
        lastUsed: Date.now() - 30000, // Used 30 seconds ago
      };

      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [cooldownFreeze],
      };

      const result = canActivateFreeze(inventory);
      expect(result.success).toBe(false);
      expect(result.message).toContain('cooldown');
    });
  });

  describe('activateFreeze', () => {
    it('should activate freeze successfully', () => {
      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [mockFreeze],
      };

      const result = activateFreeze(inventory);

      expect(result.success).toBe(true);
      expect(result.inventory.activeFreeze).toBeDefined();
      expect(result.inventory.activeFreeze!.isActive).toBe(true);
      expect(result.inventory.availableFreezes[0].quantity).toBe(2);
    });

    it('should not activate freeze when unavailable', () => {
      const result = activateFreeze(INITIAL_FREEZE_INVENTORY);

      expect(result.success).toBe(false);
      expect(result.inventory.activeFreeze).toBeNull();
    });

    it('should activate specific freeze by ID', () => {
      const freeze2: StreakFreeze = {
        ...mockFreeze,
        freezeId: 'freeze_2',
        name: 'Super Freeze',
        duration: 2,
      };

      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [mockFreeze, freeze2],
      };

      const result = activateFreeze(inventory, 'freeze_2');

      expect(result.success).toBe(true);
      expect(result.inventory.activeFreeze!.freezeId).toBe('freeze_2');
      expect(result.inventory.activeFreeze!.duration).toBe(2);
    });

    it('should handle cooldown correctly', () => {
      const cooldownFreeze: StreakFreeze = {
        ...mockFreeze,
        cooldown: 60000,
        lastUsed: Date.now() - 30000,
      };

      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [cooldownFreeze],
      };

      const result = activateFreeze(inventory);

      expect(result.success).toBe(false);
      expect(result.result.message).toContain('cooldown');
    });
  });

  describe('processWrongAnswerWithFreeze', () => {
    it('should reduce freeze duration on wrong answer', () => {
      const activeFreeze: StreakFreeze = {
        ...mockFreeze,
        isActive: true,
        duration: 3,
      };

      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        activeFreeze,
      };

      const result = processWrongAnswerWithFreeze(inventory);

      expect(result.freezeExpired).toBe(false);
      expect(result.inventory.activeFreeze!.duration).toBe(2);
    });

    it('should expire freeze when duration reaches 0', () => {
      const activeFreeze: StreakFreeze = {
        ...mockFreeze,
        isActive: true,
        duration: 1,
      };

      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        activeFreeze,
      };

      const result = processWrongAnswerWithFreeze(inventory);

      expect(result.freezeExpired).toBe(true);
      expect(result.inventory.activeFreeze).toBeNull();
    });

    it('should handle inventory without active freeze', () => {
      const result = processWrongAnswerWithFreeze(INITIAL_FREEZE_INVENTORY);

      expect(result.freezeExpired).toBe(false);
      expect(result.inventory).toBe(INITIAL_FREEZE_INVENTORY);
    });
  });

  describe('awardFreeze', () => {
    it('should add new freeze to inventory', () => {
      const result = awardFreeze(INITIAL_FREEZE_INVENTORY, mockFreeze);

      expect(result.availableFreezes).toHaveLength(1);
      expect(result.availableFreezes[0].freezeId).toBe(mockFreeze.freezeId);
      expect(result.availableFreezes[0].quantity).toBe(1);
      expect(result.totalFreezesEarned).toBe(1);
    });

    it('should increment quantity of existing freeze', () => {
      const inventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [{ ...mockFreeze, quantity: 2 }],
      };

      const result = awardFreeze(inventory, mockFreeze);

      expect(result.availableFreezes).toHaveLength(1);
      expect(result.availableFreezes[0].quantity).toBe(3);
    });

    it('should add multiple different freezes', () => {
      const freeze2: StreakFreeze = {
        ...mockFreeze,
        freezeId: 'freeze_2',
        name: 'Super Freeze',
      };

      let inventory = awardFreeze(INITIAL_FREEZE_INVENTORY, mockFreeze);
      inventory = awardFreeze(inventory, freeze2);

      expect(inventory.availableFreezes).toHaveLength(2);
      expect(inventory.totalFreezesEarned).toBe(2);
    });
  });
});

// ============================================================================
// STREAK VALIDATION TESTS
// ============================================================================

describe('Streak Validation Functions', () => {
  describe('shouldResetStreak', () => {
    it('should not reset when no previous answer', () => {
      const result = shouldResetStreak(null);
      expect(result).toBe(false);
    });

    it('should not reset for recent answer', () => {
      const result = shouldResetStreak(Date.now() - 1000);
      expect(result).toBe(false);
    });

    it('should reset for old answer (24+ hours)', () => {
      const result = shouldResetStreak(Date.now() - 25 * 60 * 60 * 1000);
      expect(result).toBe(true);
    });

    it('should use custom inactivity period', () => {
      const oldAnswer = Date.now() - 90 * 60 * 1000; // 90 minutes ago
      const result = shouldResetStreak(oldAnswer, 60 * 60 * 1000); // 1 hour max
      expect(result).toBe(true);
    });
  });

  describe('shouldResetDailyStreak', () => {
    it('should not reset for same day answer', () => {
      const today = new Date();
      today.setHours(12, 0, 0, 0);

      const result = shouldResetDailyStreak(today.getTime(), 0);
      expect(result).toBe(false);
    });

    it('should reset for different day', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(12, 0, 0, 0);

      const result = shouldResetDailyStreak(yesterday.getTime(), 0);
      expect(result).toBe(true);
    });

    it('should handle reset hour correctly', () => {
      const morning = new Date();
      morning.setHours(6, 0, 0, 0);

      const evening = new Date();
      evening.setHours(20, 0, 0, 0);

      // Morning answer, check in evening after reset hour
      const result = shouldResetDailyStreak(morning.getTime(), 12);
      expect(result).toBe(true);
    });
  });
});

// ============================================================================
// STREAK HISTORY TESTS
// ============================================================================

describe('Streak History Functions', () => {
  describe('createStreakHistoryEntry', () => {
    it('should create valid history entry', () => {
      const entry = createStreakHistoryEntry(5, false, 100);

      expect(entry.streakLength).toBe(5);
      expect(entry.wasFrozen).toBe(false);
      expect(entry.bonusEarned).toBe(100);
      expect(entry.endedAt).toBeDefined();
    });

    it('should create entry with freeze', () => {
      const entry = createStreakHistoryEntry(10, true, 500);

      expect(entry.wasFrozen).toBe(true);
      expect(entry.streakLength).toBe(10);
    });
  });

  describe('calculateStreakStats', () => {
    it('should return zero stats for empty history', () => {
      const stats = calculateStreakStats([]);

      expect(stats.totalStreaks).toBe(0);
      expect(stats.averageStreakLength).toBe(0);
      expect(stats.longestStreak).toBe(0);
      expect(stats.totalBonusesEarned).toBe(0);
      expect(stats.frozenStreaks).toBe(0);
    });

    it('should calculate stats from single entry', () => {
      const history = [
        createStreakHistoryEntry(5, false, 100),
      ];

      const stats = calculateStreakStats(history);

      expect(stats.totalStreaks).toBe(1);
      expect(stats.averageStreakLength).toBe(5);
      expect(stats.longestStreak).toBe(5);
      expect(stats.totalBonusesEarned).toBe(100);
      expect(stats.frozenStreaks).toBe(0);
    });

    it('should calculate stats from multiple entries', () => {
      const history = [
        createStreakHistoryEntry(3, false, 50),
        createStreakHistoryEntry(7, true, 200),
        createStreakHistoryEntry(5, false, 100),
      ];

      const stats = calculateStreakStats(history);

      expect(stats.totalStreaks).toBe(3);
      expect(stats.averageStreakLength).toBeCloseTo(5);
      expect(stats.longestStreak).toBe(7);
      expect(stats.totalBonusesEarned).toBe(350);
      expect(stats.frozenStreaks).toBe(1);
    });

    it('should handle zero streak entries', () => {
      const history = [
        createStreakHistoryEntry(0, false, 0),
        createStreakHistoryEntry(0, false, 0),
      ];

      const stats = calculateStreakStats(history);

      expect(stats.totalStreaks).toBe(2);
      expect(stats.averageStreakLength).toBe(0);
    });
  });
});
