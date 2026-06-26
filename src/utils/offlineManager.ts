/**
 * OfflineManager
 *
 * Manages offline functionality for quiz operations:
 * - Queue quiz requests when offline
 * - Cache quiz questions for offline access
 * - Sync results when connection restored
 * - Show offline status indicators
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

// ============================================================================
// TYPES
// ============================================================================

export enum OfflineQueueType {
  QUIZ_START = 'quiz_start',
  QUIZ_SUBMIT = 'quiz_submit',
  QUIZ_RESULTS = 'quiz_results',
  COURSE_PROGRESS = 'course_progress',
  TOPIC_PROGRESS = 'topic_progress',
}

export interface OfflineOperation {
  id: string;
  type: OfflineQueueType;
  data: any;
  timestamp: number;
  retryCount: number;
  priority?: 'low' | 'medium' | 'high';
}

export interface QueueStatistics {
  totalOperations: number;
  pendingOperations: number;
  retryOperations: number;
  operationsByType: Record<OfflineQueueType, number>;
}

export interface OfflineStatus {
  isOnline: boolean;
  queueSize: number;
  cachedQuizzes: number;
  lastSyncTime: number | null;
}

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

// ============================================================================
// PROCESSOR TYPE
// ============================================================================

export type OperationProcessor = (data: any) => Promise<any>;

// ============================================================================
// OFFLINE MANAGER CLASS
// ============================================================================

export class OfflineManager {
  private static instance: OfflineManager;
  private readonly QUEUE_KEY = 'offline_queue';
  private readonly CACHED_QUIZZES_KEY = 'cached_quizzes';
  private readonly QUIZ_CACHE_PREFIX = 'quiz_cache_';
  private readonly LAST_SYNC_KEY = 'last_sync_time';
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAYS = [1000, 5000, 15000]; // Progressive delays

  private queue: OfflineOperation[] = [];
  private processors: Map<OfflineQueueType, OperationProcessor> = new Map();
  public networkState: boolean = true;
  public managerInitialized: boolean = false;
  private networkStateCallback: ((isOnline: boolean) => void) | null = null;
  private queueStatusCallbacks: Set<(stats: QueueStatistics) => void> = new Set();
  private networkUnsubscribe: (() => void) | null = null;

  private constructor() {
    // Private constructor for singleton
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): OfflineManager {
    if (!OfflineManager.instance) {
      OfflineManager.instance = new OfflineManager();
    }
    return OfflineManager.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  public async initialize(): Promise<void> {
    if (this.managerInitialized) {
      return;
    }

    try {
      // Load existing queue
      await this.loadQueue();

      // Load last sync time
      const lastSync = await AsyncStorage.getItem(this.LAST_SYNC_KEY);
      if (lastSync) {
        // Last sync time is loaded but not stored in class for now
        // Can be used for showing "Last synced: X minutes ago"
      }

      // Setup network monitoring
      await this.setupNetworkMonitoring();

      this.managerInitialized = true;
      console.log('[OfflineManager] Initialized successfully');
    } catch (error) {
      console.error('[OfflineManager] Initialization error:', error);
      // Don't throw - allow app to continue even if offline manager fails
    }
  }

  public isInitialized(): boolean {
    return this.managerInitialized;
  }

  // ============================================================================
  // QUEUE MANAGEMENT
  // ============================================================================

  public async addToQueue(operation: OfflineOperation): Promise<void> {
    if (!this.isInitialized) {
      console.warn('[OfflineManager] Not initialized, cannot add to queue');
      return;
    }

    // Add retry count if not present
    const operationWithRetry: OfflineOperation = {
      ...operation,
      retryCount: operation.retryCount ?? 0,
      priority: operation.priority ?? 'medium',
    };

    // Add to queue and sort by timestamp (ascending)
    this.queue.push(operationWithRetry);
    this.sortQueue();

    // Persist queue
    await this.saveQueue();

    // Notify status change
    this.notifyQueueStatusChange();

    console.log(`[OfflineManager] Added operation ${operation.id} to queue`);
  }

  public async removeFromQueue(operationId: string): Promise<void> {
    this.queue = this.queue.filter((op) => op.id !== operationId);
    await this.saveQueue();
    this.notifyQueueStatusChange();
  }

  public async clearQueue(): Promise<void> {
    this.queue = [];
    await this.saveQueue();
    this.notifyQueueStatusChange();
    console.log('[OfflineManager] Queue cleared');
  }

  public getQueue(): OfflineOperation[] {
    return [...this.queue]; // Return copy to prevent external modifications
  }

  private sortQueue(): void {
    // Sort by timestamp (earliest first) and then by priority (high > medium > low)
    const priorityOrder = { high: 3, medium: 2, low: 1 };

    this.queue.sort((a, b) => {
      // First sort by timestamp
      const timestampDiff = a.timestamp - b.timestamp;
      if (timestampDiff !== 0) {
        return timestampDiff;
      }

      // If timestamps are equal, sort by priority (higher priority first)
      const priorityDiff = priorityOrder[b.priority || 'medium'] - priorityOrder[a.priority || 'medium'];
      return priorityDiff;
    });
  }

  private async loadQueue(): Promise<void> {
    try {
      const queueData = await AsyncStorage.getItem(this.QUEUE_KEY);
      if (queueData) {
        this.queue = JSON.parse(queueData);
        this.sortQueue();
        console.log(`[OfflineManager] Loaded ${this.queue.length} operations from queue`);
      }
    } catch (error) {
      console.error('[OfflineManager] Error loading queue:', error);
      this.queue = [];
    }
  }

  private async saveQueue(): Promise<void> {
    try {
      await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify(this.queue));
    } catch (error) {
      console.error('[OfflineManager] Error saving queue:', error);
    }
  }

  // ============================================================================
  // QUIZ CACHING
  // ============================================================================

  public async cacheQuizQuestions(quizId: string, questions: QuizQuestion[]): Promise<void> {
    try {
      const cacheKey = `${this.QUIZ_CACHE_PREFIX}${quizId}`;
      await AsyncStorage.setItem(cacheKey, JSON.stringify(questions));

      // Add to cached quizzes list
      const cachedQuizzes = await this.getCachedQuizIds();
      if (!cachedQuizzes.includes(quizId)) {
        cachedQuizzes.push(quizId);
        await AsyncStorage.setItem(this.CACHED_QUIZZES_KEY, JSON.stringify(cachedQuizzes));
      }

      console.log(`[OfflineManager] Cached ${questions.length} questions for quiz ${quizId}`);
    } catch (error) {
      console.error('[OfflineManager] Error caching quiz questions:', error);
    }
  }

  public async getCachedQuizQuestions(quizId: string): Promise<QuizQuestion[] | null> {
    try {
      const cacheKey = `${this.QUIZ_CACHE_PREFIX}${quizId}`;
      const cachedData = await AsyncStorage.getItem(cacheKey);

      if (cachedData) {
        return JSON.parse(cachedData);
      }

      return null;
    } catch (error) {
      console.error('[OfflineManager] Error getting cached quiz questions:', error);
      return null;
    }
  }

  public async clearCachedQuiz(quizId: string): Promise<void> {
    try {
      const cacheKey = `${this.QUIZ_CACHE_PREFIX}${quizId}`;
      await AsyncStorage.removeItem(cacheKey);

      // Remove from cached quizzes list
      const cachedQuizzes = await this.getCachedQuizIds();
      const updatedList = cachedQuizzes.filter((id) => id !== quizId);
      await AsyncStorage.setItem(this.CACHED_QUIZZES_KEY, JSON.stringify(updatedList));

      console.log(`[OfflineManager] Cleared cache for quiz ${quizId}`);
    } catch (error) {
      console.error('[OfflineManager] Error clearing cached quiz:', error);
    }
  }

  public async isQuizCached(quizId: string): Promise<boolean> {
    const cachedIds = await this.getCachedQuizIds();
    return cachedIds.includes(quizId);
  }

  public async getCachedQuizIds(): Promise<string[]> {
    try {
      const cachedData = await AsyncStorage.getItem(this.CACHED_QUIZZES_KEY);
      return cachedData ? JSON.parse(cachedData) : [];
    } catch (error) {
      console.error('[OfflineManager] Error getting cached quiz IDs:', error);
      return [];
    }
  }

  public async clearAllQuizCache(): Promise<void> {
    try {
      const cachedIds = await this.getCachedQuizIds();

      // Clear all individual quiz caches
      const clearPromises = cachedIds.map((id) => this.clearCachedQuiz(id));
      await Promise.all(clearPromises);

      // Clear the list
      await AsyncStorage.removeItem(this.CACHED_QUIZZES_KEY);

      console.log('[OfflineManager] Cleared all quiz cache');
    } catch (error) {
      console.error('[OfflineManager] Error clearing all quiz cache:', error);
    }
  }

  // ============================================================================
  // NETWORK STATE MONITORING
  // ============================================================================

  private async setupNetworkMonitoring(): Promise<void> {
    try {
      // Get initial network state
      const netInfoState = await NetInfo.fetch();
      this.networkState = netInfoState.isConnected ?? true;

      // Subscribe to network state changes
      this.networkUnsubscribe = NetInfo.addEventListener((state) => {
        this.handleNetworkStateChange(state);
      });

      console.log('[OfflineManager] Network monitoring initialized, online:', this.networkState);
    } catch (error) {
      console.error('[OfflineManager] Error setting up network monitoring:', error);
      // Assume online if monitoring fails
      this.networkState = true;
    }
  }

  private handleNetworkStateChange(state: NetInfoState): void {
    const wasOnline = this.networkState;
    const isNowOnline = state.isConnected ?? true;

    this.networkState = isNowOnline;

    console.log(`[OfflineManager] Network state changed: ${wasOnline} -> ${isNowOnline}`);

    // Trigger callback if registered
    if (this.networkStateCallback) {
      this.networkStateCallback(isNowOnline);
    }

    // If we just came back online, try to process the queue
    if (!wasOnline && isNowOnline) {
      this.processQueue();
    }
  }

  public async isOnline(): Promise<boolean> {
    // If we have network monitoring, return the cached state
    // Otherwise, check current state
    if (this.networkUnsubscribe) {
      return this.networkState;
    }

    try {
      const state = await NetInfo.fetch();
      return state.isConnected ?? true;
    } catch (error) {
      console.error('[OfflineManager] Error checking network state:', error);
      return true; // Assume online if check fails
    }
  }

  // Allows manual setting of online state for testing
  public async setOnlineState(isOnline: boolean): Promise<void> {
    const wasOnline = this.networkState;
    this.networkState = isOnline;

    if (this.networkStateCallback) {
      this.networkStateCallback(isOnline);
    }

    if (!wasOnline && isOnline) {
      await this.processQueue();
    }
  }

  public onNetworkStateChange(callback: (isOnline: boolean) => void): void {
    this.networkStateCallback = callback;
  }

  // ============================================================================
  // QUEUE PROCESSING
  // ============================================================================

  public registerProcessor(type: OfflineQueueType, processor: OperationProcessor): void {
    this.processors.set(type, processor);
    console.log(`[OfflineManager] Registered processor for ${type}`);
  }

  public unregisterProcessor(type: OfflineQueueType): void {
    this.processors.delete(type);
    console.log(`[OfflineManager] Unregistered processor for ${type}`);
  }

  private async processQueue(): Promise<void> {
    if (this.queue.length === 0) {
      console.log('[OfflineManager] Queue is empty, nothing to process');
      return;
    }

    console.log(`[OfflineManager] Processing ${this.queue.length} queued operations`);

    // Process operations in order
    const operationsToProcess = [...this.queue];
    const results = await Promise.allSettled(
      operationsToProcess.map((op) => this.processOperation(op))
    );

    // Remove successfully processed operations
    const operationsToRemove: string[] = [];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value.success) {
        operationsToRemove.push(operationsToProcess[index].id);
      }
    });

    // Remove processed operations
    for (const operationId of operationsToRemove) {
      await this.removeFromQueue(operationId);
    }

    // Update last sync time if any operations were processed
    if (operationsToRemove.length > 0) {
      await this.updateLastSyncTime();
    }

    console.log(`[OfflineManager] Processed ${operationsToRemove.length}/${operationsToProcess.length} operations`);
  }

  private async processOperation(operation: OfflineOperation): Promise<{ success: boolean; error?: string }> {
    const processor = this.processors.get(operation.type);

    if (!processor) {
      console.warn(`[OfflineManager] No processor registered for ${operation.type}`);
      return { success: false, error: 'No processor registered' };
    }

    try {
      // Process the operation
      await processor(operation.data);
      return { success: true };
    } catch (error) {
      console.error(`[OfflineManager] Error processing operation ${operation.id}:`, error);

      // Increment retry count
      operation.retryCount++;

      if (operation.retryCount >= this.MAX_RETRIES) {
        console.warn(`[OfflineManager] Operation ${operation.id} exceeded max retries, removing`);
        await this.removeFromQueue(operation.id);
        return { success: false, error: 'Max retries exceeded' };
      }

      // Apply progressive delay before retry
      const delayIndex = Math.min(operation.retryCount - 1, this.RETRY_DELAYS.length - 1);
      const delay = this.RETRY_DELAYS[delayIndex];

      console.log(`[OfflineManager] Retrying operation ${operation.id} in ${delay}ms (attempt ${operation.retryCount}/${this.MAX_RETRIES})`);

      await new Promise((resolve) => setTimeout(resolve, delay));

      // Retry the operation
      return this.processOperation(operation);
    }
  }

  private async updateLastSyncTime(): Promise<void> {
    try {
      await AsyncStorage.setItem(this.LAST_SYNC_KEY, Date.now().toString());
    } catch (error) {
      console.error('[OfflineManager] Error updating last sync time:', error);
    }
  }

  public async getLastSyncTime(): Promise<number | null> {
    try {
      const lastSync = await AsyncStorage.getItem(this.LAST_SYNC_KEY);
      return lastSync ? parseInt(lastSync, 10) : null;
    } catch (error) {
      console.error('[OfflineManager] Error getting last sync time:', error);
      return null;
    }
  }

  // ============================================================================
  // STATISTICS AND STATUS
  // ============================================================================

  public async getQueueStats(): Promise<QueueStatistics> {
    const operationsByType: Record<OfflineQueueType, number> = {
      [OfflineQueueType.QUIZ_START]: 0,
      [OfflineQueueType.QUIZ_SUBMIT]: 0,
      [OfflineQueueType.QUIZ_RESULTS]: 0,
      [OfflineQueueType.COURSE_PROGRESS]: 0,
      [OfflineQueueType.TOPIC_PROGRESS]: 0,
    };

    let pendingOperations = 0;
    let retryOperations = 0;

    this.queue.forEach((op) => {
      operationsByType[op.type] = (operationsByType[op.type] || 0) + 1;

      if (op.retryCount === 0) {
        pendingOperations++;
      } else {
        retryOperations++;
      }
    });

    return {
      totalOperations: this.queue.length,
      pendingOperations,
      retryOperations,
      operationsByType,
    };
  }

  public async getOfflineStatus(): Promise<OfflineStatus> {
    const queueSize = this.queue.length;
    const cachedQuizzes = (await this.getCachedQuizIds()).length;
    const lastSyncTime = await this.getLastSyncTime();
    const isOnline = this.networkState;

    return {
      isOnline,
      queueSize,
      cachedQuizzes,
      lastSyncTime,
    };
  }

  public onQueueStatusChange(callback: (stats: QueueStatistics) => void): void {
    this.queueStatusCallbacks.add(callback);
  }

  public offQueueStatusChange(callback: (stats: QueueStatistics) => void): void {
    this.queueStatusCallbacks.delete(callback);
  }

  private notifyQueueStatusChange(): void {
    const stats: QueueStatistics = {
      totalOperations: this.queue.length,
      pendingOperations: this.queue.filter((op) => op.retryCount === 0).length,
      retryOperations: this.queue.filter((op) => op.retryCount > 0).length,
      operationsByType: {
        [OfflineQueueType.QUIZ_START]: this.queue.filter((op) => op.type === OfflineQueueType.QUIZ_START).length,
        [OfflineQueueType.QUIZ_SUBMIT]: this.queue.filter((op) => op.type === OfflineQueueType.QUIZ_SUBMIT).length,
        [OfflineQueueType.QUIZ_RESULTS]: this.queue.filter((op) => op.type === OfflineQueueType.QUIZ_RESULTS).length,
        [OfflineQueueType.COURSE_PROGRESS]: this.queue.filter((op) => op.type === OfflineQueueType.COURSE_PROGRESS).length,
        [OfflineQueueType.TOPIC_PROGRESS]: this.queue.filter((op) => op.type === OfflineQueueType.TOPIC_PROGRESS).length,
      },
    };

    this.queueStatusCallbacks.forEach((callback) => {
      try {
        callback(stats);
      } catch (error) {
        console.error('[OfflineManager] Error in queue status callback:', error);
      }
    });
  }

  // ============================================================================
  // CLEANUP
  // ============================================================================

  public async cleanup(): Promise<void> {
    // Unsubscribe from network state changes
    if (this.networkUnsubscribe) {
      this.networkUnsubscribe();
      this.networkUnsubscribe = null;
    }

    // Clear callbacks
    this.networkStateCallback = null;
    this.queueStatusCallbacks.clear();

    // Clear processors
    this.processors.clear();

    this.managerInitialized = false;
    console.log('[OfflineManager] Cleaned up successfully');
  }

  // ============================================================================
  // DEBUG/TESTING HELPERS
  // ============================================================================

  // These methods are primarily for testing/debugging purposes

  public async forceProcessQueue(): Promise<void> {
    await this.processQueue();
  }

  public getProcessors(): Map<OfflineQueueType, OperationProcessor> {
    return new Map(this.processors);
  }

  public static get MAX_RETRIES(): number {
    return 3;
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const offlineManager = OfflineManager.getInstance();

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate a unique operation ID
 */
export function generateOperationId(): string {
  return `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Check if the app is currently online
 */
export async function checkNetworkConnection(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected ?? true;
  } catch (error) {
    console.error('[OfflineManager] Error checking network connection:', error);
    return true; // Assume online if check fails
  }
}

export default OfflineManager;
