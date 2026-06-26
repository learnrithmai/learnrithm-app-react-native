/**
 * Tests for OfflineManager
 *
 * TDD approach for implementing quiz offline mode functionality
 */

import { OfflineManager, OfflineQueueType, OfflineOperation } from '../offlineManager';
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

// Mock NetInfo for network state
jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
  addEventListener: jest.fn(),
}));

describe('OfflineManager', () => {
  let offlineManager: OfflineManager;
  const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    offlineManager = OfflineManager.getInstance();
  });

  afterEach(async () => {
    await offlineManager.cleanup();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await offlineManager.initialize();
      expect(offlineManager.isInitialized).toBe(true);
    });

    it('should load existing queue on initialization', async () => {
      const existingQueue: OfflineOperation[] = [
        {
          id: 'test-op-1',
          type: OfflineQueueType.QUIZ_SUBMIT,
          data: { quizId: 'quiz-1', answers: [] },
          timestamp: Date.now(),
          retryCount: 0,
        },
      ];

      mockAsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(existingQueue));

      await offlineManager.initialize();
      const queue = await offlineManager.getQueue();

      expect(queue).toHaveLength(1);
      expect(queue[0].id).toBe('test-op-1');
    });
  });

  describe('Queue Management', () => {
    beforeEach(async () => {
      await offlineManager.initialize();
    });

    it('should add operation to queue', async () => {
      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(operation);
      const queue = await offlineManager.getQueue();

      expect(queue).toHaveLength(1);
      expect(queue[0].id).toBe('op-1');
    });

    it('should maintain queue order by timestamp', async () => {
      const op1: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now() - 1000,
        retryCount: 0,
      };

      const op2: OfflineOperation = {
        id: 'op-2',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-2', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(op2);
      await offlineManager.addToQueue(op1);

      const queue = await offlineManager.getQueue();
      expect(queue[0].id).toBe('op-1'); // Earlier timestamp should be first
    });

    it('should remove operation from queue', async () => {
      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(operation);
      await offlineManager.removeFromQueue('op-1');

      const queue = await offlineManager.getQueue();
      expect(queue).toHaveLength(0);
    });

    it('should clear entire queue', async () => {
      const op1: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      const op2: OfflineOperation = {
        id: 'op-2',
        type: OfflineQueueType.QUIZ_START,
        data: { quizId: 'quiz-2' },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(op1);
      await offlineManager.addToQueue(op2);
      await offlineManager.clearQueue();

      const queue = await offlineManager.getQueue();
      expect(queue).toHaveLength(0);
    });
  });

  describe('Network State', () => {
    beforeEach(async () => {
      await offlineManager.initialize();
    });

    it('should detect online state', async () => {
      // Mock network connected state
      await offlineManager.setOnlineState(true);
      expect(offlineManager.networkState).toBe(true);
    });

    it('should detect offline state', async () => {
      await offlineManager.setOnlineState(false);
      expect(offlineManager.networkState).toBe(false);
    });

    it('should trigger callback when network state changes', async () => {
      const callback = jest.fn();
      offlineManager.onNetworkStateChange(callback);

      await offlineManager.setOnlineState(true);
      expect(callback).toHaveBeenCalledWith(true);

      await offlineManager.setOnlineState(false);
      expect(callback).toHaveBeenCalledWith(false);
    });
  });

  describe('Queue Processing', () => {
    beforeEach(async () => {
      await offlineManager.initialize();
    });

    it('should process queue when coming back online', async () => {
      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(operation);

      // Mock successful API call
      const mockProcessor = jest.fn().mockResolvedValueOnce({ success: true });
      offlineManager.registerProcessor(OfflineQueueType.QUIZ_SUBMIT, mockProcessor);

      await offlineManager.setOnlineState(true);

      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(mockProcessor).toHaveBeenCalledWith(operation.data);
      const queue = await offlineManager.getQueue();
      expect(queue).toHaveLength(0); // Should be removed after successful processing
    });

    it('should increment retry count on failed processing', async () => {
      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(operation);

      const mockProcessor = jest.fn().mockRejectedValueOnce(new Error('Network error'));
      offlineManager.registerProcessor(OfflineQueueType.QUIZ_SUBMIT, mockProcessor);

      await offlineManager.setOnlineState(true);

      await new Promise(resolve => setTimeout(resolve, 100));

      const queue = await offlineManager.getQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].retryCount).toBe(1);
    });

    it('should remove operation after max retries exceeded', async () => {
      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: OfflineManager.MAX_RETRIES, // Already at max retries
      };

      await offlineManager.addToQueue(operation);

      const mockProcessor = jest.fn().mockRejectedValueOnce(new Error('Network error'));
      offlineManager.registerProcessor(OfflineQueueType.QUIZ_SUBMIT, mockProcessor);

      await offlineManager.setOnlineState(true);

      await new Promise(resolve => setTimeout(resolve, 100));

      const queue = await offlineManager.getQueue();
      expect(queue).toHaveLength(0); // Should be removed after max retries
    });
  });

  describe('Quiz Caching', () => {
    beforeEach(async () => {
      await offlineManager.initialize();
    });

    it('should cache quiz questions', async () => {
      const quizData = {
        quizId: 'quiz-1',
        title: 'Test Quiz',
        questions: [
          { id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' },
          { id: 'q2', question: 'Question 2', options: ['C', 'D'], correctAnswer: 'C' },
        ],
      };

      await offlineManager.cacheQuizQuestions(quizData.quizId, quizData.questions);
      const cached = await offlineManager.getCachedQuizQuestions(quizData.quizId);

      expect(cached).toEqual(quizData.questions);
    });

    it('should return null for non-cached quiz', async () => {
      const cached = await offlineManager.getCachedQuizQuestions('non-existent');
      expect(cached).toBeNull();
    });

    it('should clear cached quiz questions', async () => {
      const quizData = {
        quizId: 'quiz-1',
        questions: [{ id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' }],
      };

      await offlineManager.cacheQuizQuestions(quizData.quizId, quizData.questions);
      await offlineManager.clearCachedQuiz(quizData.quizId);

      const cached = await offlineManager.getCachedQuizQuestions(quizData.quizId);
      expect(cached).toBeNull();
    });

    it('should check if quiz is cached', async () => {
      const quizData = {
        quizId: 'quiz-1',
        questions: [{ id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' }],
      };

      expect(await offlineManager.isQuizCached('quiz-1')).toBe(false);

      await offlineManager.cacheQuizQuestions(quizData.quizId, quizData.questions);
      expect(await offlineManager.isQuizCached('quiz-1')).toBe(true);
    });

    it('should get all cached quiz IDs', async () => {
      const quiz1Data = {
        quizId: 'quiz-1',
        questions: [{ id: 'q1', question: 'Question 1', options: ['A', 'B'], correctAnswer: 'A' }],
      };

      const quiz2Data = {
        quizId: 'quiz-2',
        questions: [{ id: 'q2', question: 'Question 2', options: ['C', 'D'], correctAnswer: 'C' }],
      };

      await offlineManager.cacheQuizQuestions(quiz1Data.quizId, quiz1Data.questions);
      await offlineManager.cacheQuizQuestions(quiz2Data.quizId, quiz2Data.questions);

      const cachedIds = await offlineManager.getCachedQuizIds();
      expect(cachedIds).toHaveLength(2);
      expect(cachedIds).toContain('quiz-1');
      expect(cachedIds).toContain('quiz-2');
    });
  });

  describe('Status and Monitoring', () => {
    beforeEach(async () => {
      await offlineManager.initialize();
    });

    it('should return queue statistics', async () => {
      const op1: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      const op2: OfflineOperation = {
        id: 'op-2',
        type: OfflineQueueType.QUIZ_START,
        data: { quizId: 'quiz-2' },
        timestamp: Date.now(),
        retryCount: 2,
      };

      await offlineManager.addToQueue(op1);
      await offlineManager.addToQueue(op2);

      const stats = await offlineManager.getQueueStats();
      expect(stats.totalOperations).toBe(2);
      expect(stats.pendingOperations).toBe(2);
      expect(stats.retryOperations).toBe(1);
    });

    it('should trigger status change callbacks', async () => {
      const callback = jest.fn();
      offlineManager.onQueueStatusChange(callback);

      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(operation);

      expect(callback).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle initialization errors gracefully', async () => {
      mockAsyncStorage.getItem.mockRejectedValueOnce(new Error('Storage error'));

      // Should not throw, but handle error internally
      await expect(offlineManager.initialize()).resolves.toBeUndefined();
    });

    it('should handle queue add errors gracefully', async () => {
      await offlineManager.initialize();
      mockAsyncStorage.setItem.mockRejectedValueOnce(new Error('Storage error'));

      const operation: OfflineOperation = {
        id: 'op-1',
        type: OfflineQueueType.QUIZ_SUBMIT,
        data: { quizId: 'quiz-1', answers: [] },
        timestamp: Date.now(),
        retryCount: 0,
      };

      // Should not throw
      await expect(offlineManager.addToQueue(operation)).resolves.toBeUndefined();
    });
  });

  describe('Cleanup', () => {
    it('should cleanup resources', async () => {
      await offlineManager.initialize();
      await offlineManager.cleanup();

      expect(offlineManager.isInitialized).toBe(false);
    });
  });
});
