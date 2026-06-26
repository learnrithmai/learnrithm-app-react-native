/**
 * QuizOfflineIntegrationService
 *
 * Main integration service that combines all offline quiz functionality:
 * - Coordinates between all offline services
 * - Provides unified API for offline operations
 * - Handles service initialization and lifecycle
 * - Manages offline state and transitions
 * - Provides debugging and monitoring capabilities
 */

import NetInfo from '@react-native-community/netinfo';
import * as Sentry from '@sentry/react-native';
import { quizOfflineDownloadService } from './quizOfflineDownloadService';
import { quizOfflineAnswerQueue, type QueuedAnswer } from './quizOfflineAnswerQueue';
import { quizOfflineSyncService, type SyncOptions } from './quizOfflineSyncService';
import { quizOfflineProgressService, type OfflineQuizProgress } from './quizOfflineProgressService';
import { quizOfflineConflictResolution, type Conflict } from './quizOfflineConflictResolution';
import { offlineManager } from '@/utils/offlineManager';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface OfflineState {
  isOffline: boolean;
  isDownloading: boolean;
  isSyncing: boolean;
  hasPendingData: boolean;
  cachedQuizzes: number;
  queuedAnswers: number;
  pendingConflicts: number;
  lastSyncTime: number | null;
  lastDownloadTime: number | null;
}

export interface OfflineStatistics {
  storage: {
    totalSize: number;
    usedSize: number;
    availableSize: number;
  };
  quizzes: {
    totalCached: number;
    totalDownloaded: number;
    totalCompleted: number;
    averageCompletionTime: number;
  };
  answers: {
    totalQueued: number;
    totalSubmitted: number;
    totalFailed: number;
    submissionSuccessRate: number;
  };
  sync: {
    totalSyncs: number;
    successfulSyncs: number;
    failedSyncs: number;
    averageSyncDuration: number;
  };
  conflicts: {
    totalDetected: number;
    totalResolved: number;
    autoResolved: number;
    manualResolved: number;
    currentPending: number;
  };
  progress: {
    currentStreak: number;
    longestStreak: number;
    totalQuizzesStarted: number;
    totalQuizzesCompleted: number;
    averageAccuracy: number;
  };
}

export interface DownloadOptions {
  onProgress?: (progress: number) => void;
  onComplete?: () => void;
  onError?: (error: string) => void;
  cacheExpiryDays?: number;
}

export interface ServiceStatus {
  name: string;
  initialized: boolean;
  healthy: boolean;
  lastActivity: number | null;
  errorCount: number;
  lastError?: string;
}

// ============================================================================
// QUIZ OFFLINE INTEGRATION SERVICE CLASS
// ============================================================================

export class QuizOfflineIntegrationService {
  private static instance: QuizOfflineIntegrationService;
  private initialized: boolean = false;
  private offlineState: OfflineState = {
    isOffline: false,
    isDownloading: false,
    isSyncing: false,
    hasPendingData: false,
    cachedQuizzes: 0,
    queuedAnswers: 0,
    pendingConflicts: 0,
    lastSyncTime: null,
    lastDownloadTime: null,
  };

  private serviceStatuses: Map<string, ServiceStatus> = new Map();
  private stateUpdateCallbacks: Set<(state: OfflineState) => void> = new Set();

  private constructor() {
    // Initialize service statuses
    this.serviceStatuses.set('downloadService', {
      name: 'Download Service',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });

    this.serviceStatuses.set('answerQueue', {
      name: 'Answer Queue',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });

    this.serviceStatuses.set('syncService', {
      name: 'Sync Service',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });

    this.serviceStatuses.set('progressService', {
      name: 'Progress Service',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });

    this.serviceStatuses.set('conflictResolution', {
      name: 'Conflict Resolution',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });

    this.serviceStatuses.set('offlineManager', {
      name: 'Offline Manager',
      initialized: false,
      healthy: true,
      lastActivity: null,
      errorCount: 0,
    });
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineIntegrationService {
    if (!QuizOfflineIntegrationService.instance) {
      QuizOfflineIntegrationService.instance = new QuizOfflineIntegrationService();
    }
    return QuizOfflineIntegrationService.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  /**
   * Initialize all offline services
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      console.log('[QuizOfflineIntegration] Already initialized');
      return;
    }

    try {
      console.log('[QuizOfflineIntegration] Starting initialization...');

      // Initialize services in dependency order
      await this.initializeOfflineManager();
      await this.initializeDownloadService();
      await this.initializeAnswerQueue();
      await this.initializeProgressService();
      await this.initializeSyncService();
      await this.initializeConflictResolution();

      // Setup network monitoring
      await this.setupNetworkMonitoring();

      // Update initial state
      await this.updateOfflineState();

      this.initialized = true;

      console.log('[QuizOfflineIntegration] Initialization completed successfully');

    } catch (error) {
      console.error('[QuizOfflineIntegration] Initialization error:', error);

      // Update service statuses
      for (const [key, status] of this.serviceStatuses) {
        if (!status.initialized) {
          status.healthy = false;
          status.lastError = error instanceof Error ? error.message : 'Initialization failed';
          status.errorCount++;
        }
      }

      // Capture in Sentry
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_integration',
          operation: 'initialize',
        },
      });

      throw error;
    }
  }

  private async initializeOfflineManager(): Promise<void> {
    try {
      await offlineManager.initialize();

      this.updateServiceStatus('offlineManager', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Offline Manager initialized');
    } catch (error) {
      this.updateServiceStatus('offlineManager', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('offlineManager')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async initializeDownloadService(): Promise<void> {
    try {
      // Download service initializes in constructor
      this.updateServiceStatus('downloadService', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Download Service initialized');
    } catch (error) {
      this.updateServiceStatus('downloadService', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('downloadService')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async initializeAnswerQueue(): Promise<void> {
    try {
      // Answer queue initializes in constructor
      this.updateServiceStatus('answerQueue', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Answer Queue initialized');
    } catch (error) {
      this.updateServiceStatus('answerQueue', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('answerQueue')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async initializeProgressService(): Promise<void> {
    try {
      // Progress service initializes in constructor
      this.updateServiceStatus('progressService', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Progress Service initialized');
    } catch (error) {
      this.updateServiceStatus('progressService', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('progressService')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async initializeSyncService(): Promise<void> {
    try {
      // Sync service initializes in constructor
      this.updateServiceStatus('syncService', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Sync Service initialized');
    } catch (error) {
      this.updateServiceStatus('syncService', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('syncService')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async initializeConflictResolution(): Promise<void> {
    try {
      // Conflict resolution initializes in constructor
      this.updateServiceStatus('conflictResolution', {
        initialized: true,
        lastActivity: Date.now(),
      });

      console.log('[QuizOfflineIntegration] Conflict Resolution initialized');
    } catch (error) {
      this.updateServiceStatus('conflictResolution', {
        healthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        errorCount: this.serviceStatuses.get('conflictResolution')!.errorCount + 1,
      });
      throw error;
    }
  }

  private async setupNetworkMonitoring(): Promise<void> {
    try {
      const netInfo = await NetInfo.fetch();
      this.offlineState.isOffline = !netInfo.isConnected;

      NetInfo.addEventListener((state) => {
        const wasOffline = this.offlineState.isOffline;
        const isNowOffline = !state.isConnected;

        this.offlineState.isOffline = isNowOffline;

        if (wasOffline && !isNowOffline) {
          console.log('[QuizOfflineIntegration] Connection restored, triggering sync');
          this.onConnectionRestored();
        } else if (!wasOffline && isNowOffline) {
          console.log('[QuizOfflineIntegration] Connection lost');
          this.onConnectionLost();
        }

        this.notifyStateChange();
      });

      console.log('[QuizOfflineIntegration] Network monitoring setup');
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error setting up network monitoring:', error);
    }
  }

  // ============================================================================
  // NETWORK STATE HANDLING
  // ============================================================================

  private async onConnectionRestored(): Promise<void> {
    try {
      console.log('[QuizOfflineIntegration] Handling connection restoration');

      // Trigger automatic sync
      await quizOfflineSyncService.triggerSync({
        onComplete: (result) => {
          console.log('[QuizOfflineIntegration] Auto-sync completed:', result);
          this.offlineState.lastSyncTime = Date.now();
          this.notifyStateChange();
        },
        onError: (error) => {
          console.error('[QuizOfflineIntegration] Auto-sync error:', error);
        },
      });

    } catch (error) {
      console.error('[QuizOfflineIntegration] Error handling connection restoration:', error);
    }
  }

  private async onConnectionLost(): Promise<void> {
    try {
      console.log('[QuizOfflineIntegration] Handling connection loss');

      // Update state to reflect offline mode
      await this.updateOfflineState();

    } catch (error) {
      console.error('[QuizOfflineIntegration] Error handling connection loss:', error);
    }
  }

  // ============================================================================
  // PUBLIC API - QUIZ DOWNLOAD
  // ============================================================================

  /**
   * Download quiz for offline use
   */
  public async downloadQuizForOffline(quizId: string, options: DownloadOptions = {}): Promise<boolean> {
    try {
      this.offlineState.isDownloading = true;
      this.notifyStateChange();

      const metadata = await quizOfflineDownloadService.downloadQuiz(quizId, {
        onProgress: (progress) => {
          options.onProgress?.(progress.percentage);
        },
        onComplete: (metadata) => {
          this.offlineState.lastDownloadTime = Date.now();
          options.onComplete?.();
        },
        onError: (error) => {
          options.onError?.(error);
        },
        cacheExpiryDays: options.cacheExpiryDays,
      });

      this.offlineState.isDownloading = false;
      await this.updateOfflineState();
      this.notifyStateChange();

      return metadata !== null;
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error downloading quiz:', error);
      this.offlineState.isDownloading = false;
      options.onError?.(error instanceof Error ? error.message : 'Download failed');
      return false;
    }
  }

  /**
   * Check if quiz is cached
   */
  public async isQuizCached(quizId: string): Promise<boolean> {
    try {
      const cached = await quizOfflineDownloadService.getCachedQuiz(quizId);
      return cached.isValid;
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error checking quiz cache:', error);
      return false;
    }
  }

  /**
   * Get cached quiz data
   */
  public async getCachedQuiz(quizId: string): Promise<any> {
    try {
      return await quizOfflineDownloadService.loadCachedQuestions(quizId);
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error loading cached quiz:', error);
      return null;
    }
  }

  // ============================================================================
  // PUBLIC API - ANSWER QUEUE
  // ============================================================================

  /**
   * Queue answer for submission
   */
  public async queueAnswer(answer: Omit<QueuedAnswer, 'id' | 'timestamp' | 'attempts'>): Promise<string> {
    try {
      const answerId = await quizOfflineAnswerQueue.enqueueAnswer(answer);
      await this.updateOfflineState();
      this.notifyStateChange();
      return answerId;
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error queuing answer:', error);
      throw error;
    }
  }

  /**
   * Get pending answers count
   */
  public getPendingAnswersCount(): number {
    return quizOfflineAnswerQueue.getQueueSize();
  }

  // ============================================================================
  // PUBLIC API - PROGRESS TRACKING
  // ============================================================================

  /**
   * Start tracking quiz progress
   */
  public async startQuizProgress(quizData: any): Promise<void> {
    try {
      await quizOfflineProgressService.startQuizProgress(quizData);
      await this.updateOfflineState();
      this.notifyStateChange();
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error starting quiz progress:', error);
      throw error;
    }
  }

  /**
   * Update quiz progress
   */
  public async updateQuizProgress(quizId: string, updates: any): Promise<void> {
    try {
      await quizOfflineProgressService.updateQuizProgress(quizId, updates);
      await this.updateOfflineState();
      this.notifyStateChange();
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error updating quiz progress:', error);
      throw error;
    }
  }

  /**
   * Complete quiz
   */
  public async completeQuiz(quizId: string, result: any): Promise<void> {
    try {
      await quizOfflineProgressService.completeQuiz(quizId, result);
      await this.updateOfflineState();
      this.notifyStateChange();
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error completing quiz:', error);
      throw error;
    }
  }

  /**
   * Get quiz progress
   */
  public getQuizProgress(quizId: string): OfflineQuizProgress | undefined {
    return quizOfflineProgressService.getQuizProgress(quizId);
  }

  // ============================================================================
  // PUBLIC API - SYNC
  // ============================================================================

  /**
   * Force synchronization
   */
  public async forceSync(options: SyncOptions = {}): Promise<any> {
    try {
      this.offlineState.isSyncing = true;
      this.notifyStateChange();

      const result = await quizOfflineSyncService.forceSync(options);

      this.offlineState.isSyncing = false;
      this.offlineState.lastSyncTime = Date.now();
      await this.updateOfflineState();
      this.notifyStateChange();

      return result;
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error forcing sync:', error);
      this.offlineState.isSyncing = false;
      options.onError?.(error instanceof Error ? error.message : 'Sync failed');
      return null;
    }
  }

  // ============================================================================
  // PUBLIC API - CONFLICT RESOLUTION
  // ============================================================================

  /**
   * Get pending conflicts
   */
  public getPendingConflicts(): Conflict[] {
    return quizOfflineConflictResolution.getPendingConflicts();
  }

  /**
   * Resolve conflict
   */
  public async resolveConflict(conflictId: string, resolution: any): Promise<boolean> {
    try {
      const success = await quizOfflineConflictResolution.resolveConflict(conflictId, resolution);
      await this.updateOfflineState();
      this.notifyStateChange();
      return success;
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error resolving conflict:', error);
      return false;
    }
  }

  // ============================================================================
  // PUBLIC API - STATE AND STATISTICS
  // ============================================================================

  /**
   * Get current offline state
   */
  public getOfflineState(): OfflineState {
    return { ...this.offlineState };
  }

  /**
   * Get comprehensive offline statistics
   */
  public async getOfflineStatistics(): Promise<OfflineStatistics> {
    try {
      const cacheStats = await quizOfflineDownloadService.getCacheStatistics();
      const answerStats = quizOfflineAnswerQueue.getStatistics();
      const syncStats = quizOfflineSyncService.getSyncStatistics();
      const conflictStats = quizOfflineConflictResolution.getStatistics();
      const progressStats = quizOfflineProgressService.getStatistics();

      return {
        storage: {
          totalSize: 100 * 1024 * 1024, // 100MB placeholder
          usedSize: cacheStats.totalSize,
          availableSize: 100 * 1024 * 1024 - cacheStats.totalSize,
        },
        quizzes: {
          totalCached: cacheStats.totalQuizzes,
          totalDownloaded: cacheStats.validQuizzes,
          totalCompleted: progressStats.totalQuizzesCompleted,
          averageCompletionTime: progressStats.averageTimePerQuiz,
        },
        answers: {
          totalQueued: answerStats.totalAnswers,
          totalSubmitted: answerStats.submittedAnswers,
          totalFailed: answerStats.failedAnswers,
          submissionSuccessRate: answerStats.totalAnswers > 0
            ? (answerStats.submittedAnswers / answerStats.totalAnswers) * 100
            : 100,
        },
        sync: {
          totalSyncs: syncStats.totalSyncs,
          successfulSyncs: syncStats.successfulSyncs,
          failedSyncs: syncStats.failedSyncs,
          averageSyncDuration: syncStats.averageSyncDuration,
        },
        conflicts: {
          totalDetected: conflictStats.totalConflicts,
          totalResolved: conflictStats.resolvedConflicts,
          autoResolved: conflictStats.autoResolvedConflicts,
          manualResolved: conflictStats.manuallyResolvedConflicts,
          currentPending: conflictStats.pendingConflicts,
        },
        progress: {
          currentStreak: progressStats.currentStreak,
          longestStreak: progressStats.longestStreak,
          totalQuizzesStarted: progressStats.totalQuizzesStarted,
          totalQuizzesCompleted: progressStats.totalQuizzesCompleted,
          averageAccuracy: progressStats.averageAccuracy,
        },
      };
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error getting statistics:', error);
      throw error;
    }
  }

  /**
   * Get service statuses
   */
  public getServiceStatuses(): ServiceStatus[] {
    const statuses: ServiceStatus[] = [];
    this.serviceStatuses.forEach(status => statuses.push(status));
    return statuses;
  }

  /**
   * Register state change callback
   */
  public onStateChange(callback: (state: OfflineState) => void): void {
    this.stateUpdateCallbacks.add(callback);
  }

  /**
   * Unregister state change callback
   */
  public offStateChange(callback: (state: OfflineState) => void): void {
    this.stateUpdateCallbacks.delete(callback);
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  private async updateOfflineState(): Promise<void> {
    try {
      const cacheStats = await quizOfflineDownloadService.getCacheStatistics();
      const answerStats = quizOfflineAnswerQueue.getStatistics();
      const syncStats = quizOfflineSyncService.getSyncStatistics();
      const conflictStats = quizOfflineConflictResolution.getStatistics();

      this.offlineState.cachedQuizzes = cacheStats.validQuizzes;
      this.offlineState.queuedAnswers = answerStats.totalAnswers;
      this.offlineState.pendingConflicts = conflictStats.pendingConflicts;
      this.offlineState.hasPendingData =
        answerStats.totalAnswers > 0 ||
        conflictStats.pendingConflicts > 0 ||
        syncStats.lastSyncTime === null;
      this.offlineState.lastSyncTime = syncStats.lastSyncTime;

    } catch (error) {
      console.error('[QuizOfflineIntegration] Error updating offline state:', error);
    }
  }

  private updateServiceStatus(serviceKey: string, updates: Partial<ServiceStatus>): void {
    const status = this.serviceStatuses.get(serviceKey);
    if (status) {
      this.serviceStatuses.set(serviceKey, { ...status, ...updates });
    }
  }

  private notifyStateChange(): void {
    this.stateUpdateCallbacks.forEach(callback => {
      try {
        callback(this.getOfflineState());
      } catch (error) {
        console.error('[QuizOfflineIntegration] Error in state change callback:', error);
      }
    });
  }

  /**
   * Check if initialized
   */
  public isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Cleanup all services
   */
  public async cleanup(): Promise<void> {
    try {
      await offlineManager.cleanup();
      await quizOfflineSyncService.cleanup();
      await quizOfflineProgressService.cleanup();

      this.stateUpdateCallbacks.clear();
      this.initialized = false;

      console.log('[QuizOfflineIntegration] Cleanup completed');
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error during cleanup:', error);
    }
  }

  /**
   * Reset all offline data
   */
  public async resetAllData(): Promise<void> {
    try {
      await quizOfflineDownloadService.clearAllCache();
      await quizOfflineAnswerQueue.clearQueue();
      await quizOfflineProgressService.clearAllProgress();
      await quizOfflineConflictResolution.clearAllConflicts();

      await this.updateOfflineState();
      this.notifyStateChange();

      console.log('[QuizOfflineIntegration] All offline data reset');
    } catch (error) {
      console.error('[QuizOfflineIntegration] Error resetting data:', error);
      throw error;
    }
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineIntegrationService = QuizOfflineIntegrationService.getInstance();

export default QuizOfflineIntegrationService;
