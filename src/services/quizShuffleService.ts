/**
 * Quiz Shuffle Service
 *
 * Service layer for quiz question and option shuffling:
 * - Integrates with quiz session management
 * - Provides persistent shuffle configurations
 * - Handles retry attempts with different shuffles
 * - Maintains shuffle state across app sessions
 * - Integrates with quiz progress tracking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  shuffleQuizQuestions,
  generateQuizSeed,
  calculateRetrySeed,
  deshuffleQuizAnswers,
  type ShuffleResult,
  type ShuffledQuestion,
  type QuizShuffleConfig,
} from '@/utils/quizShuffle';
import { QuizQuestion } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizShuffleState {
  quizId: string;
  userId: string;
  attemptNumber: number;
  shuffleConfig: QuizShuffleConfig;
  shuffleResult: ShuffleResult;
  timestamp: number;
}

export interface QuizShuffleOptions {
  userId?: string;
  attemptNumber?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  forceNewShuffle?: boolean;
}

// ============================================================================
// STORAGE KEYS
// ============================================================================

const STORAGE_KEYS = {
  SHUFFLE_STATE: (quizId: string, userId: string, attempt: number) =>
    `quiz_shuffle_${quizId}_${userId}_${attempt}`,
  USER_SHUFFLE_PREFERENCES: 'user_shuffle_preferences',
};

// ============================================================================
// SERVICE
// ============================================================================

class QuizShuffleService {
  private static instance: QuizShuffleService;
  private cache: Map<string, QuizShuffleState> = new Map();

  private constructor() {}

  public static getInstance(): QuizShuffleService {
    if (!QuizShuffleService.instance) {
      QuizShuffleService.instance = new QuizShuffleService();
    }
    return QuizShuffleService.instance;
  }

  /**
   * Get or create shuffle configuration for a quiz
   * Uses consistent shuffle for same quiz session/attempt
   */
  public async getShuffleConfiguration(
    questions: QuizQuestion[],
    quizId: string,
    options: QuizShuffleOptions = {}
  ): Promise<ShuffleResult> {
    const {
      userId = 'anonymous',
      attemptNumber = 1,
      shuffleQuestions = true,
      shuffleOptions = true,
      forceNewShuffle = false,
    } = options;

    const cacheKey = `${quizId}_${userId}_${attemptNumber}`;

    // Check cache first
    if (!forceNewShuffle && this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      return cached.shuffleResult;
    }

    // Check persistent storage
    if (!forceNewShuffle) {
      try {
        const stored = await this.loadShuffleState(quizId, userId, attemptNumber);
        if (stored) {
          this.cache.set(cacheKey, stored);
          return stored.shuffleResult;
        }
      } catch (error) {
        console.warn('[QuizShuffleService] Failed to load shuffle state:', error);
      }
    }

    // Generate new shuffle
    const timestamp = Date.now();
    const baseSeed = generateQuizSeed(quizId, userId, timestamp);
    const seed = attemptNumber > 1 ? calculateRetrySeed(baseSeed, attemptNumber) : baseSeed;

    const shuffleConfig: QuizShuffleConfig = {
      seed,
      shuffleQuestions,
      shuffleOptions,
      preserveQuestionOrder: !shuffleQuestions,
    };

    const shuffleResult = shuffleQuizQuestions(questions, shuffleConfig);

    // Create shuffle state
    const shuffleState: QuizShuffleState = {
      quizId,
      userId,
      attemptNumber,
      shuffleConfig,
      shuffleResult,
      timestamp,
    };

    // Cache and persist
    this.cache.set(cacheKey, shuffleState);
    await this.saveShuffleState(shuffleState);

    return shuffleResult;
  }

  /**
   * Deshuffle user answers for validation/submission
   */
  public deshuffleUserAnswers(
    userAnswers: Record<string, number>,
    quizId: string,
    userId: string,
    attemptNumber: number
  ): Record<string, number> {
    const cacheKey = `${quizId}_${userId}_${attemptNumber}`;
    const shuffleState = this.cache.get(cacheKey);

    if (!shuffleState) {
      console.warn('[QuizShuffleService] No shuffle state found for deshuffling');
      return userAnswers; // Return as-is if no shuffle state
    }

    return deshuffleQuizAnswers(userAnswers, shuffleState.shuffleResult.questions);
  }

  /**
   * Get the original question data from shuffled question
   */
  public getOriginalQuestion(
    questionId: string,
    quizId: string,
    userId: string,
    attemptNumber: number
  ): QuizQuestion | null {
    const cacheKey = `${quizId}_${userId}_${attemptNumber}`;
    const shuffleState = this.cache.get(cacheKey);

    if (!shuffleState) {
      return null;
    }

    const shuffledQuestion = shuffleState.shuffleResult.questions.find(
      q => String(q.id) === String(questionId)
    );

    if (!shuffledQuestion) {
      return null;
    }

    // Reconstruct original question
    return {
      id: shuffledQuestion.id,
      quizId: shuffledQuestion.quizId,
      type: shuffledQuestion.type as any,
      question: shuffledQuestion.question,
      options: shuffledQuestion.options.map((_, i) =>
        shuffledQuestion.options[shuffledQuestion.deshuffleMap[i]]
      ),
      correctAnswer: shuffledQuestion.originalCorrectAnswer,
      explanation: shuffledQuestion.explanation,
      explanationVideo: shuffledQuestion.explanationVideo,
      difficulty: shuffledQuestion.difficulty as any,
      topic: shuffledQuestion.topic,
      points: shuffledQuestion.points,
    };
  }

  /**
   * Clear shuffle state for a quiz attempt
   */
  public async clearShuffleState(
    quizId: string,
    userId: string,
    attemptNumber: number
  ): Promise<void> {
    const cacheKey = `${quizId}_${userId}_${attemptNumber}`;
    this.cache.delete(cacheKey);

    try {
      const storageKey = STORAGE_KEYS.SHUFFLE_STATE(quizId, userId, attemptNumber);
      await AsyncStorage.removeItem(storageKey);
    } catch (error) {
      console.warn('[QuizShuffleService] Failed to clear shuffle state:', error);
    }
  }

  /**
   * Clear all shuffle states for a user
   */
  public async clearUserShuffleStates(userId: string): Promise<void> {
    // Clear cache
    for (const [key] of this.cache) {
      if (key.includes(userId)) {
        this.cache.delete(key);
      }
    }

    // Clear persistent storage (need to iterate all keys)
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const shuffleKeys = allKeys.filter(key =>
        key.startsWith('quiz_shuffle_') && key.includes(userId)
      );

      await AsyncStorage.multiRemove(shuffleKeys);
    } catch (error) {
      console.warn('[QuizShuffleService] Failed to clear user shuffle states:', error);
    }
  }

  /**
   * Get shuffle info for display/logging
   */
  public getShuffleInfo(
    quizId: string,
    userId: string,
    attemptNumber: number
  ): {
    isShuffled: boolean;
    questionsShuffled: boolean;
    optionsShuffled: boolean;
    seed: number;
    timestamp: number;
  } | null {
    const cacheKey = `${quizId}_${userId}_${attemptNumber}`;
    const shuffleState = this.cache.get(cacheKey);

    if (!shuffleState) {
      return null;
    }

    return {
      isShuffled:
        shuffleState.shuffleConfig.shuffleQuestions ||
        shuffleState.shuffleConfig.shuffleOptions,
      questionsShuffled: shuffleState.shuffleConfig.shuffleQuestions || false,
      optionsShuffled: shuffleState.shuffleConfig.shuffleOptions || false,
      seed: shuffleState.shuffleResult.seed,
      timestamp: shuffleState.timestamp,
    };
  }

  /**
   * Generate a new seed for retry attempt
   */
  public generateRetrySeed(
    quizId: string,
    userId: string,
    attemptNumber: number
  ): number {
    const timestamp = Date.now();
    const baseSeed = generateQuizSeed(quizId, userId, timestamp);
    return calculateRetrySeed(baseSeed, attemptNumber);
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async saveShuffleState(state: QuizShuffleState): Promise<void> {
    try {
      const storageKey = STORAGE_KEYS.SHUFFLE_STATE(
        state.quizId,
        state.userId,
        state.attemptNumber
      );
      await AsyncStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      console.warn('[QuizShuffleService] Failed to save shuffle state:', error);
    }
  }

  private async loadShuffleState(
    quizId: string,
    userId: string,
    attemptNumber: number
  ): Promise<QuizShuffleState | null> {
    try {
      const storageKey = STORAGE_KEYS.SHUFFLE_STATE(quizId, userId, attemptNumber);
      const data = await AsyncStorage.getItem(storageKey);

      if (!data) {
        return null;
      }

      return JSON.parse(data);
    } catch (error) {
      console.warn('[QuizShuffleService] Failed to load shuffle state:', error);
      return null;
    }
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export const quizShuffleService = QuizShuffleService.getInstance();

// Re-export types for convenience
export type { ShuffledQuestion, ShuffleResult, QuizShuffleConfig } from '@/utils/quizShuffle';

export default quizShuffleService;
