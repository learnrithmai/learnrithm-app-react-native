/**
 * Tests for QuizOfflineStorage
 *
 * TDD approach for implementing quiz-specific offline storage with conflict resolution
 */

import { QuizOfflineStorage, QuizOfflineData, ConflictResolution } from '../quizOfflineStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
  clear: jest.fn(),
  getAllKeys: jest.fn(),
}));

describe('QuizOfflineStorage', () => {
  let storage: QuizOfflineStorage;
  const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    storage = new QuizOfflineStorage();
  });

  afterEach(async () => {
    await storage.clearAll();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await storage.initialize();
      expect(storage.isInitialized()).toBe(true);
    });

    it('should load existing offline data on initialization', async () => {
      const existingData: QuizOfflineData[] = [
        {
          quizId: 'quiz-1',
          sessionCode: 'CODE123',
          questions: [
            { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
          ],
          userAnswers: { q1: 'A' },
          timestamp: Date.now(),
          syncStatus: 'pending',
        },
      ];

      mockAsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(existingData));
      await storage.initialize();

      const allData = await storage.getAllOfflineData();
      expect(allData).toHaveLength(1);
      expect(allData[0].quizId).toBe('quiz-1');
    });
  });

  describe('Quiz Data Storage', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should save quiz data for offline use', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
          { id: 'q2', question: 'Question 2', options: ['C', 'D'], correctAnswer: 'C' },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      const retrieved = await storage.getQuizData('quiz-1');

      expect(retrieved).toEqual(quizData);
    });

    it('should update existing quiz data', async () => {
      const initialData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(initialData);

      // Update with new answers
      const updatedData = {
        ...initialData,
        userAnswers: { q1: 'A' },
      };

      await storage.saveQuizData(updatedData);
      const retrieved = await storage.getQuizData('quiz-1');

      expect(retrieved?.userAnswers).toEqual({ q1: 'A' });
    });

    it('should return null for non-existent quiz', async () => {
      const retrieved = await storage.getQuizData('non-existent');
      expect(retrieved).toBeNull();
    });

    it('should delete quiz data', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      await storage.deleteQuizData('quiz-1');

      const retrieved = await storage.getQuizData('quiz-1');
      expect(retrieved).toBeNull();
    });

    it('should get all offline data', async () => {
      const quiz1: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE1',
        questions: [{ id: 'q1', question: 'Q1', options: ['A'], correctAnswer: 'A' }],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const quiz2: QuizOfflineData = {
        quizId: 'quiz-2',
        sessionCode: 'CODE2',
        questions: [{ id: 'q2', question: 'Q2', options: ['B'], correctAnswer: 'B' }],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quiz1);
      await storage.saveQuizData(quiz2);

      const allData = await storage.getAllOfflineData();
      expect(allData).toHaveLength(2);
    });

    it('should get pending sync items', async () => {
      const quiz1: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE1',
        questions: [{ id: 'q1', question: 'Q1', options: ['A'], correctAnswer: 'A' }],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const quiz2: QuizOfflineData = {
        quizId: 'quiz-2',
        sessionCode: 'CODE2',
        questions: [{ id: 'q2', question: 'Q2', options: ['B'], correctAnswer: 'B' }],
        userAnswers: { q2: 'B' },
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      await storage.saveQuizData(quiz1);
      await storage.saveQuizData(quiz2);

      const pendingItems = await storage.getPendingSyncItems();
      expect(pendingItems).toHaveLength(1);
      expect(pendingItems[0].quizId).toBe('quiz-1');
    });

    it('should clear all offline data', async () => {
      const quiz1: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE1',
        questions: [{ id: 'q1', question: 'Q1', options: ['A'], correctAnswer: 'A' }],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quiz1);
      await storage.clearAll();

      const allData = await storage.getAllOfflineData();
      expect(allData).toHaveLength(0);
    });
  });

  describe('User Answers Management', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should save individual answer', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      await storage.saveAnswer('quiz-1', 'q1', 'A');

      const retrieved = await storage.getQuizData('quiz-1');
      expect(retrieved?.userAnswers['q1']).toBe('A');
    });

    it('should get answer for specific question', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);

      const answer = await storage.getAnswer('quiz-1', 'q1');
      expect(answer).toBe('A');
    });

    it('should return null for non-existent answer', async () => {
      const answer = await storage.getAnswer('quiz-1', 'q1');
      expect(answer).toBeNull();
    });
  });

  describe('Sync Status Management', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should update sync status to synced', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      await storage.updateSyncStatus('quiz-1', 'synced');

      const retrieved = await storage.getQuizData('quiz-1');
      expect(retrieved?.syncStatus).toBe('synced');
    });

    it('should update sync status to failed', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      await storage.updateSyncStatus('quiz-1', 'failed');

      const retrieved = await storage.getQuizData('quiz-1');
      expect(retrieved?.syncStatus).toBe('failed');
    });

    it('should get items by sync status', async () => {
      const quiz1: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE1',
        questions: [{ id: 'q1', question: 'Q1', options: ['A'], correctAnswer: 'A' }],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const quiz2: QuizOfflineData = {
        quizId: 'quiz-2',
        sessionCode: 'CODE2',
        questions: [{ id: 'q2', question: 'Q2', options: ['B'], correctAnswer: 'B' }],
        userAnswers: { q2: 'B' },
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const quiz3: QuizOfflineData = {
        quizId: 'quiz-3',
        sessionCode: 'CODE3',
        questions: [{ id: 'q3', question: 'Q3', options: ['C'], correctAnswer: 'C' }],
        userAnswers: { q3: 'C' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quiz1);
      await storage.saveQuizData(quiz2);
      await storage.saveQuizData(quiz3);

      const pendingItems = await storage.getItemsBySyncStatus('pending');
      expect(pendingItems).toHaveLength(2);

      const syncedItems = await storage.getItemsBySyncStatus('synced');
      expect(syncedItems).toHaveLength(1);
    });
  });

  describe('Conflict Resolution', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should resolve conflict by keeping latest timestamp', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now() - 1000, // Older
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'B' }, // Different answer
        timestamp: Date.now(), // Newer
        syncStatus: 'synced',
      };

      await storage.saveQuizData(localData);

      const resolution = await storage.resolveConflict(localData, remoteData, 'latest');
      expect(resolution.userAnswers['q1']).toBe('B'); // Should keep remote (newer)
    });

    it('should resolve conflict by keeping local version', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'B' },
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const resolution = await storage.resolveConflict(localData, remoteData, 'local');
      expect(resolution.userAnswers['q1']).toBe('A'); // Should keep local
    });

    it('should resolve conflict by keeping remote version', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'B' },
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const resolution = await storage.resolveConflict(localData, remoteData, 'remote');
      expect(resolution.userAnswers['q1']).toBe('B'); // Should keep remote
    });

    it('should merge answers when using manual merge', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
          { id: 'q2', question: 'Question 2', options: ['C', 'D'], correctAnswer: 'C' },
        ],
        userAnswers: { q1: 'A' }, // Only answered q1
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
          { id: 'q2', question: 'Question 2', options: ['C', 'D'], correctAnswer: 'C' },
        ],
        userAnswers: { q2: 'C' }, // Only answered q2
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const resolution = await storage.resolveConflict(localData, remoteData, 'manual');
      expect(resolution.userAnswers['q1']).toBe('A'); // From local
      expect(resolution.userAnswers['q2']).toBe('C'); // From remote
    });

    it('should detect conflicts correctly', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'B' }, // Different answer
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const hasConflict = await storage.hasConflict(localData, remoteData);
      expect(hasConflict).toBe(true);
    });

    it('should not detect conflict when answers are the same', async () => {
      const localData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const remoteData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' }, // Same answer
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      const hasConflict = await storage.hasConflict(localData, remoteData);
      expect(hasConflict).toBe(false);
    });
  });

  describe('Storage Statistics', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should return storage statistics', async () => {
      const quiz1: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE1',
        questions: [{ id: 'q1', question: 'Q1', options: ['A'], correctAnswer: 'A' }],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      const quiz2: QuizOfflineData = {
        quizId: 'quiz-2',
        sessionCode: 'CODE2',
        questions: [{ id: 'q2', question: 'Q2', options: ['B'], correctAnswer: 'B' }],
        userAnswers: { q2: 'B' },
        timestamp: Date.now(),
        syncStatus: 'synced',
      };

      await storage.saveQuizData(quiz1);
      await storage.saveQuizData(quiz2);

      const stats = await storage.getStatistics();
      expect(stats.totalQuizzes).toBe(2);
      expect(stats.pendingSync).toBe(1);
      expect(stats.synced).toBe(1);
    });

    it('should return storage size', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: { q1: 'A' },
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);

      const size = await storage.getStorageSize();
      expect(size).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle initialization errors gracefully', async () => {
      mockAsyncStorage.getItem.mockRejectedValueOnce(new Error('Storage error'));

      const storageWithError = new QuizOfflineStorage();
      await expect(storageWithError.initialize()).resolves.toBeUndefined();
    });

    it('should handle save errors gracefully', async () => {
      await storage.initialize();
      mockAsyncStorage.setItem.mockRejectedValueOnce(new Error('Storage error'));

      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await expect(storage.saveQuizData(quizData)).resolves.toBeUndefined();
    });
  });

  describe('Data Validation', () => {
    beforeEach(async () => {
      await storage.initialize();
    });

    it('should validate required fields', async () => {
      const invalidData = {
        quizId: 'quiz-1',
        // Missing required fields
      } as QuizOfflineData;

      await expect(storage.saveQuizData(invalidData)).resolves.toBeUndefined();
    });

    it('should handle empty questions array', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      const retrieved = await storage.getQuizData('quiz-1');

      expect(retrieved?.questions).toEqual([]);
    });

    it('should handle special characters in questions', async () => {
      const quizData: QuizOfflineData = {
        quizId: 'quiz-1',
        sessionCode: 'CODE123',
        questions: [
          {
            id: 'q1',
            question: 'Question with <script> & "quotes" and \'apostrophes\'',
            options: ['A', 'B'],
            correctAnswer: 'A',
          },
        ],
        userAnswers: {},
        timestamp: Date.now(),
        syncStatus: 'pending',
      };

      await storage.saveQuizData(quizData);
      const retrieved = await storage.getQuizData('quiz-1');

      expect(retrieved?.questions[0].question).toContain('<script>');
    });
  });
});
