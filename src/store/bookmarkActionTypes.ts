/**
 * Quiz Bookmark Action Types
 *
 * Defines all action types for quiz question bookmark state management.
 * Follows Redux-style conventions for predictable state updates.
 */

// ============================================================================
// BOOKMARK CRUD ACTIONS
// ============================================================================

export const BOOKMARK_ADD = 'BOOKMARK_ADD';
export const BOOKMARK_REMOVE = 'BOOKMARK_REMOVE';
export const BOOKMARK_UPDATE = 'BOOKMARK_UPDATE';
export const BOOKMARK_BULK_ADD = 'BOOKMARK_BULK_ADD';
export const BOOKMARK_BULK_REMOVE = 'BOOKMARK_BULK_REMOVE';
export const BOOKMARK_SET_NOTES = 'BOOKMARK_SET_NOTES';
export const BOOKMARK_ADD_TAG = 'BOOKMARK_ADD_TAG';
export const BOOKMARK_REMOVE_TAG = 'BOOKMARK_REMOVE_TAG';
export const BOOKMARK_INCREMENT_REVIEW = 'BOOKMARK_INCREMENT_REVIEW';

// ============================================================================
// BOOKMARK COLLECTION ACTIONS
// ============================================================================

export const BOOKMARK_COLLECTION_CREATE = 'BOOKMARK_COLLECTION_CREATE';
export const BOOKMARK_COLLECTION_UPDATE = 'BOOKMARK_COLLECTION_UPDATE';
export const BOOKMARK_COLLECTION_DELETE = 'BOOKMARK_COLLECTION_DELETE';
export const BOOKMARK_COLLECTION_ADD_BOOKMARK = 'BOOKMARK_COLLECTION_ADD_BOOKMARK';
export const BOOKMARK_COLLECTION_REMOVE_BOOKMARK = 'BOOKMARK_COLLECTION_REMOVE_BOOKMARK';
export const BOOKMARK_COLLECTION_SET_ACTIVE = 'BOOKMARK_COLLECTION_SET_ACTIVE';

// ============================================================================
// BOOKMARK FILTER AND SORT ACTIONS
// ============================================================================

export const BOOKMARK_SET_SEARCH_QUERY = 'BOOKMARK_SET_SEARCH_QUERY';
export const BOOKMARK_SET_FILTER_TOPIC = 'BOOKMARK_SET_FILTER_TOPIC';
export const BOOKMARK_SET_FILTER_DIFFICULTY = 'BOOKMARK_SET_FILTER_DIFFICULTY';
export const BOOKMARK_SET_FILTER_SUBJECT = 'BOOKMARK_SET_FILTER_SUBJECT';
export const BOOKMARK_SET_SORT_BY = 'BOOKMARK_SET_SORT_BY';
export const BOOKMARK_CLEAR_FILTERS = 'BOOKMARK_CLEAR_FILTERS';

// ============================================================================
// BOOKMARK STATE ACTIONS
// ============================================================================

export const BOOKMARK_LOAD_START = 'BOOKMARK_LOAD_START';
export const BOOKMARK_LOAD_SUCCESS = 'BOOKMARK_LOAD_SUCCESS';
export const BOOKMARK_LOAD_ERROR = 'BOOKMARK_LOAD_ERROR';
export const BOOKMARK_SET_LOADING = 'BOOKMARK_SET_LOADING';
export const BOOKMARK_SET_ERROR = 'BOOKMARK_SET_ERROR';

// ============================================================================
// BOOKMARK IMPORT/EXPORT ACTIONS
// ============================================================================

export const BOOKMARK_EXPORT_START = 'BOOKMARK_EXPORT_START';
export const BOOKMARK_EXPORT_SUCCESS = 'BOOKMARK_EXPORT_SUCCESS';
export const BOOKMARK_EXPORT_ERROR = 'BOOKMARK_EXPORT_ERROR';
export const BOOKMARK_IMPORT_START = 'BOOKMARK_IMPORT_START';
export const BOOKMARK_IMPORT_SUCCESS = 'BOOKMARK_IMPORT_SUCCESS';
export const BOOKMARK_IMPORT_ERROR = 'BOOKMARK_IMPORT_ERROR';

// ============================================================================
// BOOKMARK SYNC ACTIONS (for future cloud sync)
// ============================================================================

export const BOOKMARK_SYNC_START = 'BOOKMARK_SYNC_START';
export const BOOKMARK_SYNC_SUCCESS = 'BOOKMARK_SYNC_SUCCESS';
export const BOOKMARK_SYNC_ERROR = 'BOOKMARK_SYNC_ERROR';
export const BOOKMARK_SYNC_CONFLICT = 'BOOKMARK_SYNC_CONFLICT';
