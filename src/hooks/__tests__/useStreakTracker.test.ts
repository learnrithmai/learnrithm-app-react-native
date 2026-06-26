/**
 * useStreakTracker Integration Tests
 *
 * Integration tests for the streak tracker hook including:
 * - Answer processing with streak updates
 * - Freeze activation and management
 * - Streak reset functionality
 * - Bonus calculations
 * - State persistence
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useStreakTracker } from '../useStreakTracker';
import { streakStorage } from '@/services/streakStorage';
import { streakUtils } from '@/utils/streakTrackerUtils';
import {
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  QuizStreakState,
  FreezeInventory,
  StreakFreeze,
  StreakTier,
} from '@/types/quizStreak';

// Mock the storage service
jest.mock('@/services/streakStorage');
jest.mock('@/utils/streakTrackerUtils');
jest.mock('expo-haptics');

describe('useStreakTracker Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should load initial data on mount', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      const mockInventory: FreezeInventory = {
        ...INITIAL_FREEZE_INVENTORY,
        availableFreezes: [
          {
            freezeId: 'freeze_1',
            name: 'Basic Freeze',
            description: 'Protect your streak',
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

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
        expect(result.current.streakState.currentStreak).toBe(5);
        expect(result.current.streakState.streakTier).toBe('silver');
        expect(result.current.freezeInventory.availableFreezes).toHaveLength(1);
      });
    });

    it('should handle load errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockRejectedValue(new Error('Load failed'));

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
        expect(result.current.error).toBe('Failed to load streak data');
      });
    });

    it('should not load data if autoLoad is false', () => {
      const { result } = renderHook(() => useStreakTracker(false));

      expect(result.current.isLoading).toBe(false);
      expect(streakStorage.loadStreakState).not.toHaveBeenCalled();
    });
  });

  describe('Answer Processing', () => {
    it('should increment streak on correct answer', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 3,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockCalculationResult = {
        newStreak: 4,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 50,
        isTierUpgrade: true,
        previousTier: 'bronze' as StreakTier,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(50);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let calculationResult;
      await act(async () => {
        calculationResult = await result.current.processAnswer(true, 100);
      });

      expect(calculationResult.newStreak).toBe(4);
      expect(calculationResult.tier).toBe('silver');
      expect(calculationResult.isTierUpgrade).toBe(true);
      expect(result.current.streakState.currentStreak).toBe(4);
      expect(result.current.streakState.streakTier).toBe('silver');
      expect(result.current.streakState.totalBonusPoints).toBe(50);
    });

    it('should reset streak on wrong answer without freeze', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockCalculationResult = {
        newStreak: 0,
        tier: 'bronze' as StreakTier,
        bonusMultiplier: 1.2,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.createStreakHistoryEntry as jest.Mock).mockReturnValue({
        streakLength: 5,
        endedAt: Date.now(),
        bonusEarned: 100,
        wasFrozen: false,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let calculationResult;
      await act(async () => {
        calculationResult = await result.current.processAnswer(false, 100);
      });

      expect(calculationResult.newStreak).toBe(0);
      expect(calculationResult.tier).toBe('bronze');
      expect(result.current.streakState.currentStreak).toBe(0);
      expect(result.current.streakState.streakTier).toBe('bronze');
      expect(result.current.streakState.streakHistory).toHaveLength(1);
    });

    it('should preserve streak with active freeze', async () => {
      const mockStreakState: QuizStreakState = {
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

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockCalculationResult = {
        newStreak: 5,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.processWrongAnswerWithFreeze as jest.Mock).mockReturnValue({
        inventory: { ...mockInventory, activeFreeze: { ...mockFreeze, duration: 1 } },
        freezeExpired: false,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(5);
      expect(result.current.streakState.freezeActive).toBe(true);
      expect(result.current.streakState.freezeRemainingTurns).toBe(1);
    });

    it('should award freeze on tier upgrade', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 6,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockCalculationResult = {
        newStreak: 7,
        tier: 'gold' as StreakTier,
        bonusMultiplier: 2.0,
        bonusPoints: 100,
        isTierUpgrade: true,
        previousTier: 'bronze' as StreakTier,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(100);
      (streakUtils.awardFreeze as jest.Mock).mockImplementation((inventory, freeze) => ({
        ...inventory,
        availableFreezes: [...inventory.availableFreezes, { ...freeze, quantity: 1 }],
        totalFreezesEarned: inventory.totalFreezesEarned + 1,
      }));

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processAnswer(true, 100);
      });

      expect(streakUtils.awardFreeze).toHaveBeenCalled();
      expect(result.current.freezeInventory.availableFreezes).toHaveLength(1);
    });
  });

  describe('Freeze Activation', () => {
    it('should activate freeze successfully', async () => {
      const mockFreeze: StreakFreeze = {
        freezeId: 'freeze_1',
        name: 'Basic Freeze',
        description: 'Protect your streak',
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
        message: 'Freeze activated successfully',
        remainingTurns: 1,
        activeFreeze: mockFreeze,
      };

      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue(mockActivationResult);
      (streakUtils.activateFreeze as jest.Mock).mockReturnValue({
        success: true,
        inventory: { ...mockInventory, activeFreeze: { ...mockFreeze, isActive: true } },
        result: mockActivationResult,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let activationResult;
      await act(async () => {
        activationResult = await result.current.activateFreeze('freeze_1');
      });

      expect(activationResult.success).toBe(true);
      expect(result.current.streakState.freezeActive).toBe(true);
      expect(result.current.streakState.freezeRemainingTurns).toBe(1);
    });

    it('should not activate freeze when unavailable', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const mockActivationResult = {
        success: false,
        message: 'No freezes available',
        remainingTurns: 0,
        activeFreeze: null,
      };

      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue(mockActivationResult);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let activationResult;
      await act(async () => {
        activationResult = await result.current.activateFreeze();
      });

      expect(activationResult.success).toBe(false);
      expect(result.current.streakState.freezeActive).toBe(false);
    });
  });

  describe('State Getters', () => {
    it('should provide correct streak values', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 10,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.getCurrentStreak()).toBe(10);
      expect(result.current.getStreakTier()).toBe('gold');
      expect(result.current.getBonusMultiplier()).toBe(2.0);
    });

    it('should calculate total points correctly', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);
      (streakUtils.calculateTotalPoints as jest.Mock).mockReturnValue(175);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const totalPoints = result.current.calculateTotalPoints(100);
      expect(totalPoints).toBe(175);
    });
  });

  describe('Reset and Clear Functions', () => {
    it('should reset streak while preserving history', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 8,
        streakTier: 'platinum',
        streakHistory: [
          {
            streakLength: 5,
            endedAt: Date.now() - 10000,
            bonusEarned: 100,
            wasFrozen: false,
          },
        ],
        bestStreak: 10,
        allTimeBestStreak: 10,
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.resetStreak();
      });

      expect(result.current.streakState.currentStreak).toBe(0);
      expect(result.current.streakState.streakTier).toBe('bronze');
      expect(result.current.streakState.streakHistory).toHaveLength(1);
      expect(result.current.streakState.bestStreak).toBe(10);
      expect(result.current.streakState.allTimeBestStreak).toBe(10);
    });

    it('should clear all data', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakStorage.clearAllStreakData as jest.Mock).mockResolvedValue(undefined);
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.clearAllData();
      });

      expect(streakStorage.clearAllStreakData).toHaveBeenCalled();
      expect(result.current.streakState).toEqual(INITIAL_STREAK_STATE);
      expect(result.current.freezeInventory).toEqual(INITIAL_FREEZE_INVENTORY);
    });
  });

  describe('Error Handling', () => {
    it('should handle processAnswer errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      (streakUtils.calculateStreakResult as jest.Mock).mockImplementation(() => {
        throw new Error('Calculation failed');
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(async () => {
        await act(async () => {
          await result.current.processAnswer(true, 100);
        });
      }).rejects.toThrow('Calculation failed');

      expect(result.current.error).toBe('Failed to process answer');
    });

    it('should handle activateFreeze errors gracefully', async () => {
      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
      (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
      (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);

      (streakUtils.canActivateFreeze as jest.Mock).mockImplementation(() => {
        throw new Error('Activation failed');
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const activationResult = await act(async () => {
        return await result.current.activateFreeze();
      });

      expect(activationResult.success).toBe(false);
      expect(result.current.error).toBe('Failed to activate freeze');
    });
  });
});
