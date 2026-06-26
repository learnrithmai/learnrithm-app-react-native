/**
 * Quiz Question Bookmarking Types
 *
 * Comprehensive types for quiz question bookmarking functionality.
 * Supports bookmarking questions, organizing into collections, and exporting.
 */

// ============================================================================
// BOOKMARK TYPES
// ============================================================================

export interface QuizQuestionBookmark {
  id: string;
  questionId: string | number;
  quizId: string;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  explanationVideo?: string;
  difficulty: 'easy' | 'medium' | 'hard' | string;
  topic?: string;
  subject?: string;
  points?: number;
  bookmarkedAt: string;
  lastReviewedAt?: string;
  reviewCount: number;
  notes?: string;
  tags?: string[];
  collectionId?: string;
}

// ============================================================================
// BOOKMARK COLLECTION TYPES
// ============================================================================

export interface BookmarkCollection {
  id: string;
  name: string;
  description?: string;
  topic?: string;
  subject?: string;
  bookmarkIds: string[];
  createdAt: string;
  updatedAt: string;
  color?: string;
  icon?: string;
  isPublic: boolean;
  shareCode?: string;
}

export interface BookmarkCollectionStats {
  totalBookmarks: number;
  topicCounts: Record<string, number>;
  difficultyCounts: Record<string, number>;
  averagePoints: number;
  lastUpdated: string;
}

// ============================================================================
// BOOKMARK STATE TYPES
// ============================================================================

export interface BookmarkState {
  bookmarks: QuizQuestionBookmark[];
  collections: BookmarkCollection[];
  isLoading: boolean;
  error: string | null;
  selectedCollectionId: string | null;
  searchQuery: string;
  filterByTopic: string | null;
  filterByDifficulty: string | null;
  sortBy: 'recent' | 'difficulty' | 'points' | 'topic' | 'reviewCount';
}

// ============================================================================
// BOOKMARK ACTION TYPES
// ============================================================================

export interface BookmarkAction {
  type: BookmarkActionType;
  payload?: any;
}

export type BookmarkActionType =
  | 'BOOKMARK_ADD'
  | 'BOOKMARK_REMOVE'
  | 'BOOKMARK_UPDATE'
  | 'BOOKMARK_BULK_ADD'
  | 'BOOKMARK_BULK_REMOVE'
  | 'BOOKMARK_SET_NOTES'
  | 'BOOKMARK_ADD_TAG'
  | 'BOOKMARK_REMOVE_TAG'
  | 'BOOKMARK_INCREMENT_REVIEW'
  | 'BOOKMARK_COLLECTION_CREATE'
  | 'BOOKMARK_COLLECTION_UPDATE'
  | 'BOOKMARK_COLLECTION_DELETE'
  | 'BOOKMARK_COLLECTION_ADD_BOOKMARK'
  | 'BOOKMARK_COLLECTION_REMOVE_BOOKMARK'
  | 'BOOKMARK_COLLECTION_SET_ACTIVE'
  | 'BOOKMARK_SET_SEARCH_QUERY'
  | 'BOOKMARK_SET_FILTER_TOPIC'
  | 'BOOKMARK_SET_FILTER_DIFFICULTY'
  | 'BOOKMARK_SET_SORT_BY'
  | 'BOOKMARK_CLEAR_FILTERS'
  | 'BOOKMARK_LOAD_START'
  | 'BOOKMARK_LOAD_SUCCESS'
  | 'BOOKMARK_LOAD_ERROR'
  | 'BOOKMARK_EXPORT_START'
  | 'BOOKMARK_EXPORT_SUCCESS'
  | 'BOOKMARK_EXPORT_ERROR'
  | 'BOOKMARK_IMPORT_START'
  | 'BOOKMARK_IMPORT_SUCCESS'
  | 'BOOKMARK_IMPORT_ERROR';

// ============================================================================
// BOOKMARK EXPORT TYPES
// ============================================================================

export interface BookmarkExport {
  version: string;
  exportDate: string;
  bookmarks: QuizQuestionBookmark[];
  collections?: BookmarkCollection[];
  metadata: {
    totalBookmarks: number;
    totalCollections: number;
    topics: string[];
    subjects: string[];
  };
}

export type BookmarkExportFormat = 'json' | 'csv' | 'pdf';

export interface BookmarkExportOptions {
  format: BookmarkExportFormat;
  includeCollections: boolean;
  includeNotes: boolean;
  includeTags: boolean;
  compress?: boolean;
}

export interface BookmarkImportResult {
  success: boolean;
  bookmarksImported: number;
  collectionsImported: number;
  duplicatesSkipped: number;
  errors: string[];
}

// ============================================================================
// BOOKMARK STATISTICS TYPES
// ============================================================================

export interface BookmarkStatistics {
  totalBookmarks: number;
  totalCollections: number;
  topicDistribution: Record<string, number>;
  difficultyDistribution: Record<string, number>;
  mostBookmarkedTopics: Array<{ topic: string; count: number }>;
  recentlyBookmarked: QuizQuestionBookmark[];
  mostReviewed: QuizQuestionBookmark[];
  needsReview: QuizQuestionBookmark[];
}

// ============================================================================
// BOOKMARK FILTER TYPES
// ============================================================================

export interface BookmarkFilters {
  topics?: string[];
  difficulties?: string[];
  subjects?: string[];
  dateRange?: {
    from: string;
    to: string;
  };
  tags?: string[];
  collectionIds?: string[];
  hasNotes?: boolean;
  minReviewCount?: number;
  searchQuery?: string;
}

// ============================================================================
// BOOKMARK SORT OPTIONS
// ============================================================================

export type BookmarkSortOption =
  | 'recent'
  | 'oldest'
  | 'difficulty-asc'
  | 'difficulty-desc'
  | 'points-asc'
  | 'points-desc'
  | 'topic-asc'
  | 'topic-desc'
  | 'review-count-asc'
  | 'review-count-desc'
  | 'alphabetical-asc'
  | 'alphabetical-desc';

// ============================================================================
// BOOKMARK VALIDATION TYPES
// ============================================================================

export interface BookmarkValidationError {
  field: string;
  message: string;
  code: string;
}

export interface BookmarkValidationResult {
  isValid: boolean;
  errors: BookmarkValidationError[];
}

// ============================================================================
// BOOKMARK SYNC TYPES (for future cloud sync)
// ============================================================================

export interface BookmarkSyncState {
  isSyncing: boolean;
  lastSyncAt: string | null;
  syncError: string | null;
  conflictResolution: 'local' | 'remote' | 'manual';
}

export interface BookmarkSyncPayload {
  bookmarks: QuizQuestionBookmark[];
  collections: BookmarkCollection[];
  deviceId: string;
  timestamp: string;
}
