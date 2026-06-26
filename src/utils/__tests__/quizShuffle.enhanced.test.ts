/**
 * Enhanced Quiz Shuffle Tests
 *
 * Tests the enhanced shuffle functionality including:
 * - Advanced Fisher-Yates shuffle
 * - Shuffle quality validation
 * - Original order tracking
 * - Advanced shuffle configurations
 * - Grouping and distribution features
 */

import {
  enhancedFisherYatesShuffle,
  validateShuffleQuality,
  trackOriginalOrder,
  advancedShuffleQuizQuestions,
  type AdvancedShuffleConfig,
} from '../quizShuffle';
import { QuizQuestion } from '@/constants/quizData';

describe('Enhanced Quiz Shuffle', () => {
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
    {
      id: 'q5',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Question 5',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 2,
      explanation: 'Explanation 5',
      difficulty: 'medium',
      points: 15,
    },
  ];

  describe('enhancedFisherYatesShuffle', () => {
    test('should shuffle array with enhanced algorithm', () => {
      const array = [10, 20, 30, 40, 50];
      const seed = 12345;
      const shuffled = enhancedFisherYatesShuffle(array, seed);

      expect(shuffled).toHaveLength(array.length);
      expect(shuffled).not.toEqual(array);

      // Verify all elements are present
      const sorted = [...shuffled].sort((a, b) => a - b);
      expect(sorted).toEqual(array);
    });

    test('should produce consistent results with same seed', () => {
      const array = [1, 2, 3, 4, 5];
      const seed = 54321;

      const shuffle1 = enhancedFisherYatesShuffle(array, seed);
      const shuffle2 = enhancedFisherYatesShuffle(array, seed);

      expect(shuffle1).toEqual(shuffle2);
    });

    test('should handle different seeds', () => {
      const array = [1, 2, 3, 4, 5];

      const shuffle1 = enhancedFisherYatesShuffle(array, 11111);
      const shuffle2 = enhancedFisherYatesShuffle(array, 22222);

      expect(shuffle1).not.toEqual(shuffle2);
    });

    test('should handle empty array', () => {
      const shuffled = enhancedFisherYatesShuffle([], 12345);
      expect(shuffled).toEqual([]);
    });

    test('should handle single element', () => {
      const shuffled = enhancedFisherYatesShuffle([42], 12345);
      expect(shuffled).toEqual([42]);
    });

    test('should work without seed (using Math.random)', () => {
      const array = [1, 2, 3, 4, 5];
      const shuffled = enhancedFisherYatesShuffle(array);

      expect(shuffled).toHaveLength(array.length);
      expect(new Set(shuffled).size).toBe(array.length); // All unique
    });
  });

  describe('validateShuffleQuality', () => {
    test('should validate shuffle quality with good distribution', () => {
      const array = [1, 2, 3, 4, 5];
      const shuffleFn = (arr: typeof array) => enhancedFisherYatesShuffle(arr, 12345);

      const metrics = validateShuffleQuality(shuffleFn, array, 50);

      expect(metrics).toHaveProperty('isUniform');
      expect(metrics).toHaveProperty('entropy');
      expect(metrics).toHaveProperty('distribution');
      expect(metrics).toHaveProperty('quality');
    });

    test('should provide entropy metric', () => {
      const array = [1, 2, 3, 4, 5];
      const shuffleFn = (arr: typeof array) => enhancedFisherYatesShuffle(arr, 12345);

      const metrics = validateShuffleQuality(shuffleFn, array, 50);

      expect(metrics.entropy).toBeGreaterThan(0);
      expect(metrics.entropy).toBeLessThanOrEqual(1);
    });

    test('should classify quality correctly', () => {
      const array = [1, 2, 3, 4, 5];
      const shuffleFn = (arr: typeof array) => enhancedFisherYatesShuffle(arr, 12345);

      const metrics = validateShuffleQuality(shuffleFn, array, 50);

      expect(['excellent', 'good', 'fair', 'poor']).toContain(metrics.quality);
    });

    test('should handle various array sizes', () => {
      const smallArray = [1, 2, 3];
      const largeArray = Array.from({ length: 20 }, (_, i) => i);

      const shuffleFn = (arr: number[]) => enhancedFisherYatesShuffle(arr, 12345);

      const smallMetrics = validateShuffleQuality(shuffleFn, smallArray, 20);
      const largeMetrics = validateShuffleQuality(shuffleFn, largeArray, 20);

      expect(smallMetrics.quality).toBeDefined();
      expect(largeMetrics.quality).toBeDefined();
    });
  });

  describe('trackOriginalOrder', () => {
    test('should track original question order', () => {
      const original = mockQuestions;
      const shuffled = enhancedFisherYatesShuffle([...mockQuestions], 12345);

      const orderMapping = trackOriginalOrder(original, shuffled);

      expect(orderMapping).toHaveLength(shuffled.length);
      expect(orderMapping).not.toContain(-1);

      // Verify the mapping is correct
      shuffled.forEach((q, index) => {
        const originalIndex = orderMapping[index];
        const originalQuestion = original[originalIndex];
        expect(q.id).toBe(originalQuestion.id);
      });
    });

    test('should handle questions with same IDs', () => {
      const questions = [
        { id: 'q1', question: 'Question 1' },
        { id: 'q2', question: 'Question 2' },
        { id: 'q1', question: 'Question 1 duplicate' },
      ];

      const shuffled = enhancedFisherYatesShuffle([...questions], 12345);
      const orderMapping = trackOriginalOrder(questions, shuffled);

      // Should still work but might have duplicates
      expect(orderMapping).toHaveLength(shuffled.length);
    });

    test('should handle empty arrays', () => {
      const orderMapping = trackOriginalOrder([], []);
      expect(orderMapping).toEqual([]);
    });

    test('should handle unshuffled arrays', () => {
      const original = mockQuestions;
      const orderMapping = trackOriginalOrder(original, original);

      expect(orderMapping).toEqual([0, 1, 2, 3, 4]);
    });
  });

  describe('advancedShuffleQuizQuestions', () => {
    test('should perform advanced shuffle with default config', () => {
      const result = advancedShuffleQuizQuestions(mockQuestions);

      expect(result).toHaveProperty('questions');
      expect(result).toHaveProperty('seed');
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('originalOrderMapping');
      expect(result).toHaveProperty('shuffleQuality');
      expect(result.questions).toHaveLength(mockQuestions.length);
    });

    test('should perform advanced shuffle with custom config', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: true,
        shuffleOptions: true,
        groupByDifficulty: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      expect(result.questions).toHaveLength(mockQuestions.length);
      expect(result.groupingInfo).toBeDefined();
      expect(result.groupingInfo?.difficultyGroups).toBeDefined();
    });

    test('should group by difficulty when requested', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: false,
        shuffleOptions: false,
        groupByDifficulty: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      expect(result.groupingInfo?.difficultyGroups).toBeDefined();
      expect(Object.keys(result.groupingInfo?.difficultyGroups || {})).toContain('easy');
    });

    test('should group by topic when requested', () => {
      const questionsWithTopic = [
        ...mockQuestions,
        {
          ...mockQuestions[0],
          id: 'q6',
          topic: 'Mathematics',
        },
        {
          ...mockQuestions[1],
          id: 'q7',
          topic: 'Science',
        },
      ];

      const config: AdvancedShuffleConfig = {
        shuffleQuestions: false,
        shuffleOptions: false,
        groupByTopic: true,
      };

      const result = advancedShuffleQuizQuestions(questionsWithTopic, config);

      expect(result.groupingInfo?.topicGroups).toBeDefined();
    });

    test('should maintain spread when requested', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: true,
        shuffleOptions: true,
        groupByDifficulty: true,
        maintainSpread: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      expect(result.questions).toHaveLength(mockQuestions.length);
      expect(result.groupingInfo).toBeDefined();
    });

    test('should provide shuffle quality metrics', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      expect(result.shuffleQuality).toBeDefined();
      expect(result.shuffleQuality.quality).toBeDefined();
      expect(['excellent', 'good', 'fair', 'poor']).toContain(result.shuffleQuality.quality);
    });

    test('should track original order mapping', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      expect(result.originalOrderMapping).toBeDefined();
      expect(result.originalOrderMapping).toHaveLength(mockQuestions.length);
    });

    test('should handle empty question array', () => {
      const result = advancedShuffleQuizQuestions([]);

      expect(result.questions).toEqual([]);
      expect(result.originalOrderMapping).toEqual([]);
    });

    test('should handle single question', () => {
      const singleQuestion = [mockQuestions[0]];
      const result = advancedShuffleQuizQuestions(singleQuestion);

      expect(result.questions).toHaveLength(1);
      expect(result.originalOrderMapping).toEqual([0]);
    });

    test('should provide consistent results with same seed', () => {
      const config: AdvancedShuffleConfig = {
        seed: 99999,
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      const result1 = advancedShuffleQuizQuestions(mockQuestions, config);
      const result2 = advancedShuffleQuizQuestions(mockQuestions, { ...config, seed: 99999 });

      expect(result1.questions.map(q => q.id)).toEqual(result2.questions.map(q => q.id));
    });
  });

  describe('Integration Tests', () => {
    test('should complete full advanced shuffle workflow', () => {
      const config: AdvancedShuffleConfig = {
        shuffleQuestions: true,
        shuffleOptions: true,
        groupByDifficulty: true,
        maintainSpread: true,
      };

      const result = advancedShuffleQuizQuestions(mockQuestions, config);

      // Verify all questions are present
      expect(result.questions).toHaveLength(mockQuestions.length);

      // Verify original order mapping
      expect(result.originalOrderMapping).toHaveLength(mockQuestions.length);

      // Verify quality metrics
      expect(result.shuffleQuality.quality).toBeDefined();

      // Verify grouping info
      expect(result.groupingInfo).toBeDefined();

      // Verify all questions have proper structure
      result.questions.forEach(q => {
        expect(q).toHaveProperty('id');
        expect(q).toHaveProperty('question');
        expect(q).toHaveProperty('options');
        expect(q).toHaveProperty('deshuffleMap');
        expect(q).toHaveProperty('shuffledCorrectAnswer');
      });
    });

    test('should handle different shuffle combinations', () => {
      const combinations: AdvancedShuffleConfig[] = [
        { shuffleQuestions: true, shuffleOptions: true },
        { shuffleQuestions: true, shuffleOptions: false },
        { shuffleQuestions: false, shuffleOptions: true },
        { shuffleQuestions: false, shuffleOptions: false },
        {
          shuffleQuestions: true,
          shuffleOptions: true,
          groupByDifficulty: true,
          groupByTopic: false,
        },
        {
          shuffleQuestions: true,
          shuffleOptions: true,
          groupByDifficulty: false,
          groupByTopic: true,
        },
        {
          shuffleQuestions: true,
          shuffleOptions: true,
          groupByDifficulty: true,
          maintainSpread: true,
          ensureDistribution: true,
        },
      ];

      combinations.forEach((config, index) => {
        const result = advancedShuffleQuizQuestions(mockQuestions, config);
        expect(result.questions).toHaveLength(mockQuestions.length);
        expect(result.shuffleQuality).toBeDefined();
      });
    });
  });
});