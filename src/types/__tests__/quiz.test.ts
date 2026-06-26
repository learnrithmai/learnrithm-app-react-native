/**
 * Quiz Types Tests
 *
 * Tests for quiz types including:
 * - Difficulty type definitions
 * - Difficulty configurations
 * - Quiz metadata types
 * - Quiz filter types
 * - Difficulty statistics types
 */

import {
  QuizDifficulty,
  DifficultyConfig,
  DIFFICULTY_CONFIGS,
  QuizMetadata,
  QuizFilters,
  QuizFilterOptions,
  DifficultyStatistics,
  QuizDifficultyBreakdown,
  QuizResultByDifficulty,
  DifficultyRecommendation,
  DifficultyProgress,
  QuizCardDisplay,
} from '../quiz';

describe('Quiz Types', () => {
  describe('QuizDifficulty', () => {
    it('should have correct difficulty values', () => {
      expect(QuizDifficulty). expect.anything;
      const validDifficulties: QuizDifficulty[] = ['easy', 'medium', 'hard'];
      expect(validDifficulties).toEqual(['easy', 'medium', 'hard']);
    });

    it('should accept all difficulty levels', () => {
      const difficulties: QuizDifficulty[] = ['easy', 'medium', 'hard'];
      expect(difficulties).toHaveLength(3);
    });
  });

  describe('DIFFICULTY_CONFIGS', () => {
    it('should have configuration for all difficulty levels', () => {
      expect(DIFFICULTY_CONFIGS).toHaveProperty('easy');
      expect(DIFFICULTY_CONFIGS).toHaveProperty('medium');
      expect(DIFFICULTY_CONFIGS).toHaveProperty('hard');
    });

    it('should have correct easy configuration', () => {
      const easy = DIFFICULTY_CONFIGS.easy;
      expect(easy.level).toBe('easy');
      expect(easy.label).toBe('Easy');
      expect(easy.color).toBe('#4CAF50');
      expect(easy.pointsMultiplier).toBe(1);
    });

    it('should have correct medium configuration', () => {
      const medium = DIFFICULTY_CONFIGS.medium;
      expect(medium.level).toBe('medium');
      expect(medium.label).toBe('Medium');
      expect(medium.color).toBe('#FF9800');
      expect(medium.pointsMultiplier).toBe(1.5);
    });

    it('should have correct hard configuration', () => {
      const hard = DIFFICULTY_CONFIGS.hard;
      expect(hard.level).toBe('hard');
      expect(hard.label).toBe('Hard');
      expect(hard.color).toBe('#F44336');
      expect(hard.pointsMultiplier).toBe(2);
    });

    it('should have increasing point multipliers', () => {
      const easy = DIFFICULTY_CONFIGS.easy.pointsMultiplier;
      const medium = DIFFICULTY_CONFIGS.medium.pointsMultiplier;
      const hard = DIFFICULTY_CONFIGS.hard.pointsMultiplier;

      expect(easy).toBeLessThan(medium);
      expect(medium).toBeLessThan(hard);
    });
  });

  describe('QuizMetadata', () => {
    it('should accept valid quiz metadata', () => {
      const metadata: QuizMetadata = {
        id: 'quiz-123',
        title: 'Test Quiz',
        topic: 'Mathematics',
        difficulty: 'easy',
        questionCount: 10,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      };

      expect(metadata.id).toBe('quiz-123');
      expect(metadata.difficulty).toBe('easy');
    });

    it('should accept optional metadata fields', () => {
      const metadata: QuizMetadata = {
        id: 'quiz-123',
        title: 'Test Quiz',
        topic: 'Mathematics',
        difficulty: 'medium',
        questionCount: 10,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
        createdBy: 'user-123',
        tags: ['algebra', 'equations'],
        description: 'Test quiz description',
        thumbnail: 'https://example.com/image.jpg',
      };

      expect(metadata.tags).toEqual(['algebra', 'equations']);
      expect(metadata.description).toBe('Test quiz description');
    });
  });

  describe('QuizFilters', () => {
    it('should accept empty filters', () => {
      const filters: QuizFilters = {};
      expect(Object.keys(filters)).toHaveLength(0);
    });

    it('should accept difficulty filter', () => {
      const filters: QuizFilters = {
        difficulty: 'easy',
      };

      expect(filters.difficulty).toBe('easy');
    });

    it('should accept all difficulty filter', () => {
      const filters: QuizFilters = {
        difficulty: 'all',
      };

      expect(filters.difficulty).toBe('all');
    });

    it('should accept multiple filters', () => {
      const filters: QuizFilters = {
        difficulty: 'medium',
        topic: 'Mathematics',
        minQuestions: 5,
        maxQuestions: 20,
        searchQuery: 'algebra',
      };

      expect(filters.difficulty).toBe('medium');
      expect(filters.topic).toBe('Mathematics');
      expect(filters.minQuestions).toBe(5);
      expect(filters.maxQuestions).toBe(20);
    });

    it('should accept date range filter', () => {
      const filters: QuizFilters = {
        dateRange: {
          start: '2024-01-01',
          end: '2024-12-31',
        },
      };

      expect(filters.dateRange?.start).toBe('2024-01-01');
      expect(filters.dateRange?.end).toBe('2024-12-31');
    });
  });

  describe('QuizFilterOptions', () => {
    it('should accept valid filter options', () => {
      const options: QuizFilterOptions = {
        difficulties: ['easy', 'medium', 'hard'],
        topics: ['Mathematics', 'Science', 'History'],
        questionCounts: [5, 10, 20],
        tags: ['algebra', 'geometry', 'calculus'],
      };

      expect(options.difficulties).toHaveLength(3);
      expect(options.topics).toHaveLength(3);
    });
  });

  describe('DifficultyStatistics', () => {
    it('should accept valid difficulty statistics', () => {
      const stats: DifficultyStatistics = {
        difficulty: 'easy',
        totalQuizzes: 10,
        completedQuizzes: 8,
        averageScore: 85,
        averageAccuracy: 0.85,
        averageTimeSpent: 300,
        bestScore: 100,
        completionRate: 0.8,
        totalPoints: 800,
      };

      expect(stats.difficulty).toBe('easy');
      expect(stats.completionRate).toBe(0.8);
    });
  });

  describe('QuizDifficultyBreakdown', () => {
    it('should accept valid difficulty breakdown', () => {
      const breakdown: QuizDifficultyBreakdown = {
        easy: {
          difficulty: 'easy',
          totalQuizzes: 10,
          completedQuizzes: 8,
          averageScore: 85,
          averageAccuracy: 0.85,
          averageTimeSpent: 300,
          bestScore: 100,
          completionRate: 0.8,
          totalPoints: 800,
        },
        medium: {
          difficulty: 'medium',
          totalQuizzes: 5,
          completedQuizzes: 3,
          averageScore: 70,
          averageAccuracy: 0.7,
          averageTimeSpent: 450,
          bestScore: 90,
          completionRate: 0.6,
          totalPoints: 600,
        },
        hard: {
          difficulty: 'hard',
          totalQuizzes: 2,
          completedQuizzes: 1,
          averageScore: 60,
          averageAccuracy: 0.6,
          averageTimeSpent: 600,
          bestScore: 80,
          completionRate: 0.5,
          totalPoints: 400,
        },
        overallDifficulty: 'medium',
        improvementSuggestions: ['Practice more medium quizzes', 'Try easy quizzes to build confidence'],
      };

      expect(breakdown.overallDifficulty).toBe('medium');
      expect(breakdown.easy.totalQuizzes).toBe(10);
    });
  });

  describe('QuizResultByDifficulty', () => {
    it('should accept valid quiz result', () => {
      const result: QuizResultByDifficulty = {
        difficulty: 'hard',
        score: 85,
        accuracy: 0.85,
        timeSpent: 600,
        completedAt: '2024-01-01T00:00:00.000Z',
        points: 170,
        correctAnswers: 8,
        totalQuestions: 10,
      };

      expect(result.difficulty).toBe('hard');
      expect(result.points).toBe(170); // 85 * 2 (hard multiplier)
    });
  });

  describe('DifficultyRecommendation', () => {
    it('should accept valid difficulty recommendation', () => {
      const recommendation: DifficultyRecommendation = {
        recommendedDifficulty: 'medium',
        reason: 'Based on your performance, you are ready for medium difficulty',
        confidence: 0.85,
        alternativeOptions: ['easy', 'hard'],
        basedOnPerformance: true,
      };

      expect(recommendation.recommendedDifficulty).toBe('medium');
      expect(recommendation.confidence).toBe(0.85);
    });
  });

  describe('DifficultyProgress', () => {
    it('should accept valid difficulty progress', () => {
      const progress: DifficultyProgress = {
        currentDifficulty: 'medium',
        nextDifficulty: 'hard',
        progress: 0.7,
        requirements: {
          quizzesCompleted: 10,
          averageAccuracy: 0.8,
          totalPoints: 1000,
        },
        currentProgress: {
          quizzesCompleted: 7,
          averageAccuracy: 0.75,
          totalPoints: 700,
        },
      };

      expect(progress.currentDifficulty).toBe('medium');
      expect(progress.nextDifficulty).toBe('hard');
      expect(progress.progress).toBe(0.7);
    });

    it('should handle max difficulty without next level', () => {
      const progress: DifficultyProgress = {
        currentDifficulty: 'hard',
        progress: 1,
        requirements: {
          quizzesCompleted: 20,
          averageAccuracy: 0.9,
          totalPoints: 2000,
        },
        currentProgress: {
          quizzesCompleted: 20,
          averageAccuracy: 0.9,
          totalPoints: 2000,
        },
      };

      expect(progress.currentDifficulty).toBe('hard');
      expect(progress.nextDifficulty).toBeUndefined();
    });
  });

  describe('QuizCardDisplay', () => {
    it('should accept valid quiz card display', () => {
      const card: QuizCardDisplay = {
        id: 'quiz-123',
        title: 'Algebra Basics',
        topic: 'Mathematics',
        difficulty: 'easy',
        questionCount: 10,
        estimatedTime: 300,
        points: 100,
      };

      expect(card.difficulty).toBe('easy');
      expect(card.estimatedTime).toBe(300);
    });

    it('should accept optional card fields', () => {
      const card: QuizCardDisplay = {
        id: 'quiz-123',
        title: 'Advanced Calculus',
        topic: 'Mathematics',
        difficulty: 'hard',
        questionCount: 20,
        estimatedTime: 600,
        points: 400,
        tags: ['calculus', 'derivatives', 'integrals'],
        thumbnail: 'https://example.com/calculus.jpg',
        isCompleted: true,
        isFavorite: true,
        completionRate: 0.85,
      };

      expect(card.isCompleted).toBe(true);
      expect(card.isFavorite).toBe(true);
      expect(card.tags).toContain('calculus');
    });
  });

  describe('Type Integration', () => {
    it('should work with DifficultyBadge component types', () => {
      const difficulty: QuizDifficulty = 'medium';
      expect(difficulty).toBe('medium');
    });

    it('should allow filtering by difficulty', () => {
      const difficulties: QuizDifficulty[] = ['easy', 'medium', 'hard'];
      const filtered = difficulties.filter(d => d !== 'easy');

      expect(filtered).toEqual(['medium', 'hard']);
    });

    it('should support difficulty comparison', () => {
      const difficultyLevels = { easy: 1, medium: 2, hard: 3 };

      expect(difficultyLevels.easy).toBeLessThan(difficultyLevels.medium);
      expect(difficultyLevels.medium).toBeLessThan(difficultyLevels.hard);
    });
  });
});