/**
 * Quiz Gamification Utilities Tests
 *
 * TDD tests for quiz gamification features including:
 * - XP calculation
 * - Achievement checking
 * - Level-up detection
 * - Daily challenge management
 */

import {
  calculateQuizXP,
  checkLevelUp,
  checkAchievements,
  generateDailyChallenge,
  updateChallengeProgress,
  isChallengeExpired,
} from '../quizGamification';

import {
  QuizXPReward,
  XPCalculationParams,
  QuizGamificationState,
  QuizAchievement,
  DailyChallenge,
  QuizResult,
  LevelUpCelebration,
  AchievementUnlockEvent,
} from '@/types/quizGamification';

describe('Quiz Gamification Utilities', () => {
  describe('calculateQuizXP', () => {
    it('should calculate base XP for correct answers', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 8,
        timeSpent: 300,
        difficulty: 'medium',
        currentStreak: 3,
        isPerfectScore: false,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result).toBeDefined();
      expect(result.totalXP).toBeGreaterThan(0);
      expect(result.breakdown.base.total).toBe(8 * 10); // 8 correct * 10 XP each
    });

    it('should apply difficulty multiplier correctly', () => {
      const easyParams: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 5,
        timeSpent: 300,
        difficulty: 'easy',
        currentStreak: 0,
        isPerfectScore: false,
        previousAttempts: 0,
      };

      const hardParams: XPCalculationParams = {
        ...easyParams,
        difficulty: 'hard',
      };

      const easyResult = calculateQuizXP(easyParams);
      const hardResult = calculateQuizXP(hardParams);

      expect(hardResult.totalXP).toBeGreaterThan(easyResult.totalXP);
      expect(hardResult.breakdown.difficulty.multiplier).toBe(2.0);
      expect(easyResult.breakdown.difficulty.multiplier).toBe(1.0);
    });

    it('should award speed bonus for fast completion', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 10,
        timeSpent: 100, // Very fast (10s per question)
        difficulty: 'medium',
        currentStreak: 0,
        isPerfectScore: true,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result.breakdown.speed.bonus).toBeGreaterThan(0);
      expect(result.breakdown.speed.threshold).toBe(30);
    });

    it('should award streak bonus', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 10,
        timeSpent: 300,
        difficulty: 'medium',
        currentStreak: 5,
        isPerfectScore: true,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result.breakdown.streak.total).toBe(5 * 5); // 5 streak * 5 bonus
    });

    it('should award perfect score bonus', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 10,
        timeSpent: 300,
        difficulty: 'medium',
        currentStreak: 0,
        isPerfectScore: true,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result.breakdown.perfectScore.achieved).toBe(true);
      expect(result.breakdown.perfectScore.bonus).toBe(50);
    });

    it('should cap streak bonus at maximum', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 10,
        timeSpent: 300,
        difficulty: 'medium',
        currentStreak: 20, // Very high streak
        isPerfectScore: true,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result.breakdown.streak.total).toBeLessThanOrEqual(50); // Max cap
    });

    it('should return zero XP for no correct answers', () => {
      const params: XPCalculationParams = {
        quizId: 'quiz-1',
        totalQuestions: 10,
        correctAnswers: 0,
        timeSpent: 300,
        difficulty: 'medium',
        currentStreak: 0,
        isPerfectScore: false,
        previousAttempts: 0,
      };

      const result = calculateQuizXP(params);

      expect(result.totalXP).toBe(0);
    });
  });

  describe('checkLevelUp', () => {
    it('should detect level up when XP threshold is reached', () => {
      const currentState = {
        totalXP: 450,
        currentLevel: 1,
      };

      const newTotalXP = 550;

      const result = checkLevelUp(currentState.totalXP, newTotalXP, currentState.currentLevel);

      expect(result).not.toBeNull();
      expect(result?.newLevel).toBe(2);
      expect(result?.previousLevel).toBe(1);
    });

    it('should return null when no level up occurs', () => {
      const currentState = {
        totalXP: 100,
        currentLevel: 1,
      };

      const newTotalXP = 200;

      const result = checkLevelUp(currentState.totalXP, newTotalXP, currentState.currentLevel);

      expect(result).toBeNull();
    });

    it('should calculate progress percentage correctly', () => {
      const result = checkLevelUp(400, 600, 1);

      expect(result?.progressPercentage).toBe(20); // 100 XP into level 2 (500 XP per level)
    });

    it('should determine animation type based on level', () => {
      const level5Result = checkLevelUp(2400, 2600, 4); // Level 5
      const level10Result = checkLevelUp(4900, 5100, 9); // Level 10

      expect(level5Result?.animationType).toBe('epic');
      expect(level10Result?.animationType).toBe('legendary');
    });

    it('should handle multiple level ups from large XP gains', () => {
      const result = checkLevelUp(100, 1500, 1); // Should jump from level 1 to 4 (1500/500 = 3, +1 = 4)

      expect(result?.newLevel).toBe(4);
      expect(result?.previousLevel).toBe(1);
    });
  });

  describe('checkAchievements', () => {
    const allAchievements: QuizAchievement[] = [
      {
        id: 'first-quiz',
        title: 'First Steps',
        description: 'Complete your first quiz',
        icon: '🎯',
        category: 'completion',
        rarity: 'common',
        unlocked: false,
        progress: { current: 0, required: 1, percentage: 0 },
        rewards: [],
      },
      {
        id: 'perfect-score',
        title: 'Perfectionist',
        description: 'Get 100% on a quiz',
        icon: '💯',
        category: 'performance',
        rarity: 'rare',
        unlocked: false,
        progress: { current: 0, required: 1, percentage: 0 },
        rewards: [],
      },
      {
        id: 'speed-demon',
        title: 'Speed Demon',
        description: 'Complete a quiz in under 2 minutes',
        icon: '⚡',
        category: 'speed',
        rarity: 'epic',
        unlocked: false,
        progress: { current: 0, required: 1, percentage: 0 },
        rewards: [],
      },
      {
        id: 'streak-master',
        title: 'Streak Master',
        description: 'Complete 5 quizzes in a row',
        icon: '🔥',
        category: 'streak',
        rarity: 'rare',
        unlocked: false,
        progress: { current: 4, required: 5, percentage: 80 },
        rewards: [],
      },
    ];

    it('should unlock first quiz achievement', () => {
      const quizResult: QuizResult = {
        quizId: 'quiz-1',
        score: 80,
        accuracy: 80,
        timeSpent: 300,
        correctAnswers: 8,
        totalQuestions: 10,
        difficulty: 'medium',
        isPerfectScore: false,
        completedAt: new Date().toISOString(),
      };

      const unlocked = checkAchievements(quizResult, allAchievements, 1);

      expect(unlocked).toHaveLength(1);
      expect(unlocked[0].achievement.id).toBe('first-quiz');
    });

    it('should unlock perfect score achievement', () => {
      const quizResult: QuizResult = {
        quizId: 'quiz-1',
        score: 100,
        accuracy: 100,
        timeSpent: 300,
        correctAnswers: 10,
        totalQuestions: 10,
        difficulty: 'medium',
        isPerfectScore: true,
        completedAt: new Date().toISOString(),
      };

      const unlocked = checkAchievements(quizResult, allAchievements, 1);

      expect(unlocked.some(a => a.achievement.id === 'perfect-score')).toBe(true);
    });

    it('should unlock speed demon achievement for fast completion', () => {
      const quizResult: QuizResult = {
        quizId: 'quiz-1',
        score: 90,
        accuracy: 90,
        timeSpent: 110, // Under 2 minutes
        correctAnswers: 9,
        totalQuestions: 10,
        difficulty: 'medium',
        isPerfectScore: false,
        completedAt: new Date().toISOString(),
      };

      const unlocked = checkAchievements(quizResult, allAchievements, 1);

      expect(unlocked.some(a => a.achievement.id === 'speed-demon')).toBe(true);
    });

    it('should update streak achievement progress', () => {
      const quizResult: QuizResult = {
        quizId: 'quiz-1',
        score: 80,
        accuracy: 80,
        timeSpent: 300,
        correctAnswers: 8,
        totalQuestions: 10,
        difficulty: 'medium',
        isPerfectScore: false,
        completedAt: new Date().toISOString(),
      };

      const updatedAchievements = [...allAchievements];
      const unlockedEvents = checkAchievements(quizResult, updatedAchievements, 5);

      const streakAchievement = updatedAchievements.find(a => a.id === 'streak-master');
      // The streak achievement should be unlocked with a streak of 5
      expect(unlockedEvents.some(e => e.achievement.id === 'streak-master')).toBe(true);
      expect(streakAchievement?.progress.percentage).toBe(100);
    });

    it('should unlock multiple achievements simultaneously', () => {
      const quizResult: QuizResult = {
        quizId: 'quiz-1',
        score: 100,
        accuracy: 100,
        timeSpent: 110, // Fast perfect score
        correctAnswers: 10,
        totalQuestions: 10,
        difficulty: 'hard',
        isPerfectScore: true,
        completedAt: new Date().toISOString(),
      };

      const unlocked = checkAchievements(quizResult, allAchievements, 1);

      expect(unlocked.length).toBeGreaterThanOrEqual(2);
      expect(unlocked.some(a => a.achievement.id === 'first-quiz')).toBe(true);
      expect(unlocked.some(a => a.achievement.id === 'perfect-score')).toBe(true);
    });
  });

  describe('generateDailyChallenge', () => {
    it('should generate a valid daily challenge', () => {
      const challenge = generateDailyChallenge(new Date());

      expect(challenge).toBeDefined();
      expect(challenge.id).toBeDefined();
      expect(challenge.type).toBeDefined();
      expect(challenge.title).toBeDefined();
      expect(challenge.rewards.xp).toBeGreaterThan(0);
    });

    it('should create challenges with different types', () => {
      const challenges = [
        generateDailyChallenge(new Date()),
        generateDailyChallenge(new Date(Date.now() + 86400000)),
        generateDailyChallenge(new Date(Date.now() + 172800000)),
      ];

      const types = new Set(challenges.map(c => c.type));
      expect(types.size).toBeGreaterThan(1);
    });

    it('should set correct expiration time', () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const challenge = generateDailyChallenge(today);

      const expiresAt = new Date(challenge.expiresAt);
      expect(expiresAt.getTime()).toBe(tomorrow.getTime());
    });

    it('should scale difficulty with streak', () => {
      const easyChallenge = generateDailyChallenge(new Date(), 0);
      const mediumChallenge = generateDailyChallenge(new Date(), 5);
      const hardChallenge = generateDailyChallenge(new Date(), 10);

      // Test multiple times since it's random
      let foundHardOrMedium = false;
      for (let i = 0; i < 10; i++) {
        const challenge = generateDailyChallenge(new Date(), 10);
        if (challenge.difficulty === 'hard' || challenge.difficulty === 'medium') {
          foundHardOrMedium = true;
          break;
        }
      }

      expect(foundHardOrMedium).toBe(true);
      expect(easyChallenge.difficulty).toBe('easy');
      expect(mediumChallenge.difficulty).toBe('medium');
    });
  });

  describe('updateChallengeProgress', () => {
    it('should update challenge progress correctly', () => {
      const challenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date().toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
        },
        status: 'in_progress',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        timeRemaining: 86400,
        attemptsUsed: 0,
        maxAttempts: 3,
      };

      const updated = updateChallengeProgress(challenge, {
        bestScore: 95,
      });

      expect(updated.progress.bestScore).toBe(95);
      expect(updated.status).toBe('in_progress');
    });

    it('should mark challenge as completed when requirements met', () => {
      const challenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date().toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
        },
        status: 'in_progress',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 95,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        timeRemaining: 86400,
        attemptsUsed: 1,
        maxAttempts: 3,
      };

      const updated = updateChallengeProgress(challenge, {
        bestScore: 100,
      });

      expect(updated.status).toBe('completed');
    });

    it('should increment attempts used', () => {
      const challenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date().toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
        },
        status: 'in_progress',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        timeRemaining: 86400,
        attemptsUsed: 0,
        maxAttempts: 3,
      };

      const updated = updateChallengeProgress(challenge, {
        bestScore: 80,
      });

      expect(updated.attemptsUsed).toBe(1);
    });

    it('should not exceed max attempts', () => {
      const challenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date().toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
        },
        status: 'in_progress',
        progress: {
          completedQuizzes: 0,
          requiredQuizzes: 1,
          bestScore: 0,
          targetScore: 100,
          currentStreak: 0,
          requiredStreak: 0,
        },
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        timeRemaining: 86400,
        attemptsUsed: 3,
        maxAttempts: 3,
      };

      const updated = updateChallengeProgress(challenge, {});

      expect(updated.attemptsUsed).toBe(3);
      expect(updated.status).toBe('expired');
    });
  });

  describe('isChallengeExpired', () => {
    it('should return true for expired challenges', () => {
      const expiredChallenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date(Date.now() - 86400000).toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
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
        expiresAt: new Date(Date.now() - 1000).toISOString(),
        timeRemaining: 0,
        attemptsUsed: 0,
        maxAttempts: 3,
      };

      expect(isChallengeExpired(expiredChallenge)).toBe(true);
    });

    it('should return false for active challenges', () => {
      const activeChallenge: DailyChallenge = {
        id: 'challenge-1',
        date: new Date().toISOString(),
        type: 'perfect_score',
        title: 'Perfect Score Challenge',
        description: 'Get 100% on any quiz',
        difficulty: 'medium',
        requirements: {
          targetScore: 100,
        },
        rewards: {
          xp: 100,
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
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        timeRemaining: 86400,
        attemptsUsed: 0,
        maxAttempts: 3,
      };

      expect(isChallengeExpired(activeChallenge)).toBe(false);
    });
  });
});
