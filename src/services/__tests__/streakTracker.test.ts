/**
 * Streak Tracker Service Tests
 *
 * TDD tests for the main streak tracker service including:
 * - Service initialization and configuration
 * - Answer processing with streak updates
 * - Freeze activation and management
 * - Streak celebration animations
 * - Best streak tracking
 * - Integration with storage and utilities
 */

import { StreakTrackerService } from '../streakTracker';
import { streakStorage } from '../streakStorage';
import { streakUtils } from '@/utils/streakTrackerUtils';
import {
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  QuizStreakState,
  FreezeInventory,
  StreakFreeze,
  StreakTier,
} from '@/types/quizStreak';

// Mock dependencies
jest.mock('../streakStorage');
jest.mock('@/utils/streakTrackerUtils');
jest.mock('expo-haptics');

describe('StreakTrackerService', () => {
  let service: StreakTrackerService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StreakTrackerService();
  });

  afterEach(() => {
    service.dispose();
  });

  // ============================================================================
  // SERVICE INITIALIZATION TESTS
  // ============================================================================

  describe('Service Initialization', () => {
    it('should initialize with default state', () => {
      expect(service.getCurrentStreak()).toBe(0);
      expect(service.getStreakTier()).toBe('bronze');
      expect(service.isFreezeActive()).toBe(false);
    });

    it('should load existing data on initialize', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      const mockInventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [
          {
            freezeId: 'freeze_1',
            name: 'Test Freeze',
            description: 'Test',
            duration: 1,
            icon: '❄️',
            rarity: 'common',
            cost: 100,
            quantity: 2,
            isActive: false,
            activatedAt: null,
            expiresAt: null,
            cooldown: 0,
            lastUsed: null,
          },
        ],
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();

      expect(service.getCurrentStreak()).toBe(5);
      expect(service.getStreakTier()).toBe('silver');
      expect(service.hasAvailableFreezes()).toBe(true);
    });

    it('should handle initialization errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockRejectedValue(new Error('Load failed'));

      await expect(service.initialize()).rejects.toThrow('Load failed');
    });
  });

  // ============================================================================
  // ANSWER PROCESSING TESTS
  // ============================================================================

  describe('Answer Processing', () => {
    it('should process correct answer and increment streak', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockResult = {
        newStreak: 1,
        tier: 'bronze' as StreakTier,
        bonusMultiplier: 1.2,
        bonusPoints: 20,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(20);

      await service.initialize();

      const result = await service.processAnswer(true, 100);

      expect(result.newStreak).toBe(1);
      expect(service.getCurrentStreak()).toBe(1);
      expect(streakStorage.saveStreakState).toHaveBeenCalled();
    });

    it('should process wrong answer and reset streak without freeze', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockResult = {
        newStreak: 0,
        tier: 'bronze' as StreakTier,
        bonusMultiplier: 1.2,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
      (streakUtils.createStreakHistoryEntry as jest.Mock).mockReturnValue({
        streakLength: 5,
        endedAt: Date.now(),
        bonusEarned: 100,
        wasFrozen: false,
      });

      await service.initialize();

      const result = await service.processAnswer(false, 100);

      expect(result.newStreak).toBe(0);
      expect(service.getCurrentStreak()).toBe(0);
      expect(service.getBestStreak()).toBe(5);
    });

    it('should preserve streak with active freeze', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
        freezeActive: true,
        freezeRemainingTurns: 2,
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'active_freeze',
        name: 'Active Freeze',
        description: 'Currently active',
        duration: 2,
        icon: '❄️',
        rarity: 'common',
        cost: 100,
        quantity: 0,
        isActive: true,
        activatedAt: Date.now(),
        expiresAt: null,
        cooldown: 0,
        lastUsed: null,
      };

      const mockInventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        activeFreeze: mockFreeze,
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockResult = {
        newStreak: 5,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
      (streakUtils.processWrongAnswerWithFreeze as jest.Mock).mockReturnValue({
        inventory: { ...mockInventory, activeFreeze: { ...mockFreeze, duration: 1 } },
        freezeExpired: false,
      });

      await service.initialize();

      const result = await service.processAnswer(false, 100);

      expect(result.newStreak).toBe(5);
      expect(service.getCurrentStreak()).toBe(5);
      expect(service.isFreezeActive()).toBe(true);
    });

    it('should detect and celebrate tier upgrades', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 6,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockResult = {
        newStreak: 7,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 50,
        isTierUpgrade: true,
        previousTier: 'bronze' as StreakTier,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(50);
      (streakUtils.awardFreeze as jest.Mock).mockImplementation((inventory, freeze) => ({
        ...inventory,
        availableFreezes: [...inventory.availableFreezes, { ...freeze, quantity: 1 }],
        totalFreezesEarned: inventory.totalFreezesEarned + 1,
      }));

      await service.initialize();

      const result = await service.processAnswer(true, 100);

      expect(result.isTierUpgrade).toBe(true);
      expect(result.tier).toBe('silver');
      expect(streakUtils.awardFreeze).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // FREEZE MANAGEMENT TESTS
  // ============================================================================

  describe('Freeze Management', () => {
    it('should activate freeze successfully', async () => {
      const mockFreeze: StreakFreeze = {
        freezeId: 'freeze_1',
        name: 'Test Freeze',
        description: 'Test',
        duration: 1,
        icon: '❄️',
        rarity: 'common',
        cost: 100,
        quantity: 2,
        isActive: false,
        activatedAt: null,
        expiresAt: null,
        cooldown: 0,
        lastUsed: null,
      };

      const mockInventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [mockFreeze],
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockActivationResult = {
        success: true,
        message: 'Freeze activated',
        remainingTurns: 1,
        activeFreeze: mockFreeze,
      };

      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue(mockActivationResult);
      (streakUtils.activateFreeze as jest.Mock).mockReturnValue({
        success: true,
        inventory: { ...mockInventory, activeFreeze: { ...mockFreeze, isActive: true } },
        result: mockActivationResult,
      });

      await service.initialize();

      const result = await service.activateFreeze('freeze_1');

      expect(result.success).toBe(true);
      expect(service.isFreezeActive()).toBe(true);
    });

    it('should not activate freeze when unavailable', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockResult = {
        success: false,
        message: 'No freezes available',
        remainingTurns: 0,
        activeFreeze: null,
      };

      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue(mockResult);

      await service.initialize();

      const result = await service.activateFreeze();

      expect(result.success).toBe(false);
      expect(service.isFreezeActive()).toBe(false);
    });
  });

  // ============================================================================
  // BEST STREAK TRACKING TESTS
  // ============================================================================

  describe('Best Streak Tracking', () => {
    it('should track best streak achievement', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 10,
        bestStreak: 8,
        allTimeBestStreak: 8,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();

      expect(service.getBestStreak()).toBe(8);
      expect(service.getAllTimeBestStreak()).toBe(8);

      // When current streak exceeds best
      const updatedState = service['state'].streakState;
      updatedState.currentStreak = 12;
      service['state'].streakState = updatedState;

      expect(service.getBestStreak()).toBe(12);
    });

    it('should preserve all-time best streak', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        bestStreak: 5,
        allTimeBestStreak: 15,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();

      expect(service.getAllTimeBestStreak()).toBe(15);
      expect(service.getBestStreak()).toBe(5);
    });
  });

  // ============================================================================
  // STREAK CELEBRATION TESTS
  // ============================================================================

  describe('Streak Celebrations', () => {
    it('should trigger celebration on milestone streaks', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const celebrationSpy = jest.spyOn(service, 'triggerCelebration');

      await service.initialize();

      // Simulate reaching streak milestone
      for (let i = 0; i < 5; i++) {
        const mockResult = {
          newStreak: i + 1,
          tier: 'bronze' as StreakTier,
          bonusMultiplier: 1.2,
          bonusPoints: 20,
          isTierUpgrade: false,
          previousTier: null,
        };

        (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
        (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(20);

        await service.processAnswer(true, 100);
      }

      // Should celebrate at 5 streak
      expect(celebrationSpy).toHaveBeenCalled();
    });

    it('should trigger celebration on tier upgrades', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 2,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const celebrationSpy = jest.spyOn(service, 'triggerCelebration');

      await service.initialize();

      const mockResult = {
        newStreak: 7,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 75,
        isTierUpgrade: true,
        previousTier: 'bronze' as StreakTier,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(75);

      await service.processAnswer(true, 100);

      expect(celebrationSpy).toHaveBeenCalledWith('tier_upgrade', expect.any(Object));
    });
  });

  // ============================================================================
  // STATE GETTERS TESTS
  // ============================================================================

  describe('State Getters', () => {
    it('should provide accurate state information', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 10,
        streakTier: 'platinum',
        totalBonusPoints: 500,
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();

      expect(service.getCurrentStreak()).toBe(10);
      expect(service.getStreakTier()).toBe('platinum');
      expect(service.getTotalBonusPoints()).toBe(500);
      expect(service.getBonusMultiplier()).toBe(2.5);
      expect(service.hasAvailableFreezes()).toBe(false);
    });
  });

  // ============================================================================
  // RESET AND CLEAR TESTS
  // ============================================================================

  describe('Reset and Clear Operations', () => {
    it('should reset streak while preserving history', async () => {
      const mockState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 8,
        bestStreak: 10,
        allTimeBestStreak: 10,
        streakHistory: [
          {
            streakLength: 5,
            endedAt: Date.now() - 10000,
            bonusEarned: 100,
            wasFrozen: false,
          },
        ],
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();

      await service.resetStreak();

      expect(service.getCurrentStreak()).toBe(0);
      expect(service.getStreakTier()).toBe('bronze');
      expect(service.getBestStreak()).toBe(10);
      expect(service.getStreakHistory()).toHaveLength(1);
    });

    it('should clear all data', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.clearAllStreakData as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      await service.initialize();
      await service.clearAllData();

      expect(service.getCurrentStreak()).toBe(0);
      expect(streakStorage.clearAllStreakData).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // ERROR HANDLING TESTS
  // ============================================================================

  describe('Error Handling', () => {
    it('should handle processAnswer errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      (streakUtils.calculateStreakResult as jest.Mock).mockImplementation(() => {
        throw new Error('Calculation failed');
      });

      await service.initialize();

      await expect(service.processAnswer(true, 100)).rejects.toThrow('Calculation failed');
    });

    it('should handle activateFreeze errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      (streakUtils.canActivateFreeze as jest.Mock).mockImplementation(() => {
        throw new Error('Activation failed');
      });

      await service.initialize();

      const result = await service.activateFreeze();

      expect(result.success).toBe(false);
      expect(result.message).toContain('Failed to activate freeze');
    });
  });

  // ============================================================================
  // CELEBRATION CALLBACK TESTS
  // ============================================================================

  describe('Celebration Callbacks', () => {
    it('should call registered celebration callbacks', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const celebrationCallback = jest.fn();

      await service.initialize();
      service.onCelebration(celebrationCallback);

      service.triggerCelebration('milestone', { streak: 5 });

      expect(celebrationCallback).toHaveBeenCalledWith('milestone', { streak: 5 });
    });

    it('should remove celebration callbacks', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const celebrationCallback = jest.fn();

      await service.initialize();
      service.onCelebration(celebrationCallback);
      service.offCelebration(celebrationCallback);

      service.triggerCelebration('milestone', { streak: 5 });

      expect(celebrationCallback).not.toHaveBeenCalled();
    });
  });
});