/**
 * Quiz Bookmark Reducers
 *
 * Redux-style reducers for managing bookmark state.
 * Handles all bookmark-related actions and maintains state integrity.
 */

import * as actionTypes from './bookmarkActionTypes';
import { BookmarkState, QuizQuestionBookmark, BookmarkCollection } from '@/types/quizBookmarks';

// ============================================================================
// INITIAL STATE
// ============================================================================

const initialBookmarkState: BookmarkState = {
  bookmarks: [],
  collections: [],
  isLoading: false,
  error: null,
  selectedCollectionId: null,
  searchQuery: '',
  filterByTopic: null,
  filterByDifficulty: null,
  sortBy: 'recent',
};

// ============================================================================
// BOOKMARK REDUCER
// ============================================================================

export function bookmarkReducer(
  state: BookmarkState = initialBookmarkState,
  action: any
): BookmarkState {
  switch (action.type) {
    // ============================================================================
    // BOOKMARK CRUD ACTIONS
    // ============================================================================

    case actionTypes.BOOKMARK_ADD:
      return {
        ...state,
        bookmarks: [...state.bookmarks, action.payload],
        error: null,
      };

    case actionTypes.BOOKMARK_REMOVE:
      return {
        ...state,
        bookmarks: state.bookmarks.filter((b) => b.id !== action.payload),
        collections: state.collections.map((collection) => ({
          ...collection,
          bookmarkIds: collection.bookmarkIds.filter((id) => id !== action.payload),
        })),
      };

    case actionTypes.BOOKMARK_UPDATE:
      return {
        ...state,
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? { ...bookmark, ...action.payload.updates }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_BULK_ADD:
      return {
        ...state,
        bookmarks: [...state.bookmarks, ...action.payload],
        error: null,
      };

    case actionTypes.BOOKMARK_BULK_REMOVE:
      return {
        ...state,
        bookmarks: state.bookmarks.filter((b) => !action.payload.includes(b.id)),
        collections: state.collections.map((collection) => ({
          ...collection,
          bookmarkIds: collection.bookmarkIds.filter((id) => !action.payload.includes(id)),
        })),
      };

    case actionTypes.BOOKMARK_SET_NOTES:
      return {
        ...state,
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? { ...bookmark, notes: action.payload.notes }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_ADD_TAG:
      return {
        ...state,
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? {
                ...bookmark,
                tags: [...(bookmark.tags || []), action.payload.tag],
              }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_REMOVE_TAG:
      return {
        ...state,
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? {
                ...bookmark,
                tags: (bookmark.tags || []).filter((tag) => tag !== action.payload.tag),
              }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_INCREMENT_REVIEW:
      return {
        ...state,
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload
            ? {
                ...bookmark,
                reviewCount: bookmark.reviewCount + 1,
                lastReviewedAt: new Date().toISOString(),
              }
            : bookmark
        ),
      };

    // ============================================================================
    // BOOKMARK COLLECTION ACTIONS
    // ============================================================================

    case actionTypes.BOOKMARK_COLLECTION_CREATE:
      return {
        ...state,
        collections: [...state.collections, action.payload],
        error: null,
      };

    case actionTypes.BOOKMARK_COLLECTION_UPDATE:
      return {
        ...state,
        collections: state.collections.map((collection) =>
          collection.id === action.payload.collectionId
            ? { ...collection, ...action.payload.updates }
            : collection
        ),
      };

    case actionTypes.BOOKMARK_COLLECTION_DELETE:
      return {
        ...state,
        collections: state.collections.filter((c) => c.id !== action.payload),
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.collectionId === action.payload
            ? { ...bookmark, collectionId: undefined }
            : bookmark
        ),
        selectedCollectionId:
          state.selectedCollectionId === action.payload
            ? null
            : state.selectedCollectionId,
      };

    case actionTypes.BOOKMARK_COLLECTION_ADD_BOOKMARK:
      return {
        ...state,
        collections: state.collections.map((collection) =>
          collection.id === action.payload.collectionId
            ? {
                ...collection,
                bookmarkIds: [...collection.bookmarkIds, action.payload.bookmarkId],
              }
            : collection
        ),
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? { ...bookmark, collectionId: action.payload.collectionId }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_COLLECTION_REMOVE_BOOKMARK:
      return {
        ...state,
        collections: state.collections.map((collection) =>
          collection.id === action.payload.collectionId
            ? {
                ...collection,
                bookmarkIds: collection.bookmarkIds.filter(
                  (id) => id !== action.payload.bookmarkId
                ),
              }
            : collection
        ),
        bookmarks: state.bookmarks.map((bookmark) =>
          bookmark.id === action.payload.bookmarkId
            ? { ...bookmark, collectionId: undefined }
            : bookmark
        ),
      };

    case actionTypes.BOOKMARK_COLLECTION_SET_ACTIVE:
      return {
        ...state,
        selectedCollectionId: action.payload,
      };

    // ============================================================================
    // BOOKMARK FILTER AND SORT ACTIONS
    // ============================================================================

    case actionTypes.BOOKMARK_SET_SEARCH_QUERY:
      return {
        ...state,
        searchQuery: action.payload,
      };

    case actionTypes.BOOKMARK_SET_FILTER_TOPIC:
      return {
        ...state,
        filterByTopic: action.payload,
      };

    case actionTypes.BOOKMARK_SET_FILTER_DIFFICULTY:
      return {
        ...state,
        filterByDifficulty: action.payload,
      };

    case actionTypes.BOOKMARK_SET_SORT_BY:
      return {
        ...state,
        sortBy: action.payload,
      };

    case actionTypes.BOOKMARK_CLEAR_FILTERS:
      return {
        ...state,
        searchQuery: '',
        filterByTopic: null,
        filterByDifficulty: null,
        sortBy: 'recent',
      };

    // ============================================================================
    // BOOKMARK STATE ACTIONS
    // ============================================================================

    case actionTypes.BOOKMARK_LOAD_START:
      return {
        ...state,
        isLoading: true,
        error: null,
      };

    case actionTypes.BOOKMARK_LOAD_SUCCESS:
      return {
        ...state,
        bookmarks: action.payload,
        isLoading: false,
        error: null,
      };

    case actionTypes.BOOKMARK_LOAD_ERROR:
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      };

    case actionTypes.BOOKMARK_SET_LOADING:
      return {
        ...state,
        isLoading: action.payload,
      };

    case actionTypes.BOOKMARK_SET_ERROR:
      return {
        ...state,
        error: action.payload,
      };

    // ============================================================================
    // BOOKMARK IMPORT/EXPORT ACTIONS
    // ============================================================================

    case actionTypes.BOOKMARK_IMPORT_SUCCESS:
      return {
        ...state,
        bookmarks: action.payload.bookmarksImported > 0
          ? [...state.bookmarks]
          : state.bookmarks,
        collections: action.payload.collectionsImported > 0
          ? [...state.collections]
          : state.collections,
        isLoading: false,
        error: null,
      };

    // ============================================================================
    // COLLECTION LOADED ACTION (for loadCollectionsFromStorage)
    // ============================================================================

    case 'BOOKMARK_COLLECTIONS_LOADED':
      return {
        ...state,
        collections: action.payload,
        isLoading: false,
        error: null,
      };

    // ============================================================================
    // DEFAULT CASE
    // ============================================================================

    default:
      return state;
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Filter bookmarks based on current filter state
 */
export function filterBookmarks(state: BookmarkState): QuizQuestionBookmark[] {
  let filtered = [...state.bookmarks];

  // Filter by collection
  if (state.selectedCollectionId) {
    filtered = filtered.filter((b) => b.collectionId === state.selectedCollectionId);
  }

  // Filter by search query
  if (state.searchQuery) {
    const query = state.searchQuery.toLowerCase();
    filtered = filtered.filter(
      (bookmark) =>
        bookmark.question.toLowerCase().includes(query) ||
        bookmark.topic?.toLowerCase().includes(query) ||
        bookmark.tags?.some((tag) => tag.toLowerCase().includes(query))
    );
  }

  // Filter by topic
  if (state.filterByTopic) {
    filtered = filtered.filter((bookmark) => bookmark.topic === state.filterByTopic);
  }

  // Filter by difficulty
  if (state.filterByDifficulty) {
    filtered = filtered.filter((bookmark) => bookmark.difficulty === state.filterByDifficulty);
  }

  return filtered;
}

/**
 * Sort bookmarks based on current sort option
 */
export function sortBookmarks(bookmarks: QuizQuestionBookmark[], sortBy: string): QuizQuestionBookmark[] {
  const sorted = [...bookmarks];

  switch (sortBy) {
    case 'recent':
      return sorted.sort((a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime());

    case 'oldest':
      return sorted.sort((a, b) => new Date(a.bookmarkedAt).getTime() - new Date(b.bookmarkedAt).getTime());

    case 'difficulty':
      const difficultyOrder = { easy: 0, medium: 1, hard: 2 };
      return sorted.sort((a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]);

    case 'points':
      return sorted.sort((a, b) => (b.points || 0) - (a.points || 0));

    case 'topic':
      return sorted.sort((a, b) => (a.topic || '').localeCompare(b.topic || ''));

    case 'reviewCount':
      return sorted.sort((a, b) => b.reviewCount - a.reviewCount);

    case 'alphabetical':
      return sorted.sort((a, b) => a.question.localeCompare(b.question));

    default:
      return sorted;
  }
}

/**
 * Get filtered and sorted bookmarks
 */
export function getFilteredAndSortedBookmarks(state: BookmarkState): QuizQuestionBookmark[] {
  const filtered = filterBookmarks(state);
  return sortBookmarks(filtered, state.sortBy);
}

/**
 * Get bookmark statistics
 */
export function getBookmarkStatistics(state: BookmarkState) {
  const topicCounts: Record<string, number> = {};
  const difficultyCounts: Record<string, number> = {};

  state.bookmarks.forEach((bookmark) => {
    if (bookmark.topic) {
      topicCounts[bookmark.topic] = (topicCounts[bookmark.topic] || 0) + 1;
    }
    difficultyCounts[bookmark.difficulty] = (difficultyCounts[bookmark.difficulty] || 0) + 1;
  });

  return {
    totalBookmarks: state.bookmarks.length,
    totalCollections: state.collections.length,
    topicCounts,
    difficultyCounts,
    averagePoints:
      state.bookmarks.reduce((sum, b) => sum + (b.points || 0), 0) / Math.max(state.bookmarks.length, 1),
    lastUpdated: state.bookmarks.length > 0
      ? new Date(Math.max(...state.bookmarks.map((b) => new Date(b.bookmarkedAt).getTime()))).toISOString()
      : null,
  };
}

// ============================================================================
// ROOT REDUCER
// ============================================================================

interface BookmarkRootState {
  bookmarks: BookmarkState;
}

export const bookmarkRootReducer = {
  bookmarks: bookmarkReducer,
};
