/**
 * QuizOfflineStorage
 *
 * Service for managing quiz data offline with conflict resolution:
 * - Store quiz questions and user answers locally
 * - Handle offline-to-online data synchronization
 * - Resolve conflicts between local and remote data
 * - Track sync status for each quiz
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

export type SyncStatus = 'pending' | 'synced' | 'failed' | 'conflict';

export interface QuizQuestion {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  explanationVideo?: string;
  difficulty?: string;
  topic?: string;
  points?: number;
  type?: string;
}

export interface QuizOfflineData {
  quizId: string;
  sessionCode?: string;
  questions: QuizQuestion[];
  userAnswers: Record<string, string>;
  timestamp: number;
  syncStatus: SyncStatus;
  timeSpent?: number;
  metadata?: {
    title?: string;
    topic?: string;
    difficulty?: string;
    completedAt?: number;
    score?: number;
    totalQuestions?: number;
  };
}

export type ConflictResolution = 'local' | 'remote' | 'latest' | 'manual';

export interface StorageStatistics {
  totalQuizzes: number;
  pendingSync: number;
  synced: number;
  failed: number;
  conflicts: number;
  storageSize: number;
}

// ============================================================================
// QUIZ OFFLINE STORAGE CLASS
// ============================================================================

export class QuizOfflineStorage {
  private initialized: boolean = false;
  private readonly STORAGE_KEY = 'quiz_offline_data';
  private readonly QUIZ_DATA_PREFIX = 'quiz_data_';
  private readonly SYNC_QUEUE_KEY = 'quiz_sync_queue';

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Load any existing offline data
      const existingData = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (existingData) {
        console.log(`[QuizOfflineStorage] Loaded existing offline data`);
      }

      this.initialized = true;
      console.log('[QuizOfflineStorage] Initialized successfully');
    } catch (error) {
      console.error('[QuizOfflineStorage] Initialization error:', error);
      // Don't throw - allow app to continue even if storage fails
    }
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  // ============================================================================
  // QUIZ DATA STORAGE
  // ============================================================================

  /**
   * Save complete quiz data for offline use
   */
  public async saveQuizData(data: QuizOfflineData): Promise<void> {
    if (!this.initialized) {
      console.warn('[QuizOfflineStorage] Not initialized, cannot save quiz data');
      return;
    }

    try {
      // Validate required fields
      if (!data.quizId || !data.questions || !Array.isArray(data.questions)) {
        console.warn('[QuizOfflineStorage] Invalid quiz data, skipping save');
        return;
      }

      // Ensure timestamp exists
      const quizData: QuizOfflineData = {
        ...data,
        timestamp: data.timestamp || Date.now(),
        syncStatus: data.syncStatus || 'pending',
        userAnswers: data.userAnswers || {},
      };

      // Get all existing quiz data
      const allQuizzes = await this.getAllOfflineData();
      const existingIndex = allQuizzes.findIndex((q) => q.quizId === data.quizId);

      if (existingIndex >= 0) {
        // Update existing quiz
        allQuizzes[existingIndex] = quizData;
      } else {
        // Add new quiz
        allQuizzes.push(quizData);
      }

      // Save to storage
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(allQuizzes));

      // Also save individual quiz data for quick access
      const quizKey = `${this.QUIZ_DATA_PREFIX}${data.quizId}`;
      await AsyncStorage.setItem(quizKey, JSON.stringify(quizData));

      console.log(`[QuizOfflineStorage] Saved quiz data for ${data.quizId}`);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error saving quiz data:', error);
    }
  }

  /**
   * Get quiz data by ID
   */
  public async getQuizData(quizId: string): Promise<QuizOfflineData | null> {
    if (!this.initialized) {
      console.warn('[QuizOfflineStorage] Not initialized');
      return null;
    }

    try {
      const quizKey = `${this.QUIZ_DATA_PREFIX}${quizId}`;
      const quizData = await AsyncStorage.getItem(quizKey);

      if (quizData) {
        return JSON.parse(quizData);
      }

      return null;
    } catch (error) {
      console.error('[QuizOfflineStorage] Error getting quiz data:', error);
      return null;
    }
  }

  /**
   * Delete quiz data
   */
  public async deleteQuizData(quizId: string): Promise<void> {
    if (!this.initialized) {
      console.warn('[QuizOfflineStorage] Not initialized');
      return;
    }

    try {
      // Remove from main storage
      const allQuizzes = await this.getAllOfflineData();
      const filteredQuizzes = allQuizzes.filter((q) => q.quizId !== quizId);
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(filteredQuizzes));

      // Remove individual quiz storage
      const quizKey = `${this.QUIZ_DATA_PREFIX}${quizId}`;
      await AsyncStorage.removeItem(quizKey);

      console.log(`[QuizOfflineStorage] Deleted quiz data for ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error deleting quiz data:', error);
    }
  }

  /**
   * Get all offline quiz data
   */
  public async getAllOfflineData(): Promise<QuizOfflineData[]> {
    if (!this.initialized) {
      console.warn('[QuizOfflineStorage] Not initialized');
      return [];
    }

    try {
      const allData = await AsyncStorage.getItem(this.STORAGE_KEY);
      return allData ? JSON.parse(allData) : [];
    } catch (error) {
      console.error('[QuizOfflineStorage] Error getting all offline data:', error);
      return [];
    }
  }

  /**
   * Get items that are pending synchronization
   */
  public async getPendingSyncItems(): Promise<QuizOfflineData[]> {
    const allData = await this.getAllOfflineData();
    return allData.filter((item) => item.syncStatus === 'pending');
  }

  /**
   * Get items by sync status
   */
  public async getItemsBySyncStatus(status: SyncStatus): Promise<QuizOfflineData[]> {
    const allData = await this.getAllOfflineData();
    return allData.filter((item) => item.syncStatus === status);
  }

  /**
   * Clear all offline data
   */
  public async clearAll(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.STORAGE_KEY);

      // Clear all individual quiz data
      const allKeys = await AsyncStorage.getAllKeys();
      const quizKeys = allKeys.filter((key) => key.startsWith(this.QUIZ_DATA_PREFIX));

      if (quizKeys.length > 0) {
        await AsyncStorage.multiRemove(quizKeys);
      }

      console.log('[QuizOfflineStorage] Cleared all offline data');
    } catch (error) {
      console.error('[QuizOfflineStorage] Error clearing all data:', error);
    }
  }

  // ============================================================================
  // USER ANSWERS MANAGEMENT
  // ============================================================================

  /**
   * Save individual answer for a question
   */
  public async saveAnswer(quizId: string, questionId: string, answer: string): Promise<void> {
    try {
      const quizData = await this.getQuizData(quizId);

      if (!quizData) {
        console.warn(`[QuizOfflineStorage] Quiz ${quizId} not found, cannot save answer`);
        return;
      }

      // Update user answers
      quizData.userAnswers = {
        ...quizData.userAnswers,
        [questionId]: answer,
      };

      // Update timestamp to mark as modified
      quizData.timestamp = Date.now();

      // Mark as pending sync if not already synced
      if (quizData.syncStatus === 'synced') {
        quizData.syncStatus = 'pending';
      }

      await this.saveQuizData(quizData);
      console.log(`[QuizOfflineStorage] Saved answer for ${questionId} in quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error saving answer:', error);
    }
  }

  /**
   * Get answer for a specific question
   */
  public async getAnswer(quizId: string, questionId: string): Promise<string | null> {
    try {
      const quizData = await this.getQuizData(quizId);

      if (!quizData) {
        return null;
      }

      return quizData.userAnswers[questionId] || null;
    } catch (error) {
      console.error('[QuizOfflineStorage] Error getting answer:', error);
      return null;
    }
  }

  /**
   * Save multiple answers at once
   */
  public async saveAnswers(quizId: string, answers: Record<string, string>): Promise<void> {
    try {
      const quizData = await this.getQuizData(quizId);

      if (!quizData) {
        console.warn(`[QuizOfflineStorage] Quiz ${quizId} not found, cannot save answers`);
        return;
      }

      // Update user answers
      quizData.userAnswers = {
        ...quizData.userAnswers,
        ...answers,
      };

      // Update timestamp
      quizData.timestamp = Date.now();

      // Mark as pending sync if not already synced
      if (quizData.syncStatus === 'synced') {
        quizData.syncStatus = 'pending';
      }

      await this.saveQuizData(quizData);
      console.log(`[QuizOfflineStorage] Saved ${Object.keys(answers).length} answers for quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error saving answers:', error);
    }
  }

  // ============================================================================
  // SYNC STATUS MANAGEMENT
  // ============================================================================

  /**
   * Update sync status for a quiz
   */
  public async updateSyncStatus(quizId: string, status: SyncStatus): Promise<void> {
    try {
      const quizData = await this.getQuizData(quizId);

      if (!quizData) {
        console.warn(`[QuizOfflineStorage] Quiz ${quizId} not found, cannot update sync status`);
        return;
      }

      quizData.syncStatus = status;
      quizData.timestamp = Date.now();

      await this.saveQuizData(quizData);
      console.log(`[QuizOfflineStorage] Updated sync status for ${quizId} to ${status}`);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error updating sync status:', error);
    }
  }

  // ============================================================================
  // CONFLICT RESOLUTION
  // ============================================================================

  /**
   * Check if there's a conflict between local and remote data
   */
  public async hasConflict(localData: QuizOfflineData, remoteData: QuizOfflineData): Promise<boolean> {
    // Check if answers differ
    const localAnswers = localData.userAnswers || {};
    const remoteAnswers = remoteData.userAnswers || {};

    // Get all question IDs from both datasets
    const allQuestionIds = new Set<string>();
    Object.keys(localAnswers).forEach(key => allQuestionIds.add(key));
    Object.keys(remoteAnswers).forEach(key => allQuestionIds.add(key));

    // Check if any answers differ
    for (const questionId of allQuestionIds) {
      if (localAnswers[questionId] !== remoteAnswers[questionId]) {
        return true;
      }
    }

    return false;
  }

  /**
   * Resolve conflict between local and remote data
   */
  public async resolveConflict(
    localData: QuizOfflineData,
    remoteData: QuizOfflineData,
    resolution: ConflictResolution
  ): Promise<QuizOfflineData> {
    console.log(`[QuizOfflineStorage] Resolving conflict with strategy: ${resolution}`);

    switch (resolution) {
      case 'local':
        // Keep local data
        return {
          ...localData,
          syncStatus: 'pending', // Needs to be synced again
          timestamp: Date.now(),
        };

      case 'remote':
        // Keep remote data
        return {
          ...remoteData,
          syncStatus: 'synced', // Already synced from server
          timestamp: Date.now(),
        };

      case 'latest':
        // Keep the data with the latest timestamp
        if (localData.timestamp >= remoteData.timestamp) {
          return {
            ...localData,
            syncStatus: 'pending',
            timestamp: Date.now(),
          };
        } else {
          return {
            ...remoteData,
            syncStatus: 'synced',
            timestamp: Date.now(),
          };
        }

      case 'manual':
        // Merge both datasets, preferring local answers when both exist
        const mergedAnswers = {
          ...remoteData.userAnswers, // Start with remote
          ...localData.userAnswers, // Override with local
        };

        return {
          ...localData, // Keep local metadata
          userAnswers: mergedAnswers, // But merge answers
          syncStatus: 'pending', // Needs sync
          timestamp: Date.now(),
        };

      default:
        // Default to local
        return {
          ...localData,
          syncStatus: 'pending',
          timestamp: Date.now(),
        };
    }
  }

  /**
   * Handle sync result and update local data
   */
  public async handleSyncResult(
    quizId: string,
    remoteData: QuizOfflineData | null,
    resolution?: ConflictResolution
  ): Promise<void> {
    try {
      const localData = await this.getQuizData(quizId);

      if (!localData) {
        console.warn(`[QuizOfflineStorage] Quiz ${quizId} not found for sync result`);
        return;
      }

      if (!remoteData) {
        // No remote data exists, mark local as synced
        await this.updateSyncStatus(quizId, 'synced');
        return;
      }

      // Check for conflicts
      const hasConflict = await this.hasConflict(localData, remoteData);

      if (hasConflict && resolution) {
        // Resolve conflict
        const resolvedData = await this.resolveConflict(localData, remoteData, resolution);
        await this.saveQuizData(resolvedData);
      } else if (!hasConflict) {
        // No conflict, update to synced
        await this.updateSyncStatus(quizId, 'synced');
      } else {
        // Conflict but no resolution strategy provided
        await this.updateSyncStatus(quizId, 'conflict');
      }
    } catch (error) {
      console.error('[QuizOfflineStorage] Error handling sync result:', error);
      await this.updateSyncStatus(quizId, 'failed');
    }
  }

  // ============================================================================
  // STORAGE STATISTICS
  // ============================================================================

  /**
   * Get storage statistics
   */
  public async getStatistics(): Promise<StorageStatistics> {
    try {
      const allData = await this.getAllOfflineData();

      const stats: StorageStatistics = {
        totalQuizzes: allData.length,
        pendingSync: 0,
        synced: 0,
        failed: 0,
        conflicts: 0,
        storageSize: 0,
      };

      // Calculate stats by sync status
      allData.forEach((item) => {
        switch (item.syncStatus) {
          case 'pending':
            stats.pendingSync++;
            break;
          case 'synced':
            stats.synced++;
            break;
          case 'failed':
            stats.failed++;
            break;
          case 'conflict':
            stats.conflicts++;
            break;
        }
      });

      // Calculate storage size
      const storageData = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (storageData) {
        stats.storageSize = storageData.length;

        // Add size of individual quiz data
        const allKeys = await AsyncStorage.getAllKeys();
        const quizKeys = allKeys.filter((key) => key.startsWith(this.QUIZ_DATA_PREFIX));

        for (const key of quizKeys) {
          const quizData = await AsyncStorage.getItem(key);
          if (quizData) {
            stats.storageSize += quizData.length;
          }
        }
      }

      return stats;
    } catch (error) {
      console.error('[QuizOfflineStorage] Error getting statistics:', error);
      return {
        totalQuizzes: 0,
        pendingSync: 0,
        synced: 0,
        failed: 0,
        conflicts: 0,
        storageSize: 0,
      };
    }
  }

  /**
   * Get total storage size in bytes
   */
  public async getStorageSize(): Promise<number> {
    const stats = await this.getStatistics();
    return stats.storageSize;
  }

  // ============================================================================
  // DATA MANAGEMENT
  // ============================================================================

  /**
   * Clean up old synced data (older than specified days)
   */
  public async cleanupOldData(daysToKeep: number = 30): Promise<number> {
    try {
      const allData = await this.getAllOfflineData();
      const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);

      const itemsToRemove = allData.filter((item) =>
        item.syncStatus === 'synced' &&
        item.timestamp < cutoffTime
      );

      for (const item of itemsToRemove) {
        await this.deleteQuizData(item.quizId);
      }

      console.log(`[QuizOfflineStorage] Cleaned up ${itemsToRemove.length} old items`);
      return itemsToRemove.length;
    } catch (error) {
      console.error('[QuizOfflineStorage] Error cleaning up old data:', error);
      return 0;
    }
  }

  /**
   * Export all offline data (for backup/debugging)
   */
  public async exportData(): Promise<string> {
    try {
      const allData = await this.getAllOfflineData();
      return JSON.stringify(allData, null, 2);
    } catch (error) {
      console.error('[QuizOfflineStorage] Error exporting data:', error);
      return '[]';
    }
  }

  /**
   * Import offline data (for backup/debugging)
   */
  public async importData(jsonData: string): Promise<boolean> {
    try {
      const data = JSON.parse(jsonData) as QuizOfflineData[];

      if (!Array.isArray(data)) {
        console.error('[QuizOfflineStorage] Invalid import data format');
        return false;
      }

      // Clear existing data
      await this.clearAll();

      // Import new data
      for (const quizData of data) {
        await this.saveQuizData(quizData);
      }

      console.log(`[QuizOfflineStorage] Imported ${data.length} quiz items`);
      return true;
    } catch (error) {
      console.error('[QuizOfflineStorage] Error importing data:', error);
      return false;
    }
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineStorage = new QuizOfflineStorage();

export default QuizOfflineStorage;
