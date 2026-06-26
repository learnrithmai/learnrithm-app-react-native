/**
 * Quiz Bookmark Storage Service Tests
 *
 * Comprehensive test suite for bookmark storage functionality using TDD.
 */

import {
  getAllBookmarks,
  getBookmarkById,
  getBookmarksByQuestionId,
  addBookmark,
  updateBookmark,
  removeBookmark,
  bulkAddBookmarks,
  bulkRemoveBookmarks,
  getAllCollections,
  getCollectionById,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookmarkToCollection,
  removeBookmarkFromCollection,
  exportBookmarks,
  importBookmarks,
  clearAllBookmarks,
  getStorageStats,
  BookmarkStorageError,
} from '../quizBookmarkStorage';
import { QuizQuestionBookmark, BookmarkCollection } from '@/types/quizBookmarks';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}));

const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

describe('QuizBookmarkStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await clearAllBookmarks();
  });

  // ============================================================================
  // BOOKMARK CRUD TESTS
  // ============================================================================

  describe('Bookmark CRUD Operations', () => {
    const mockBookmarkData = {
      questionId: 'q1',
      quizId: 'quiz1',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: '4',
      explanation: '2 + 2 = 4',
      difficulty: 'easy' as const,
      topic: 'Mathematics',
      subject: 'Math',
      points: 10,
    };

    describe('getAllBookmarks', () => {
      it('should return empty array when no bookmarks exist', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(null);
        const result = await getAllBookmarks();
        expect(result).toEqual([]);
      });

      it('should return all bookmarks', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            ...mockBookmarkData,
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(bookmarks));

        const result = await getAllBookmarks();
        expect(result).toEqual(bookmarks);
      });

      it('should throw BookmarkStorageError on failure', async () => {
        mockAsyncStorage.getItem.mockRejectedValue(new Error('Storage error'));

        await expect(getAllBookmarks()).rejects.toThrow(BookmarkStorageError);
      });
    });

    describe('getBookmarkById', () => {
      it('should return bookmark by ID', async () => {
        const bookmark: QuizQuestionBookmark = {
          ...mockBookmarkData,
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([bookmark]));

        const result = await getBookmarkById('b1');
        expect(result).toEqual(bookmark);
      });

      it('should return null when bookmark not found', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

        const result = await getBookmarkById('nonexistent');
        expect(result).toBeNull();
      });
    });

    describe('getBookmarksByQuestionId', () => {
      it('should return bookmarks for specific question', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            ...mockBookmarkData,
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
          {
            ...mockBookmarkData,
            id: 'b2',
            questionId: 'q2',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(bookmarks));

        const result = await getBookmarksByQuestionId('q1');
        expect(result).toHaveLength(1);
        expect(result[0].questionId).toBe('q1');
      });
    });

    describe('addBookmark', () => {
      it('should add new bookmark successfully', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const result = await addBookmark(mockBookmarkData);

        expect(result.questionId).toBe(mockBookmarkData.questionId);
        expect(result.id).toBeDefined();
        expect(result.bookmarkedAt).toBeDefined();
        expect(result.reviewCount).toBe(0);
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });

      it('should throw error when bookmark already exists', async () => {
        const existingBookmark: QuizQuestionBookmark = {
          ...mockBookmarkData,
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([existingBookmark]));

        await expect(addBookmark(mockBookmarkData)).rejects.toThrow(BookmarkStorageError);
        await expect(addBookmark(mockBookmarkData)).rejects.toThrow('Bookmark already exists');
      });

      it('should generate unique bookmark ID', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const bookmark1 = await addBookmark(mockBookmarkData);
        const bookmark2 = await addBookmark({
          ...mockBookmarkData,
          questionId: 'q2',
        });

        expect(bookmark1.id).not.toBe(bookmark2.id);
      });
    });

    describe('updateBookmark', () => {
      it('should update bookmark successfully', async () => {
        const bookmark: QuizQuestionBookmark = {
          ...mockBookmarkData,
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([bookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const updates = { notes: 'Important question', reviewCount: 1 };
        const result = await updateBookmark('b1', updates);

        expect(result.notes).toBe(updates.notes);
        expect(result.reviewCount).toBe(updates.reviewCount);
        expect(result.id).toBe('b1');
      });

      it('should throw error when bookmark not found', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

        await expect(updateBookmark('nonexistent', { notes: 'test' })).rejects.toThrow(
          BookmarkStorageError
        );
      });
    });

    describe('removeBookmark', () => {
      it('should remove bookmark successfully', async () => {
        const bookmark: QuizQuestionBookmark = {
          ...mockBookmarkData,
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([bookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        await removeBookmark('b1');
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });

      it('should throw error when bookmark not found', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

        await expect(removeBookmark('nonexistent')).rejects.toThrow(BookmarkStorageError);
      });
    });

    describe('bulkAddBookmarks', () => {
      it('should add multiple bookmarks successfully', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const bookmarksToAdd = [
          mockBookmarkData,
          { ...mockBookmarkData, questionId: 'q2' },
          { ...mockBookmarkData, questionId: 'q3' },
        ];

        const result = await bulkAddBookmarks(bookmarksToAdd);
        expect(result).toHaveLength(3);
      });

      it('should skip duplicate bookmarks', async () => {
        const existingBookmark: QuizQuestionBookmark = {
          ...mockBookmarkData,
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([existingBookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const result = await bulkAddBookmarks([mockBookmarkData]);
        expect(result).toHaveLength(0); // Should skip duplicate
      });
    });

    describe('bulkRemoveBookmarks', () => {
      it('should remove multiple bookmarks successfully', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            ...mockBookmarkData,
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
          {
            ...mockBookmarkData,
            id: 'b2',
            questionId: 'q2',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(bookmarks));
        mockAsyncStorage.setItem.mockResolvedValue();

        await bulkRemoveBookmarks(['b1', 'b2']);
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });
    });
  });

  // ============================================================================
  // COLLECTION TESTS
  // ============================================================================

  describe('Collection Operations', () => {
    const mockCollectionData = {
      name: 'Math Questions',
      description: 'Important math questions',
      topic: 'Mathematics',
      subject: 'Math',
      bookmarkIds: [],
      isPublic: false,
    };

    describe('getAllCollections', () => {
      it('should return empty array when no collections exist', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(null);
        const result = await getAllCollections();
        expect(result).toEqual([]);
      });

      it('should return all collections', async () => {
        const collections: BookmarkCollection[] = [
          {
            ...mockCollectionData,
            id: 'c1',
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
        ];
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify(collections));

        const result = await getAllCollections();
        expect(result).toEqual(collections);
      });
    });

    describe('getCollectionById', () => {
      it('should return collection by ID', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([collection]));

        const result = await getCollectionById('c1');
        expect(result).toEqual(collection);
      });

      it('should return null when collection not found', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));

        const result = await getCollectionById('nonexistent');
        expect(result).toBeNull();
      });
    });

    describe('createCollection', () => {
      it('should create new collection successfully', async () => {
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const result = await createCollection(mockCollectionData);

        expect(result.name).toBe(mockCollectionData.name);
        expect(result.id).toBeDefined();
        expect(result.createdAt).toBeDefined();
        expect(result.updatedAt).toBeDefined();
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });
    });

    describe('updateCollection', () => {
      it('should update collection successfully', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([collection]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const updates = { name: 'Updated Name', description: 'Updated description' };
        const result = await updateCollection('c1', updates);

        expect(result.name).toBe(updates.name);
        expect(result.description).toBe(updates.description);
        expect(result.updatedAt).toBeDefined();
      });
    });

    describe('deleteCollection', () => {
      it('should delete collection successfully', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        const bookmark: QuizQuestionBookmark = {
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
          collectionId: 'c1',
        };

        mockAsyncStorage.getItem
          .mockResolvedValueOnce(JSON.stringify([collection]))
          .mockResolvedValueOnce(JSON.stringify([bookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        await deleteCollection('c1');
        expect(mockAsyncStorage.setItem).toHaveBeenCalledTimes(2);
      });
    });

    describe('addBookmarkToCollection', () => {
      it('should add bookmark to collection successfully', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          bookmarkIds: [],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        const bookmark: QuizQuestionBookmark = {
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };

        mockAsyncStorage.getItem
          .mockResolvedValueOnce(JSON.stringify([collection]))
          .mockResolvedValueOnce(JSON.stringify([bookmark]))
          .mockResolvedValueOnce(JSON.stringify([bookmark]))
          .mockResolvedValueOnce(JSON.stringify([collection]));
        mockAsyncStorage.setItem.mockResolvedValue();

        await addBookmarkToCollection('b1', 'c1');
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });

      it('should throw error when bookmark already in collection', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          bookmarkIds: ['b1'],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        const bookmark: QuizQuestionBookmark = {
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
          collectionId: 'c1',
        };

        mockAsyncStorage.getItem
          .mockResolvedValueOnce(JSON.stringify([collection]))
          .mockResolvedValueOnce(JSON.stringify([bookmark]));

        await expect(addBookmarkToCollection('b1', 'c1')).rejects.toThrow(
          'Bookmark already in collection'
        );
      });
    });

    describe('removeBookmarkFromCollection', () => {
      it('should remove bookmark from collection successfully', async () => {
        const collection: BookmarkCollection = {
          ...mockCollectionData,
          id: 'c1',
          bookmarkIds: ['b1'],
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        const bookmark: QuizQuestionBookmark = {
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
          collectionId: 'c1',
        };

        // Simplified mock setup
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([collection]));
        // Then for subsequent calls return bookmark data
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([bookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        await removeBookmarkFromCollection('b1', 'c1');
        expect(mockAsyncStorage.setItem).toHaveBeenCalled();
      });
    });
  });

  // ============================================================================
  // IMPORT/EXPORT TESTS
  // ============================================================================

  describe('Import/Export Operations', () => {
    describe('exportBookmarks', () => {
      it('should export bookmarks without collections', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            questionId: 'q1',
            quizId: 'quiz1',
            question: 'Test',
            options: ['A', 'B'],
            correctAnswer: 'A',
            difficulty: 'easy',
            topic: 'Math',
            subject: 'Math',
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        mockAsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(bookmarks));
        mockAsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify([]));

        const result = await exportBookmarks(false);

        expect(result.version).toBeDefined();
        expect(result.bookmarks).toHaveLength(1);
        expect(result.collections).toBeUndefined();
        expect(result.metadata.totalBookmarks).toBe(1);
      });

      it('should export bookmarks with collections', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            questionId: 'q1',
            quizId: 'quiz1',
            question: 'Test',
            options: ['A', 'B'],
            correctAnswer: 'A',
            difficulty: 'easy',
            topic: 'Math',
            subject: 'Math',
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        const collections: BookmarkCollection[] = [
          {
            id: 'c1',
            name: 'Test Collection',
            bookmarkIds: ['b1'],
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
            isPublic: false,
          },
        ];

        mockAsyncStorage.getItem
          .mockResolvedValueOnce(JSON.stringify(bookmarks))
          .mockResolvedValueOnce(JSON.stringify(collections));

        const result = await exportBookmarks(true);

        expect(result.bookmarks).toHaveLength(1);
        expect(result.collections).toHaveLength(1);
        expect(result.metadata.totalCollections).toBe(1);
      });
    });

    describe('importBookmarks', () => {
      it('should import bookmarks successfully', async () => {
        const exportData = {
          version: '1.0',
          exportDate: '2024-01-01T00:00:00.000Z',
          bookmarks: [
            {
              questionId: 'q1',
              quizId: 'quiz1',
              question: 'Test',
              options: ['A', 'B'],
              correctAnswer: 'A',
              difficulty: 'easy',
              id: 'b1',
              bookmarkedAt: '2024-01-01T00:00:00.000Z',
              reviewCount: 0,
            },
          ],
          metadata: {
            totalBookmarks: 1,
            totalCollections: 0,
            topics: [],
            subjects: [],
          },
        };

        // Mock getAllBookmarks calls
        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const result = await importBookmarks(exportData);

        expect(result.success).toBe(true);
        expect(result.bookmarksImported).toBeGreaterThan(0);
        expect(result.errors).toHaveLength(0);
      });

      it('should skip duplicate bookmarks', async () => {
        const existingBookmark: QuizQuestionBookmark = {
          questionId: 'q1',
          quizId: 'quiz1',
          question: 'Test',
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'easy',
          id: 'b1',
          bookmarkedAt: '2024-01-01T00:00:00.000Z',
          reviewCount: 0,
        };

        const exportData = {
          version: '1.0',
          exportDate: '2024-01-01T00:00:00.000Z',
          bookmarks: [existingBookmark],
          metadata: {
            totalBookmarks: 1,
            totalCollections: 0,
            topics: [],
            subjects: [],
          },
        };

        mockAsyncStorage.getItem.mockResolvedValue(JSON.stringify([existingBookmark]));
        mockAsyncStorage.setItem.mockResolvedValue();

        const result = await importBookmarks(exportData);

        expect(result.bookmarksImported).toBe(0);
        expect(result.duplicatesSkipped).toBe(1);
      });
    });
  });

  // ============================================================================
  // UTILITY TESTS
  // ============================================================================

  describe('Utility Functions', () => {
    describe('getStorageStats', () => {
      it('should return storage statistics', async () => {
        const bookmarks: QuizQuestionBookmark[] = [
          {
            questionId: 'q1',
            quizId: 'quiz1',
            question: 'Test',
            options: ['A', 'B'],
            correctAnswer: 'A',
            difficulty: 'easy',
            id: 'b1',
            bookmarkedAt: '2024-01-01T00:00:00.000Z',
            reviewCount: 0,
          },
        ];
        const collections: BookmarkCollection[] = [
          {
            id: 'c1',
            name: 'Test Collection',
            bookmarkIds: ['b1'],
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
            isPublic: false,
          },
        ];

        mockAsyncStorage.getItem
          .mockResolvedValueOnce(JSON.stringify(bookmarks))
          .mockResolvedValueOnce(JSON.stringify(collections));

        const result = await getStorageStats();

        expect(result.bookmarkCount).toBe(1);
        expect(result.collectionCount).toBe(1);
        expect(result.storageSize).toBeGreaterThan(0);
      });
    });

    describe('clearAllBookmarks', () => {
      it('should clear all bookmarks and collections', async () => {
        mockAsyncStorage.removeItem.mockResolvedValue();

        await clearAllBookmarks();

        expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith('quiz_bookmarks');
        expect(mockAsyncStorage.removeItem).toHaveBeenCalledWith('quiz_bookmark_collections');
      });
    });
  });
});
