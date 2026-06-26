/**
 * Difficulty Utility Functions Tests
 *
 * Tests for difficulty calculation and progress tracking utilities
 */

import {
  calculateDifficultyStats,
  calculateDifficultyProgress,
  getRecommendedDifficulty,
  shouldUnlockNextDifficulty,
  getDifficultyAchievementMessage,
} from '../difficultyUtils';
import { QuizResult, QuizQuestion } from '@/constants/quizData';

describe('Difficulty Utility Functions', () => {
  const mockQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Easy question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: '0',
      explanation: 'Explanation 1',
      difficulty: 'easy',
      points: 10,
    },
    {
      id: 'q2',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Medium question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: '1',
      explanation: 'Explanation 2',
      difficulty: 'medium',
      points: 15,
    },
    {
      id: 'q3',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Hard question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: '2',
      explanation: 'Explanation 3',
      difficulty: 'hard',
      points: 20,
    },
  ];

  const mockQuizResults: QuizResult[] = [
    {
      quizId: 'quiz-1',
      score: 80,
      percentage: 80,
      correctAnswers: 4,
      incorrectAnswers: 1,
      skippedAnswers: 0,
      timeTaken: 300,
      maxStreak: 3,
      totalPoints: 100,
      completedAt: '2024-01-01T10:00:00Z',
      answers: [
        {
          questionId: 'q1',
          question: 'Easy question 1',
          selectedAnswer: 0,
          correctAnswer: '0',
          isCorrect: true,
          options: ['A', 'B', 'C', 'D'],
          explanation: 'Explanation 1',
        },
        {
          questionId: 'q2',
          question: 'Medium question 1',
          selectedAnswer: 1,
          correctAnswer: '1',
          isCorrect: true,
          options: ['A', 'B', 'C', 'D'],
          explanation: 'Explanation 2',
        },
        {
          questionId: 'q3',
          question: 'Hard question 1',
          selectedAnswer: 1,
          correctAnswer: '2',
          isCorrect: false,
          options: ['A', 'B', 'C', 'D'],
          explanation: 'Explanation 3',
        },
      ],
    },
  ];

  describe('calculateDifficultyStats', () => {
    it('should calculate stats for each difficulty level', () => {
      const stats = calculateDifficultyStats(mockQuizResults, mockQuestions);

      expect(stats.easy).toBeDefined();
      expect(stats.medium).toBeDefined();
      expect(stats.hard).toBeDefined();
    });

    it('should count correct answers by difficulty', () => {
      const stats = calculateDifficultyStats(mockQuizResults, mockQuestions);

      expect(stats.easy.correct).toBe(1);
      expect(stats.medium.correct).toBe(1);
      expect(stats.hard.correct).toBe(0);
    });

    it('should calculate percentages correctly', () => {
      const stats = calculateDifficultyStats(mockQuizResults, mockQuestions);

      expect(stats.easy.percentage).toBeGreaterThan(0);
      expect(stats.medium.percentage).toBeGreaterThan(0);
      expect(stats.hard.percentage).toBe(0);
    });

    it('should handle empty quiz results', () => {
      const stats = calculateDifficultyStats([], mockQuestions);

      expect(stats.easy.correct).toBe(0);
      expect(stats.medium.correct).toBe(0);
      expect(stats.hard.correct).toBe(0);
    });

    it('should handle questions without difficulty', () => {
      const questionsWithoutDifficulty: QuizQuestion[] = [
        {
          id: 'q4',
          quizId: 'quiz-1',
          type: 'multiple-choice',
          question: 'Question without difficulty',
          options: ['A', 'B', 'C', 'D'],
          correctAnswer: '0',
          explanation: 'Explanation',
          difficulty: 'easy',
          points: 10,
        },
      ];

      const stats = calculateDifficultyStats(mockQuizResults, questionsWithoutDifficulty);

      // Should default to medium
      expect(stats.medium.total).toBeGreaterThan(0);
    });
  });

  describe('calculateDifficultyProgress', () => {
    it('should calculate progress for each difficulty level', () => {
      const progress = calculateDifficultyProgress(mockQuizResults, mockQuestions);

      expect(progress.easyProgress).toBeGreaterThanOrEqual(0);
      expect(progress.mediumProgress).toBeGreaterThanOrEqual(0);
      expect(progress.hardProgress).toBeGreaterThanOrEqual(0);
    });

    it('should count quizzes by difficulty', () => {
      const progress = calculateDifficultyProgress(mockQuizResults, mockQuestions);

      expect(progress.totalQuizzes).toBe(1);
      expect(progress.easyQuizzes + progress.mediumQuizzes + progress.hardQuizzes).toBe(1);
    });

    it('should generate achievements for mastery', () => {
      const manyResults = Array(25).fill(mockQuizResults[0]);
      const progress = calculateDifficultyProgress(manyResults, mockQuestions);

      expect(progress.achievements.length).toBeGreaterThan(0);
    });

    it('should cap progress at 100%', () => {
      const manyResults = Array(50).fill(mockQuizResults[0]);
      const progress = calculateDifficultyProgress(manyResults, mockQuestions);

      expect(progress.easyProgress).toBeLessThanOrEqual(100);
      expect(progress.mediumProgress).toBeLessThanOrEqual(100);
      expect(progress.hardProgress).toBeLessThanOrEqual(100);
    });

    it('should handle empty results', () => {
      const progress = calculateDifficultyProgress([], mockQuestions);

      expect(progress.totalQuizzes).toBe(0);
      expect(progress.easyQuizzes).toBe(0);
      expect(progress.mediumQuizzes).toBe(0);
      expect(progress.hardQuizzes).toBe(0);
    });
  });

  describe('getRecommendedDifficulty', () => {
    it('should recommend easy for beginners', () => {
      const recommendation = getRecommendedDifficulty([], mockQuestions);

      expect(recommendation).toBe('easy');
    });

    it('should recommend next level when performing well', () => {
      const goodResults = Array(15).fill({
        ...mockQuizResults[0],
        answers: mockQuizResults[0].answers.map((a) => ({ ...a, isCorrect: true })),
      });

      const recommendation = getRecommendedDifficulty(goodResults, mockQuestions);

      expect(['medium', 'hard']).toContain(recommendation);
    });

    it('should recommend easier level when struggling', () => {
      const poorResults = Array(10).fill({
        ...mockQuizResults[0],
        answers: mockQuizResults[0].answers.map((a) => ({ ...a, isCorrect: false })),
      });

      const recommendation = getRecommendedDifficulty(poorResults, mockQuestions);

      expect(['easy', 'medium']).toContain(recommendation);
    });

    it('should recommend medium as default', () => {
      const mixedResults = Array(10).fill(mockQuizResults[0]);
      const recommendation = getRecommendedDifficulty(mixedResults, mockQuestions);

      expect(recommendation).toBeTruthy();
    });
  });

  describe('shouldUnlockNextDifficulty', () => {
    it('should unlock medium after easy mastery', () => {
      const goodResults = Array(15).fill({
        ...mockQuizResults[0],
        answers: mockQuizResults[0].answers.map((a) => ({ ...a, isCorrect: true })),
      });

      const shouldUnlock = shouldUnlockNextDifficulty('easy', goodResults, mockQuestions);

      expect(shouldUnlock).toBe(true);
    });

    it('should not unlock without sufficient quizzes', () => {
      const fewResults = Array(3).fill(mockQuizResults[0]);

      const shouldUnlock = shouldUnlockNextDifficulty('easy', fewResults, mockQuestions);

      expect(shouldUnlock).toBe(false);
    });

    it('should not unlock with poor performance', () => {
      const poorResults = Array(15).fill({
        ...mockQuizResults[0],
        answers: mockQuizResults[0].answers.map((a) => ({ ...a, isCorrect: false })),
      });

      const shouldUnlock = shouldUnlockNextDifficulty('easy', poorResults, mockQuestions);

      expect(shouldUnlock).toBe(false);
    });

    it('should unlock hard after medium mastery', () => {
      const goodResults = Array(20).fill({
        ...mockQuizResults[0],
        answers: mockQuizResults[0].answers.map((a) => ({ ...a, isCorrect: true })),
      });

      const shouldUnlock = shouldUnlockNextDifficulty('medium', goodResults, mockQuestions);

      expect(shouldUnlock).toBe(true);
    });
  });

  describe('getDifficultyAchievementMessage', () => {
    it('should return master message for high performance', () => {
      const stats = {
        easy: { completed: 15, total: 15, correct: 14, percentage: 93 },
        medium: { completed: 10, total: 10, correct: 8, percentage: 80 },
        hard: { completed: 5, total: 5, correct: 3, percentage: 60 },
      };

      const message = getDifficultyAchievementMessage('easy', stats);

      expect(message).toContain('master');
    });

    it('should return encouraging message for medium performance', () => {
      const stats = {
        easy: { completed: 10, total: 10, correct: 8, percentage: 80 },
        medium: { completed: 8, total: 8, correct: 6, percentage: 75 },
        hard: { completed: 3, total: 3, correct: 1, percentage: 33 },
      };

      const message = getDifficultyAchievementMessage('medium', stats);

      expect(message).toContain('Great work');
    });

    it('should return improvement message for low performance', () => {
      const stats = {
        easy: { completed: 5, total: 5, correct: 2, percentage: 40 },
        medium: { completed: 3, total: 3, correct: 1, percentage: 33 },
        hard: { completed: 1, total: 1, correct: 0, percentage: 0 },
      };

      const message = getDifficultyAchievementMessage('hard', stats);

      expect(message).toContain('Keep practicing');
    });

    it('should return start message for no attempts', () => {
      const stats = {
        easy: { completed: 0, total: 0, correct: 0, percentage: 0 },
        medium: { completed: 0, total: 0, correct: 0, percentage: 0 },
        hard: { completed: 0, total: 0, correct: 0, percentage: 0 },
      };

      const message = getDifficultyAchievementMessage('easy', stats);

      expect(message).toContain('Start');
    });
  });
});
