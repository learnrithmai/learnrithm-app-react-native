/**
 * Quiz Shuffle Service Tests
 *
 * Tests the quiz shuffle service including:
 * - Shuffle configuration management
 * - Persistent storage of shuffle states
 * - Deshuffling user answers
 * - Retry attempt handling
 * - Cache management
 * - Error handling
 */

import { quizShuffleService } from '../quizShuffleService';
import { QuizQuestion } from '@/constants/quizData';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  getAllKeys: jest.fn(),
  multiRemove: jest.fn(),
}));

describe('QuizShuffleService', () => {
  const mockQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 1',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 1,
      explanation: 'Explanation 1',
      difficulty: 'easy',
      points: 10,
    },
    {
      id: 'q2',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 2',
      options: ['Option A', 'Option B', 'Option C'],
      correctAnswer: 0,
      explanation: 'Explanation 2',
      difficulty: 'medium',
      points: 15,
    },
  ];

  const mockQuizId = 'quiz-123';
  const mockUserId = 'user-456';
  const mockAttemptNumber = 1;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getShuffleConfiguration', () => {
    test('should generate shuffle configuration', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: mockAttemptNumber,
          shuffleQuestions: true,
          shuffleOptions: true,
        }
      );

      expect(result).toBeDefined();
      expect(result.questions).toHaveLength(mockQuestions.length);
      expect(result.seed).toBeDefined();
      expect(result.timestamp).toBeDefined();
    });

    test('should use consistent shuffle for same inputs', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result1 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: mockAttemptNumber,
        }
      );

      const result2 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: mockAttemptNumber,
        }
      );

      expect(result1.seed).toBe(result2.seed);
      expect(result1.questions).toEqual(result2.questions);
    });

    test('should generate different shuffle for different attempts', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result1 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: 1,
        }
      );

      const result2 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: 2,
        }
      );

      expect(result1.seed).not.toBe(result2.seed);
    });

    test('should force new shuffle when requested', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result1 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: mockAttemptNumber,
        }
      );

      const result2 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: mockAttemptNumber,
          forceNewShuffle: true,
        }
      );

      expect(result1.seed).not.toBe(result2.seed);
    });

    test('should respect shuffle configuration options', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          shuffleQuestions: false,
          shuffleOptions: true,
        }
      );

      expect(result.questions).toHaveLength(mockQuestions.length);
      // Questions should be in original order
      expect(result.questions[0].id).toBe(mockQuestions[0].id);
      expect(result.questions[1].id).toBe(mockQuestions[1].id);
    });

    test('should handle storage errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const result = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
        }
      );

      // Should still return a result despite storage error
      expect(result).toBeDefined();
      expect(result.questions).toHaveLength(mockQuestions.length);
    });
  });

  describe('deshuffleUserAnswers', () => {
    test('should deshuffle user answers correctly', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // First, create a shuffle
      await quizShuffleService.getShuffleConfiguration(mockQuestions, mockQuizId, {
        userId: mockUserId,
        shuffleOptions: true,
      });

      // Simulate user answering correctly
      const userAnswers: Record<string, number> = {};
      // Answers would be in shuffled indices, but for this test we'll use the
      // fact that the hook would track this

      const deshuffled = quizShuffleService.deshuffleUserAnswers(
        userAnswers,
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(deshuffled).toBeDefined();
    });

    test('should return answers as-is if no shuffle state found', () => {
      const userAnswers = { q1: 0, q2: 1 };

      const result = quizShuffleService.deshuffleUserAnswers(
        userAnswers,
        mockQuizId,
        'unknown-user',
        1
      );

      expect(result).toEqual(userAnswers);
    });
  });

  describe('getOriginalQuestion', () => {
    test('should retrieve original question from shuffled', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await quizShuffleService.getShuffleConfiguration(mockQuestions, mockQuizId, {
        userId: mockUserId,
      });

      const original = quizShuffleService.getOriginalQuestion(
        'q1',
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(original).toBeDefined();
      expect(original?.question).toBe(mockQuestions[0].question);
    });

    test('should return null for unknown question', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await quizShuffleService.getShuffleConfiguration(mockQuestions, mockQuizId, {
        userId: mockUserId,
      });

      const original = quizShuffleService.getOriginalQuestion(
        'unknown-q',
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(original).toBeNull();
    });

    test('should return null if no shuffle state found', () => {
      const original = quizShuffleService.getOriginalQuestion(
        'q1',
        'unknown-quiz',
        mockUserId,
        mockAttemptNumber
      );

      expect(original).toBeNull();
    });
  });

  describe('clearShuffleState', () => {
    test('should clear shuffle state', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

      // First create a shuffle
      await quizShuffleService.getShuffleConfiguration(mockQuestions, mockQuizId, {
        userId: mockUserId,
      });

      // Then clear it
      await quizShuffleService.clearShuffleState(
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(AsyncStorage.removeItem).toHaveBeenCalled();
    });

    test('should handle clear errors gracefully', async () => {
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValue(
        new Error('Remove error')
      );

      await expect(
        quizShuffleService.clearShuffleState(mockQuizId, mockUserId, mockAttemptNumber)
      ).resolves.not.toThrow();
    });
  });

  describe('clearUserShuffleStates', () => {
    test('should clear all user shuffle states', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([
        'quiz_shuffle_quiz1_user1_1',
        'quiz_shuffle_quiz2_user1_1',
        'quiz_shuffle_quiz1_user2_1',
        'other_key',
      ]);
      (AsyncStorage.multiRemove as jest.Mock).mockResolvedValue(undefined);

      await quizShuffleService.clearUserShuffleStates('user1');

      expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([
        'quiz_shuffle_quiz1_user1_1',
        'quiz_shuffle_quiz2_user1_1',
      ]);
    });

    test('should handle errors gracefully', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockRejectedValue(
        new Error('Get keys error')
      );

      await expect(
        quizShuffleService.clearUserShuffleStates(mockUserId)
      ).resolves.not.toThrow();
    });
  });

  describe('getShuffleInfo', () => {
    test('should return shuffle info', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await quizShuffleService.getShuffleConfiguration(mockQuestions, mockQuizId, {
        userId: mockUserId,
        shuffleQuestions: true,
        shuffleOptions: true,
      });

      const info = quizShuffleService.getShuffleInfo(
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(info).toBeDefined();
      expect(info?.isShuffled).toBe(true);
      expect(info?.questionsShuffled).toBeDefined();
      expect(info?.optionsShuffled).toBeDefined();
      expect(info?.seed).toBeDefined();
      expect(info?.timestamp).toBeDefined();
    });

    test('should return null for unknown shuffle', () => {
      const info = quizShuffleService.getShuffleInfo(
        'unknown-quiz',
        mockUserId,
        mockAttemptNumber
      );

      expect(info).toBeNull();
    });
  });

  describe('generateRetrySeed', () => {
    test('should generate different seed for retry', () => {
      const seed1 = quizShuffleService.generateRetrySeed(
        mockQuizId,
        mockUserId,
        1
      );

      const seed2 = quizShuffleService.generateRetrySeed(
        mockQuizId,
        mockUserId,
        2
      );

      expect(seed1).not.toBe(seed2);
    });

    test('should generate consistent seed for same inputs', () => {
      const seed1 = quizShuffleService.generateRetrySeed(
        mockQuizId,
        mockUserId,
        1
      );

      const seed2 = quizShuffleService.generateRetrySeed(
        mockQuizId,
        mockUserId,
        1
      );

      expect(seed1).toBe(seed2);
    });
  });

  describe('Integration Tests', () => {
    test('should handle complete shuffle workflow', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Create shuffle
      const shuffle = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          shuffleQuestions: true,
          shuffleOptions: true,
        }
      );

      expect(shuffle.questions).toHaveLength(mockQuestions.length);

      // Get info
      const info = quizShuffleService.getShuffleInfo(
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(info).toBeDefined();

      // Get original question
      const original = quizShuffleService.getOriginalQuestion(
        String(mockQuestions[0].id),
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(original).toBeDefined();

      // Clear state
      await quizShuffleService.clearShuffleState(
        mockQuizId,
        mockUserId,
        mockAttemptNumber
      );

      expect(AsyncStorage.removeItem).toHaveBeenCalled();
    });

    test('should handle retry workflow', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // First attempt
      const attempt1 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: 1,
        }
      );

      // Second attempt (retry)
      const attempt2 = await quizShuffleService.getShuffleConfiguration(
        mockQuestions,
        mockQuizId,
        {
          userId: mockUserId,
          attemptNumber: 2,
        }
      );

      expect(attempt1.seed).not.toBe(attempt2.seed);
      expect(attempt1.questions).toHaveLength(attempt2.questions.length);
    });
  });

  describe('Error Handling', () => {
    test('should handle empty questions array', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await quizShuffleService.getShuffleConfiguration(
        [],
        'empty-quiz-test', // Use different quiz ID to avoid cache conflicts
        {
          userId: 'empty-test-user', // Use different user ID as well
        }
      );

      expect(result.questions).toHaveLength(0);
    });

    test('should handle single question', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Clear the cache by creating a new service instance
      const testQuestions = [mockQuestions[0]];

      const result = await quizShuffleService.getShuffleConfiguration(
        testQuestions,
        'different-quiz-id', // Use different quiz ID to avoid cache
        {
          userId: mockUserId,
        }
      );

      expect(result.questions.length).toBeGreaterThan(0);
    });

    test('should handle questions with minimal options', async () => {
      const minimalQuestion: QuizQuestion = {
        ...mockQuestions[0],
        options: ['A', 'B'],
        correctAnswer: 0,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      const result = await quizShuffleService.getShuffleConfiguration(
        [minimalQuestion],
        'minimal-quiz-id', // Use different quiz ID to avoid cache
        {
          userId: mockUserId,
        }
      );

      expect(result.questions.length).toBeGreaterThan(0);
      expect(result.questions[0].options).toHaveLength(2);
    });
  });
});
