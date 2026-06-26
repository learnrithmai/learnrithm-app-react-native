/**
 * Quiz Gamification Service
 *
 * Service layer for quiz gamification features that integrates with
 * the existing GamificationContext and provides quiz-specific functionality.
 */

import {
  QuizGamificationState,
  QuizResult,
  QuizXPReward,
  XPCalculationParams,
  QuizAchievement,
  DailyChallenge,
  AchievementUnlockEvent,
  LevelUpCelebration,
  XPTransaction,
  QuizLeaderboardEntry,
  QuizLeaderboardComparison,
  DailyChallengeHistory,
  GamificationConfig,
  DEFAULT_GAMIFICATION_CONFIG,
} from '@/types/quizGamification';

import {
  calculateQuizXP,
  checkLevelUp,
  checkAchievements,
  generateDailyChallenge,
  updateChallengeProgress,
  isChallengeExpired,
  getChallengeTimeRemaining,
  formatTimeRemaining,
} from '@/utils/quizGamification';

import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  GAMIFICATION_STATE: 'quiz_gamification_state',
  DAILY_CHALLENGE: 'quiz_daily_challenge',
  CHALLENGE_HISTORY: 'quiz_challenge_history',
};

// ============================================================================
// QUIZ ACHIEVEMENT DEFINITIONS
// ============================================================================

export const QUIZ_ACHIEVEMENTS: QuizAchievement[] = [
  {
    id: 'first-quiz',
    title: 'First Steps',
    description: 'Complete your first quiz',
    icon: '🎯',
    category: 'completion',
    rarity: 'common',
    unlocked: false,
    progress: { current: 0, required: 1, percentage: 0 },
    rewards: [
      { type: 'xp', amount: 10, id: 'xp-10', name: '10 XP' },
      { type: 'badge', id: 'first-quiz-badge', name: 'First Quiz Badge' },
    ],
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
    rewards: [
      { type: 'xp', amount: 50, id: 'xp-50', name: '50 XP' },
      { type: 'badge', id: 'perfect-score-badge', name: 'Perfect Score Badge' },
    ],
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
    rewards: [
      { type: 'xp', amount: 25, id: 'xp-25', name: '25 XP' },
      { type: 'badge', id: 'speed-demon-badge', name: 'Speed Demon Badge' },
    ],
  },
  {
    id: 'streak-master',
    title: 'Streak Master',
    description: 'Complete 5 quizzes in a row',
    icon: '🔥',
    category: 'streak',
    rarity: 'rare',
    unlocked: false,
    progress: { current: 0, required: 5, percentage: 0 },
    rewards: [
      { type: 'xp', amount: 30, id: 'xp-30', name: '30 XP' },
      { type: 'badge', id: 'streak-master-badge', name: 'Streak Master Badge' },
    ],
  },
  {
    id: 'accuracy-king',
    title: 'Accuracy King',
    description: 'Achieve 95%+ accuracy on a quiz',
    icon: '🎯',
    category: 'performance',
    rarity: 'rare',
    unlocked: false,
    progress: { current: 0, required: 1, percentage: 0 },
    rewards: [
      { type: 'xp', amount: 35, id: 'xp-35', name: '35 XP' },
      { type: 'badge', id: 'accuracy-king-badge', name: 'Accuracy King Badge' },
    ],
  },
  {
    id: 'quiz-veteran',
    title: 'Quiz Veteran',
    description: 'Complete 50 quizzes',
    icon: '🏅',
    category: 'completion',
    rarity: 'epic',
    unlocked: false,
    progress: { current: 0, required: 50, percentage: 0 },
    rewards: [
      { type: 'xp', amount: 100, id: 'xp-100', name: '100 XP' },
      { type: 'title', id: 'quiz-veteran', name: 'Quiz Veteran' },
    ],
  },
  {
    id: 'daily-champion',
    title: 'Daily Champion',
    description: 'Complete 7 daily challenges in a row',
    icon: '🏆',
    category: 'streak',
    rarity: 'legendary',
    unlocked: false,
    progress: { current: 0, required: 7, percentage: 0 },
    rewards: [
      { type: 'xp', amount: 200, id: 'xp-200', name: '200 XP' },
      { type: 'badge', id: 'daily-champion-badge', name: 'Daily Champion Badge' },
      { type: 'title', id: 'daily-champion', name: 'Daily Champion' },
    ],
  },
];

// ============================================================================
// GAMIFICATION SERVICE CLASS
// ============================================================================

class QuizGamificationService {
  private state: QuizGamificationState | null = null;
  private config: GamificationConfig = DEFAULT_GAMIFICATION_CONFIG;
  private listeners: Set<(state: QuizGamificationState) => void> = new Set();

  /**
   * Initialize the service and load stored state
   */
  async initialize(): Promise<void> {
    try {
      const storedState = await AsyncStorage.getItem(STORAGE_KEYS.GAMIFICATION_STATE);
      if (storedState) {
        this.state = JSON.parse(storedState);
      } else {
        await this.initializeState();
      }

      // Check and refresh daily challenge if needed
      await this.checkDailyChallenge();
    } catch (error) {
      console.error('Failed to initialize quiz gamification service:', error);
      await this.initializeState();
    }
  }

  /**
   * Initialize fresh gamification state
   */
  private async initializeState(): Promise<void> {
    this.state = {
      totalXP: 0,
      currentLevel: 1,
      levelProgress: 0,
      xpHistory: [],
      achievements: [...QUIZ_ACHIEVEMENTS],
      recentlyUnlocked: [],
      dailyChallenge: null,
      challengeHistory: {
        completed: [],
        streak: 0,
        totalCompleted: 0,
        bestStreak: 0,
      },
      leaderboardPosition: null,
      leaderboardComparison: null,
      currentStreak: 0,
      bestStreak: 0,
      lastQuizDate: null,
      totalQuizzesCompleted: 0,
      totalCorrectAnswers: 0,
      totalQuestionsAnswered: 0,
      averageAccuracy: 0,
      totalTimeSpent: 0,
    };

    await this.saveState();
  }

  /**
   * Save current state to storage
   */
  private async saveState(): Promise<void> {
    if (this.state) {
      await AsyncStorage.setItem(STORAGE_KEYS.GAMIFICATION_STATE, JSON.stringify(this.state));
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_CHALLENGE, JSON.stringify(this.state.dailyChallenge));
      await AsyncStorage.setItem(STORAGE_KEYS.CHALLENGE_HISTORY, JSON.stringify(this.state.challengeHistory));
      this.notifyListeners();
    }
  }

  /**
   * Notify all listeners of state changes
   */
  private notifyListeners(): void {
    if (this.state) {
      this.listeners.forEach(listener => listener(this.state!));
    }
  }

  /**
   * Get current gamification state
   */
  getState(): QuizGamificationState | null {
    return this.state;
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: QuizGamificationState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ============================================================================
  // XP & LEVELING
  // ============================================================================

  /**
   * Calculate and award XP for quiz completion
   */
  async awardQuizXP(params: XPCalculationParams): Promise<{
    xpReward: QuizXPReward;
    levelUp: LevelUpCelebration | null;
  }> {
    if (!this.state) {
      throw new Error('Gamification service not initialized');
    }

    const xpReward = calculateQuizXP(params, this.config.xp);
    const previousXP = this.state.totalXP;
    const newXP = previousXP + xpReward.totalXP;

    // Create XP transaction record
    const transaction: XPTransaction = {
      id: `xp-${Date.now()}`,
      amount: xpReward.totalXP,
      source: 'quiz',
      description: `Quiz completion: ${params.correctAnswers}/${params.totalQuestions} correct`,
      timestamp: new Date().toISOString(),
      quizId: params.quizId,
      balanceAfter: newXP,
    };

    // Update state
    this.state.totalXP = newXP;
    this.state.currentLevel = Math.floor(newXP / this.config.levels.xpPerLevel) + 1;
    this.state.levelProgress = (newXP % this.config.levels.xpPerLevel) / this.config.levels.xpPerLevel * 100;
    this.state.xpHistory.push(transaction);

    // Check for level up
    const levelUp = checkLevelUp(previousXP, newXP, this.state.currentLevel - 1, this.config.levels.xpPerLevel);

    await this.saveState();

    return { xpReward, levelUp };
  }

  /**
   * Add XP from other sources (achievements, challenges, etc.)
   */
  async addXP(amount: number, source: 'achievement' | 'challenge' | 'streak' | 'bonus', description: string): Promise<void> {
    if (!this.state) return;

    const previousXP = this.state.totalXP;
    const newXP = previousXP + amount;

    const transaction: XPTransaction = {
      id: `xp-${Date.now()}`,
      amount,
      source,
      description,
      timestamp: new Date().toISOString(),
      balanceAfter: newXP,
    };

    this.state.totalXP = newXP;
    this.state.currentLevel = Math.floor(newXP / this.config.levels.xpPerLevel) + 1;
    this.state.levelProgress = (newXP % this.config.levels.xpPerLevel) / this.config.levels.xpPerLevel * 100;
    this.state.xpHistory.push(transaction);

    await this.saveState();
  }

  // ============================================================================
  // ACHIEVEMENTS
  // ============================================================================

  /**
   * Check and unlock achievements based on quiz result
   */
  async checkAndUnlockAchievements(quizResult: QuizResult): Promise<AchievementUnlockEvent[]> {
    if (!this.state) return [];

    const unlockedEvents = checkAchievements(quizResult, this.state.achievements, this.state.currentStreak);

    if (unlockedEvents.length > 0) {
      // Update state with unlocked achievements
      unlockedEvents.forEach(event => {
        const achievementIndex = this.state!.achievements.findIndex(a => a.id === event.achievement.id);
        if (achievementIndex !== -1) {
          this.state!.achievements[achievementIndex] = event.achievement;
        }

        // Add XP from achievement
        this.state!.totalXP += event.xpEarned;

        // Add to recently unlocked
        this.state!.recentlyUnlocked.push({
          ...event,
          celebrationShown: false,
        });
      });

      await this.saveState();
    }

    return unlockedEvents;
  }

  /**
   * Mark achievement celebration as shown
   */
  async markAchievementCelebrationShown(achievementId: string): Promise<void> {
    if (!this.state) return;

    const recentUnlock = this.state.recentlyUnlocked.find(u => u.achievement.id === achievementId);
    if (recentUnlock) {
      recentUnlock.celebrationShown = true;
      await this.saveState();
    }
  }

  /**
   * Clear recently unlocked achievements
   */
  async clearRecentlyUnlocked(): Promise<void> {
    if (!this.state) return;

    this.state.recentlyUnlocked = [];
    await this.saveState();
  }

  // ============================================================================
  // DAILY CHALLENGES
  // ============================================================================

  /**
   * Check and refresh daily challenge if needed
   */
  async checkDailyChallenge(): Promise<void> {
    if (!this.state) return;

    const now = new Date();
    const today = now.toISOString().split('T')[0];

    // Check if current challenge is expired or from a different day
    if (this.state.dailyChallenge) {
      const challengeDate = this.state.dailyChallenge.date.split('T')[0];
      const isExpired = isChallengeExpired(this.state.dailyChallenge);

      if (challengeDate !== today || isExpired) {
        // Generate new challenge
        const newChallenge = generateDailyChallenge(now, this.state.challengeHistory.streak);
        this.state.dailyChallenge = newChallenge;
        await this.saveState();
      }
    } else {
      // Generate first challenge
      const newChallenge = generateDailyChallenge(now, this.state.challengeHistory.streak);
      this.state.dailyChallenge = newChallenge;
      await this.saveState();
    }
  }

  /**
   * Start daily challenge
   */
  async startDailyChallenge(challengeId: string): Promise<void> {
    if (!this.state || !this.state.dailyChallenge) return;

    if (this.state.dailyChallenge.id === challengeId) {
      this.state.dailyChallenge.status = 'in_progress';
      await this.saveState();
    }
  }

  /**
   * Update daily challenge progress
   */
  async updateDailyChallengeProgress(quizResult: QuizResult): Promise<void> {
    if (!this.state || !this.state.dailyChallenge) return;

    if (this.state.dailyChallenge.status === 'available') {
      await this.startDailyChallenge(this.state.dailyChallenge.id);
    }

    const progressUpdate: any = {
      completedQuizzes: (this.state.dailyChallenge.progress.completedQuizzes || 0) + 1,
      bestScore: Math.max(this.state.dailyChallenge.progress.bestScore, quizResult.score),
    };

    if (quizResult.isPerfectScore) {
      progressUpdate.currentStreak = this.state.currentStreak;
    }

    this.state.dailyChallenge = updateChallengeProgress(this.state.dailyChallenge, progressUpdate);

    // Check if challenge was completed
    if (this.state.dailyChallenge.status === 'completed') {
      const today = new Date().toISOString().split('T')[0];

      // Update challenge history
      if (!this.state.challengeHistory.completed.includes(today)) {
        this.state.challengeHistory.completed.push(today);
        this.state.challengeHistory.streak += 1;
        this.state.challengeHistory.totalCompleted += 1;
        this.state.challengeHistory.bestStreak = Math.max(
          this.state.challengeHistory.bestStreak,
          this.state.challengeHistory.streak
        );
        this.state.challengeHistory.lastCompletedDate = today;
      }

      // Award XP for completing challenge
      await this.addXP(
        this.state.dailyChallenge.rewards.xp,
        'challenge',
        `Daily challenge completed: ${this.state.dailyChallenge.title}`
      );
    }

    await this.saveState();
  }

  /**
   * Get current daily challenge
   */
  getDailyChallenge(): DailyChallenge | null {
    return this.state?.dailyChallenge || null;
  }

  /**
   * Get challenge history
   */
  getChallengeHistory(): DailyChallengeHistory {
    return this.state?.challengeHistory || {
      completed: [],
      streak: 0,
      totalCompleted: 0,
      bestStreak: 0,
    };
  }

  // ============================================================================
  // QUIZ STATS TRACKING
  // ============================================================================

  /**
   * Update quiz statistics after completion
   */
  async updateQuizStats(quizResult: QuizResult): Promise<void> {
    if (!this.state) return;

    this.state.totalQuizzesCompleted += 1;
    this.state.totalCorrectAnswers += quizResult.correctAnswers;
    this.state.totalQuestionsAnswered += quizResult.totalQuestions;
    this.state.totalTimeSpent += quizResult.timeSpent;
    this.state.averageAccuracy = this.state.totalQuestionsAnswered > 0
      ? (this.state.totalCorrectAnswers / this.state.totalQuestionsAnswered) * 100
      : 0;

    // Update streak
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();

    if (this.state.lastQuizDate === yesterday) {
      this.state.currentStreak += 1;
    } else if (this.state.lastQuizDate !== today) {
      this.state.currentStreak = 1;
    }

    this.state.lastQuizDate = today;
    this.state.bestStreak = Math.max(this.state.bestStreak, this.state.currentStreak);

    await this.saveState();
  }

  /**
   * Process complete quiz result with all gamification features
   */
  async processQuizResult(
    params: XPCalculationParams,
    quizResult: QuizResult
  ): Promise<{
    xpReward: QuizXPReward;
    levelUp: LevelUpCelebration | null;
    achievements: AchievementUnlockEvent[];
    dailyChallengeCompleted: boolean;
  }> {
    // Update stats
    await this.updateQuizStats(quizResult);

    // Award XP
    const { xpReward, levelUp } = await this.awardQuizXP(params);

    // Check achievements
    const achievements = await this.checkAndUnlockAchievements(quizResult);

    // Update daily challenge
    const dailyChallengeBefore = this.state?.dailyChallenge?.status || 'available';
    await this.updateDailyChallengeProgress(quizResult);
    const dailyChallengeCompleted = this.state?.dailyChallenge?.status === 'completed' &&
      dailyChallengeBefore !== 'completed';

    return {
      xpReward,
      levelUp,
      achievements,
      dailyChallengeCompleted,
    };
  }

  // ============================================================================
  // STATE MANAGEMENT
  // ============================================================================

  /**
   * Reset all gamification data
   */
  async resetAllData(): Promise<void> {
    await AsyncStorage.removeItem(STORAGE_KEYS.GAMIFICATION_STATE);
    await AsyncStorage.removeItem(STORAGE_KEYS.DAILY_CHALLENGE);
    await AsyncStorage.removeItem(STORAGE_KEYS.CHALLENGE_HISTORY);
    await this.initializeState();
  }

  /**
   * Reset daily progress only
   */
  async resetDailyProgress(): Promise<void> {
    if (!this.state) return;

    this.state.dailyChallenge = null;
    await this.saveState();
    await this.checkDailyChallenge();
  }
}

// ============================================================================
// SERVICE INSTANCE
// ============================================================================

export const quizGamificationService = new QuizGamificationService();

// ============================================================================
// REACT HOOK
// ============================================================================

import { useEffect, useState } from 'react';

export function useQuizGamification() {
  const [state, setState] = useState<QuizGamificationState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const initializeService = async () => {
      await quizGamificationService.initialize();

      if (mounted) {
        setState(quizGamificationService.getState());
        setLoading(false);
      }
    };

    initializeService();

    const unsubscribe = quizGamificationService.subscribe((newState) => {
      if (mounted) {
        setState(newState);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return {
    state,
    loading,
    service: quizGamificationService,
  };
}
