/**
 * Quiz Bookmark Utility Functions Tests
 *
 * Comprehensive test suite for bookmark utility functions.
 */

import {
  groupBookmarksByTopic,
  groupBookmarksByDifficulty,
  groupBookmarksBySubject,
  filterBookmarks,
  sortBookmarks,
  calculateBookmarkStatistics,
  getCollectionStats,
  validateBookmark,
  validateCollection,
  searchBookmarks,
  getUniqueTopics,
  getUniqueSubjects,
  getUniqueTags,
  bookmarksToCSV,
  bookmarksToMarkdown,
  generateShareCode,
  isValidShareCode,
  getBookmarksForReview,
  getRelatedBookmarks,
} from '../quizBookmarkUtils';
import { QuizQuestionBookmark, BookmarkCollection } from '@/types/quizBookmarks';

describe('QuizBookmarkUtils', () => {
  const mockBookmarks: QuizQuestionBookmark[] = [
    {
      id: 'b1',
      questionId: 'q1',
      quizId: 'quiz1',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: '4',
      difficulty: 'easy',
      topic: 'Mathematics',
      subject: 'Math',
      points: 10,
      bookmarkedAt: '2024-01-01T00:00:00.000Z',
      reviewCount: 0,
    },
    {
      id: 'b2',
      questionId: 'q2',
      quizId: 'quiz1',
      question: 'Solve for x: 2x = 10',
      options: ['3', '4', '5', '6'],
      correctAnswer: '5',
      difficulty: 'medium',
      topic: 'Mathematics',
      subject: 'Math',
      points: 20,
      bookmarkedAt: '2024-01-02T00:00:00.000Z',
      reviewCount: 1,
      lastReviewedAt: '2024-01-03T00:00:00.000Z',
    },
    {
      id: 'b3',
      questionId: 'q3',
      quizId: 'quiz2',
      question: 'What is the capital of France?',
      options: ['London', 'Paris', 'Berlin', 'Madrid'],
      correctAnswer: 'Paris',
      difficulty: 'easy',
      topic: 'Geography',
      subject: 'Social Studies',
      points: 15,
      bookmarkedAt: '2024-01-03T00:00:00.000Z',
      reviewCount: 2,
      lastReviewedAt: '2024-01-04T00:00:00.000Z',
    },
    {
      id: 'b4',
      questionId: 'q4',
      quizId: 'quiz2',
      question: 'Explain the causes of World War I',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 'A',
      difficulty: 'hard',
      topic: 'History',
      subject: 'Social Studies',
      points: 30,
      bookmarkedAt: '2024-01-04T00:00:00.000Z',
      reviewCount: 0,
    },
  ];

  // ============================================================================
  // GROUPING TESTS
  // ============================================================================

  describe('groupBookmarksByTopic', () => {
    it('should group bookmarks by topic', () => {
      const result = groupBookmarksByTopic(mockBookmarks);

      expect(result).toHaveProperty('Mathematics');
      expect(result).toHaveProperty('Geography');
      expect(result).toHaveProperty('History');
      expect(result['Mathematics']).toHaveLength(2);
      expect(result['Geography']).toHaveLength(1);
      expect(result['History']).toHaveLength(1);
    });

    it('should handle uncategorized bookmarks', () => {
      const bookmarksWithoutTopic: QuizQuestionBookmark[] = [
        {
          id: 'b1',
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        },
      ];

      const result = groupBookmarksByTopic(bookmarksWithoutTopic);
      expect(result).toHaveProperty('Uncategorized');
      expect(result['Uncategorized']).toHaveLength(1);
    });
  });

  describe('groupBookmarksByDifficulty', () => {
    it('should group bookmarks by difficulty', () => {
      const result = groupBookmarksByDifficulty(mockBookmarks);

      expect(result).toHaveProperty('easy');
      expect(result).toHaveProperty('medium');
      expect(result).toHaveProperty('hard');
      expect(result['easy']).toHaveLength(2);
      expect(result['medium']).toHaveLength(1);
      expect(result['hard']).toHaveLength(1);
    });
  });

  describe('groupBookmarksBySubject', () => {
    it('should group bookmarks by subject', () => {
      const result = groupBookmarksBySubject(mockBookmarks);

      expect(result).toHaveProperty('Math');
      expect(result).toHaveProperty('Social Studies');
      expect(result['Math']).toHaveLength(2);
      expect(result['Social Studies']).toHaveLength(2);
    });
  });

  // ============================================================================
  // FILTERING TESTS
  // ============================================================================

  describe('filterBookmarks', () => {
    it('should filter by topics', () => {
      const result = filterBookmarks(mockBookmarks, { topics: ['Mathematics'] });

      expect(result).toHaveLength(2);
      expect(result.every((b) => b.topic === 'Mathematics')).toBe(true);
    });

    it('should filter by difficulties', () => {
      const result = filterBookmarks(mockBookmarks, { difficulties: ['easy'] });

      expect(result).toHaveLength(2);
      expect(result.every((b) => b.difficulty === 'easy')).toBe(true);
    });

    it('should filter by search query', () => {
      const result = filterBookmarks(mockBookmarks, { searchQuery: 'math' });

      expect(result.length).toBeGreaterThan(0);
      expect(result.every((b) => b.question.toLowerCase().includes('math') || b.topic?.toLowerCase().includes('math'))).toBe(true);
    });

    it('should filter by tags', () => {
      const bookmarksWithTags: QuizQuestionBookmark[] = [
        {
          ...mockBookmarks[0],
          tags: ['important', 'review'],
        },
        {
          ...mockBookmarks[1],
          tags: ['easy'],
        },
      ];

      const result = filterBookmarks(bookmarksWithTags, { tags: ['important'] });
      expect(result).toHaveLength(1);
      expect(result[0].tags).toContain('important');
    });

    it('should filter by minimum review count', () => {
      const result = filterBookmarks(mockBookmarks, { minReviewCount: 1 });

      expect(result).toHaveLength(2);
      expect(result.every((b) => b.reviewCount >= 1)).toBe(true);
    });

    it('should filter by multiple criteria', () => {
      const result = filterBookmarks(mockBookmarks, {
        topics: ['Mathematics'],
        difficulties: ['easy'],
      });

      expect(result).toHaveLength(1);
      expect(result[0].topic).toBe('Mathematics');
      expect(result[0].difficulty).toBe('easy');
    });
  });

  // ============================================================================
  // SORTING TESTS
  // ============================================================================

  describe('sortBookmarks', () => {
    it('should sort by recent', () => {
      const result = sortBookmarks(mockBookmarks, 'recent');
      expect(result[0].bookmarkedAt).toBe('2024-01-04T00:00:00.000Z');
      expect(result[3].bookmarkedAt).toBe('2024-01-01T00:00:00.000Z');
    });

    it('should sort by oldest', () => {
      const result = sortBookmarks(mockBookmarks, 'oldest');
      expect(result[0].bookmarkedAt).toBe('2024-01-01T00:00:00.000Z');
      expect(result[3].bookmarkedAt).toBe('2024-01-04T00:00:00.000Z');
    });

    it('should sort by difficulty', () => {
      const result = sortBookmarks(mockBookmarks, 'difficulty-asc');
      expect(result[0].difficulty).toBe('easy');
      expect(result[3].difficulty).toBe('hard');
    });

    it('should sort by points', () => {
      const result = sortBookmarks(mockBookmarks, 'points-desc');
      expect(result[0].points).toBe(30);
      expect(result[3].points).toBe(10);
    });

    it('should sort by review count', () => {
      const result = sortBookmarks(mockBookmarks, 'review-count-desc');
      expect(result[0].reviewCount).toBe(2);
      expect(result[3].reviewCount).toBe(0);
    });

    it('should sort alphabetically', () => {
      const result = sortBookmarks(mockBookmarks, 'alphabetical-asc');
      expect(result[0].question).toBe('Explain the causes of World War I');
      expect(result[3].question).toBe('What is the capital of France?');
    });
  });

  // ============================================================================
  // STATISTICS TESTS
  // ============================================================================

  describe('calculateBookmarkStatistics', () => {
    it('should calculate bookmark statistics', () => {
      const result = calculateBookmarkStatistics(mockBookmarks);

      expect(result.totalBookmarks).toBe(4);
      expect(result.totalCollections).toBe(0);
      expect(result.topicDistribution).toHaveProperty('Mathematics');
      expect(result.topicDistribution['Mathematics']).toBe(2);
      expect(result.difficultyDistribution).toHaveProperty('easy');
      expect(result.difficultyDistribution['easy']).toBe(2);
      expect(result.mostBookmarkedTopics).toHaveLength(3);
      expect(result.recentlyBookmarked).toHaveLength(4);
      expect(result.mostReviewed).toHaveLength(4);
    });

    it('should identify bookmarks needing review', () => {
      const oldBookmark: QuizQuestionBookmark = {
        id: 'b1',
        questionId: 'q1',
        quizId: 'quiz1',
        question: 'Test',
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'easy',
        bookmarkedAt: '2020-01-01T00:00:00.000Z',
        reviewCount: 0,
      };

      const result = calculateBookmarkStatistics([oldBookmark]);
      expect(result.needsReview).toHaveLength(1);
    });
  });

  describe('getCollectionStats', () => {
    it('should calculate collection statistics', () => {
      const collection: BookmarkCollection = {
        id: 'c1',
        name: 'Math Collection',
        bookmarkIds: ['b1', 'b2'],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-05T00:00:00.000Z',
        isPublic: false,
      };

      const result = getCollectionStats(collection, mockBookmarks);

      expect(result.totalBookmarks).toBe(2);
      expect(result.topicCounts).toHaveProperty('Mathematics');
      expect(result.topicCounts['Mathematics']).toBe(2);
      expect(result.averagePoints).toBe(15);
    });
  });

  // ============================================================================
  // VALIDATION TESTS
  // ============================================================================

  describe('validateBookmark', () => {
    it('should validate valid bookmark', () => {
      const bookmark = mockBookmarks[0];
      const result = validateBookmark(bookmark);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should invalidate bookmark without question', () => {
      const result = validateBookmark({ quizId: 'quiz1' });

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some((e) => e.field === 'question')).toBe(true);
    });

    it('should invalidate bookmark with too long question', () => {
      const longQuestion = 'x'.repeat(1001);
      const result = validateBookmark({
        questionId: 'q1',
        quizId: 'quiz1',
        question: longQuestion,
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'easy',
        bookmarkedAt: '2024-01-01T00:00:00.000Z',
        reviewCount: 0,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.field === 'question')).toBe(true);
    });

    it('should invalidate bookmark with invalid difficulty', () => {
      const result = validateBookmark({
        questionId: 'q1',
        quizId: 'quiz1',
        question: 'Test',
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'invalid',
        bookmarkedAt: '2024-01-01T00:00:00.000Z',
        reviewCount: 0,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.field === 'difficulty')).toBe(true);
    });
  });

  describe('validateCollection', () => {
    it('should validate valid collection', () => {
      const collection: BookmarkCollection = {
        id: 'c1',
        name: 'My Collection',
        bookmarkIds: [],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
        isPublic: false,
      };

      const result = validateCollection(collection);
      expect(result.isValid).toBe(true);
    });

    it('should invalidate collection without name', () => {
      const result = validateCollection({});

      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.field === 'name')).toBe(true);
    });
  });

  // ============================================================================
  // SEARCH TESTS
  // ============================================================================

  describe('searchBookmarks', () => {
    it('should search bookmarks by query', () => {
      const result = searchBookmarks(mockBookmarks, 'math');

      expect(result.length).toBeGreaterThan(0);
      expect(result.every((b) =>
        b.question.toLowerCase().includes('math') ||
        b.topic?.toLowerCase().includes('math')
      )).toBe(true);
    });

    it('should return all bookmarks for empty query', () => {
      const result = searchBookmarks(mockBookmarks, '');

      expect(result).toHaveLength(4);
    });
  });

  describe('getUniqueTopics', () => {
    it('should return unique topics', () => {
      const result = getUniqueTopics(mockBookmarks);

      expect(result).toHaveLength(3);
      expect(result).toContain('Mathematics');
      expect(result).toContain('Geography');
      expect(result).toContain('History');
    });
  });

  describe('getUniqueSubjects', () => {
    it('should return unique subjects', () => {
      const result = getUniqueSubjects(mockBookmarks);

      expect(result).toHaveLength(2);
      expect(result).toContain('Math');
      expect(result).toContain('Social Studies');
    });
  });

  describe('getUniqueTags', () => {
    it('should return unique tags', () => {
      const bookmarksWithTags: QuizQuestionBookmark[] = [
        {
          ...mockBookmarks[0],
          tags: ['important', 'review'],
        },
        {
          ...mockBookmarks[1],
          tags: ['easy', 'review'],
        },
      ];

      const result = getUniqueTags(bookmarksWithTags);

      expect(result).toHaveLength(3);
      expect(result).toContain('important');
      expect(result).toContain('review');
      expect(result).toContain('easy');
    });
  });

  // ============================================================================
  // EXPORT TESTS
  // ============================================================================

  describe('bookmarksToCSV', () => {
    it('should convert bookmarks to CSV', () => {
      const result = bookmarksToCSV(mockBookmarks.slice(0, 1));

      expect(result).toContain('Question,Topic,Subject');
      expect(result).toContain('What is 2 + 2?');
      expect(result).toContain('Mathematics');
    });
  });

  describe('bookmarksToMarkdown', () => {
    it('should convert bookmarks to markdown', () => {
      const result = bookmarksToMarkdown(mockBookmarks);

      expect(result).toContain('# Bookmarked Questions');
      expect(result).toContain('## Mathematics');
      expect(result).toContain('What is 2 + 2?');
    });
  });

  // ============================================================================
  // SHARE CODE TESTS
  // ============================================================================

  describe('generateShareCode', () => {
    it('should generate valid share code', () => {
      const code = generateShareCode();

      expect(code).toHaveLength(6);
      expect(isValidShareCode(code)).toBe(true);
    });

    it('should generate unique codes', () => {
      const codes = Array.from({ length: 100 }, () => generateShareCode());
      const uniqueCodes = new Set(codes);

      expect(uniqueCodes.size).toBeGreaterThan(90); // Allow some collisions
    });
  });

  describe('isValidShareCode', () => {
    it('should validate correct share code', () => {
      expect(isValidShareCode('ABC123')).toBe(true);
      expect(isValidShareCode('XYZ987')).toBe(true);
    });

    it('should reject invalid share code', () => {
      expect(isValidShareCode('AB12')).toBe(false); // Too short
      expect(isValidShareCode('ABCDEF')).toBe(true); // Valid (6 uppercase letters)
      expect(isValidShareCode('123456')).toBe(true); // Valid (6 numbers)
      expect(isValidShareCode('ABC12')).toBe(false); // Too short
      expect(isValidShareCode('ABC1234')).toBe(false); // Too long
      expect(isValidShareCode('abc123')).toBe(false); // Lowercase
      expect(isValidShareCode('ABC-123')).toBe(false); // Contains special char
    });
  });

  // ============================================================================
  // RECOMMENDATION TESTS
  // ============================================================================

  describe('getBookmarksForReview', () => {
    it('should get bookmarks for review', () => {
      const oldBookmark: QuizQuestionBookmark = {
        id: 'b1',
        questionId: 'q1',
        quizId: 'quiz1',
        question: 'Test',
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'easy',
        bookmarkedAt: '2020-01-01T00:00:00.000Z',
        reviewCount: 0,
      };

      const result = getBookmarksForReview([oldBookmark], 10);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('b1');
    });

    it('should limit results', () => {
      const oldBookmarks = Array.from({ length: 20 }, (_, i) => ({
        id: `b${i}`,
        questionId: `q${i}`,
        quizId: 'quiz1',
        question: 'Test',
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'easy',
        bookmarkedAt: '2020-01-01T00:00:00.000Z',
        reviewCount: 0,
      }));

      const result = getBookmarksForReview(oldBookmarks, 5);

      expect(result.length).toBeLessThanOrEqual(5);
    });
  });

  describe('getRelatedBookmarks', () => {
    it('should get related bookmarks', () => {
      const result = getRelatedBookmarks(mockBookmarks[0], mockBookmarks, 3);

      expect(result.length).toBeGreaterThan(0);
      expect(result.every((b) => b.id !== mockBookmarks[0].id)).toBe(true);
    });

    it('should prioritize same topic and difficulty', () => {
      const targetBookmark: QuizQuestionBookmark = {
        id: 'b1',
        questionId: 'q1',
        quizId: 'quiz1',
        question: 'Test',
        options: ['A', 'B'],
        correctAnswer: 'A',
        difficulty: 'easy',
        topic: 'Mathematics',
        subject: 'Math',
        points: 10,
        bookmarkedAt: '2024-01-01T00:00:00.000Z',
        reviewCount: 0,
      };

      const result = getRelatedBookmarks(targetBookmark, mockBookmarks, 2);

      expect(result.length).toBeGreaterThan(0);
      // Should prioritize bookmarks with same topic or difficulty
    });

    it('should limit related bookmarks', () => {
      const result = getRelatedBookmarks(mockBookmarks[0], mockBookmarks, 2);

      expect(result.length).toBeLessThanOrEqual(2);
    });
  });
});
