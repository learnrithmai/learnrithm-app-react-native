/**
 * Quiz Bookmark Utility Functions
 *
 * Helper functions for organizing, filtering, and managing bookmarks.
 * Includes topic grouping, statistics calculation, and export helpers.
 */

import {
  QuizQuestionBookmark,
  BookmarkCollection,
  BookmarkStatistics,
  BookmarkFilters,
  BookmarkSortOption,
  BookmarkValidationError,
  BookmarkValidationResult,
} from '@/types/quizBookmarks';

// ============================================================================
// BOOKMARK ORGANIZATION FUNCTIONS
// ============================================================================

/**
 * Group bookmarks by topic
 */
export function groupBookmarksByTopic(bookmarks: QuizQuestionBookmark[]): Record<string, QuizQuestionBookmark[]> {
  return bookmarks.reduce((groups, bookmark) => {
    const topic = bookmark.topic || 'Uncategorized';
    if (!groups[topic]) {
      groups[topic] = [];
    }
    groups[topic].push(bookmark);
    return groups;
  }, {} as Record<string, QuizQuestionBookmark[]>);
}

/**
 * Group bookmarks by difficulty
 */
export function groupBookmarksByDifficulty(bookmarks: QuizQuestionBookmark[]): Record<string, QuizQuestionBookmark[]> {
  return bookmarks.reduce((groups, bookmark) => {
    const difficulty = bookmark.difficulty;
    if (!groups[difficulty]) {
      groups[difficulty] = [];
    }
    groups[difficulty].push(bookmark);
    return groups;
  }, {} as Record<string, QuizQuestionBookmark[]>);
}

/**
 * Group bookmarks by subject
 */
export function groupBookmarksBySubject(bookmarks: QuizQuestionBookmark[]): Record<string, QuizQuestionBookmark[]> {
  return bookmarks.reduce((groups, bookmark) => {
    const subject = bookmark.subject || 'Uncategorized';
    if (!groups[subject]) {
      groups[subject] = [];
    }
    groups[subject].push(bookmark);
    return groups;
  }, {} as Record<string, QuizQuestionBookmark[]>);
}

/**
 * Group bookmarks by collection
 */
export function groupBookmarksByCollection(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[]
): Record<string, QuizQuestionBookmark[]> {
  return bookmarks.reduce((groups, bookmark) => {
    const collection = bookmark.collectionId
      ? collections.find((c) => c.id === bookmark.collectionId)
      : null;
    const collectionName = collection?.name || 'Uncategorized';

    if (!groups[collectionName]) {
      groups[collectionName] = [];
    }
    groups[collectionName].push(bookmark);
    return groups;
  }, {} as Record<string, QuizQuestionBookmark[]>);
}

// ============================================================================
// BOOKMARK FILTERING FUNCTIONS
// ============================================================================

/**
 * Filter bookmarks based on provided filters
 */
export function filterBookmarks(
  bookmarks: QuizQuestionBookmark[],
  filters: BookmarkFilters
): QuizQuestionBookmark[] {
  let filtered = [...bookmarks];

  // Filter by topics
  if (filters.topics && filters.topics.length > 0) {
    filtered = filtered.filter((bookmark) =>
      filters.topics.includes(bookmark.topic || '')
    );
  }

  // Filter by difficulties
  if (filters.difficulties && filters.difficulties.length > 0) {
    filtered = filtered.filter((bookmark) =>
      filters.difficulties.includes(bookmark.difficulty)
    );
  }

  // Filter by subjects
  if (filters.subjects && filters.subjects.length > 0) {
    filtered = filtered.filter((bookmark) =>
      filters.subjects.includes(bookmark.subject || '')
    );
  }

  // Filter by date range
  if (filters.dateRange) {
    const fromDate = new Date(filters.dateRange.from);
    const toDate = new Date(filters.dateRange.to);
    filtered = filtered.filter((bookmark) => {
      const bookmarkDate = new Date(bookmark.bookmarkedAt);
      return bookmarkDate >= fromDate && bookmarkDate <= toDate;
    });
  }

  // Filter by tags
  if (filters.tags && filters.tags.length > 0) {
    filtered = filtered.filter((bookmark) =>
      filters.tags!.some((tag) => bookmark.tags?.includes(tag))
    );
  }

  // Filter by collection IDs
  if (filters.collectionIds && filters.collectionIds.length > 0) {
    filtered = filtered.filter((bookmark) =>
      filters.collectionIds!.includes(bookmark.collectionId || '')
    );
  }

  // Filter by notes existence
  if (filters.hasNotes !== undefined) {
    filtered = filtered.filter((bookmark) =>
      filters.hasNotes ? !!bookmark.notes : !bookmark.notes
    );
  }

  // Filter by minimum review count
  if (filters.minReviewCount !== undefined) {
    filtered = filtered.filter((bookmark) =>
      bookmark.reviewCount >= filters.minReviewCount!
    );
  }

  // Filter by search query
  if (filters.searchQuery) {
    const query = filters.searchQuery.toLowerCase();
    filtered = filtered.filter(
      (bookmark) =>
        bookmark.question.toLowerCase().includes(query) ||
        bookmark.topic?.toLowerCase().includes(query) ||
        bookmark.notes?.toLowerCase().includes(query) ||
        bookmark.tags?.some((tag) => tag.toLowerCase().includes(query))
    );
  }

  return filtered;
}

/**
 * Sort bookmarks based on sort option
 */
export function sortBookmarks(
  bookmarks: QuizQuestionBookmark[],
  sortBy: BookmarkSortOption
): QuizQuestionBookmark[] {
  const sorted = [...bookmarks];

  switch (sortBy) {
    case 'recent':
      return sorted.sort((a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime());

    case 'oldest':
      return sorted.sort((a, b) => new Date(a.bookmarkedAt).getTime() - new Date(b.bookmarkedAt).getTime());

    case 'difficulty-asc':
      const difficultyOrderAsc = { easy: 0, medium: 1, hard: 2 };
      return sorted.sort((a, b) => difficultyOrderAsc[a.difficulty] - difficultyOrderAsc[b.difficulty]);

    case 'difficulty-desc':
      const difficultyOrderDesc = { easy: 0, medium: 1, hard: 2 };
      return sorted.sort((a, b) => difficultyOrderDesc[b.difficulty] - difficultyOrderDesc[a.difficulty]);

    case 'points-asc':
      return sorted.sort((a, b) => (a.points || 0) - (b.points || 0));

    case 'points-desc':
      return sorted.sort((a, b) => (b.points || 0) - (a.points || 0));

    case 'topic-asc':
      return sorted.sort((a, b) => (a.topic || '').localeCompare(b.topic || ''));

    case 'topic-desc':
      return sorted.sort((a, b) => (b.topic || '').localeCompare(a.topic || ''));

    case 'review-count-asc':
      return sorted.sort((a, b) => a.reviewCount - b.reviewCount);

    case 'review-count-desc':
      return sorted.sort((a, b) => b.reviewCount - a.reviewCount);

    case 'alphabetical-asc':
      return sorted.sort((a, b) => a.question.localeCompare(b.question));

    case 'alphabetical-desc':
      return sorted.sort((a, b) => b.question.localeCompare(a.question));

    default:
      return sorted;
  }
}

// ============================================================================
// BOOKMARK STATISTICS FUNCTIONS
// ============================================================================

/**
 * Calculate bookmark statistics
 */
export function calculateBookmarkStatistics(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[] = []
): BookmarkStatistics {
  const topicCounts: Record<string, number> = {};
  const difficultyCounts: Record<string, number> = {};

  bookmarks.forEach((bookmark) => {
    if (bookmark.topic) {
      topicCounts[bookmark.topic] = (topicCounts[bookmark.topic] || 0) + 1;
    }
    difficultyCounts[bookmark.difficulty] = (difficultyCounts[bookmark.difficulty] || 0) + 1;
  });

  const mostBookmarkedTopics = Object.entries(topicCounts)
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const recentlyBookmarked = [...bookmarks]
    .sort((a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime())
    .slice(0, 10);

  const mostReviewed = [...bookmarks]
    .sort((a, b) => b.reviewCount - a.reviewCount)
    .slice(0, 10);

  const needsReview = bookmarks.filter((bookmark) => {
    const daysSinceReview = bookmark.lastReviewedAt
      ? Math.floor((Date.now() - new Date(bookmark.lastReviewedAt).getTime()) / (1000 * 60 * 60 * 24))
      : Math.floor((Date.now() - new Date(bookmark.bookmarkedAt).getTime()) / (1000 * 60 * 60 * 24));

    return daysSinceReview > 7; // Consider stale if not reviewed in 7 days
  });

  return {
    totalBookmarks: bookmarks.length,
    totalCollections: collections.length,
    topicDistribution: topicCounts,
    difficultyDistribution: difficultyCounts,
    mostBookmarkedTopics,
    recentlyBookmarked,
    mostReviewed,
    needsReview,
  };
}

/**
 * Get collection statistics
 */
export function getCollectionStats(
  collection: BookmarkCollection,
  bookmarks: QuizQuestionBookmark[]
) {
  const collectionBookmarks = bookmarks.filter((b) =>
    collection.bookmarkIds.includes(b.id)
  );

  const topicCounts: Record<string, number> = {};
  const difficultyCounts: Record<string, number> = {};

  collectionBookmarks.forEach((bookmark) => {
    if (bookmark.topic) {
      topicCounts[bookmark.topic] = (topicCounts[bookmark.topic] || 0) + 1;
    }
    difficultyCounts[bookmark.difficulty] = (difficultyCounts[bookmark.difficulty] || 0) + 1;
  });

  const averagePoints =
    collectionBookmarks.reduce((sum, b) => sum + (b.points || 0), 0) /
    Math.max(collectionBookmarks.length, 1);

  return {
    totalBookmarks: collectionBookmarks.length,
    topicCounts,
    difficultyCounts,
    averagePoints,
    lastUpdated: collection.updatedAt,
  };
}

// ============================================================================
// BOOKMARK VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate bookmark data
 */
export function validateBookmark(
  bookmark: Partial<QuizQuestionBookmark>
): BookmarkValidationResult {
  const errors: BookmarkValidationError[] = [];

  // Validate required fields
  if (!bookmark.questionId && !bookmark.id) {
    errors.push({
      field: 'questionId',
      message: 'Question ID is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (!bookmark.quizId) {
    errors.push({
      field: 'quizId',
      message: 'Quiz ID is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (!bookmark.question) {
    errors.push({
      field: 'question',
      message: 'Question text is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (!bookmark.options || bookmark.options.length === 0) {
    errors.push({
      field: 'options',
      message: 'At least one option is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (bookmark.correctAnswer === undefined || bookmark.correctAnswer === null) {
    errors.push({
      field: 'correctAnswer',
      message: 'Correct answer is required',
      code: 'REQUIRED_FIELD',
    });
  }

  // Validate field formats
  if (bookmark.question && bookmark.question.length > 1000) {
    errors.push({
      field: 'question',
      message: 'Question text must be less than 1000 characters',
      code: 'INVALID_LENGTH',
    });
  }

  if (bookmark.options && bookmark.options.some((opt) => opt.length > 500)) {
    errors.push({
      field: 'options',
      message: 'Options must be less than 500 characters each',
      code: 'INVALID_LENGTH',
    });
  }

  // Validate difficulty
  const validDifficulties = ['easy', 'medium', 'hard'];
  if (bookmark.difficulty && !validDifficulties.includes(bookmark.difficulty)) {
    errors.push({
      field: 'difficulty',
      message: 'Difficulty must be one of: easy, medium, hard',
      code: 'INVALID_VALUE',
    });
  }

  // Validate points
  if (bookmark.points !== undefined && (bookmark.points < 0 || bookmark.points > 1000)) {
    errors.push({
      field: 'points',
      message: 'Points must be between 0 and 1000',
      code: 'INVALID_VALUE',
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate collection data
 */
export function validateCollection(
  collection: Partial<BookmarkCollection>
): BookmarkValidationResult {
  const errors: BookmarkValidationError[] = [];

  if (!collection.name) {
    errors.push({
      field: 'name',
      message: 'Collection name is required',
      code: 'REQUIRED_FIELD',
    });
  }

  if (collection.name && collection.name.length > 100) {
    errors.push({
      field: 'name',
      message: 'Collection name must be less than 100 characters',
      code: 'INVALID_LENGTH',
    });
  }

  if (collection.description && collection.description.length > 500) {
    errors.push({
      field: 'description',
      message: 'Description must be less than 500 characters',
      code: 'INVALID_LENGTH',
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// BOOKMARK SEARCH FUNCTIONS
// ============================================================================

/**
 * Search bookmarks by query
 */
export function searchBookmarks(
  bookmarks: QuizQuestionBookmark[],
  query: string
): QuizQuestionBookmark[] {
  if (!query.trim()) {
    return bookmarks;
  }

  const searchTerm = query.toLowerCase();
  return bookmarks.filter(
    (bookmark) =>
      bookmark.question.toLowerCase().includes(searchTerm) ||
      bookmark.topic?.toLowerCase().includes(searchTerm) ||
      bookmark.subject?.toLowerCase().includes(searchTerm) ||
      bookmark.notes?.toLowerCase().includes(searchTerm) ||
      bookmark.tags?.some((tag) => tag.toLowerCase().includes(searchTerm))
  );
}

/**
 * Get unique topics from bookmarks
 */
export function getUniqueTopics(bookmarks: QuizQuestionBookmark[]): string[] {
  return Array.from(
    new Set(bookmarks.map((b) => b.topic).filter(Boolean))
  ).sort();
}

/**
 * Get unique subjects from bookmarks
 */
export function getUniqueSubjects(bookmarks: QuizQuestionBookmark[]): string[] {
  return Array.from(
    new Set(bookmarks.map((b) => b.subject).filter(Boolean))
  ).sort();
}

/**
 * Get unique tags from bookmarks
 */
export function getUniqueTags(bookmarks: QuizQuestionBookmark[]): string[] {
  const allTags = bookmarks.flatMap((b) => b.tags || []);
  return Array.from(new Set(allTags)).sort();
}

// ============================================================================
// BOOKMARK EXPORT HELPERS
// ============================================================================

/**
 * Convert bookmarks to CSV format
 */
export function bookmarksToCSV(bookmarks: QuizQuestionBookmark[]): string {
  const headers = ['Question', 'Topic', 'Subject', 'Difficulty', 'Points', 'Bookmarked At', 'Notes', 'Tags'];

  const rows = bookmarks.map((bookmark) => [
    bookmark.question,
    bookmark.topic || '',
    bookmark.subject || '',
    bookmark.difficulty,
    bookmark.points?.toString() || '',
    bookmark.bookmarkedAt,
    bookmark.notes || '',
    bookmark.tags?.join('; ') || '',
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
  ].join('\n');

  return csvContent;
}

/**
 * Convert bookmarks to markdown format
 */
export function bookmarksToMarkdown(bookmarks: QuizQuestionBookmark[]): string {
  let markdown = '# Bookmarked Questions\n\n';

  const grouped = groupBookmarksByTopic(bookmarks);

  Object.entries(grouped).forEach(([topic, topicBookmarks]) => {
    markdown += `## ${topic}\n\n`;

    topicBookmarks.forEach((bookmark) => {
      markdown += `### ${bookmark.question}\n\n`;
      markdown += `- **Difficulty:** ${bookmark.difficulty}\n`;
      markdown += `- **Points:** ${bookmark.points || 'N/A'}\n`;

      if (bookmark.topic) {
        markdown += `- **Topic:** ${bookmark.topic}\n`;
      }

      if (bookmark.subject) {
        markdown += `- **Subject:** ${bookmark.subject}\n`;
      }

      if (bookmark.notes) {
        markdown += `- **Notes:** ${bookmark.notes}\n`;
      }

      if (bookmark.tags && bookmark.tags.length > 0) {
        markdown += `- **Tags:** ${bookmark.tags.join(', ')}\n`;
      }

      markdown += '\n';
    });
  });

  return markdown;
}

/**
 * Generate share code for collection
 */
export function generateShareCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Validate share code format
 */
export function isValidShareCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

// ============================================================================
// BOOKMARK RECOMMENDATION FUNCTIONS
// ============================================================================

/**
 * Get recommended bookmarks for review
 */
export function getBookmarksForReview(
  bookmarks: QuizQuestionBookmark[],
  limit: number = 10
): QuizQuestionBookmark[] {
  const now = Date.now();
  const dayInMs = 24 * 60 * 60 * 1000;

  return bookmarks
    .filter((bookmark) => {
      const lastReviewed = bookmark.lastReviewedAt
        ? new Date(bookmark.lastReviewedAt).getTime()
        : new Date(bookmark.bookmarkedAt).getTime();

      const daysSinceReview = Math.floor((now - lastReviewed) / dayInMs);

      // Prioritize based on review history using spaced repetition
      if (bookmark.reviewCount === 0) {
        return daysSinceReview >= 1; // Review after 1 day
      } else if (bookmark.reviewCount === 1) {
        return daysSinceReview >= 3; // Review after 3 days
      } else if (bookmark.reviewCount === 2) {
        return daysSinceReview >= 7; // Review after 1 week
      } else if (bookmark.reviewCount === 3) {
        return daysSinceReview >= 14; // Review after 2 weeks
      } else {
        return daysSinceReview >= 30; // Review after 1 month
      }
    })
    .sort((a, b) => {
      // Sort by least recently reviewed first
      const aLastReviewed = a.lastReviewedAt
        ? new Date(a.lastReviewedAt).getTime()
        : new Date(a.bookmarkedAt).getTime();

      const bLastReviewed = b.lastReviewedAt
        ? new Date(b.lastReviewedAt).getTime()
        : new Date(b.bookmarkedAt).getTime();

      return aLastReviewed - bLastReviewed;
    })
    .slice(0, limit);
}

/**
 * Get related bookmarks based on topic and difficulty
 */
export function getRelatedBookmarks(
  bookmark: QuizQuestionBookmark,
  allBookmarks: QuizQuestionBookmark[],
  limit: number = 5
): QuizQuestionBookmark[] {
  return allBookmarks
    .filter(
      (b) =>
        b.id !== bookmark.id &&
        (b.topic === bookmark.topic || b.difficulty === bookmark.difficulty)
    )
    .sort((a, b) => {
      // Prioritize same topic and difficulty
      const aScore =
        (a.topic === bookmark.topic ? 2 : 0) +
        (a.difficulty === bookmark.difficulty ? 1 : 0);
      const bScore =
        (b.topic === bookmark.topic ? 2 : 0) +
        (b.difficulty === bookmark.difficulty ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, limit);
}
