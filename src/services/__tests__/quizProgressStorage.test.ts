/**
 * Quiz Progress Storage Service Tests
 *
 * TDD tests for quiz progress persistence functionality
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

describe('QuizProgressStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockQuizState: QuizState = {
    quizId: 'test-quiz-123',
    currentQuestionIndex: 2,
    answers: {
      0: 1,
      1: 2,
    },
    score: 80,
    streak: 3,
    maxStreak: 5,
    skipped: [3],
    startTime: Date.now() - 100000,
    lastUpdated: Date.now(),
    isCompleted: false,
    timeLimit: 600000,
  };

  describe('saveQuizProgress', () => {
    it('should save quiz state to AsyncStorage', async () => {
      await QuizProgressStorage.saveQuizProgress(mockQuizState);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_progress_${mockQuizState.quizId}`,
        expect.stringContaining('"quizId":"test-quiz-123"')
      );
    });

    it('should handle save errors gracefully', async () => {
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      await expect(QuizProgressStorage.saveQuizProgress(mockQuizState)).rejects.toThrow('Storage error');
    });

    it('should update lastUpdated timestamp', async () => {
      const oldState = { ...mockQuizState, lastUpdated: Date.now() - 10000 };
      await QuizProgressStorage.saveQuizProgress(oldState);

      const savedState = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(savedState.lastUpdated).toBeGreaterThanOrEqual(oldState.lastUpdated);
    });
  });

  describe('getQuizProgress', () => {
    it('should retrieve quiz state from AsyncStorage', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizState));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result).toEqual(mockQuizState);
      expect(AsyncStorage.getItem).toHaveBeenCalledWith('quiz_progress_test-quiz-123');
    });

    it('should return null for non-existent quiz', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const result = await QuizProgressStorage.getQuizProgress('non-existent');

      expect(result).toBeNull();
    });

    it('should handle corrupted data gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('invalid json');

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result).toBeNull();
    });

    it('should handle read errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Read error'));

      const result = await QuizProgressStorage.getQuizProgress('test-quiz-123');

      expect(result).toBeNull();
    });
  });

  describe('hasIncompleteQuiz', () => {
    it('should return true for incomplete quiz', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({
        ...mockQuizState,
        isCompleted: false,
      }));

      const result = await QuizProgressStorage.hasIncompleteQuiz('test-quiz-123');

      expect(result).toBe(true);
    });

    it('should return false for completed quiz', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify({
        ...mockQuizState,
        isCompleted: true,
      }));

      const result = await QuizProgressStorage.hasIncompleteQuiz('test-quiz-123');

      expect(result).toBe(false);
    });

    it('should return false for non-existent quiz', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const result = await QuizProgressStorage.hasIncompleteQuiz('test-quiz-123');

      expect(result).toBe(false);
    });
  });

  describe('clearQuizProgress', () => {
    it('should remove quiz state from AsyncStorage', async () => {
      await QuizProgressStorage.clearQuizProgress('test-quiz-123');

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith('quiz_progress_test-quiz-123');
    });

    it('should handle clear errors gracefully', async () => {
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValue(new Error('Clear error'));

      await expect(QuizProgressStorage.clearQuizProgress('test-quiz-123')).rejects.toThrow('Clear error');
    });
  });

  describe('getAllIncompleteQuizzes', () => {
    it('should return all incomplete quiz IDs', async () => {
      const mockKeys = [
        'quiz_progress_quiz1',
        'quiz_progress_quiz2',
        'other_key',
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);

      const mockQuiz1 = { ...mockQuizState, quizId: 'quiz1', isCompleted: false };
      const mockQuiz2 = { ...mockQuizState, quizId: 'quiz2', isCompleted: false };

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        ['quiz_progress_quiz1', JSON.stringify(mockQuiz1)],
        ['quiz_progress_quiz2', JSON.stringify(mockQuiz2)],
      ]);

      const result = await QuizProgressStorage.getAllIncompleteQuizzes();

      expect(result).toEqual(['quiz1', 'quiz2']);
    });

    it('should filter out completed quizzes', async () => {
      const mockKeys = ['quiz_progress_quiz1', 'quiz_progress_quiz2'];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);

      const mockQuiz1 = { ...mockQuizState, quizId: 'quiz1', isCompleted: false };
      const mockQuiz2 = { ...mockQuizState, quizId: 'quiz2', isCompleted: true };

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        ['quiz_progress_quiz1', JSON.stringify(mockQuiz1)],
        ['quiz_progress_quiz2', JSON.stringify(mockQuiz2)],
      ]);

      const result = await QuizProgressStorage.getAllIncompleteQuizzes();

      expect(result).toEqual(['quiz1']);
    });

    it('should return empty array when no incomplete quizzes', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const result = await QuizProgressStorage.getAllIncompleteQuizzes();

      expect(result).toEqual([]);
    });
  });

  describe('isQuizExpired', () => {
    it('should return true for expired quizzes', async () => {
      const expiredState = {
        ...mockQuizState,
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000, // 25 hours ago
      };

      const result = QuizProgressStorage.isQuizExpired(expiredState);

      expect(result).toBe(true);
    });

    it('should return false for recent quizzes', async () => {
      const result = QuizProgressStorage.isQuizExpired(mockQuizState);

      expect(result).toBe(false);
    });

    it('should use custom expiration time', () => {
      const recentState = {
        ...mockQuizState,
        lastUpdated: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
      };

      const result = QuizProgressStorage.isQuizExpired(recentState, 3600000); // 1 hour

      expect(result).toBe(true);
    });
  });

  describe('clearExpiredQuizzes', () => {
    it('should remove expired quiz states', async () => {
      const mockKeys = ['quiz_progress_quiz1', 'quiz_progress_quiz2'];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);

      const expiredState = {
        ...mockQuizState,
        quizId: 'quiz1',
        lastUpdated: Date.now() - 25 * 60 * 60 * 1000,
      };
      const recentState = {
        ...mockQuizState,
        quizId: 'quiz2',
        lastUpdated: Date.now() - 1000,
      };

      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue([
        ['quiz_progress_quiz1', JSON.stringify(expiredState)],
        ['quiz_progress_quiz2', JSON.stringify(recentState)],
      ]);

      await QuizProgressStorage.clearExpiredQuizzes();

      expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([['quiz_progress_quiz1']]);
    });
  });

  describe('validateQuizState', () => {
    it('should validate correct quiz state', () => {
      const result = QuizProgressStorage.validateQuizState(mockQuizState);

      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should detect missing required fields', () => {
      const invalidState = { ...mockQuizState, quizId: undefined };

      const result = QuizProgressStorage.validateQuizState(invalidState);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('quizId is required and must be a string');
    });

    it('should detect invalid current question index', () => {
      const invalidState = { ...mockQuizState, currentQuestionIndex: -1 };

      const result = QuizProgressStorage.validateQuizState(invalidState);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('currentQuestionIndex must be a non-negative number');
    });
  });
});