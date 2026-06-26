/**
 * useOfflineMode Hook
 *
 * React hook for integrating offline mode functionality into components
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  OfflineManager,
  OfflineStatus,
  QueueStatistics,
  OfflineQueueType,
  OfflineOperation,
  QuizQuestion,
  generateOperationId,
} from '@/utils/offlineManager';

export interface UseOfflineModeResult {
  // State
  isOnline: boolean;
  offlineStatus: OfflineStatus | null;
  queueStats: QueueStatistics | null;
  isLoading: boolean;

  // Actions
  cacheQuizQuestions: (quizId: string, questions: QuizQuestion[]) => Promise<void>;
  getCachedQuizQuestions: (quizId: string) => Promise<QuizQuestion[] | null>;
  clearCachedQuiz: (quizId: string) => Promise<void>;
  isQuizCached: (quizId: string) => Promise<boolean>;
  getCachedQuizIds: () => Promise<string[]>;

  // Queue operations
  addToQueue: (operation: Omit<OfflineOperation, 'id' | 'timestamp' | 'retryCount'>) => Promise<void>;
  processQueue: () => Promise<void>;
  clearQueue: () => Promise<void>;

  // Utilities
  checkNetworkConnection: () => Promise<boolean>;
  refreshStatus: () => Promise<void>;
}

export function useOfflineMode(): UseOfflineModeResult {
  const offlineManager = OfflineManager.getInstance();
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus | null>(null);
  const [queueStats, setQueueStats] = useState<QueueStatistics | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const isInitialized = useRef(false);

  // Initialize offline manager
  useEffect(() => {
    const init = async () => {
      if (!isInitialized.current) {
        setIsLoading(true);
        try {
          await offlineManager.initialize();

          // Get initial states
          const online = await offlineManager.isOnline();
          setIsOnline(online);

          const status = await offlineManager.getOfflineStatus();
          setOfflineStatus(status);

          const stats = await offlineManager.getQueueStats();
          setQueueStats(stats);

          isInitialized.current = true;
        } catch (error) {
          console.error('[useOfflineMode] Initialization error:', error);
        } finally {
          setIsLoading(false);
        }
      }
    };

    init();

    return () => {
      // Cleanup on unmount
      offlineManager.cleanup();
    };
  }, []);

  // Listen to network state changes
  useEffect(() => {
    const unsubscribe = offlineManager.onNetworkStateChange((online: boolean) => {
      setIsOnline(online);
    });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // Listen to queue status changes
  useEffect(() => {
    const handleQueueStatusChange = async (stats: QueueStatistics) => {
      setQueueStats(stats);

      // Also refresh offline status
      const status = await offlineManager.getOfflineStatus();
      setOfflineStatus(status);
    };

    offlineManager.onQueueStatusChange(handleQueueStatusChange);

    return () => {
      offlineManager.offQueueStatusChange(handleQueueStatusChange);
    };
  }, []);

  // Quiz caching operations
  const cacheQuizQuestions = useCallback(async (quizId: string, questions: QuizQuestion[]) => {
    try {
      await offlineManager.cacheQuizQuestions(quizId, questions);
      await refreshStatus();
    } catch (error) {
      console.error('[useOfflineMode] Error caching quiz questions:', error);
      throw error;
    }
  }, []);

  const getCachedQuizQuestions = useCallback(async (quizId: string): Promise<QuizQuestion[] | null> => {
    try {
      return await offlineManager.getCachedQuizQuestions(quizId);
    } catch (error) {
      console.error('[useOfflineMode] Error getting cached quiz questions:', error);
      return null;
    }
  }, []);

  const clearCachedQuiz = useCallback(async (quizId: string) => {
    try {
      await offlineManager.clearCachedQuiz(quizId);
      await refreshStatus();
    } catch (error) {
      console.error('[useOfflineMode] Error clearing cached quiz:', error);
      throw error;
    }
  }, []);

  const isQuizCached = useCallback(async (quizId: string): Promise<boolean> => {
    try {
      return await offlineManager.isQuizCached(quizId);
    } catch (error) {
      console.error('[useOfflineMode] Error checking if quiz is cached:', error);
      return false;
    }
  }, []);

  const getCachedQuizIds = useCallback(async (): Promise<string[]> => {
    try {
      return await offlineManager.getCachedQuizIds();
    } catch (error) {
      console.error('[useOfflineMode] Error getting cached quiz IDs:', error);
      return [];
    }
  }, []);

  // Queue operations
  const addToQueue = useCallback(async (
    operation: Omit<OfflineOperation, 'id' | 'timestamp' | 'retryCount'>
  ) => {
    try {
      const fullOperation: OfflineOperation = {
        ...operation,
        id: generateOperationId(),
        timestamp: Date.now(),
        retryCount: 0,
      };

      await offlineManager.addToQueue(fullOperation);
      await refreshStatus();
    } catch (error) {
      console.error('[useOfflineMode] Error adding to queue:', error);
      throw error;
    }
  }, []);

  const processQueue = useCallback(async () => {
    try {
      await offlineManager.forceProcessQueue();
      await refreshStatus();
    } catch (error) {
      console.error('[useOfflineMode] Error processing queue:', error);
      throw error;
    }
  }, []);

  const clearQueue = useCallback(async () => {
    try {
      await offlineManager.clearQueue();
      await refreshStatus();
    } catch (error) {
      console.error('[useOfflineMode] Error clearing queue:', error);
      throw error;
    }
  }, []);

  // Utilities
  const checkNetworkConnection = useCallback(async (): Promise<boolean> => {
    try {
      return await offlineManager.isOnline();
    } catch (error) {
      console.error('[useOfflineMode] Error checking network connection:', error);
      return true; // Assume online if check fails
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const [status, stats] = await Promise.all([
        offlineManager.getOfflineStatus(),
        offlineManager.getQueueStats(),
      ]);

      setOfflineStatus(status);
      setQueueStats(stats);
    } catch (error) {
      console.error('[useOfflineMode] Error refreshing status:', error);
    }
  }, []);

  return {
    // State
    isOnline,
    offlineStatus,
    queueStats,
    isLoading,

    // Actions
    cacheQuizQuestions,
    getCachedQuizQuestions,
    clearCachedQuiz,
    isQuizCached,
    getCachedQuizIds,

    // Queue operations
    addToQueue,
    processQueue,
    clearQueue,

    // Utilities
    checkNetworkConnection,
    refreshStatus,
  };
}

export default useOfflineMode;
