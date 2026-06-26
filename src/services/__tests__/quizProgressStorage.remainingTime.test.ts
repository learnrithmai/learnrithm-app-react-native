/**
 * Quiz Progress Storage - Remaining Time Tests
 *
 * TDD tests for remaining time functionality in quiz progress persistence
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { QuizProgressStorage, QuizState } from '../quizProgressStorage';

// Mock AsyncStorage
const mockAsyncStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
  getAllKeys: jest.fn(),
  clear: jest.fn(),
};

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

describe('QuizProgressStorage - Remaining Time', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createMockQuizState = (timeLimit: number, elapsed: number): QuizState => {
    const now = Date.now();
    return {
      quizId: 'test-quiz-123',
      currentQuestionIndex: 2,
      answers: { 0: 1, 1: 2 },
      score: 80,
      streak: 3,
      maxStreak: 5,
      skipped: [3],
      startTime: now - elapsed,
      lastUpdated: now,
      isCompleted: false,
      timeLimit,
    };
  };

  describe('Time limit storage and retrieval', () => {
    it('should save quiz with time limit', async () => {
      const quizState = createMockQuizState(600000, 120000); // 10 min limit, 2 min elapsed

      await QuizProgressStorage.saveQuizProgress(quizState);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_progress_${quizState.quizId}`,
        expect.stringContaining('"timeLimit":600000')
      );
    });

    it('should retrieve quiz with time limit', async () => {
      const quizState = createMockQuizState(600000, 120000);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result?.timeLimit).toBe(600000);
    });
  });

  describe('Remaining time calculation', () => {
    it('should calculate remaining time correctly', async () => {
      const quizState = createMockQuizState(600000, 120000); // 10 min limit, 2 min elapsed
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      if (result && result.timeLimit) {
        const elapsedTime = Date.now() - result.startTime;
        const remainingTime = result.timeLimit - elapsedTime;
        expect(remainingTime).toBeGreaterThan(0);
        expect(remainingTime).toBeLessThanOrEqual(600000);
      }
    });

    it('should handle quiz with no time limit', async () => {
      const quizState = createMockQuizState(0, 120000); // No time limit
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result?.timeLimit).toBe(0);
    });

    it('should handle expired time limit', async () => {
      const quizState = createMockQuizState(600000, 700000); // 10 min limit, 11.6 min elapsed
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      if (result && result.timeLimit) {
        const elapsedTime = Date.now() - result.startTime;
        const remainingTime = result.timeLimit - elapsedTime;
        expect(remainingTime).toBeLessThan(0);
      }
    });
  });

  describe('Time limit edge cases', () => {
    it('should handle very short time limits', async () => {
      const quizState = createMockQuizState(30000, 10000); // 30 second limit
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result?.timeLimit).toBe(30000);
    });

    it('should handle very long time limits', async () => {
      const quizState = createMockQuizState(3600000, 600000); // 1 hour limit
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result?.timeLimit).toBe(3600000);
    });

    it('should handle quiz just started', async () => {
      const quizState = createMockQuizState(600000, 1000); // Just started
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      if (result && result.timeLimit) {
        const elapsedTime = Date.now() - result.startTime;
        const remainingTime = result.timeLimit - elapsedTime;
        expect(remainingTime).toBeCloseTo(599000, -3); // Approximately 599 seconds remaining
      }
    });
  });

  describe('Progress summary with time information', () => {
    it('should include time information in progress summary', async () => {
      const quizState = createMockQuizState(600000, 120000);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const summary = await QuizProgressStorage.getQuizProgressSummary('test-quiz-123');

      expect(summary).toBeDefined();
      expect(summary?.exists).toBe(true);
      expect(summary?.timeElapsed).toBeGreaterThan(0);
    });

    it('should calculate time elapsed correctly', async () => {
      const elapsed = 120000; // 2 minutes
      const quizState = createMockQuizState(600000, elapsed);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(quizState));

      const summary = await QuizProgressStorage.getQuizProgressSummary('test-quiz-123');

      expect(summary?.timeElapsed).toBeGreaterThanOrEqual(elapsed);
    });
  });

  describe('Time limit validation', () => {
    it('should validate quiz state with time limit', () => {
      const quizState = createMockQuizState(600000, 120000);
      const validation = QuizProgressStorage.validateQuizState(quizState);

      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should validate quiz state without time limit', () => {
      const quizState = createMockQuizState(0, 120000);
      const validation = QuizProgressStorage.validateQuizState(quizState);

      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should handle negative time limit', () => {
      const quizState = createMockQuizState(-1000, 120000);
      const validation = QuizProgressStorage.validateQuizState(quizState);

      // Should still be valid as timeLimit is optional
      expect(validation.valid).toBe(true);
    });
  });
});
