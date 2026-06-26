/**
 * Quiz Bookmark Action Creators
 *
 * Provides typed action creators for all bookmark-related actions.
 * Includes error handling and validation for action payloads.
 */

import * as actionTypes from './bookmarkActionTypes';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
  BookmarkExport,
  BookmarkImportResult,
} from '@/types/quizBookmarks';

// ============================================================================
// BOOKMARK CRUD ACTION CREATORS
// ============================================================================

/**
 * Add a new bookmark
 */
export const addBookmark = (bookmark: QuizQuestionBookmark) => ({
  type: actionTypes.BOOKMARK_ADD,
  payload: bookmark,
});

/**
 * Remove a bookmark
 */
export const removeBookmark = (bookmarkId: string) => ({
  type: actionTypes.BOOKMARK_REMOVE,
  payload: bookmarkId,
});

/**
 * Update a bookmark
 */
export const updateBookmark = (bookmarkId: string, updates: Partial<QuizQuestionBookmark>) => ({
  type: actionTypes.BOOKMARK_UPDATE,
  payload: { bookmarkId, updates },
});

/**
 * Bulk add bookmarks
 */
export const bulkAddBookmarks = (bookmarks: QuizQuestionBookmark[]) => ({
  type: actionTypes.BOOKMARK_BULK_ADD,
  payload: bookmarks,
});

/**
 * Bulk remove bookmarks
 */
export const bulkRemoveBookmarks = (bookmarkIds: string[]) => ({
  type: actionTypes.BOOKMARK_BULK_REMOVE,
  payload: bookmarkIds,
});

/**
 * Set notes for a bookmark
 */
export const setBookmarkNotes = (bookmarkId: string, notes: string) => ({
  type: actionTypes.BOOKMARK_SET_NOTES,
  payload: { bookmarkId, notes },
});

/**
 * Add tag to bookmark
 */
export const addBookmarkTag = (bookmarkId: string, tag: string) => ({
  type: actionTypes.BOOKMARK_ADD_TAG,
  payload: { bookmarkId, tag },
});

/**
 * Remove tag from bookmark
 */
export const removeBookmarkTag = (bookmarkId: string, tag: string) => ({
  type: actionTypes.BOOKMARK_REMOVE_TAG,
  payload: { bookmarkId, tag },
});

/**
 * Increment review count for bookmark
 */
export const incrementBookmarkReview = (bookmarkId: string) => ({
  type: actionTypes.BOOKMARK_INCREMENT_REVIEW,
  payload: bookmarkId,
});

// ============================================================================
// BOOKMARK COLLECTION ACTION CREATORS
// ============================================================================

/**
 * Create a new collection
 */
export const createCollection = (collection: BookmarkCollection) => ({
  type: actionTypes.BOOKMARK_COLLECTION_CREATE,
  payload: collection,
});

/**
 * Update a collection
 */
export const updateCollection = (collectionId: string, updates: Partial<BookmarkCollection>) => ({
  type: actionTypes.BOOKMARK_COLLECTION_UPDATE,
  payload: { collectionId, updates },
});

/**
 * Delete a collection
 */
export const deleteCollection = (collectionId: string) => ({
  type: actionTypes.BOOKMARK_COLLECTION_DELETE,
  payload: collectionId,
});

/**
 * Add bookmark to collection
 */
export const addBookmarkToCollection = (bookmarkId: string, collectionId: string) => ({
  type: actionTypes.BOOKMARK_COLLECTION_ADD_BOOKMARK,
  payload: { bookmarkId, collectionId },
});

/**
 * Remove bookmark from collection
 */
export const removeBookmarkFromCollection = (bookmarkId: string, collectionId: string) => ({
  type: actionTypes.BOOKMARK_COLLECTION_REMOVE_BOOKMARK,
  payload: { bookmarkId, collectionId },
});

/**
 * Set active collection
 */
export const setActiveCollection = (collectionId: string | null) => ({
  type: actionTypes.BOOKMARK_COLLECTION_SET_ACTIVE,
  payload: collectionId,
});

// ============================================================================
// BOOKMARK FILTER AND SORT ACTION CREATORS
// ============================================================================

/**
 * Set search query
 */
export const setSearchQuery = (query: string) => ({
  type: actionTypes.BOOKMARK_SET_SEARCH_QUERY,
  payload: query,
});

/**
 * Set filter by topic
 */
export const setFilterTopic = (topic: string | null) => ({
  type: actionTypes.BOOKMARK_SET_FILTER_TOPIC,
  payload: topic,
});

/**
 * Set filter by difficulty
 */
export const setFilterDifficulty = (difficulty: string | null) => ({
  type: actionTypes.BOOKMARK_SET_FILTER_DIFFICULTY,
  payload: difficulty,
});

/**
 * Set filter by subject
 */
export const setFilterSubject = (subject: string | null) => ({
  type: actionTypes.BOOKMARK_SET_FILTER_SUBJECT,
  payload: subject,
});

/**
 * Set sort by option
 */
export const setSortBy = (sortBy: 'recent' | 'difficulty' | 'points' | 'topic' | 'reviewCount') => ({
  type: actionTypes.BOOKMARK_SET_SORT_BY,
  payload: sortBy,
});

/**
 * Clear all filters
 */
export const clearFilters = () => ({
  type: actionTypes.BOOKMARK_CLEAR_FILTERS,
});

// ============================================================================
// BOOKMARK STATE ACTION CREATORS
// ============================================================================

/**
 * Start loading bookmarks
 */
export const loadBookmarksStart = () => ({
  type: actionTypes.BOOKMARK_LOAD_START,
});

/**
 * Successfully load bookmarks
 */
export const loadBookmarksSuccess = (bookmarks: QuizQuestionBookmark[]) => ({
  type: actionTypes.BOOKMARK_LOAD_SUCCESS,
  payload: bookmarks,
});

/**
 * Failed to load bookmarks
 */
export const loadBookmarksError = (error: string) => ({
  type: actionTypes.BOOKMARK_LOAD_ERROR,
  payload: error,
});

/**
 * Set loading state
 */
export const setLoading = (isLoading: boolean) => ({
  type: actionTypes.BOOKMARK_SET_LOADING,
  payload: isLoading,
});

/**
 * Set error state
 */
export const setError = (error: string | null) => ({
  type: actionTypes.BOOKMARK_SET_ERROR,
  payload: error,
});

// ============================================================================
// BOOKMARK IMPORT/EXPORT ACTION CREATORS
// ============================================================================

/**
 * Start exporting bookmarks
 */
export const exportBookmarksStart = (options: { includeCollections: boolean }) => ({
  type: actionTypes.BOOKMARK_EXPORT_START,
  payload: options,
});

/**
 * Successfully export bookmarks
 */
export const exportBookmarksSuccess = (exportData: BookmarkExport) => ({
  type: actionTypes.BOOKMARK_EXPORT_SUCCESS,
  payload: exportData,
});

/**
 * Failed to export bookmarks
 */
export const exportBookmarksError = (error: string) => ({
  type: actionTypes.BOOKMARK_EXPORT_ERROR,
  payload: error,
});

/**
 * Start importing bookmarks
 */
export const importBookmarksStart = () => ({
  type: actionTypes.BOOKMARK_IMPORT_START,
});

/**
 * Successfully import bookmarks
 */
export const importBookmarksSuccess = (result: BookmarkImportResult) => ({
  type: actionTypes.BOOKMARK_IMPORT_SUCCESS,
  payload: result,
});

/**
 * Failed to import bookmarks
 */
export const importBookmarksError = (error: string) => ({
  type: actionTypes.BOOKMARK_IMPORT_ERROR,
  payload: error,
});

// ============================================================================
// BOOKMARK SYNC ACTION CREATORS (for future cloud sync)
// ============================================================================

/**
 * Start syncing bookmarks
 */
export const syncBookmarksStart = () => ({
  type: actionTypes.BOOKMARK_SYNC_START,
});

/**
 * Successfully sync bookmarks
 */
export const syncBookmarksSuccess = () => ({
  type: actionTypes.BOOKMARK_SYNC_SUCCESS,
});

/**
 * Failed to sync bookmarks
 */
export const syncBookmarksError = (error: string) => ({
  type: actionTypes.BOOKMARK_SYNC_ERROR,
  payload: error,
});

/**
 * Sync conflict detected
 */
export const syncBookmarksConflict = (conflicts: Array<{ local: QuizQuestionBookmark; remote: QuizQuestionBookmark }>) => ({
  type: actionTypes.BOOKMARK_SYNC_CONFLICT,
  payload: conflicts,
});

// ============================================================================
// COMPLEX ACTION CREATORS (Thunks-like patterns)
// ============================================================================

/**
 * Load bookmarks from storage
 * This would typically be used with Redux Thunk
 */
export const loadBookmarksFromStorage = () => {
  return async (dispatch: any) => {
    dispatch(loadBookmarksStart());
    try {
      // Import the storage service dynamically to avoid circular dependencies
      const { getAllBookmarks } = await import('@/services/quizBookmarkStorage');
      const bookmarks = await getAllBookmarks();
      dispatch(loadBookmarksSuccess(bookmarks));
    } catch (error) {
      dispatch(loadBookmarksError(error.message));
    }
  };
};

/**
 * Save bookmark to storage and update state
 */
export const saveBookmarkToStorage = (bookmark: QuizQuestionBookmark) => {
  return async (dispatch: any) => {
    dispatch(setLoading(true));
    try {
      const { addBookmark: addToStorage } = await import('@/services/quizBookmarkStorage');
      const savedBookmark = await addToStorage(bookmark);
      dispatch(addBookmark(savedBookmark));
      dispatch(setError(null));
    } catch (error) {
      dispatch(setError(error.message));
    } finally {
      dispatch(setLoading(false));
    }
  };
};

/**
 * Load collections from storage
 */
export const loadCollectionsFromStorage = () => {
  return async (dispatch: any) => {
    dispatch(setLoading(true));
    try {
      const { getAllCollections } = await import('@/services/quizBookmarkStorage');
      const collections = await getAllCollections();
      dispatch({
        type: 'BOOKMARK_COLLECTIONS_LOADED',
        payload: collections,
      });
    } catch (error) {
      dispatch(setError(error.message));
    } finally {
      dispatch(setLoading(false));
    }
  };
};
