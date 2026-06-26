/**
 * useBookmarkCollections Hook
 *
 * Custom hook for managing bookmark collections state and operations.
 * Integrates with existing bookmark storage service and provides
 * a clean interface for components.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  BookmarkCollection,
  QuizQuestionBookmark,
  BookmarkCollectionStats,
} from '@/types/quizBookmarks';
import {
  getAllCollections,
  getAllBookmarks,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookmarkToCollection,
  removeBookmarkFromCollection,
  BookmarkStorageError,
} from '@/services/quizBookmarkStorage';

interface UseBookmarkCollectionsReturn {
  // State
  collections: BookmarkCollection[];
  bookmarks: QuizQuestionBookmark[];
  isLoading: boolean;
  error: string | null;

  // Actions
  refresh: () => Promise<void>;
  createNewCollection: (collection: Omit<BookmarkCollection, 'id' | 'createdAt' | 'updatedAt'>) => Promise<BookmarkCollection>;
  updateExistingCollection: (id: string, updates: Partial<BookmarkCollection>) => Promise<BookmarkCollection>;
  deleteExistingCollection: (id: string) => Promise<void>;
  moveBookmarkToCollection: (bookmarkId: string, collectionId: string) => Promise<void>;
  removeBookmarkFromCollectionById: (bookmarkId: string, collectionId: string) => Promise<void>;

  // Helpers
  getCollectionById: (id: string) => BookmarkCollection | undefined;
  getBookmarksByCollection: (collectionId: string) => QuizQuestionBookmark[];
  getCollectionStats: (collectionId: string) => BookmarkCollectionStats | null;
}

export function useBookmarkCollections(): UseBookmarkCollectionsReturn {
  const [collections, setCollections] = useState<BookmarkCollection[]>([]);
  const [bookmarks, setBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load data
  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [collectionsData, bookmarksData] = await Promise.all([
        getAllCollections(),
        getAllBookmarks(),
      ]);

      setCollections(collectionsData);
      setBookmarks(bookmarksData);
    } catch (err) {
      console.error('Failed to load bookmark data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load collections');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Create collection
  const createNewCollection = useCallback(
    async (
      collection: Omit<BookmarkCollection, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<BookmarkCollection> => {
      try {
        const newCollection = await createCollection(collection);
        await refresh(); // Refresh to ensure consistency
        return newCollection;
      } catch (err) {
        setError(err instanceof BookmarkStorageError ? err.message : 'Failed to create collection');
        throw err;
      }
    },
    [refresh]
  );

  // Update collection
  const updateExistingCollection = useCallback(
    async (id: string, updates: Partial<BookmarkCollection>): Promise<BookmarkCollection> => {
      try {
        const updatedCollection = await updateCollection(id, updates);
        await refresh(); // Refresh to ensure consistency
        return updatedCollection;
      } catch (err) {
        setError(err instanceof BookmarkStorageError ? err.message : 'Failed to update collection');
        throw err;
      }
    },
    [refresh]
  );

  // Delete collection
  const deleteExistingCollection = useCallback(
    async (id: string): Promise<void> => {
      try {
        await deleteCollection(id);
        await refresh(); // Refresh to ensure consistency
      } catch (err) {
        setError(err instanceof BookmarkStorageError ? err.message : 'Failed to delete collection');
        throw err;
      }
    },
    [refresh]
  );

  // Move bookmark to collection
  const moveBookmarkToCollection = useCallback(
    async (bookmarkId: string, collectionId: string): Promise<void> => {
      try {
        await addBookmarkToCollection(bookmarkId, collectionId);
        await refresh(); // Refresh to ensure consistency
      } catch (err) {
        setError(err instanceof BookmarkStorageError ? err.message : 'Failed to move bookmark');
        throw err;
      }
    },
    [refresh]
  );

  // Remove bookmark from collection
  const removeBookmarkFromCollectionById = useCallback(
    async (bookmarkId: string, collectionId: string): Promise<void> => {
      try {
        await removeBookmarkFromCollection(bookmarkId, collectionId);
        await refresh(); // Refresh to ensure consistency
      } catch (err) {
        setError(err instanceof BookmarkStorageError ? err.message : 'Failed to remove bookmark');
        throw err;
      }
    },
    [refresh]
  );

  // Helper: Get collection by ID
  const getCollectionById = useCallback(
    (id: string): BookmarkCollection | undefined => {
      return collections.find((collection) => collection.id === id);
    },
    [collections]
  );

  // Helper: Get bookmarks by collection
  const getBookmarksByCollection = useCallback(
    (collectionId: string): QuizQuestionBookmark[] => {
      const collection = collections.find((c) => c.id === collectionId);
      if (!collection) return [];

      return collection.bookmarkIds
        .map((id) => bookmarks.find((bookmark) => bookmark.id === id))
        .filter((bookmark): bookmark is QuizQuestionBookmark => bookmark !== undefined);
    },
    [collections, bookmarks]
  );

  // Helper: Get collection stats
  const getCollectionStats = useCallback(
    (collectionId: string): BookmarkCollectionStats | null => {
      const collection = collections.find((c) => c.id === collectionId);
      if (!collection) return null;

      const collectionBookmarks = collection.bookmarkIds
        .map((id) => bookmarks.find((bookmark) => bookmark.id === id))
        .filter((bookmark): bookmark is QuizQuestionBookmark => bookmark !== undefined);

      const topicCounts: Record<string, number> = {};
      const difficultyCounts: Record<string, number> = {};
      let totalPoints = 0;

      collectionBookmarks.forEach((bookmark) => {
        if (bookmark.topic) {
          topicCounts[bookmark.topic] = (topicCounts[bookmark.topic] || 0) + 1;
        }
        difficultyCounts[bookmark.difficulty] = (difficultyCounts[bookmark.difficulty] || 0) + 1;
        totalPoints += bookmark.points || 0;
      });

      return {
        totalBookmarks: collectionBookmarks.length,
        topicCounts,
        difficultyCounts,
        averagePoints: collectionBookmarks.length > 0 ? totalPoints / collectionBookmarks.length : 0,
        lastUpdated: collection.updatedAt,
      };
    },
    [collections, bookmarks]
  );

  return {
    // State
    collections,
    bookmarks,
    isLoading,
    error,

    // Actions
    refresh,
    createNewCollection,
    updateExistingCollection,
    deleteExistingCollection,
    moveBookmarkToCollection,
    removeBookmarkFromCollectionById,

    // Helpers
    getCollectionById,
    getBookmarksByCollection,
    getCollectionStats,
  };
}