/**
 * Quiz Progress Storage Service
 *
 * Manages persistent storage for quiz progress using AsyncStorage:
 * - Saves quiz state (answers, current question, score, streak, etc.)
 * - Restores quiz state on app restart
 * - Handles incomplete quizzes
 * - Manages quiz expiration
 * - Provides quiz validation
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizState {
  quizId: string;
  currentQuestionIndex: number;
  answers: Record<number, number>; // questionId -> selectedAnswer
  score: number;
  streak: number;
  maxStreak: number;
  skipped: number[];
  startTime: number;
  lastUpdated: number;
  isCompleted: boolean;
  timeLimit?: number;
  metadata?: {
    topic?: string;
    difficulty?: string;
    totalQuestions?: number;
    courseIds?: string[];
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const QUIZ_PROGRESS_PREFIX = 'quiz_progress_';
const DEFAULT_QUIZ_EXPIRATION_MS = 24 * 60 * 60 * 1000; // 24 hours

// ============================================================================
// SERVICE
// ============================================================================

export const QuizProgressStorage = {
  /**
   * Save quiz progress to AsyncStorage
   */
  async saveQuizProgress(quizState: QuizState): Promise<void> {
    try {
      const stateToSave: QuizState = {
        ...quizState,
        lastUpdated: Date.now(),
      };

      const key = `${QUIZ_PROGRESS_PREFIX}${quizState.quizId}`;
      await AsyncStorage.setItem(key, JSON.stringify(stateToSave));
    } catch (error) {
      console.error('Failed to save quiz progress:', error);
      throw error;
    }
  },

  /**
   * Get quiz progress from AsyncStorage
   */
  async getQuizProgress(quizId: string): Promise<QuizState | null> {
    try {
      const key = `${QUIZ_PROGRESS_PREFIX}${quizId}`;
      const data = await AsyncStorage.getItem(key);

      if (!data) {
        return null;
      }

      const quizState = JSON.parse(data) as QuizState;

      // Validate the loaded state
      const validation = this.validateQuizState(quizState);
      if (!validation.valid) {
        console.warn('Invalid quiz state loaded:', validation.errors);
        await this.clearQuizProgress(quizId);
        return null;
      }

      return quizState;
    } catch (error) {
      console.error('Failed to get quiz progress:', error);
      return null;
    }
  },

  /**
   * Check if quiz has incomplete progress
   */
  async hasIncompleteQuiz(quizId: string): Promise<boolean> {
    try {
      const quizState = await this.getQuizProgress(quizId);
      return quizState !== null && !quizState.isCompleted;
    } catch (error) {
      console.error('Failed to check incomplete quiz:', error);
      return false;
    }
  },

  /**
   * Clear quiz progress from AsyncStorage
   */
  async clearQuizProgress(quizId: string): Promise<void> {
    try {
      const key = `${QUIZ_PROGRESS_PREFIX}${quizId}`;
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error('Failed to clear quiz progress:', error);
      throw error;
    }
  },

  /**
   * Get all incomplete quiz IDs
   */
  async getAllIncompleteQuizzes(): Promise<string[]> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const quizKeys = allKeys.filter(key => key.startsWith(QUIZ_PROGRESS_PREFIX));

      if (quizKeys.length === 0) {
        return [];
      }

      const quizData = await AsyncStorage.multiGet(quizKeys);
      const incompleteQuizzes: string[] = [];

      for (const [, data] of quizData) {
        if (!data) continue;

        try {
          const quizState = JSON.parse(data) as QuizState;
          if (!quizState.isCompleted) {
            incompleteQuizzes.push(quizState.quizId);
          }
        } catch (error) {
          console.warn('Failed to parse quiz data:', error);
        }
      }

      return incompleteQuizzes;
    } catch (error) {
      console.error('Failed to get incomplete quizzes:', error);
      return [];
    }
  },

  /**
   * Check if quiz state is expired
   */
  isQuizExpired(quizState: QuizState, expirationMs: number = DEFAULT_QUIZ_EXPIRATION_MS): boolean {
    const now = Date.now();
    const timeSinceUpdate = now - quizState.lastUpdated;
    return timeSinceUpdate > expirationMs;
  },

  /**
   * Clear all expired quiz states
   */
  async clearExpiredQuizzes(expirationMs: number = DEFAULT_QUIZ_EXPIRATION_MS): Promise<void> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const quizKeys = allKeys.filter(key => key.startsWith(QUIZ_PROGRESS_PREFIX));

      if (quizKeys.length === 0) {
        return;
      }

      const quizData = await AsyncStorage.multiGet(quizKeys);
      const expiredKeys: string[] = [];

      for (const [key, data] of quizData) {
        if (!data) continue;

        try {
          const quizState = JSON.parse(data) as QuizState;
          if (this.isQuizExpired(quizState, expirationMs)) {
            expiredKeys.push(key);
          }
        } catch (error) {
          console.warn('Failed to parse quiz data for expiration check:', error);
        }
      }

      if (expiredKeys.length > 0) {
        await AsyncStorage.multiRemove(expiredKeys);
        console.log(`Cleared ${expiredKeys.length} expired quiz states`);
      }
    } catch (error) {
      console.error('Failed to clear expired quizzes:', error);
    }
  },

  /**
   * Validate quiz state structure
   */
  validateQuizState(quizState: any): ValidationResult {
    const errors: string[] = [];

    // Check required fields
    if (!quizState.quizId || typeof quizState.quizId !== 'string') {
      errors.push('quizId is required and must be a string');
    }

    if (typeof quizState.currentQuestionIndex !== 'number' || quizState.currentQuestionIndex < 0) {
      errors.push('currentQuestionIndex must be a non-negative number');
    }

    if (typeof quizState.answers !== 'object' || quizState.answers === null) {
      errors.push('answers must be an object');
    }

    if (typeof quizState.score !== 'number' || quizState.score < 0) {
      errors.push('score must be a non-negative number');
    }

    if (typeof quizState.streak !== 'number' || quizState.streak < 0) {
      errors.push('streak must be a non-negative number');
    }

    if (typeof quizState.maxStreak !== 'number' || quizState.maxStreak < 0) {
      errors.push('maxStreak must be a non-negative number');
    }

    if (!Array.isArray(quizState.skipped)) {
      errors.push('skipped must be an array');
    }

    if (typeof quizState.startTime !== 'number' || quizState.startTime <= 0) {
      errors.push('startTime must be a positive number');
    }

    if (typeof quizState.lastUpdated !== 'number' || quizState.lastUpdated <= 0) {
      errors.push('lastUpdated must be a positive number');
    }

    if (typeof quizState.isCompleted !== 'boolean') {
      errors.push('isCompleted must be a boolean');
    }

    // Validate logical consistency
    if (quizState.startTime > quizState.lastUpdated) {
      errors.push('startTime cannot be after lastUpdated');
    }

    if (quizState.streak > quizState.maxStreak) {
      errors.push('streak cannot be greater than maxStreak');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  },

  /**
   * Get quiz progress summary for UI display
   */
  async getQuizProgressSummary(quizId: string): Promise<{
    exists: boolean;
    currentQuestion: number;
    totalAnswered: number;
    score: number;
    timeElapsed: number;
    isExpired: boolean;
  } | null> {
    try {
      const quizState = await this.getQuizProgress(quizId);

      if (!quizState) {
        return null;
      }

      const totalAnswered = Object.keys(quizState.answers).length;
      const timeElapsed = Date.now() - quizState.startTime;
      const isExpired = this.isQuizExpired(quizState);

      return {
        exists: true,
        currentQuestion: quizState.currentQuestionIndex,
        totalAnswered,
        score: quizState.score,
        timeElapsed,
        isExpired,
      };
    } catch (error) {
      console.error('Failed to get quiz progress summary:', error);
      return null;
    }
  },
};

export default QuizProgressStorage;