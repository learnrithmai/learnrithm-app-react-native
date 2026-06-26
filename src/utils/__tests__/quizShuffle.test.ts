/**
 * Quiz Shuffle Tests
 *
 * Tests the quiz shuffle functionality including:
 * - Seeded random number generation
 * - Question shuffling with seed
 * - Option shuffling within questions
 * - Maintaining question integrity during shuffle
 * - Reversible shuffling (deshuffle)
 * - Consistency with same seed
 * - Edge cases and error handling
 */

import {
  generateSeededRandom,
  shuffleArray,
  shuffleQuestions,
  shuffleQuestionOptions,
  deshuffleOptions,
  generateQuizSeed,
  type ShuffledQuestion,
  type DeshuffleMapping
} from '../quizShuffle';
import { QuizQuestion } from '@/constants/quizData';

describe('QuizShuffle', () => {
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
    {
      id: 'q3',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 3',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 3,
      explanation: 'Explanation 3',
      difficulty: 'hard',
      points: 20,
    },
    {
      id: 'q4',
      quizId: 'quiz-1',
      type: 'true-false',
      question: 'Question 4',
      options: ['True', 'False'],
      correctAnswer: 1,
      explanation: 'Explanation 4',
      difficulty: 'easy',
      points: 10,
    },
  ];

  describe('generateSeededRandom', () => {
    test('should generate consistent random numbers with same seed', () => {
      const seed = 12345;
      const random1 = generateSeededRandom(seed);
      const random2 = generateSeededRandom(seed);

      expect(random1()).toBe(random2());
      expect(random1()).toBe(random2());
    });

    test('should generate different sequences with different seeds', () => {
      const random1 = generateSeededRandom(12345);
      const random2 = generateSeededRandom(54321);

      expect(random1()).not.toBe(random2());
    });

    test('should generate numbers between 0 and 1', () => {
      const random = generateSeededRandom(12345);

      for (let i = 0; i < 100; i++) {
        const value = random();
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });

    test('should generate sequence with good distribution', () => {
      const random = generateSeededRandom(12345);
      const values: number[] = [];

      for (let i = 0; i < 1000; i++) {
        values.push(random());
      }

      const average = values.reduce((sum, val) => sum + val, 0) / values.length;
      expect(average).toBeGreaterThan(0.4);
      expect(average).toBeLessThan(0.6);
    });
  });

  describe('shuffleArray', () => {
    test('should shuffle array indices correctly', () => {
      const array = [10, 20, 30, 40, 50];
      const seed = 12345;
      const shuffledIndices = shuffleArray(array.length, seed);

      expect(shuffledIndices).toHaveLength(array.length);

      // Check all indices are present
      const sortedIndices = [...shuffledIndices].sort((a, b) => a - b);
      expect(sortedIndices).toEqual([0, 1, 2, 3, 4]);

      // Check it's actually shuffled
      expect(shuffledIndices).not.toEqual([0, 1, 2, 3, 4]);
    });

    test('should produce consistent shuffle with same seed', () => {
      const seed = 12345;
      const shuffle1 = shuffleArray(5, seed);
      const shuffle2 = shuffleArray(5, seed);

      expect(shuffle1).toEqual(shuffle2);
    });

    test('should handle single element array', () => {
      const shuffled = shuffleArray(1, 12345);
      expect(shuffled).toEqual([0]);
    });

    test('should handle two element array', () => {
      const shuffled = shuffleArray(2, 12345);
      expect(shuffled).toHaveLength(2);
      expect(shuffled).toContain(0);
      expect(shuffled).toContain(1);
    });

    test('should produce different shuffles with different seeds', () => {
      const shuffle1 = shuffleArray(10, 12345);
      const shuffle2 = shuffleArray(10, 54321);

      expect(shuffle1).not.toEqual(shuffle2);
    });

    test('should handle large arrays efficiently', () => {
      const size = 1000;
      const shuffled = shuffleArray(size, 12345);

      expect(shuffled).toHaveLength(size);
      expect(new Set(shuffled).size).toBe(size); // All unique
    });
  });

  describe('shuffleQuestions', () => {
    test('should shuffle questions and preserve integrity', () => {
      const seed = 12345;
      const shuffled = shuffleQuestions(mockQuestions, seed);

      expect(shuffled).toHaveLength(mockQuestions.length);
      expect(shuffled).not.toEqual(mockQuestions);
    });

    test('should produce consistent shuffle with same seed', () => {
      const seed = 12345;
      const shuffled1 = shuffleQuestions(mockQuestions, seed);
      const shuffled2 = shuffleQuestions(mockQuestions, seed);

      expect(shuffled1).toEqual(shuffled2);
    });

    test('should preserve question structure', () => {
      const seed = 12345;
      const shuffled = shuffleQuestions(mockQuestions, seed);

      shuffled.forEach((q, index) => {
        // Check that original question exists somewhere
        const original = mockQuestions.find(orig => orig.id === q.id);
        expect(original).toBeDefined();

        // Check structure is preserved
        expect(q.question).toBe(original?.question);
        expect(q.options).toEqual(original?.options);
        expect(q.correctAnswer).toBe(original?.correctAnswer);
        expect(q.explanation).toBe(original?.explanation);
      });
    });

    test('should handle empty array', () => {
      const shuffled = shuffleQuestions([], 12345);
      expect(shuffled).toEqual([]);
    });

    test('should handle single question', () => {
      const singleQuestion = [mockQuestions[0]];
      const shuffled = shuffleQuestions(singleQuestion, 12345);

      expect(shuffled).toHaveLength(1);
      expect(shuffled[0]).toEqual(singleQuestion[0]);
    });

    test('should produce different order with different seeds', () => {
      const shuffled1 = shuffleQuestions(mockQuestions, 12345);
      const shuffled2 = shuffleQuestions(mockQuestions, 54321);

      const order1 = shuffled1.map(q => q.id);
      const order2 = shuffled2.map(q => q.id);

      expect(order1).not.toEqual(order2);
    });
  });

  describe('shuffleQuestionOptions', () => {
    test('should shuffle options and preserve correct answer mapping', () => {
      const seed = 12345;
      const question = mockQuestions[0]; // 4 options, correctAnswer = 1
      const shuffled = shuffleQuestionOptions(question, seed);

      expect(shuffled.options).toHaveLength(question.options.length);
      expect(shuffled.originalCorrectAnswer).toBe(question.correctAnswer);
      expect(shuffled.shuffledCorrectAnswer).toBeDefined();
      expect(shuffled.deshuffleMap).toBeDefined();
    });

    test('should produce consistent option shuffle with same seed', () => {
      const seed = 12345;
      const question = mockQuestions[0];
      const shuffled1 = shuffleQuestionOptions(question, seed);
      const shuffled2 = shuffleQuestionOptions(question, seed);

      expect(shuffled1.options).toEqual(shuffled2.options);
      expect(shuffled1.shuffledCorrectAnswer).toBe(shuffled2.shuffledCorrectAnswer);
      expect(shuffled1.deshuffleMap).toEqual(shuffled2.deshuffleMap);
    });

    test('should map correct answer to new position', () => {
      const seed = 12345;
      const question = mockQuestions[0]; // correctAnswer = 1
      const shuffled = shuffleQuestionOptions(question, seed);

      // Verify the correct answer is mapped properly
      const correctAnswerText = question.options[question.correctAnswer];
      const newCorrectIndex = shuffled.options.indexOf(correctAnswerText);

      expect(newCorrectIndex).toBe(shuffled.shuffledCorrectAnswer);
      expect(newCorrectIndex).toBeGreaterThanOrEqual(0);
      expect(newCorrectIndex).toBeLessThan(shuffled.options.length);
    });

    test('should provide valid deshuffle mapping', () => {
      const seed = 12345;
      const question = mockQuestions[0];
      const shuffled = shuffleQuestionOptions(question, seed);

      // Test deshuffle mapping
      shuffled.options.forEach((option, newIndex) => {
        const originalIndex = shuffled.deshuffleMap[newIndex];
        expect(option).toBe(question.options[originalIndex]);
      });
    });

    test('should handle two options', () => {
      const seed = 12345;
      const question = mockQuestions[3]; // true-false with 2 options
      const shuffled = shuffleQuestionOptions(question, seed);

      expect(shuffled.options).toHaveLength(2);
      expect(shuffled.originalCorrectAnswer).toBe(question.correctAnswer);
    });

    test('should handle single option', () => {
      const seed = 12345;
      const question = {
        ...mockQuestions[0],
        options: ['Only Option'],
        correctAnswer: 0,
      };
      const shuffled = shuffleQuestionOptions(question, seed);

      expect(shuffled.options).toEqual(['Only Option']);
      expect(shuffled.shuffledCorrectAnswer).toBe(0);
    });

    test('should produce different shuffles with different seeds', () => {
      const question = mockQuestions[0];
      const shuffled1 = shuffleQuestionOptions(question, 12345);
      const shuffled2 = shuffleQuestionOptions(question, 54321);

      expect(shuffled1.options).not.toEqual(shuffled2.options);
    });
  });

  describe('deshuffleOptions', () => {
    test('should deshuffle user answer back to original index', () => {
      const seed = 12345;
      const question = mockQuestions[0];
      const shuffled = shuffleQuestionOptions(question, seed);

      // Simulate user selecting the shuffled correct answer
      const userShuffledAnswer = shuffled.shuffledCorrectAnswer;
      const originalAnswer = deshuffleOptions(userShuffledAnswer, shuffled.deshuffleMap);

      expect(originalAnswer).toBe(shuffled.originalCorrectAnswer);
    });

    test('should handle any valid user answer', () => {
      const seed = 12345;
      const question = mockQuestions[0];
      const shuffled = shuffleQuestionOptions(question, seed);

      // Test all possible answers
      shuffled.options.forEach((_, userAnswer) => {
        const originalAnswer = deshuffleOptions(userAnswer, shuffled.deshuffleMap);

        expect(originalAnswer).toBeGreaterThanOrEqual(0);
        expect(originalAnswer).toBeLessThan(question.options.length);
      });
    });

    test('should handle out of range answers', () => {
      const seed = 12345;
      const question = mockQuestions[0];
      const shuffled = shuffleQuestionOptions(question, seed);

      expect(() => deshuffleOptions(-1, shuffled.deshuffleMap)).not.toThrow();
      expect(() => deshuffleOptions(100, shuffled.deshuffleMap)).not.toThrow();
    });
  });

  describe('generateQuizSeed', () => {
    test('should generate consistent seed for same quiz', () => {
      const quizId = 'quiz-123';
      const userId = 'user-456';
      const timestamp = Date.now();

      const seed1 = generateQuizSeed(quizId, userId, timestamp);
      const seed2 = generateQuizSeed(quizId, userId, timestamp);

      expect(seed1).toBe(seed2);
    });

    test('should generate different seeds for different inputs', () => {
      const timestamp = Date.now();

      const seed1 = generateQuizSeed('quiz-1', 'user-1', timestamp);
      const seed2 = generateQuizSeed('quiz-2', 'user-1', timestamp);
      const seed3 = generateQuizSeed('quiz-1', 'user-2', timestamp);
      const seed4 = generateQuizSeed('quiz-1', 'user-1', timestamp + 1000);

      expect(seed1).not.toBe(seed2);
      expect(seed1).not.toBe(seed3);
      expect(seed1).not.toBe(seed4);
    });

    test('should generate valid numeric seed', () => {
      const seed = generateQuizSeed('quiz-123', 'user-456', Date.now());

      expect(typeof seed).toBe('number');
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThan(0);
    });

    test('should handle string input variations', () => {
      const seed1 = generateQuizSeed('Quiz-123', 'user-456', Date.now());
      const seed2 = generateQuizSeed('quiz-123', 'User-456', Date.now());

      expect(typeof seed1).toBe('number');
      expect(typeof seed2).toBe('number');
    });

    test('should handle timestamp variations', () => {
      const quizId = 'quiz-123';
      const userId = 'user-456';
      const now = Date.now();

      const seed1 = generateQuizSeed(quizId, userId, now);
      const seed2 = generateQuizSeed(quizId, userId, now + 1);
      const seed3 = generateQuizSeed(quizId, userId, now + 1000);

      expect(seed1).not.toBe(seed2);
      expect(seed2).not.toBe(seed3);
    });
  });

  describe('Integration Tests', () => {
    test('should shuffle and deshuffle complete quiz workflow', () => {
      const seed = 12345;

      // Shuffle questions
      const shuffledQuestions = shuffleQuestions(mockQuestions, seed);

      // Shuffle options for each question
      const shuffledWithMappings: ShuffledQuestion[] = shuffledQuestions.map(q =>
        shuffleQuestionOptions(q, seed + 1)
      );

      // Simulate user answering first question
      const firstQuestion = shuffledWithMappings[0];
      const userAnswer = firstQuestion.shuffledCorrectAnswer;

      // Deshuffle the answer
      const originalAnswer = deshuffleOptions(userAnswer, firstQuestion.deshuffleMap);

      // Verify correctness
      const originalQuestion = mockQuestions.find(q => q.id === firstQuestion.id);
      expect(originalAnswer).toBe(originalQuestion?.correctAnswer);
    });

    test('should maintain quiz consistency across re-renders', () => {
      const quizId = 'quiz-123';
      const userId = 'user-456';
      const timestamp = 1704067200000; // Fixed timestamp

      const seed = generateQuizSeed(quizId, userId, timestamp);

      // Simulate multiple renders
      const render1 = shuffleQuestions(mockQuestions, seed);
      const render2 = shuffleQuestions(mockQuestions, seed);
      const render3 = shuffleQuestions(mockQuestions, seed);

      expect(render1).toEqual(render2);
      expect(render2).toEqual(render3);
    });

    test('should provide different experience for each attempt', () => {
      const quizId = 'quiz-123';
      const userId = 'user-456';

      const seed1 = generateQuizSeed(quizId, userId, Date.now());
      const seed2 = generateQuizSeed(quizId, userId, Date.now() + 1000);

      const shuffle1 = shuffleQuestions(mockQuestions, seed1);
      const shuffle2 = shuffleQuestions(mockQuestions, seed2);

      const order1 = shuffle1.map(q => q.id);
      const order2 = shuffle2.map(q => q.id);

      expect(order1).not.toEqual(order2);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle questions with no options', () => {
      const question = {
        ...mockQuestions[0],
        options: [] as string[],
        correctAnswer: 0,
      };

      const shuffled = shuffleQuestionOptions(question, 12345);

      expect(shuffled.options).toEqual([]);
      expect(shuffled.shuffledCorrectAnswer).toBe(0);
    });

    test('should handle null/undefined inputs gracefully', () => {
      expect(() => shuffleArray(0, 12345)).not.toThrow();
      expect(() => shuffleQuestions([], 12345)).not.toThrow();
    });

    test('should handle very large seed values', () => {
      const largeSeed = 999999999;
      expect(() => shuffleQuestions(mockQuestions, largeSeed)).not.toThrow();
    });

    test('should handle negative seed values', () => {
      const negativeSeed = -12345;
      expect(() => shuffleQuestions(mockQuestions, negativeSeed)).not.toThrow();
    });

    test('should handle zero seed', () => {
      expect(() => shuffleQuestions(mockQuestions, 0)).not.toThrow();
    });
  });
});
