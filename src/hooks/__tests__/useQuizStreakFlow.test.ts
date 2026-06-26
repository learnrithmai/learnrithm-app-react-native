/**
 * useQuizStreakFlow Hook Tests
 *
 * Unit tests for the quiz streak flow integration hook.
 * Tests answer processing, freeze activation, and streak event handling.
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useQuizStreakFlow } from '../useQuizStreakFlow';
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
jest.mock('@/context/QuizFlowContext');
jest.mock('@/constants/quizData', () => ({
  calculatePoints: jest.fn((difficulty, timed) => {
    const points = { easy: 50, medium: 100, hard: 150 };
    return points[difficulty as keyof typeof points] || 100;
  }),
}));

describe('useQuizStreakFlow Hook Tests', () => {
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

  describe('Initialization', () => {
    it('should initialize with default values', async () => {
      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.currentStreak).toBe(0);
      expect(result.current.streakTier).toBe('bronze');
      expect(result.current.bonusMultiplier).toBe(1.2);
    });

    it('should load existing streak state', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 5,
        streakTier: 'silver',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.currentStreak).toBe(5);
      expect(result.current.streakTier).toBe('silver');
    });
  });

  describe('Answer Processing', () => {
    it('should process correct answer and increment streak', async () => {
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

      const onTierUpgrade = jest.fn();
      const { result } = renderHook(() => useQuizStreakFlow({ onTierUpgrade }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let calculationResult;
      await act(async () => {
        calculationResult = await result.current.processQuizAnswer(true, 'medium');
      });

      expect(calculationResult.newStreak).toBe(4);
      expect(calculationResult.tier).toBe('silver');
      expect(calculationResult.isTierUpgrade).toBe(true);
      expect(result.current.currentStreak).toBe(4);
      expect(result.current.streakTier).toBe('silver');
      expect(onTierUpgrade).toHaveBeenCalledWith('silver', 'bronze');
    });

    it('should process wrong answer and reset streak without freeze', async () => {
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

      const onStreakLost = jest.fn();
      const { result } = renderHook(() => useQuizStreakFlow({ onStreakLost }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processQuizAnswer(false, 'medium');
      });

      expect(result.current.currentStreak).toBe(0);
      expect(result.current.streakTier).toBe('bronze');
      expect(onStreakLost).toHaveBeenCalledWith(5);
    });

    it('should protect streak with active freeze', async () => {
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

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processQuizAnswer(false, 'medium');
      });

      expect(result.current.currentStreak).toBe(5);
      expect(result.current.streakState.freezeActive).toBe(false);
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

      const onFreezeActivated = jest.fn();
      const { result } = renderHook(() => useQuizStreakFlow({ onFreezeActivated }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let activationResult;
      await act(async () => {
        activationResult = await result.current.activateStreakFreeze('freeze_1');
      });

      expect(activationResult.success).toBe(true);
      expect(result.current.freezeActive).toBe(true);
      expect(onFreezeActivated).toHaveBeenCalledWith(true);
    });

    it('should handle freeze activation failure', async () => {
      const mockActivationResult = {
        success: false,
        message: 'No freezes available',
        remainingTurns: 0,
        activeFreeze: null,
      };

      (streakUtils.canActivateFreeze as jest.Mock).mockReturnValue(mockActivationResult);

      const onFreezeActivated = jest.fn();
      const { result } = renderHook(() => useQuizStreakFlow({ onFreezeActivated }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let activationResult;
      await act(async () => {
        activationResult = await result.current.activateStreakFreeze();
      });

      expect(activationResult.success).toBe(false);
      expect(activationResult.message).toBe('No freezes available');
      expect(onFreezeActivated).toHaveBeenCalledWith(false);
    });
  });

  describe('Score Calculation', () => {
    it('should calculate total points with streak bonus', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 10,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);
      (streakUtils.calculateTotalPoints as jest.Mock).mockReturnValue(200);

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const finalScore = result.current.calculateQuizScoreWithBonus(100);

      expect(finalScore).toBe(200);
      expect(result.current.bonusMultiplier).toBe(2.0);
    });
  });

  describe('Milestone Handling', () => {
    it('should trigger milestone callback on milestone streak', async () => {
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

      const onMilestone = jest.fn();
      const { result } = renderHook(() => useQuizStreakFlow({ onMilestone }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.processQuizAnswer(true, 'medium');
      });

      expect(onMilestone).toHaveBeenCalledWith(5, 5);
    });
  });

  describe('State Getters', () => {
    it('should provide correct state values', async () => {
      const mockStreakState: QuizStreakState = {
        ...INITIAL_STREAK_STATE,
        currentStreak: 8,
        streakTier: 'gold',
      };

      (streakStorage.loadStreakState as jest.Mock).mockResolvedValue(mockStreakState);

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.getCurrentStreak()).toBe(8);
      expect(result.current.getStreakTier()).toBe('gold');
      expect(result.current.getBonusMultiplier()).toBe(2.0);
      expect(result.current.isFreezeActive()).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle processQuizAnswer errors gracefully', async () => {
      (streakUtils.calculateStreakResult as jest.Mock).mockImplementation(() => {
        throw new Error('Calculation failed');
      });

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(async () => {
        await act(async () => {
          await result.current.processQuizAnswer(true, 'medium');
        });
      }).rejects.toThrow('Calculation failed');
    });

    it('should handle activateStreakFreeze errors gracefully', async () => {
      (streakUtils.canActivateFreeze as jest.Mock).mockImplementation(() => {
        throw new Error('Activation failed');
      });

      const { result } = renderHook(() => useQuizStreakFlow());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const activationResult = await act(async () => {
        return await result.current.activateStreakFreeze();
      });

      expect(activationResult.success).toBe(false);
    });
  });
});