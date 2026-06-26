/**
 * Collection Types
 *
 * Types for bookmark collection management and organization
 */

import { QuizQuestionBookmark } from './quizBookmarks';

// ============================================================================
// COLLECTION TYPES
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
// COLLECTION STATE TYPES
// ============================================================================

export interface CollectionState {
  collections: BookmarkCollection[];
  isLoading: boolean;
  error: string | null;
  selectedCollectionId: string | null;
  searchQuery: string;
  sortBy: 'recent' | 'name' | 'bookmarkCount' | 'updated';
}

// ============================================================================
// COLLECTION ACTION TYPES
// ============================================================================

export type CollectionActionType =
  | 'COLLECTION_CREATE'
  | 'COLLECTION_UPDATE'
  | 'COLLECTION_DELETE'
  | 'COLLECTION_ADD_BOOKMARK'
  | 'COLLECTION_REMOVE_BOOKMARK'
  | 'COLLECTION_SET_ACTIVE'
  | 'COLLECTION_SET_SEARCH_QUERY'
  | 'COLLECTION_SET_SORT_BY'
  | 'COLLECTION_LOAD_START'
  | 'COLLECTION_LOAD_SUCCESS'
  | 'COLLECTION_LOAD_ERROR';

export interface CollectionAction {
  type: CollectionActionType;
  payload?: any;
}

// ============================================================================
// COLLECTION VALIDATION TYPES
// ============================================================================

export interface CollectionValidationError {
  field: string;
  message: string;
  code: string;
}

export interface CollectionValidationResult {
  isValid: boolean;
  errors: CollectionValidationError[];
}

// ============================================================================
// COLLECTION FILTER TYPES
// ============================================================================

export interface CollectionFilters {
  topics?: string[];
  subjects?: string[];
  dateRange?: {
    from: string;
    to: string;
  };
  minBookmarks?: number;
  searchQuery?: string;
}

// ============================================================================
// COLLECTION SORT OPTIONS
// ============================================================================

export type CollectionSortOption =
  | 'recent'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'bookmark-count-asc'
  | 'bookmark-count-desc'
  | 'updated-asc'
  | 'updated-desc';
