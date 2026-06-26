/**
 * QuizOfflineProgressService
 *
 * Service for tracking quiz progress during offline mode:
 * - Track quiz progress during offline mode
 * - Store completion status and scores
 * - Handle quiz retries and attempts
 * - Maintain streak data offline
 * - Sync progress when connection restored
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import { quizOfflineStorage, type QuizOfflineData, type SyncStatus } from './quizOfflineStorage';
import type { QuizAnswer } from '@/store/quizActions';
import type { QuizAttempt, QuizRetryOptions } from '@/store/quizActions';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface OfflineQuizProgress {
  quizId: string;
  sessionCode?: string;
  title: string;
  topic: string;
  difficulty: string;
  totalQuestions: number;
  currentQuestion: number;
  answers: QuizAnswer[];
  startTime: number;
  lastUpdate: number;
  timeSpent: number;
  isCompleted: boolean;
  completionPercentage: number;
  score?: number;
  accuracy?: number;
  metadata?: {
    courseId?: string;
    topicId?: string;
    lessonId?: string;
    attempts?: number;
    retryNumber?: number;
    isPractice?: boolean;
  };
}

export interface OfflineStreakData {
  currentStreak: number;
  longestStreak: number;
  lastQuizDate: number | null;
  streakHistory: Array<{
    date: number;
    quizzesCompleted: number;
    streak: number;
  }>;
  streakFreezes: number;
  nextMilestone: number;
}

export interface OfflineQuizStatistics {
  totalQuizzesStarted: number;
  totalQuizzesCompleted: number;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
  totalTimeSpent: number;
  averageAccuracy: number;
  averageScore: number;
  averageTimePerQuiz: number;
  currentStreak: number;
  longestStreak: number;
  quizzesByDifficulty: {
    easy: number;
    medium: number;
    hard: number;
  };
  completedTopics: string[];
}

export interface ProgressSnapshot {
  timestamp: number;
  progress: OfflineQuizProgress;
  statistics: OfflineQuizStatistics;
  streakData: OfflineStreakData;
}

// ============================================================================
// PROGRESS CONFIGURATION
// ============================================================================

const PROGRESS_CONFIG = {
  AUTO_SAVE_INTERVAL: 5000, // 5 seconds
  MAX_SNAPSHOTS: 10,
  STREAK_EXPIRY_DAYS: 2,
  STREAK_FREEZE_MAX: 3,
  MAX_PROGRESS_HISTORY: 50,
};

const STORAGE_KEYS = {
  QUIZ_PROGRESS: 'quiz_progress',
  STATISTICS: 'quiz_statistics',
  STREAK_DATA: 'quiz_streak_data',
  PROGRESS_SNAPSHOTS: 'quiz_progress_snapshots',
  RETRY_HISTORY: 'quiz_retry_history',
};

// ============================================================================
// QUIZ OFFLINE PROGRESS SERVICE CLASS
// ============================================================================

export class QuizOfflineProgressService {
  private static instance: QuizOfflineProgressService;
  private quizProgress: Map<string, OfflineQuizProgress> = new Map();
  private statistics: OfflineQuizStatistics;
  private streakData: OfflineStreakData;
  private progressSnapshots: ProgressSnapshot[] = [];
  private retryHistory: Map<string, QuizAttempt[]> = new Map();
  private autoSaveEnabled: boolean = true;
  private autoSaveInterval: NodeJS.Timeout | null = null;

  private constructor() {
    this.statistics = this.initializeStatistics();
    this.streakData = this.initializeStreakData();

    this.initialize();
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineProgressService {
    if (!QuizOfflineProgressService.instance) {
      QuizOfflineProgressService.instance = new QuizOfflineProgressService();
    }
    return QuizOfflineProgressService.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  private async initialize(): Promise<void> {
    try {
      // Load quiz progress
      await this.loadQuizProgress();

      // Load statistics
      await this.loadStatistics();

      // Load streak data
      await this.loadStreakData();

      // Load snapshots
      await this.loadSnapshots();

      // Load retry history
      await this.loadRetryHistory();

      // Start auto-save
      this.startAutoSave();

      console.log('[QuizOfflineProgressService] Initialized successfully');
    } catch (error) {
      console.error('[QuizOfflineProgressService] Initialization error:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_progress',
          operation: 'initialize',
        },
      });
    }
  }

  private initializeStatistics(): OfflineQuizStatistics {
    return {
      totalQuizzesStarted: 0,
      totalQuizzesCompleted: 0,
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      totalTimeSpent: 0,
      averageAccuracy: 0,
      averageScore: 0,
      averageTimePerQuiz: 0,
      currentStreak: 0,
      longestStreak: 0,
      quizzesByDifficulty: {
        easy: 0,
        medium: 0,
        hard: 0,
      },
      completedTopics: [],
    };
  }

  private initializeStreakData(): OfflineStreakData {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastQuizDate: null,
      streakHistory: [],
      streakFreezes: PROGRESS_CONFIG.STREAK_FREEZE_MAX,
      nextMilestone: 7,
    };
  }

  // ============================================================================
  // DATA LOADING
  // ============================================================================

  private async loadQuizProgress(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_PROGRESS);
      if (data) {
        const progress = JSON.parse(data) as OfflineQuizProgress[];
        this.quizProgress = new Map();
        progress.forEach(p => this.quizProgress.set(p.quizId, p));
        console.log(`[QuizOfflineProgressService] Loaded ${progress.length} quiz progress items`);
      }
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error loading quiz progress:', error);
    }
  }

  private async loadStatistics(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.STATISTICS);
      if (data) {
        this.statistics = JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error loading statistics:', error);
    }
  }

  private async loadStreakData(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_DATA);
      if (data) {
        this.streakData = JSON.parse(data);
        // Check if streak has expired
        this.checkStreakExpiry();
      }
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error loading streak data:', error);
    }
  }

  private async loadSnapshots(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.PROGRESS_SNAPSHOTS);
      if (data) {
        this.progressSnapshots = JSON.parse(data);
        // Keep only recent snapshots
        this.progressSnapshots = this.progressSnapshots
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, PROGRESS_CONFIG.MAX_SNAPSHOTS);
      }
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error loading snapshots:', error);
    }
  }

  private async loadRetryHistory(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.RETRY_HISTORY);
      if (data) {
        const history = JSON.parse(data) as Record<string, QuizAttempt[]>;
        this.retryHistory = new Map(Object.entries(history));
      }
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error loading retry history:', error);
    }
  }

  // ============================================================================
  // QUIZ PROGRESS TRACKING
  // ============================================================================

  /**
   * Start tracking quiz progress
   */
  public async startQuizProgress(quizData: {
    quizId: string;
    title: string;
    topic: string;
    difficulty: string;
    totalQuestions: number;
    sessionCode?: string;
    metadata?: any;
  }): Promise<void> {
    try {
      const progress: OfflineQuizProgress = {
        quizId: quizData.quizId,
        sessionCode: quizData.sessionCode,
        title: quizData.title,
        topic: quizData.topic,
        difficulty: quizData.difficulty,
        totalQuestions: quizData.totalQuestions,
        currentQuestion: 0,
        answers: [],
        startTime: Date.now(),
        lastUpdate: Date.now(),
        timeSpent: 0,
        isCompleted: false,
        completionPercentage: 0,
        metadata: quizData.metadata,
      };

      this.quizProgress.set(quizData.quizId, progress);
      await this.saveQuizProgress();

      // Update statistics
      this.statistics.totalQuizzesStarted++;
      this.statistics.quizzesByDifficulty[quizData.difficulty as keyof typeof this.statistics.quizzesByDifficulty]++;
      await this.saveStatistics();

      console.log(`[QuizOfflineProgressService] Started tracking progress for quiz ${quizData.quizId}`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error starting quiz progress:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_progress',
          operation: 'start_quiz_progress',
          quizId: quizData.quizId,
        },
      });
    }
  }

  /**
   * Update quiz progress
   */
  public async updateQuizProgress(
    quizId: string,
    updates: Partial<OfflineQuizProgress>
  ): Promise<void> {
    try {
      const progress = this.quizProgress.get(quizId);
      if (!progress) {
        console.warn(`[QuizOfflineProgressService] No progress found for quiz ${quizId}`);
        return;
      }

      // Update progress
      const updatedProgress: OfflineQuizProgress = {
        ...progress,
        ...updates,
        lastUpdate: Date.now(),
      };

      // Recalculate completion percentage
      if (updatedProgress.totalQuestions > 0) {
        updatedProgress.completionPercentage = Math.round(
          (updatedProgress.currentQuestion / updatedProgress.totalQuestions) * 100
        );
      }

      // Check if completed
      if (updatedProgress.currentQuestion >= updatedProgress.totalQuestions) {
        updatedProgress.isCompleted = true;
      }

      this.quizProgress.set(quizId, updatedProgress);
      await this.saveQuizProgress();

      // Update statistics
      if (updates.answers && updates.answers.length > progress.answers.length) {
        this.statistics.totalQuestionsAnswered += updates.answers.length - progress.answers.length;

        const newCorrectAnswers = updates.answers.filter(a => a.isCorrect).length;
        const oldCorrectAnswers = progress.answers.filter(a => a.isCorrect).length;
        this.statistics.totalCorrectAnswers += newCorrectAnswers - oldCorrectAnswers;
      }

      await this.saveStatistics();

      console.log(`[QuizOfflineProgressService] Updated progress for quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error updating quiz progress:', error);
    }
  }

  /**
   * Record answer for a question
   */
  public async recordAnswer(
    quizId: string,
    answer: QuizAnswer
  ): Promise<void> {
    try {
      const progress = this.quizProgress.get(quizId);
      if (!progress) {
        console.warn(`[QuizOfflineProgressService] No progress found for quiz ${quizId}`);
        return;
      }

      // Check if answer already exists
      const existingAnswerIndex = progress.answers.findIndex(a => a.questionId === answer.questionId);

      let updatedAnswers: QuizAnswer[];
      if (existingAnswerIndex >= 0) {
        // Update existing answer
        updatedAnswers = [...progress.answers];
        updatedAnswers[existingAnswerIndex] = answer;
      } else {
        // Add new answer
        updatedAnswers = [...progress.answers, answer];
      }

      // Update progress
      await this.updateQuizProgress(quizId, {
        answers: updatedAnswers,
        currentQuestion: updatedAnswers.length,
      });

      // Save to offline storage for sync
      await quizOfflineStorage.saveAnswer(quizId, String(answer.questionId), String(answer.selectedAnswer));

      console.log(`[QuizOfflineProgressService] Recorded answer for question ${answer.questionId} in quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error recording answer:', error);
    }
  }

  /**
   * Complete quiz
   */
  public async completeQuiz(
    quizId: string,
    result: {
      score: number;
      accuracy: number;
      timeSpent: number;
    }
  ): Promise<void> {
    try {
      const progress = this.quizProgress.get(quizId);
      if (!progress) {
        console.warn(`[QuizOfflineProgressService] No progress found for quiz ${quizId}`);
        return;
      }

      // Update progress
      await this.updateQuizProgress(quizId, {
        isCompleted: true,
        score: result.score,
        accuracy: result.accuracy,
        timeSpent: result.timeSpent,
        completionPercentage: 100,
      });

      // Update statistics
      this.statistics.totalQuizzesCompleted++;
      this.statistics.totalTimeSpent += result.timeSpent;

      // Calculate averages
      if (this.statistics.totalQuizzesCompleted > 0) {
        this.statistics.averageAccuracy =
          (this.statistics.averageAccuracy * (this.statistics.totalQuizzesCompleted - 1) + result.accuracy) /
          this.statistics.totalQuizzesCompleted;

        this.statistics.averageScore =
          (this.statistics.averageScore * (this.statistics.totalQuizzesCompleted - 1) + result.score) /
          this.statistics.totalQuizzesCompleted;

        this.statistics.averageTimePerQuiz = this.statistics.totalTimeSpent / this.statistics.totalQuizzesCompleted;
      }

      // Add to completed topics
      if (!this.statistics.completedTopics.includes(progress.topic)) {
        this.statistics.completedTopics.push(progress.topic);
      }

      await this.saveStatistics();

      // Update streak
      await this.updateStreak();

      // Create progress snapshot
      await this.createSnapshot();

      // Mark for sync
      const offlineData: QuizOfflineData = {
        quizId,
        sessionCode: progress.sessionCode,
        questions: [], // Would be populated from cached data
        userAnswers: progress.answers.reduce((acc, answer) => {
          acc[String(answer.questionId)] = String(answer.selectedAnswer);
          return acc;
        }, {} as Record<string, string>),
        timestamp: Date.now(),
        syncStatus: 'pending',
        timeSpent: result.timeSpent,
        metadata: {
          title: progress.title,
          topic: progress.topic,
          difficulty: progress.difficulty,
          completedAt: Date.now(),
          score: result.score,
          totalQuestions: progress.totalQuestions,
        },
      };

      await quizOfflineStorage.saveQuizData(offlineData);

      console.log(`[QuizOfflineProgressService] Completed quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error completing quiz:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_progress',
          operation: 'complete_quiz',
          quizId,
        },
      });
    }
  }

  // ============================================================================
  // STREAK MANAGEMENT
  // ============================================================================

  /**
   * Update streak data
   */
  private async updateStreak(): Promise<void> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTimestamp = today.getTime();

      // Check if last quiz was today
      if (this.streakData.lastQuizDate === todayTimestamp) {
        // Already counted today
        return;
      }

      // Check if last quiz was yesterday
      const yesterday = todayTimestamp - 24 * 60 * 60 * 1000;
      if (this.streakData.lastQuizDate === yesterday) {
        // Continue streak
        this.streakData.currentStreak++;
      } else if (this.streakData.lastQuizDate && this.streakData.lastQuizDate < yesterday) {
        // Streak broken (unless streak freeze is used)
        if (this.streakData.streakFreezes > 0) {
          this.streakData.streakFreezes--;
          console.log('[QuizOfflineProgressService] Used streak freeze');
        } else {
          this.streakData.currentStreak = 1;
        }
      } else {
        // First quiz
        this.streakData.currentStreak = 1;
      }

      // Update longest streak
      if (this.streakData.currentStreak > this.streakData.longestStreak) {
        this.streakData.longestStreak = this.streakData.currentStreak;
      }

      // Update last quiz date
      this.streakData.lastQuizDate = todayTimestamp;

      // Add to history
      this.streakData.streakHistory.push({
        date: todayTimestamp,
        quizzesCompleted: 1,
        streak: this.streakData.currentStreak,
      });

      // Update statistics
      this.statistics.currentStreak = this.streakData.currentStreak;
      this.statistics.longestStreak = this.streakData.longestStreak;

      await this.saveStreakData();
      await this.saveStatistics();

      console.log(`[QuizOfflineProgressService] Updated streak: ${this.streakData.currentStreak} days`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error updating streak:', error);
    }
  }

  /**
   * Check if streak has expired
   */
  private checkStreakExpiry(): void {
    if (!this.streakData.lastQuizDate) {
      return;
    }

    const daysSinceLastQuiz = Math.floor(
      (Date.now() - this.streakData.lastQuizDate) / (24 * 60 * 60 * 1000)
    );

    if (daysSinceLastQuiz > PROGRESS_CONFIG.STREAK_EXPIRY_DAYS) {
      this.streakData.currentStreak = 0;
      this.statistics.currentStreak = 0;
      console.log('[QuizOfflineProgressService] Streak expired');
    }
  }

  // ============================================================================
  // RETRY MANAGEMENT
  // ============================================================================

  /**
   * Record quiz retry
   */
  public async recordQuizRetry(quizId: string, attempt: QuizAttempt): Promise<void> {
    try {
      const history = this.retryHistory.get(quizId) || [];
      history.push(attempt);

      this.retryHistory.set(quizId, history);
      await this.saveRetryHistory();

      console.log(`[QuizOfflineProgressService] Recorded retry for quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error recording quiz retry:', error);
    }
  }

  /**
   * Get retry history for a quiz
   */
  public getRetryHistory(quizId: string): QuizAttempt[] {
    return this.retryHistory.get(quizId) || [];
  }

  /**
   * Check if retry is available
   */
  public isRetryAvailable(quizId: string, maxRetries: number = 3): boolean {
    const history = this.getRetryHistory(quizId);
    return history.length < maxRetries;
  }

  // ============================================================================
  // SNAPSHOTS
  // ============================================================================

  /**
   * Create progress snapshot
   */
  private async createSnapshot(): Promise<void> {
    try {
      const snapshot: ProgressSnapshot = {
        timestamp: Date.now(),
        progress: Array.from(this.quizProgress.values())[0] || {} as OfflineQuizProgress,
        statistics: { ...this.statistics },
        streakData: { ...this.streakData },
      };

      this.progressSnapshots.push(snapshot);

      // Keep only recent snapshots
      if (this.progressSnapshots.length > PROGRESS_CONFIG.MAX_SNAPSHOTS) {
        this.progressSnapshots = this.progressSnapshots
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, PROGRESS_CONFIG.MAX_SNAPSHOTS);
      }

      await this.saveSnapshots();

      console.log('[QuizOfflineProgressService] Created progress snapshot');
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error creating snapshot:', error);
    }
  }

  /**
   * Restore from snapshot
   */
  public async restoreFromSnapshot(timestamp: number): Promise<boolean> {
    try {
      const snapshot = this.progressSnapshots.find(s => s.timestamp === timestamp);
      if (!snapshot) {
        return false;
      }

      // Restore data
      this.statistics = { ...snapshot.statistics };
      this.streakData = { ...snapshot.streakData };

      await this.saveStatistics();
      await this.saveStreakData();

      console.log('[QuizOfflineProgressService] Restored from snapshot');
      return true;
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error restoring from snapshot:', error);
      return false;
    }
  }

  // ============================================================================
  // AUTO-SAVE
  // ============================================================================

  private startAutoSave(): void {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }

    this.autoSaveInterval = setInterval(() => {
      if (this.autoSaveEnabled) {
        this.saveAllData();
      }
    }, PROGRESS_CONFIG.AUTO_SAVE_INTERVAL);
  }

  private async saveAllData(): Promise<void> {
    try {
      await Promise.all([
        this.saveQuizProgress(),
        this.saveStatistics(),
        this.saveStreakData(),
      ]);
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error in auto-save:', error);
    }
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async saveQuizProgress(): Promise<void> {
    try {
      const progress = Array.from(this.quizProgress.values());
      await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_PROGRESS, JSON.stringify(progress));
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error saving quiz progress:', error);
    }
  }

  private async saveStatistics(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.STATISTICS, JSON.stringify(this.statistics));
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error saving statistics:', error);
    }
  }

  private async saveStreakData(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.STREAK_DATA, JSON.stringify(this.streakData));
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error saving streak data:', error);
    }
  }

  private async saveSnapshots(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS_SNAPSHOTS, JSON.stringify(this.progressSnapshots));
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error saving snapshots:', error);
    }
  }

  private async saveRetryHistory(): Promise<void> {
    try {
      const history = Object.fromEntries(this.retryHistory);
      await AsyncStorage.setItem(STORAGE_KEYS.RETRY_HISTORY, JSON.stringify(history));
    } catch (error) {
      console.error('[QuizOfflineProgressService] Error saving retry history:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get quiz progress
   */
  public getQuizProgress(quizId: string): OfflineQuizProgress | undefined {
    return this.quizProgress.get(quizId);
  }

  /**
   * Get all quiz progress
   */
  public getAllProgress(): OfflineQuizProgress[] {
    return Array.from(this.quizProgress.values());
  }

  /**
   * Get statistics
   */
  public getStatistics(): OfflineQuizStatistics {
    return { ...this.statistics };
  }

  /**
   * Get streak data
   */
  public getStreakData(): OfflineStreakData {
    return { ...this.streakData };
  }

  /**
   * Get snapshots
   */
  public getSnapshots(): ProgressSnapshot[] {
    return [...this.progressSnapshots];
  }

  /**
   * Clear quiz progress
   */
  public async clearQuizProgress(quizId: string): Promise<void> {
    this.quizProgress.delete(quizId);
    await this.saveQuizProgress();
    console.log(`[QuizOfflineProgressService] Cleared progress for quiz ${quizId}`);
  }

  /**
   * Clear all progress
   */
  public async clearAllProgress(): Promise<void> {
    this.quizProgress.clear();
    this.statistics = this.initializeStatistics();
    this.streakData = this.initializeStreakData();
    this.progressSnapshots = [];
    this.retryHistory.clear();

    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEYS.QUIZ_PROGRESS),
      AsyncStorage.removeItem(STORAGE_KEYS.STATISTICS),
      AsyncStorage.removeItem(STORAGE_KEYS.STREAK_DATA),
      AsyncStorage.removeItem(STORAGE_KEYS.PROGRESS_SNAPSHOTS),
      AsyncStorage.removeItem(STORAGE_KEYS.RETRY_HISTORY),
    ]);

    console.log('[QuizOfflineProgressService] Cleared all progress');
  }

  /**
   * Enable or disable auto-save
   */
  public setAutoSave(enabled: boolean): void {
    this.autoSaveEnabled = enabled;
    console.log(`[QuizOfflineProgressService] Auto-save ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Force save all data
   */
  public async forceSave(): Promise<void> {
    await this.saveAllData();
    console.log('[QuizOfflineProgressService] Force save completed');
  }

  /**
   * Cleanup
   */
  public async cleanup(): Promise<void> {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
      this.autoSaveInterval = null;
    }

    await this.forceSave();
    console.log('[QuizOfflineProgressService] Cleaned up successfully');
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineProgressService = QuizOfflineProgressService.getInstance();

export default QuizOfflineProgressService;
