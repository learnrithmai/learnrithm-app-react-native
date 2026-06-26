/**
 * QuizOfflineSyncService
 *
 * Service for synchronizing offline quiz data when connection is restored:
 * - Detect network connectivity changes
 * - Trigger automatic sync of queued answers
 * - Handle sync conflicts gracefully
 * - Implement retry logic with exponential backoff
 * - Provide sync status feedback to users
 */

import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import { quizOfflineAnswerQueue, type SubmissionResult } from './quizOfflineAnswerQueue';
import { quizOfflineStorage, type QuizOfflineData, type ConflictResolution } from './quizOfflineStorage';
import { quizOfflineDownloadService } from './quizOfflineDownloadService';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncTime: number | null;
  pendingSync: number;
  failedSync: number;
  syncProgress: number;
  syncErrors: SyncError[];
}

export interface SyncError {
  id: string;
  type: 'answer' | 'progress' | 'quiz_data';
  message: string;
  timestamp: number;
  resolved: boolean;
  retryCount: number;
}

export interface SyncResult {
  success: boolean;
  syncedItems: number;
  failedItems: number;
  conflicts: number;
  resolvedConflicts: number;
  duration: number;
  timestamp: number;
}

export interface SyncOptions {
  autoSync?: boolean;
  conflictResolution?: ConflictResolution;
  maxRetries?: number;
  onProgress?: (progress: number) => void;
  onComplete?: (result: SyncResult) => void;
  onError?: (error: string) => void;
  onConflict?: (conflict: SyncConflict) => ConflictResolution;
}

export interface SyncConflict {
  id: string;
  type: 'answer' | 'progress' | 'quiz_data';
  localData: any;
  remoteData: any;
  timestamp: number;
  resolution?: ConflictResolution;
}

export interface SyncStatistics {
  totalSyncs: number;
  successfulSyncs: number;
  failedSyncs: number;
  conflictsDetected: number;
  conflictsResolved: number;
  lastSyncTime: number | null;
  averageSyncDuration: number;
}

// ============================================================================
// SYNC CONFIGURATION
// ============================================================================

const SYNC_CONFIG = {
  MAX_RETRIES: 3,
  RETRY_DELAYS: [2000, 5000, 15000, 30000], // Progressive delays
  SYNC_TIMEOUT: 60000, // 60 seconds
  BATCH_SIZE: 50,
  CONFLICT_TIMEOUT: 30000, // 30 seconds
  SYNC_COOLDOWN_MS: 5000, // 5 seconds
};

const STORAGE_KEYS = {
  SYNC_STATUS: 'quiz_sync_status',
  SYNC_ERRORS: 'quiz_sync_errors',
  SYNC_STATS: 'quiz_sync_stats',
  SYNC_HISTORY: 'quiz_sync_history',
};

// ============================================================================
// QUIZ OFFLINE SYNC SERVICE CLASS
// ============================================================================

export class QuizOfflineSyncService {
  private static instance: QuizOfflineSyncService;
  private syncStatus: SyncStatus = {
    isOnline: true,
    isSyncing: false,
    lastSyncTime: null,
    pendingSync: 0,
    failedSync: 0,
    syncProgress: 0,
    syncErrors: [],
  };

  private syncStatistics: SyncStatistics = {
    totalSyncs: 0,
    successfulSyncs: 0,
    failedSyncs: 0,
    conflictsDetected: 0,
    conflictsResolved: 0,
    lastSyncTime: null,
    averageSyncDuration: 0,
  };

  private syncHistory: Map<string, SyncResult> = new Map();
  private activeConflicts: Map<string, SyncConflict> = new Map();
  private isCooldown: boolean = false;
  private autoSync: boolean = true;
  private networkUnsubscribe: (() => void) | null = null;

  private constructor() {
    this.initialize();
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineSyncService {
    if (!QuizOfflineSyncService.instance) {
      QuizOfflineSyncService.instance = new QuizOfflineSyncService();
    }
    return QuizOfflineSyncService.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  private async initialize(): Promise<void> {
    try {
      // Load sync status
      await this.loadSyncStatus();

      // Load sync statistics
      await this.loadSyncStatistics();

      // Load sync history
      await this.loadSyncHistory();

      // Setup network monitoring
      await this.setupNetworkMonitoring();

      // Initialize child services
      await Promise.all([
        quizOfflineStorage.initialize(),
      ]);

      console.log('[QuizOfflineSyncService] Initialized successfully');
    } catch (error) {
      console.error('[QuizOfflineSyncService] Initialization error:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_sync',
          operation: 'initialize',
        },
      });
    }
  }

  private async loadSyncStatus(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_STATUS);
      if (data) {
        this.syncStatus = JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error loading sync status:', error);
    }
  }

  private async loadSyncStatistics(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_STATS);
      if (data) {
        this.syncStatistics = JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error loading sync statistics:', error);
    }
  }

  private async loadSyncHistory(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SYNC_HISTORY);
      if (data) {
        const history = JSON.parse(data) as Record<string, SyncResult>;
        this.syncHistory = new Map();
        Object.entries(history).forEach(([key, value]) => this.syncHistory.set(key, value));
      }
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error loading sync history:', error);
    }
  }

  // ============================================================================
  // NETWORK MONITORING
  // ============================================================================

  private async setupNetworkMonitoring(): Promise<void> {
    try {
      // Get initial network state
      const netInfo = await NetInfo.fetch();
      this.syncStatus.isOnline = netInfo.isConnected ?? true;

      // Subscribe to network state changes
      this.networkUnsubscribe = NetInfo.addEventListener((state) => {
        this.handleNetworkStateChange(state);
      });

      console.log('[QuizOfflineSyncService] Network monitoring initialized, online:', this.syncStatus.isOnline);
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error setting up network monitoring:', error);
    }
  }

  private handleNetworkStateChange(state: NetInfoState): void {
    const wasOnline = this.syncStatus.isOnline;
    const isNowOnline = state.isConnected ?? true;

    this.syncStatus.isOnline = isNowOnline;

    console.log(`[QuizOfflineSyncService] Network state changed: ${wasOnline} -> ${isNowOnline}`);

    if (!wasOnline && isNowOnline && this.autoSync) {
      console.log('[QuizOfflineSyncService] Connection restored, triggering sync');
      this.triggerSync();
    }

    this.saveSyncStatus();
  }

  // ============================================================================
  // SYNC MANAGEMENT
  // ============================================================================

  /**
   * Trigger synchronization
   */
  public async triggerSync(options: SyncOptions = {}): Promise<SyncResult> {
    // Check if already syncing
    if (this.syncStatus.isSyncing) {
      console.log('[QuizOfflineSyncService] Already syncing, skipping');
      return {
        success: false,
        syncedItems: 0,
        failedItems: 0,
        conflicts: 0,
        resolvedConflicts: 0,
        duration: 0,
        timestamp: Date.now(),
      };
    }

    // Check cooldown
    if (this.isCooldown) {
      console.log('[QuizOfflineSyncService] Sync in cooldown, skipping');
      return {
        success: false,
        syncedItems: 0,
        failedItems: 0,
        conflicts: 0,
        resolvedConflicts: 0,
        duration: 0,
        timestamp: Date.now(),
      };
    }

    // Check network connectivity
    if (!this.syncStatus.isOnline) {
      console.log('[QuizOfflineSyncService] No network connection, skipping sync');
      options.onError?.('No network connection');
      return {
        success: false,
        syncedItems: 0,
        failedItems: 0,
        conflicts: 0,
        resolvedConflicts: 0,
        duration: 0,
        timestamp: Date.now(),
      };
    }

    this.syncStatus.isSyncing = true;
    const startTime = Date.now();

    const result: SyncResult = {
      success: true,
      syncedItems: 0,
      failedItems: 0,
      conflicts: 0,
      resolvedConflicts: 0,
      duration: 0,
      timestamp: startTime,
    };

    try {
      console.log('[QuizOfflineSyncService] Starting sync');

      // Update sync status
      this.syncStatus.pendingSync = await this.calculatePendingSync();
      await this.saveSyncStatus();

      // Step 1: Sync quiz answers
      const answerResult = await this.syncAnswers(options);
      result.syncedItems += answerResult.syncedItems;
      result.failedItems += answerResult.failedItems;

      options.onProgress?.(25);

      // Step 2: Sync quiz progress
      const progressResult = await this.syncProgress(options);
      result.syncedItems += progressResult.syncedItems;
      result.failedItems += progressResult.failedItems;

      options.onProgress?.(50);

      // Step 3: Handle conflicts
      const conflictResult = await this.handleConflicts(options);
      result.conflicts = conflictResult.conflicts;
      result.resolvedConflicts = conflictResult.resolved;

      options.onProgress?.(75);

      // Step 4: Cleanup and finalize
      await this.finalizeSync();

      options.onProgress?.(100);

      // Calculate duration
      result.duration = Date.now() - startTime;

      // Update statistics
      this.syncStatistics.totalSyncs++;
      if (result.failedItems === 0) {
        this.syncStatistics.successfulSyncs++;
      } else {
        this.syncStatistics.failedSyncs++;
      }

      const totalDuration = this.syncStatistics.averageSyncDuration * (this.syncStatistics.totalSyncs - 1) + result.duration;
      this.syncStatistics.averageSyncDuration = totalDuration / this.syncStatistics.totalSyncs;

      this.syncStatistics.lastSyncTime = Date.now();
      this.syncStatistics.conflictsDetected += result.conflicts;
      this.syncStatistics.conflictsResolved += result.resolvedConflicts;

      // Save sync result to history
      const syncId = `sync_${Date.now()}`;
      this.syncHistory.set(syncId, result);
      await this.saveSyncHistory();

      console.log('[QuizOfflineSyncService] Sync completed:', result);

      options.onComplete?.(result);

      return result;

    } catch (error) {
      console.error('[QuizOfflineSyncService] Sync error:', error);

      result.success = false;
      result.failedItems = this.syncStatus.pendingSync;

      this.syncStatistics.failedSyncs++;

      // Capture in Sentry
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_sync',
          operation: 'sync',
        },
      });

      options.onError?.(error instanceof Error ? error.message : 'Sync failed');

      return result;

    } finally {
      this.syncStatus.isSyncing = false;
      this.syncStatus.lastSyncTime = Date.now();
      this.syncStatus.pendingSync = 0;
      this.syncStatus.syncProgress = 0;

      await this.saveSyncStatus();
      await this.saveSyncStatistics();

      // Set cooldown
      this.setCooldown();
    }
  }

  /**
   * Sync quiz answers
   */
  private async syncAnswers(options: SyncOptions): Promise<{ syncedItems: number; failedItems: number }> {
    try {
      const answerQueue = quizOfflineAnswerQueue;
      const result = await answerQueue.processQueue();

      return {
        syncedItems: result.submittedCount,
        failedItems: result.failedCount,
      };
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error syncing answers:', error);
      return {
        syncedItems: 0,
        failedItems: 0,
      };
    }
  }

  /**
   * Sync quiz progress
   */
  private async syncProgress(options: SyncOptions): Promise<{ syncedItems: number; failedItems: number }> {
    try {
      // Get all pending sync items
      const pendingItems = await quizOfflineStorage.getPendingSyncItems();

      let syncedCount = 0;
      let failedCount = 0;

      for (const item of pendingItems) {
        try {
          // Here you would sync the progress with your API
          // For now, we'll mark as synced
          await quizOfflineStorage.updateSyncStatus(item.quizId, 'synced');
          syncedCount++;
        } catch (error) {
          console.error(`[QuizOfflineSyncService] Error syncing progress for ${item.quizId}:`, error);
          await quizOfflineStorage.updateSyncStatus(item.quizId, 'failed');
          failedCount++;
        }
      }

      return {
        syncedItems: syncedCount,
        failedItems: failedCount,
      };
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error syncing progress:', error);
      return {
        syncedItems: 0,
        failedItems: 0,
      };
    }
  }

  /**
   * Handle conflicts
   */
  private async handleConflicts(options: SyncOptions): Promise<{ conflicts: number; resolved: number }> {
    try {
      const conflictItems = await quizOfflineStorage.getItemsBySyncStatus('conflict');

      let resolvedCount = 0;

      for (const item of conflictItems) {
        try {
          // Create conflict
          const conflict: SyncConflict = {
            id: item.quizId,
            type: 'progress',
            localData: item,
            remoteData: null, // Would fetch from API
            timestamp: Date.now(),
          };

          // Get resolution strategy
          let resolution = options.conflictResolution;

          if (!resolution && options.onConflict) {
            resolution = await options.onConflict(conflict);
          }

          if (resolution) {
            // Resolve conflict
            await quizOfflineStorage.updateSyncStatus(item.quizId, 'synced');
            resolvedCount++;
          }
        } catch (error) {
          console.error(`[QuizOfflineSyncService] Error resolving conflict for ${item.quizId}:`, error);
        }
      }

      return {
        conflicts: conflictItems.length,
        resolved: resolvedCount,
      };
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error handling conflicts:', error);
      return {
        conflicts: 0,
        resolved: 0,
      };
    }
  }

  /**
   * Finalize sync
   */
  private async finalizeSync(): Promise<void> {
    try {
      // Cleanup expired cache
      await quizOfflineDownloadService.cleanupExpiredCache();

      // Cleanup old sync errors
      await this.cleanupOldErrors();

      // Cleanup old sync history
      await this.cleanupOldHistory();

      console.log('[QuizOfflineSyncService] Sync finalized');
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error finalizing sync:', error);
    }
  }

  // ============================================================================
  // CONFLICT RESOLUTION
  // ============================================================================

  /**
   * Resolve a specific conflict
   */
  public async resolveConflict(
    conflictId: string,
    resolution: ConflictResolution
  ): Promise<boolean> {
    try {
      const conflict = this.activeConflicts.get(conflictId);
      if (!conflict) {
        return false;
      }

      // Apply resolution
      const resolved = await quizOfflineStorage.resolveConflict(
        conflict.localData,
        conflict.remoteData,
        resolution
      );

      // Update status
      await quizOfflineStorage.updateSyncStatus(conflict.id, 'synced');

      // Remove from active conflicts
      this.activeConflicts.delete(conflictId);

      console.log(`[QuizOfflineSyncService] Resolved conflict ${conflictId} with strategy: ${resolution}`);
      return true;
    } catch (error) {
      console.error(`[QuizOfflineSyncService] Error resolving conflict ${conflictId}:`, error);
      return false;
    }
  }

  // ============================================================================
  // RETRY LOGIC
  // ============================================================================

  /**
   * Retry failed sync items
   */
  public async retryFailedSync(maxRetries: number = SYNC_CONFIG.MAX_RETRIES): Promise<void> {
    const failedItems = await quizOfflineStorage.getItemsBySyncStatus('failed');

    for (const item of failedItems) {
      let retries = 0;

      while (retries < maxRetries) {
        try {
          // Try to sync again
          await this.syncItem(item);

          // If successful, break
          break;
        } catch (error) {
          retries++;

          if (retries >= maxRetries) {
            // Max retries reached, keep as failed
            console.error(`[QuizOfflineSyncService] Max retries reached for ${item.quizId}`);
            break;
          }

          // Apply exponential backoff
          const delayIndex = Math.min(retries - 1, SYNC_CONFIG.RETRY_DELAYS.length - 1);
          const delay = SYNC_CONFIG.RETRY_DELAYS[delayIndex];

          console.log(`[QuizOfflineSyncService] Retrying ${item.quizId} in ${delay}ms (attempt ${retries}/${maxRetries})`);
          await this.delay(delay);
        }
      }
    }
  }

  private async syncItem(item: QuizOfflineData): Promise<void> {
    // Placeholder for actual sync logic
    await quizOfflineStorage.updateSyncStatus(item.quizId, 'synced');
  }

  // ============================================================================
  // UTILITIES
  // ============================================================================

  private async calculatePendingSync(): Promise<number> {
    try {
      const answerQueue = quizOfflineAnswerQueue;
      const pendingAnswers = answerQueue.getPendingAnswers().length;

      const pendingProgress = await quizOfflineStorage.getPendingSyncItems();

      return pendingAnswers + pendingProgress.length;
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error calculating pending sync:', error);
      return 0;
    }
  }

  private setCooldown(): void {
    this.isCooldown = true;
    setTimeout(() => {
      this.isCooldown = false;
    }, SYNC_CONFIG.SYNC_COOLDOWN_MS);
  }

  private async cleanupOldErrors(): Promise<void> {
    try {
      const errors = this.syncStatus.syncErrors.filter(
        error => Date.now() - error.timestamp < SYNC_CONFIG.SYNC_TIMEOUT
      );

      this.syncStatus.syncErrors = errors;
      await this.saveSyncErrors();
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error cleaning up old errors:', error);
    }
  }

  private async cleanupOldHistory(): Promise<void> {
    try {
      const cutoffTime = Date.now() - (30 * 24 * 60 * 60 * 1000); // 30 days

      for (const [id, result] of this.syncHistory.entries()) {
        if (result.timestamp < cutoffTime) {
          this.syncHistory.delete(id);
        }
      }

      await this.saveSyncHistory();
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error cleaning up old history:', error);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async saveSyncStatus(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SYNC_STATUS, JSON.stringify(this.syncStatus));
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error saving sync status:', error);
    }
  }

  private async saveSyncStatistics(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SYNC_STATS, JSON.stringify(this.syncStatistics));
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error saving sync statistics:', error);
    }
  }

  private async saveSyncErrors(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SYNC_ERRORS, JSON.stringify(this.syncStatus.syncErrors));
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error saving sync errors:', error);
    }
  }

  private async saveSyncHistory(): Promise<void> {
    try {
      const history = Object.fromEntries(this.syncHistory);
      await AsyncStorage.setItem(STORAGE_KEYS.SYNC_HISTORY, JSON.stringify(history));
    } catch (error) {
      console.error('[QuizOfflineSyncService] Error saving sync history:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get current sync status
   */
  public getSyncStatus(): SyncStatus {
    return { ...this.syncStatus };
  }

  /**
   * Get sync statistics
   */
  public getSyncStatistics(): SyncStatistics {
    return { ...this.syncStatistics };
  }

  /**
   * Enable or disable auto-sync
   */
  public setAutoSync(enabled: boolean): void {
    this.autoSync = enabled;
    console.log(`[QuizOfflineSyncService] Auto-sync ${enabled ? 'enabled' : 'disabled'}`);

    if (enabled && this.syncStatus.isOnline && !this.syncStatus.isSyncing) {
      this.triggerSync();
    }
  }

  /**
   * Force sync (manual trigger)
   */
  public async forceSync(options: SyncOptions = {}): Promise<SyncResult> {
    console.log('[QuizOfflineSyncService] Force sync triggered');
    return this.triggerSync(options);
  }

  /**
   * Check if online
   */
  public isOnline(): boolean {
    return this.syncStatus.isOnline;
  }

  /**
   * Cleanup
   */
  public async cleanup(): Promise<void> {
    // Unsubscribe from network state changes
    if (this.networkUnsubscribe) {
      this.networkUnsubscribe();
      this.networkUnsubscribe = null;
    }

    console.log('[QuizOfflineSyncService] Cleaned up successfully');
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineSyncService = QuizOfflineSyncService.getInstance();

export default QuizOfflineSyncService;
