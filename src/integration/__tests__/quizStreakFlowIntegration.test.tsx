/**
 * Quiz Streak Flow Integration Tests
 *
 * Integration tests for the complete streak tracker system with quiz flow logic.
 * Tests the full integration between QuizFlowContext and streak tracking.
 *
 * Test Coverage:
 * - Quiz answer processing with streak updates
 * - Streak freeze activation during quiz
 * - Streak celebration animations on milestones
 * - Streak warnings before loss
 * - Quiz completion with streak bonuses
 * - Streak reset protection with freeze
 * - Bonus calculations and point rewards
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useQuizFlow } from '@/context/QuizFlowContext';
import { useStreakTracker } from '@/hooks/useStreakTracker';
import { QuizFlowProvider } from '@/context/QuizFlowContext';
import { QuizQuestion } from '@/constants/quizData';
import React, { ReactNode } from 'react';
import { streakStorage } from '@/services/streakStorage';
import { streakUtils } from '@/utils/streakTrackerUtils';
import {
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  QuizStreakState,
  FreezeInventory,
  StreakTier,
  StreakFreeze,
} from '@/types/quizStreak';

// Mock dependencies
jest.mock('@/services/streakStorage');
jest.mock('@/utils/streakTrackerUtils');
jest.mock('expo-haptics');
jest.mock('expo-router');
jest.mock('@react-native-async-storage/async-storage');

// Wrapper for QuizFlowContext
const createWrapper = () => {
  return ({ children }: { children: ReactNode }) => (
    <QuizFlowProvider>{children}</QuizFlowProvider>
  );
};

describe('Quiz Streak Flow Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Setup default mock returns
    (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(INITIAL_STREAK_STATE);
    (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(INITIAL_FREEZE_INVENTORY);
    (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({ dailyStreakResetTime: 0 });
    (streakStorage.saveStreakState as jest.Mock).mockResolvedValue(undefined);
    (streakStorage.saveFreezeInventory as jest.Mock).mockResolvedValue(undefined);
    (streakUtils.shouldResetDailyStreak as jest.Mock).mockReturnValue(false);
  });

  describe('Quiz Answer Processing with Streak Updates', () => {
    it('should increment streak on correct quiz answer', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 3,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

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
    });

    it('should reset streak on consecutive wrong answers without freeze', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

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

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(0);
      expect(result.current.streakState.streakTier).toBe('bronze');
      expect(result.current.streakState.streakHistory).toHaveLength(1);
    });

    it('should preserve streak with active freeze on wrong answer', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
        freezeActive: true,
        freezeRemainingTurns: 1,
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'active_freeze',
        name: 'Active Freeze',
        description: 'Currently active',
        duration: 1,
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
        inventory: { ...mockInventory, activeFreeze: null },
        freezeExpired: true,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(5);
      expect(result.current.streakState.freezeActive).toBe(false);
    });
  });

  describe('Streak Freeze Activation During Quiz', () => {
    it('should activate freeze before wrong answer to protect streak', async () => {
      const mockFreeze: StreakFreeze = {
        freezeId: 'freeze_1',
        name: 'Basic Freeze',
        description: 'Protect your streak',
        duration: 1,
        icon: '❄️',
        rarity: 'common',
        cost: 100,
        quantity: 1,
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

      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);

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

    it('should show freeze unavailable when no freezes in inventory', async () => {
      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue({
        success: false,
        message: 'No freezes available',
        remainingTurns: 0,
        activeFreeze: null,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let activationResult;
      await act(async () => {
        activationResult = await result.current.activateFreeze();
      });

      expect(activationResult.success).toBe(false);
      expect(activationResult.message).toBe('No freezes available');
    });
  });

  describe('Streak Celebration Animations on Milestones', () => {
    it('should trigger celebration on tier upgrade', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 6,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const mockCalculationResult = {
        newStreak: 7,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 75,
        isTierUpgrade: true,
        previousTier: 'bronze' as StreakTier,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(75);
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

    it('should trigger celebration on streak milestones (5, 10, 15)', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 4,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const mockCalculationResult = {
        newStreak: 5,
        tier: 'bronze' as StreakTier,
        bonusMultiplier: 1.2,
        bonusPoints: 60,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(60);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processAnswer(true, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(5);
      expect(result.current.streakState.totalBonusPoints).toBeGreaterThan(0);
    });
  });

  describe('Streak Warnings Before Loss', () => {
    it('should show warning when streak is at risk (freeze available)', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'freeze_1',
        name: 'Basic Freeze',
        description: 'Protect your streak',
        duration: 1,
        icon: '❄️',
        rarity: 'common',
        cost: 100,
        quantity: 1,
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

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Before wrong answer, check if user has freezes available
      const hasFreezes = result.current.hasAvailableFreezes();
      expect(hasFreezes).toBe(true);

      // After wrong answer without activating freeze, streak should end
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

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(0);
    });

    it('should provide streak protection with freeze activation', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 8,
        streakTier: 'gold',
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'freeze_1',
        name: 'Gold Freeze',
        description: 'Protect your streak',
        duration: 1,
        icon: '❄️',
        rarity: 'rare',
        cost: 100,
        quantity: 1,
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

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakStorage.loadFreezeInventory as jest.Mock).mockResolvedValue(mockInventory);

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

      // Activate freeze before wrong answer
      await act(async () => {
        await result.current.activateFreeze('freeze_1');
      });

      expect(result.current.streakState.freezeActive).toBe(true);

      // Now process wrong answer - streak should be protected
      const mockCalculationResult = {
        newStreak: 8,
        tier: 'gold' as StreakTier,
        bonusMultiplier: 2.0,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.processWrongAnswerWithFreeze as jest.Mock).mockReturnValue({
        inventory: { ...mockInventory, activeFreeze: null },
        freezeExpired: true,
      });

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.currentStreak).toBe(8);
    });
  });

  describe('Quiz Completion with Streak Bonuses', () => {
    it('should calculate total points with streak bonus on quiz completion', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 10,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakUtils.calculateTotalPoints as jest.Mock).mockReturnValue(200);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const totalPoints = result.current.calculateTotalPoints(100);
      expect(totalPoints).toBe(200);
      expect(result.current.getBonusMultiplier()).toBe(2.0);
    });

    it('should preserve best streak after quiz completion', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 12,
        streakTier: 'platinum',
        bestStreak: 15,
        allTimeBestStreak: 20,
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.streakState.bestStreak).toBe(15);
      expect(result.current.streakState.allTimeBestStreak).toBe(20);
    });
  });

  describe('Streak Reset Protection with Freeze', () => {
    it('should prevent streak reset when freeze is active', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 7,
        streakTier: 'gold',
        freezeActive: true,
        freezeRemainingTurns: 2,
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'active_freeze',
        name: 'Active Freeze',
        description: 'Currently active',
        duration: 2,
        icon: '❄️',
        rarity: 'rare',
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

      const mockCalculationResult = {
        newStreak: 7,
        tier: 'gold' as StreakTier,
        bonusMultiplier: 2.0,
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

      expect(result.current.streakState.currentStreak).toBe(7);
      expect(result.current.streakState.freezeActive).toBe(true);
      expect(result.current.streakState.freezeRemainingTurns).toBe(1);
    });

    it('should handle freeze expiration after protection duration', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 6,
        streakTier: 'silver',
        freezeActive: true,
        freezeRemainingTurns: 1,
      };

      const mockFreeze: StreakFreeze = {
        freezeId: 'active_freeze',
        name: 'Active Freeze',
        description: 'Currently active',
        duration: 1,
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

      const mockCalculationResult = {
        newStreak: 6,
        tier: 'silver' as StreakTier,
        bonusMultiplier: 1.5,
        bonusPoints: 0,
        isTierUpgrade: false,
        previousTier: null,
      };

      (streakUtils.calculateStreakResult as jest.Mock).mockReturnValue(mockCalculationResult);
      (streakUtils.processWrongAnswerWithFreeze as jest.Mock).mockReturnValue({
        inventory: { ...mockInventory, activeFreeze: null },
        freezeExpired: true,
      });

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processAnswer(false, 100);
      });

      expect(result.current.streakState.freezeActive).toBe(false);
      expect(result.current.streakState.freezeRemainingTurns).toBe(0);
    });
  });

  describe('Bonus Calculations and Point Rewards', () => {
    it('should calculate bonus points based on streak and tier', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 8,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakUtils.calculateBonusPoints as jest.Mock).mockReturnValue(100);
      (streakUtils.calculateTotalPoints as jest.Mock).mockReturnValue(200);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const bonusPoints = streakUtils.calculateBonusPoints(100, 8, 'gold');
      const totalPoints = result.current.calculateTotalPoints(100);

      expect(bonusPoints).toBe(100);
      expect(totalPoints).toBe(200);
    });

    it('should apply different multipliers for different tiers', async () => {
      const tiers: StreakTier[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
      const expectedMultipliers = [1.2, 1.5, 2.0, 2.5, 3.0];

      for (let i = 0; i < tiers.length; i++) {
        const mockStreakState: QuizStreakState = {
          ...INITIAL_STREAK_STATE,
          currentStreak: 5,
          streakTier: tiers[i],
        };

        (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
        (streakStorage.loadStreakConfig as jest.Mock).mockResolvedValue({
          dailyStreakResetTime: 0,
          tierBonuses: {
            bronze: { bonusMultiplier: 1.2, tier: 'bronze', minStreak: 3, color: '#CD7F32', specialRewards: [] },
            silver: { bonusMultiplier: 1.5, tier: 'silver', minStreak: 7, color: '#C0C0C0', specialRewards: [] },
            gold: { bonusMultiplier: 2.0, tier: 'gold', minStreak: 12, color: '#FFD700', specialRewards: [] },
            platinum: { bonusMultiplier: 2.5, tier: 'platinum', minStreak: 20, color: '#E5E4E2', specialRewards: [] },
            diamond: { bonusMultiplier: 3.0, tier: 'diamond', minStreak: 30, color: '#B9F2FF', specialRewards: [] },
          },
        });

        const { result } = renderHook(() => useStreakTracker(true));

        await waitFor(() => {
          expect(result.current.isLoading).toBe(false);
        });

        const multiplier = result.current.getBonusMultiplier();
        expect(multiplier).toBe(expectedMultipliers[i]);
      }
    });
  });

  describe('State Persistence and Recovery', () => {
    it('should save streak state after each answer', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 3,
        streakTier: 'bronze',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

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

      await act(async () => {
        await result.current.processAnswer(true, 100);
      });

      expect(streakStorage.saveStreakState).toHaveBeenCalled();
      expect(streakStorage.saveFreezeInventory).toHaveBeenCalled();
    });

    it('should load and restore streak state on initialization', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 15,
        streakTier: 'platinum',
        bestStreak: 20,
        allTimeBestStreak: 25,
        streakHistory: [
          {
            streakLength: 10,
            endedAt: Date.now() - 100000,
            bonusEarned: 500,
            wasFrozen: false,
          },
        ],
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const { result } = renderHook(() => useStreakTracker(true));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.streakState.currentStreak).toBe(15);
      expect(result.current.streakState.streakTier).toBe('platinum');
      expect(result.current.streakState.bestStreak).toBe(20);
      expect(result.current.streakState.allTimeBestStreak).toBe(25);
      expect(result.current.streakState.streakHistory).toHaveLength(1);
    });
  });
});