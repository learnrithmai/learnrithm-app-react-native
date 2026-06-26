/**
 * Quiz Question Bookmark Storage Service
 *
 * Provides AsyncStorage-based persistence for quiz question bookmarks.
 * Handles CRUD operations for bookmarks and collections.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
  BookmarkExport,
  BookmarkImportResult,
} from '@/types/quizBookmarks';

// ============================================================================
// STORAGE KEYS
// ============================================================================

const STORAGE_KEYS = {
  BOOKMARKS: 'quiz_bookmarks',
  COLLECTIONS: 'quiz_bookmark_collections',
  VERSION: 'quiz_bookmarks_version',
} as const;

const CURRENT_VERSION = '1.0';

// ============================================================================
// ERROR TYPES
// ============================================================================

export class BookmarkStorageError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'BookmarkStorageError';
  }
}

// ============================================================================
// BOOKMARK CRUD OPERATIONS
// ============================================================================

/**
 * Get all bookmarks from storage
 */
export async function getAllBookmarks(): Promise<QuizQuestionBookmark[]> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.BOOKMARKS);
    if (!stored) {
      return [];
    }
    const bookmarks = JSON.parse(stored);
    return bookmarks || [];
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to load bookmarks',
      'LOAD_BOOKMARKS_ERROR'
    );
  }
}

/**
 * Get a specific bookmark by ID
 */
export async function getBookmarkById(
  bookmarkId: string
): Promise<QuizQuestionBookmark | null> {
  try {
    const bookmarks = await getAllBookmarks();
    return bookmarks.find((b) => b.id === bookmarkId) || null;
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to get bookmark',
      'GET_BOOKMARK_ERROR'
    );
  }
}

/**
 * Get bookmarks by question ID
 */
export async function getBookmarksByQuestionId(
  questionId: string | number
): Promise<QuizQuestionBookmark[]> {
  try {
    const bookmarks = await getAllBookmarks();
    return bookmarks.filter((b) => b.questionId === questionId);
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to get bookmarks by question',
      'GET_BOOKMARKS_BY_QUESTION_ERROR'
    );
  }
}

/**
 * Add a new bookmark
 */
export async function addBookmark(
  bookmark: Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>
): Promise<QuizQuestionBookmark> {
  try {
    const bookmarks = await getAllBookmarks();

    // Check if bookmark already exists
    const existing = bookmarks.find(
      (b) => b.questionId === bookmark.questionId && b.quizId === bookmark.quizId
    );

    if (existing) {
      throw new BookmarkStorageError(
        'Bookmark already exists for this question',
        'BOOKMARK_EXISTS'
      );
    }

    const newBookmark: QuizQuestionBookmark = {
      ...bookmark,
      id: generateBookmarkId(),
      bookmarkedAt: new Date().toISOString(),
      reviewCount: 0,
    };

    bookmarks.push(newBookmark);
    await saveBookmarks(bookmarks);

    return newBookmark;
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to add bookmark',
      'ADD_BOOKMARK_ERROR'
    );
  }
}

/**
 * Update an existing bookmark
 */
export async function updateBookmark(
  bookmarkId: string,
  updates: Partial<QuizQuestionBookmark>
): Promise<QuizQuestionBookmark> {
  try {
    const bookmarks = await getAllBookmarks();
    const index = bookmarks.findIndex((b) => b.id === bookmarkId);

    if (index === -1) {
      throw new BookmarkStorageError(
        'Bookmark not found',
        'BOOKMARK_NOT_FOUND'
      );
    }

    bookmarks[index] = {
      ...bookmarks[index],
      ...updates,
      id: bookmarkId, // Preserve ID
    };

    await saveBookmarks(bookmarks);
    return bookmarks[index];
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to update bookmark',
      'UPDATE_BOOKMARK_ERROR'
    );
  }
}

/**
 * Remove a bookmark
 */
export async function removeBookmark(bookmarkId: string): Promise<void> {
  try {
    const bookmarks = await getAllBookmarks();
    const filtered = bookmarks.filter((b) => b.id !== bookmarkId);

    if (filtered.length === bookmarks.length) {
      throw new BookmarkStorageError(
        'Bookmark not found',
        'BOOKMARK_NOT_FOUND'
      );
    }

    await saveBookmarks(filtered);
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to remove bookmark',
      'REMOVE_BOOKMARK_ERROR'
    );
  }
}

/**
 * Bulk add bookmarks
 */
export async function bulkAddBookmarks(
  bookmarks: Array<Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>>
): Promise<QuizQuestionBookmark[]> {
  try {
    const existingBookmarks = await getAllBookmarks();
    const newBookmarks: QuizQuestionBookmark[] = [];

    for (const bookmarkData of bookmarks) {
      // Check for duplicates
      const exists = existingBookmarks.some(
        (b) => b.questionId === bookmarkData.questionId && b.quizId === bookmarkData.quizId
      );

      if (!exists) {
        const newBookmark: QuizQuestionBookmark = {
          ...bookmarkData,
          id: generateBookmarkId(),
          bookmarkedAt: new Date().toISOString(),
          reviewCount: 0,
        };
        newBookmarks.push(newBookmark);
        existingBookmarks.push(newBookmark);
      }
    }

    await saveBookmarks(existingBookmarks);
    return newBookmarks;
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to bulk add bookmarks',
      'BULK_ADD_BOOKMARKS_ERROR'
    );
  }
}

/**
 * Bulk remove bookmarks
 */
export async function bulkRemoveBookmarks(bookmarkIds: string[]): Promise<void> {
  try {
    const bookmarks = await getAllBookmarks();
    const filtered = bookmarks.filter((b) => !bookmarkIds.includes(b.id));

    await saveBookmarks(filtered);
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to bulk remove bookmarks',
      'BULK_REMOVE_BOOKMARKS_ERROR'
    );
  }
}

// ============================================================================
// BOOKMARK COLLECTION OPERATIONS
// ============================================================================

/**
 * Get all collections
 */
export async function getAllCollections(): Promise<BookmarkCollection[]> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.COLLECTIONS);
    if (!stored) {
      return [];
    }
    const collections = JSON.parse(stored);
    return collections || [];
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to load collections',
      'LOAD_COLLECTIONS_ERROR'
    );
  }
}

/**
 * Get a specific collection by ID
 */
export async function getCollectionById(
  collectionId: string
): Promise<BookmarkCollection | null> {
  try {
    const collections = await getAllCollections();
    return collections.find((c) => c.id === collectionId) || null;
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to get collection',
      'GET_COLLECTION_ERROR'
    );
  }
}

/**
 * Create a new collection
 */
export async function createCollection(
  collection: Omit<BookmarkCollection, 'id' | 'createdAt' | 'updatedAt'>
): Promise<BookmarkCollection> {
  try {
    const collections = await getAllCollections();
    const now = new Date().toISOString();

    const newCollection: BookmarkCollection = {
      ...collection,
      id: generateCollectionId(),
      createdAt: now,
      updatedAt: now,
    };

    collections.push(newCollection);
    await saveCollections(collections);

    return newCollection;
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to create collection',
      'CREATE_COLLECTION_ERROR'
    );
  }
}

/**
 * Update a collection
 */
export async function updateCollection(
  collectionId: string,
  updates: Partial<Omit<BookmarkCollection, 'id' | 'createdAt'>>
): Promise<BookmarkCollection> {
  try {
    const collections = await getAllCollections();
    const index = collections.findIndex((c) => c.id === collectionId);

    if (index === -1) {
      throw new BookmarkStorageError(
        'Collection not found',
        'COLLECTION_NOT_FOUND'
      );
    }

    collections[index] = {
      ...collections[index],
      ...updates,
      id: collectionId,
      updatedAt: new Date().toISOString(),
    };

    await saveCollections(collections);
    return collections[index];
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to update collection',
      'UPDATE_COLLECTION_ERROR'
    );
  }
}

/**
 * Delete a collection
 */
export async function deleteCollection(collectionId: string): Promise<void> {
  try {
    const collections = await getAllCollections();
    const filtered = collections.filter((c) => c.id !== collectionId);

    if (filtered.length === collections.length) {
      throw new BookmarkStorageError(
        'Collection not found',
        'COLLECTION_NOT_FOUND'
      );
    }

    await saveCollections(filtered);

    // Remove collection reference from bookmarks
    const bookmarks = await getAllBookmarks();
    const updatedBookmarks = bookmarks.map((b) =>
      b.collectionId === collectionId ? { ...b, collectionId: undefined } : b
    );
    await saveBookmarks(updatedBookmarks);
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to delete collection',
      'DELETE_COLLECTION_ERROR'
    );
  }
}

/**
 * Add bookmark to collection
 */
export async function addBookmarkToCollection(
  bookmarkId: string,
  collectionId: string
): Promise<void> {
  try {
    const collection = await getCollectionById(collectionId);
    if (!collection) {
      throw new BookmarkStorageError(
        'Collection not found',
        'COLLECTION_NOT_FOUND'
      );
    }

    const bookmark = await getBookmarkById(bookmarkId);
    if (!bookmark) {
      throw new BookmarkStorageError(
        'Bookmark not found',
        'BOOKMARK_NOT_FOUND'
      );
    }

    if (collection.bookmarkIds.includes(bookmarkId)) {
      throw new BookmarkStorageError(
        'Bookmark already in collection',
        'BOOKMARK_ALREADY_IN_COLLECTION'
      );
    }

    // Update collection
    await updateCollection(collectionId, {
      bookmarkIds: [...collection.bookmarkIds, bookmarkId],
    });

    // Update bookmark
    await updateBookmark(bookmarkId, { collectionId });
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to add bookmark to collection',
      'ADD_TO_COLLECTION_ERROR'
    );
  }
}

/**
 * Remove bookmark from collection
 */
export async function removeBookmarkFromCollection(
  bookmarkId: string,
  collectionId: string
): Promise<void> {
  try {
    const collection = await getCollectionById(collectionId);
    if (!collection) {
      throw new BookmarkStorageError(
        'Collection not found',
        'COLLECTION_NOT_FOUND'
      );
    }

    await updateCollection(collectionId, {
      bookmarkIds: collection.bookmarkIds.filter((id) => id !== bookmarkId),
    });

    await updateBookmark(bookmarkId, { collectionId: undefined });
  } catch (error) {
    if (error instanceof BookmarkStorageError) {
      throw error;
    }
    throw new BookmarkStorageError(
      'Failed to remove bookmark from collection',
      'REMOVE_FROM_COLLECTION_ERROR'
    );
  }
}

// ============================================================================
// IMPORT/EXPORT OPERATIONS
// ============================================================================

/**
 * Export bookmarks and collections
 */
export async function exportBookmarks(
  includeCollections: boolean = true
): Promise<BookmarkExport> {
  try {
    const bookmarks = await getAllBookmarks();
    const collections = includeCollections ? await getAllCollections() : [];

    const topics = Array.from(
      new Set(bookmarks.map((b) => b.topic).filter(Boolean))
    ) as string[];
    const subjects = Array.from(
      new Set(bookmarks.map((b) => b.subject).filter(Boolean))
    ) as string[];

    return {
      version: CURRENT_VERSION,
      exportDate: new Date().toISOString(),
      bookmarks,
      collections: includeCollections ? collections : undefined,
      metadata: {
        totalBookmarks: bookmarks.length,
        totalCollections: collections.length,
        topics,
        subjects,
      },
    };
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to export bookmarks',
      'EXPORT_ERROR'
    );
  }
}

/**
 * Import bookmarks and collections
 */
export async function importBookmarks(
  data: BookmarkExport
): Promise<BookmarkImportResult> {
  try {
    const existingBookmarks = await getAllBookmarks();
    const existingCollections = await getAllCollections();

    let bookmarksImported = 0;
    let collectionsImported = 0;
    let duplicatesSkipped = 0;
    const errors: string[] = [];

    // Import bookmarks
    for (const bookmark of data.bookmarks) {
      try {
        const exists = existingBookmarks.some(
          (b) => b.questionId === bookmark.questionId && b.quizId === bookmark.quizId
        );

        if (!exists) {
          await addBookmark(bookmark);
          bookmarksImported++;
        } else {
          duplicatesSkipped++;
        }
      } catch (error) {
        errors.push(`Failed to import bookmark: ${error.message}`);
      }
    }

    // Import collections
    if (data.collections) {
      for (const collection of data.collections) {
        try {
          await createCollection(collection);
          collectionsImported++;
        } catch (error) {
          errors.push(`Failed to import collection: ${error.message}`);
        }
      }
    }

    return {
      success: errors.length === 0,
      bookmarksImported,
      collectionsImported,
      duplicatesSkipped,
      errors,
    };
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to import bookmarks',
      'IMPORT_ERROR'
    );
  }
}

/**
 * Clear all bookmarks and collections
 */
export async function clearAllBookmarks(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.BOOKMARKS);
    await AsyncStorage.removeItem(STORAGE_KEYS.COLLECTIONS);
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to clear bookmarks',
      'CLEAR_ERROR'
    );
  }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate unique bookmark ID
 */
function generateBookmarkId(): string {
  return `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate unique collection ID
 */
function generateCollectionId(): string {
  return `collection_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Save bookmarks to storage
 */
async function saveBookmarks(bookmarks: QuizQuestionBookmark[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarks));
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to save bookmarks',
      'SAVE_BOOKMARKS_ERROR'
    );
  }
}

/**
 * Save collections to storage
 */
async function saveCollections(collections: BookmarkCollection[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.COLLECTIONS, JSON.stringify(collections));
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to save collections',
      'SAVE_COLLECTIONS_ERROR'
    );
  }
}

/**
 * Get storage statistics
 */
export async function getStorageStats(): Promise<{
  bookmarkCount: number;
  collectionCount: number;
  storageSize: number;
}> {
  try {
    const bookmarks = await getAllBookmarks();
    const collections = await getAllCollections();

    const bookmarksData = await AsyncStorage.getItem(STORAGE_KEYS.BOOKMARKS);
    const collectionsData = await AsyncStorage.getItem(STORAGE_KEYS.COLLECTIONS);

    const storageSize =
      (bookmarksData?.length || 0) + (collectionsData?.length || 0);

    return {
      bookmarkCount: bookmarks.length,
      collectionCount: collections.length,
      storageSize,
    };
  } catch (error) {
    throw new BookmarkStorageError(
      'Failed to get storage stats',
      'STATS_ERROR'
    );
  }
}
