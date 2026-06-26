/**
 * Quiz Bookmarks Hook
 *
 * React hook for managing quiz question bookmarks.
 * Provides CRUD operations, filtering, sorting, and export functionality.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
  BookmarkFilters,
  BookmarkSortOption,
  BookmarkExport,
  BookmarkImportResult,
} from '@/types/quizBookmarks';
import {
  getAllBookmarks,
  getBookmarkById,
  addBookmark,
  updateBookmark,
  removeBookmark,
  bulkAddBookmarks,
  bulkRemoveBookmarks,
  getAllCollections,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookmarkToCollection,
  removeBookmarkFromCollection,
  exportBookmarks,
  importBookmarks,
  clearAllBookmarks,
  BookmarkStorageError,
} from '@/services/quizBookmarkStorage';
import {
  filterBookmarks,
  sortBookmarks,
  groupBookmarksByTopic,
  groupBookmarksByCollection,
} from '@/utils/quizBookmarkUtils';

interface UseBookmarksResult {
  // State
  bookmarks: QuizQuestionBookmark[];
  collections: BookmarkCollection[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  filters: BookmarkFilters;
  sortBy: BookmarkSortOption;

  // Bookmark CRUD
  loadBookmarks: () => Promise<void>;
  addNewBookmark: (bookmark: Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>) => Promise<QuizQuestionBookmark>;
  updateExistingBookmark: (bookmarkId: string, updates: Partial<QuizQuestionBookmark>) => Promise<QuizQuestionBookmark>;
  removeBookmarkById: (bookmarkId: string) => Promise<void>;
  bulkAddNewBookmarks: (bookmarks: Array<Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>>) => Promise<QuizQuestionBookmark[]>;
  bulkRemoveBookmarksById: (bookmarkIds: string[]) => Promise<void>;

  // Collection management
  loadCollections: () => Promise<void>;
  createNewCollection: (collection: Omit<BookmarkCollection, 'id' | 'createdAt' | 'updatedAt' | 'bookmarkIds'>) => Promise<BookmarkCollection>;
  updateExistingCollection: (collectionId: string, updates: Partial<BookmarkCollection>) => Promise<BookmarkCollection>;
  deleteCollectionById: (collectionId: string) => Promise<void>;
  addBookmarkToCollectionById: (collectionId: string, bookmarkId: string) => Promise<void>;
  removeBookmarkFromCollectionById: (collectionId: string, bookmarkId: string) => Promise<void>;

  // Filtering and sorting
  setSearchQuery: (query: string) => void;
  setFilters: (filters: BookmarkFilters) => void;
  setSortBy: (sortBy: BookmarkSortOption) => void;
  clearFilters: () => void;
  getFilteredBookmarks: () => QuizQuestionBookmark[];
  getBookmarksByTopic: (topic: string) => QuizQuestionBookmark[];
  getBookmarksByCollection: (collectionId: string) => QuizQuestionBookmark[];

  // Export/Import
  exportAllBookmarks: (includeCollections?: boolean) => Promise<BookmarkExport>;
  importBookmarksData: (data: BookmarkExport) => Promise<BookmarkImportResult>;
  clearAllData: () => Promise<void>;

  // Utility
  isBookmarked: (questionId: string | number, quizId: string) => boolean;
  getBookmarkById: (bookmarkId: string) => Promise<QuizQuestionBookmark | null>;
  refresh: () => Promise<void>;
}

export function useBookmarks(): UseBookmarksResult {
  const [bookmarks, setBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [collections, setCollections] = useState<BookmarkCollection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFiltersState] = useState<BookmarkFilters>({});
  const [sortBy, setSortByState] = useState<BookmarkSortOption>('recent');

  // Load bookmarks on mount
  useEffect(() => {
    loadBookmarks();
    loadCollections();
  }, []);

  // Load all bookmarks
  const loadBookmarks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const loadedBookmarks = await getAllBookmarks();
      setBookmarks(loadedBookmarks);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load bookmarks';
      setError(message);
      console.error('[useBookmarks] Load error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load all collections
  const loadCollections = useCallback(async () => {
    try {
      const loadedCollections = await getAllCollections();
      setCollections(loadedCollections);
    } catch (err) {
      console.error('[useBookmarks] Load collections error:', err);
    }
  }, []);

  // Add new bookmark
  const addNewBookmark = useCallback(
    async (bookmark: Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>) => {
      setIsLoading(true);
      setError(null);
      try {
        const newBookmark = await addBookmark(bookmark);
        setBookmarks((prev) => [...prev, newBookmark]);
        return newBookmark;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to add bookmark';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Update existing bookmark
  const updateExistingBookmark = useCallback(
    async (bookmarkId: string, updates: Partial<QuizQuestionBookmark>) => {
      setIsLoading(true);
      setError(null);
      try {
        const updatedBookmark = await updateBookmark(bookmarkId, updates);
        setBookmarks((prev) =>
          prev.map((b) => (b.id === bookmarkId ? updatedBookmark : b))
        );
        return updatedBookmark;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update bookmark';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Remove bookmark
  const removeBookmarkById = useCallback(async (bookmarkId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await removeBookmark(bookmarkId);
      setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to remove bookmark';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Bulk add bookmarks
  const bulkAddNewBookmarks = useCallback(
    async (
      bookmarksData: Array<Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>>
    ) => {
      setIsLoading(true);
      setError(null);
      try {
        const newBookmarks = await bulkAddBookmarks(bookmarksData);
        setBookmarks((prev) => [...prev, ...newBookmarks]);
        return newBookmarks;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to bulk add bookmarks';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Bulk remove bookmarks
  const bulkRemoveBookmarksById = useCallback(async (bookmarkIds: string[]) => {
    setIsLoading(true);
    setError(null);
    try {
      await bulkRemoveBookmarks(bookmarkIds);
      setBookmarks((prev) => prev.filter((b) => !bookmarkIds.includes(b.id)));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to bulk remove bookmarks';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Create collection
  const createNewCollection = useCallback(
    async (
      collection: Omit<BookmarkCollection, 'id' | 'createdAt' | 'updatedAt' | 'bookmarkIds'>
    ) => {
      setIsLoading(true);
      setError(null);
      try {
        const newCollection = await createCollection(collection);
        setCollections((prev) => [...prev, newCollection]);
        return newCollection;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create collection';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Update collection
  const updateExistingCollection = useCallback(
    async (collectionId: string, updates: Partial<BookmarkCollection>) => {
      setIsLoading(true);
      setError(null);
      try {
        const updatedCollection = await updateCollection(collectionId, updates);
        setCollections((prev) =>
          prev.map((c) => (c.id === collectionId ? updatedCollection : c))
        );
        return updatedCollection;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update collection';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Delete collection
  const deleteCollectionById = useCallback(async (collectionId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await deleteCollection(collectionId);
      setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete collection';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Add bookmark to collection
  const addBookmarkToCollectionById = useCallback(
    async (collectionId: string, bookmarkId: string) => {
      setIsLoading(true);
      setError(null);
      try {
        await addBookmarkToCollection(collectionId, bookmarkId);
        // Reload collections to get updated bookmarkIds
        await loadCollections();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to add bookmark to collection';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [loadCollections]
  );

  // Remove bookmark from collection
  const removeBookmarkFromCollectionById = useCallback(
    async (collectionId: string, bookmarkId: string) => {
      setIsLoading(true);
      setError(null);
      try {
        await removeBookmarkFromCollection(collectionId, bookmarkId);
        // Reload collections to get updated bookmarkIds
        await loadCollections();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remove bookmark from collection';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [loadCollections]
  );

  // Set filters
  const setFilters = useCallback((newFilters: BookmarkFilters) => {
    setFiltersState(newFilters);
  }, []);

  // Clear filters
  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setFiltersState({});
    setSortByState('recent');
  }, []);

  // Get filtered bookmarks
  const getFilteredBookmarks = useCallback((): QuizQuestionBookmark[] => {
    const filtered = filterBookmarks(bookmarks, {
      ...filters,
      searchQuery,
    });
    return sortBookmarks(filtered, sortBy);
  }, [bookmarks, filters, searchQuery, sortBy]);

  // Get bookmarks by topic
  const getBookmarksByTopic = useCallback(
    (topic: string): QuizQuestionBookmark[] => {
      return groupBookmarksByTopic(bookmarks)[topic] || [];
    },
    [bookmarks]
  );

  // Get bookmarks by collection
  const getBookmarksByCollection = useCallback(
    (collectionId: string): QuizQuestionBookmark[] => {
      return groupBookmarksByCollection(bookmarks, collections)[collectionId] || [];
    },
    [bookmarks, collections]
  );

  // Export bookmarks
  const exportAllBookmarks = useCallback(
    async (includeCollections = true): Promise<BookmarkExport> => {
      setIsLoading(true);
      setError(null);
      try {
        const exported = await exportBookmarks(includeCollections);
        return exported;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to export bookmarks';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Import bookmarks
  const importBookmarksData = useCallback(
    async (data: BookmarkExport): Promise<BookmarkImportResult> => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await importBookmarks(data);
        // Reload bookmarks and collections after import
        await loadBookmarks();
        await loadCollections();
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to import bookmarks';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [loadBookmarks, loadCollections]
  );

  // Clear all data
  const clearAllData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await clearAllBookmarks();
      setBookmarks([]);
      setCollections([]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to clear data';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Check if question is bookmarked
  const isBookmarked = useCallback(
    (questionId: string | number, quizId: string): boolean => {
      return bookmarks.some(
        (b) => b.questionId === questionId && b.quizId === quizId
      );
    },
    [bookmarks]
  );

  // Get bookmark by ID
  const getBookmarkByIdCallback = useCallback(
    async (bookmarkId: string): Promise<QuizQuestionBookmark | null> => {
      try {
        return await getBookmarkById(bookmarkId);
      } catch (err) {
        console.error('[useBookmarks] Get bookmark error:', err);
        return null;
      }
    },
    []
  );

  // Refresh all data
  const refresh = useCallback(async () => {
    await Promise.all([loadBookmarks(), loadCollections()]);
  }, [loadBookmarks, loadCollections]);

  return {
    // State
    bookmarks,
    collections,
    isLoading,
    error,
    searchQuery,
    filters,
    sortBy,

    // Bookmark CRUD
    loadBookmarks,
    addNewBookmark,
    updateExistingBookmark,
    removeBookmarkById,
    bulkAddNewBookmarks,
    bulkRemoveBookmarksById,

    // Collection management
    loadCollections,
    createNewCollection,
    updateExistingCollection,
    deleteCollectionById,
    addBookmarkToCollectionById,
    removeBookmarkFromCollectionById,

    // Filtering and sorting
    setSearchQuery,
    setFilters,
    setSortBy: setSortByState,
    clearFilters,
    getFilteredBookmarks,
    getBookmarksByTopic,
    getBookmarksByCollection,

    // Export/Import
    exportAllBookmarks,
    importBookmarksData,
    clearAllData,

    // Utility
    isBookmarked,
    getBookmarkById: getBookmarkByIdCallback,
    refresh,
  };
}