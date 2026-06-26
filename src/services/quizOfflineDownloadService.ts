/**
 * QuizOfflineDownloadService
 *
 * Service for downloading and caching quiz data for offline use:
 * - Download quiz questions and metadata
 * - Store in local AsyncStorage for offline access
 * - Implement cache validation and expiration
 * - Handle partial downloads and resume capability
 * - Create download progress tracking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';
import { offlineManager, type QuizQuestion } from '@/utils/offlineManager';
import NetInfo from '@react-native-community/netinfo';
import * as Sentry from '@sentry/react-native';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface DownloadProgress {
  quizId: string;
  totalQuestions: number;
  downloadedQuestions: number;
  percentage: number;
  status: 'downloading' | 'completed' | 'failed' | 'paused';
  error?: string;
  startTime: number;
  lastUpdate: number;
}

export interface QuizCacheMetadata {
  quizId: string;
  sessionCode?: string;
  title: string;
  topic: string;
  difficulty: string;
  questionCount: number;
  cachedAt: number;
  expiresAt: number;
  size: number;
  version: number;
  isValid: boolean;
}

export interface DownloadOptions {
  onProgress?: (progress: DownloadProgress) => void;
  onComplete?: (metadata: QuizCacheMetadata) => void;
  onError?: (error: string) => void;
  cacheExpiryDays?: number;
  includeMetadata?: boolean;
}

export interface CacheValidationResult {
  isValid: boolean;
  isExpired: boolean;
  isPartial: boolean;
  size: number;
  canResume: boolean;
  metadata?: QuizCacheMetadata;
}

// ============================================================================
// SERVICE CONFIGURATION
// ============================================================================

const CACHE_CONFIG = {
  DEFAULT_EXPIRY_DAYS: 7,
  MAX_CACHE_SIZE_MB: 50,
  CHUNK_SIZE: 10, // Questions per chunk
  MAX_RETRIES: 3,
  RETRY_DELAY_MS: 1000,
};

const STORAGE_KEYS = {
  DOWNLOAD_PROGRESS: 'quiz_download_progress',
  CACHE_METADATA: 'quiz_cache_metadata',
  DOWNLOAD_QUEUE: 'quiz_download_queue',
  CACHE_STATS: 'quiz_cache_stats',
};

// ============================================================================
// QUIZ OFFLINE DOWNLOAD SERVICE CLASS
// ============================================================================

export class QuizOfflineDownloadService {
  private static instance: QuizOfflineDownloadService;
  private downloadProgress: Map<string, DownloadProgress> = new Map();
  private downloadQueue: string[] = [];
  private isProcessingQueue: boolean = false;
  private activeDownloads: Set<string> = new Set();

  private constructor() {
    this.loadDownloadProgress();
    this.loadDownloadQueue();
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineDownloadService {
    if (!QuizOfflineDownloadService.instance) {
      QuizOfflineDownloadService.instance = new QuizOfflineDownloadService();
    }
    return QuizOfflineDownloadService.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  private async loadDownloadProgress(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.DOWNLOAD_PROGRESS);
      if (data) {
        const progress = JSON.parse(data) as Record<string, DownloadProgress>;
        this.downloadProgress = new Map(Object.entries(progress));

        // Reset any active downloads to paused on restart
        this.downloadProgress.forEach((progress, quizId) => {
          if (progress.status === 'downloading') {
            progress.status = 'paused';
            this.downloadProgress.set(quizId, progress);
          }
        });

        await this.saveDownloadProgress();
      }
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error loading download progress:', error);
    }
  }

  private async loadDownloadQueue(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.DOWNLOAD_QUEUE);
      if (data) {
        this.downloadQueue = JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error loading download queue:', error);
    }
  }

  private async saveDownloadProgress(): Promise<void> {
    try {
      const progress = Object.fromEntries(this.downloadProgress);
      await AsyncStorage.setItem(STORAGE_KEYS.DOWNLOAD_PROGRESS, JSON.stringify(progress));
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error saving download progress:', error);
    }
  }

  private async saveDownloadQueue(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.DOWNLOAD_QUEUE, JSON.stringify(this.downloadQueue));
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error saving download queue:', error);
    }
  }

  // ============================================================================
  // DOWNLOAD MANAGEMENT
  // ============================================================================

  /**
   * Download quiz data for offline use
   */
  public async downloadQuiz(
    quizId: string,
    options: DownloadOptions = {}
  ): Promise<QuizCacheMetadata | null> {
    // Check if already downloaded
    const cached = await this.getCachedQuiz(quizId);
    if (cached && cached.isValid && !cached.isExpired && cached.metadata) {
      console.log(`[QuizOfflineDownloadService] Quiz ${quizId} already cached`);
      options.onComplete?.(cached.metadata);
      return cached.metadata;
    }

    // Check network connectivity
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) {
      const error = 'No internet connection available for download';
      options.onError?.(error);
      return null;
    }

    // Check if already downloading
    if (this.activeDownloads.has(quizId)) {
      console.log(`[QuizOfflineDownloadService] Quiz ${quizId} is already being downloaded`);
      return null;
    }

    try {
      this.activeDownloads.add(quizId);

      // Initialize download progress
      const progress: DownloadProgress = {
        quizId,
        totalQuestions: 0,
        downloadedQuestions: 0,
        percentage: 0,
        status: 'downloading',
        startTime: Date.now(),
        lastUpdate: Date.now(),
      };

      this.downloadProgress.set(quizId, progress);
      await this.saveDownloadProgress();
      options.onProgress?.(progress);

      // Fetch quiz data from API
      const quizData = await this.fetchQuizData(quizId);

      if (!quizData || quizData.questions.length === 0) {
        throw new Error('No quiz data available');
      }

      // Update progress with total questions
      progress.totalQuestions = quizData.questions.length;
      progress.lastUpdate = Date.now();
      this.downloadProgress.set(quizId, progress);
      await this.saveDownloadProgress();
      options.onProgress?.(progress);

      // Cache quiz data in chunks
      await this.cacheQuizData(quizId, quizData, options);

      // Create cache metadata
      const metadata: QuizCacheMetadata = {
        quizId,
        sessionCode: quizData.sessionCode,
        title: quizData.title || 'Unknown Quiz',
        topic: quizData.topic || 'Unknown Topic',
        difficulty: quizData.difficulty || 'medium',
        questionCount: quizData.questions.length,
        cachedAt: Date.now(),
        expiresAt: Date.now() + (options.cacheExpiryDays || CACHE_CONFIG.DEFAULT_EXPIRY_DAYS) * 24 * 60 * 60 * 1000,
        size: this.calculateCacheSize(quizData),
        version: 1,
        isValid: true,
      };

      // Save metadata
      await this.saveCacheMetadata(metadata);

      // Update progress to completed
      progress.status = 'completed';
      progress.downloadedQuestions = quizData.questions.length;
      progress.percentage = 100;
      progress.lastUpdate = Date.now();
      this.downloadProgress.set(quizId, progress);
      await this.saveDownloadProgress();
      options.onProgress?.(progress);

      // Store in offline manager
      await offlineManager.cacheQuizQuestions(quizId, quizData.questions);

      console.log(`[QuizOfflineDownloadService] Successfully downloaded quiz ${quizId}`);
      options.onComplete?.(metadata);

      return metadata;

    } catch (error) {
      console.error(`[QuizOfflineDownloadService] Error downloading quiz ${quizId}:`, error);

      // Update progress to failed
      const progress = this.downloadProgress.get(quizId);
      if (progress) {
        progress.status = 'failed';
        progress.error = error instanceof Error ? error.message : 'Unknown error';
        progress.lastUpdate = Date.now();
        this.downloadProgress.set(quizId, progress);
        await this.saveDownloadProgress();
        options.onProgress?.(progress);
      }

      // Capture in Sentry
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_offline_download',
          operation: 'download_quiz',
          quizId,
        },
      });

      options.onError?.(error instanceof Error ? error.message : 'Download failed');
      return null;

    } finally {
      this.activeDownloads.delete(quizId);
    }
  }

  /**
   * Pause an active download
   */
  public async pauseDownload(quizId: string): Promise<boolean> {
    const progress = this.downloadProgress.get(quizId);

    if (!progress || progress.status !== 'downloading') {
      return false;
    }

    progress.status = 'paused';
    progress.lastUpdate = Date.now();
    this.downloadProgress.set(quizId, progress);
    await this.saveDownloadProgress();

    console.log(`[QuizOfflineDownloadService] Paused download for quiz ${quizId}`);
    return true;
  }

  /**
   * Resume a paused download
   */
  public async resumeDownload(quizId: string, options: DownloadOptions = {}): Promise<boolean> {
    const progress = this.downloadProgress.get(quizId);

    if (!progress || progress.status !== 'paused') {
      return false;
    }

    progress.status = 'downloading';
    progress.lastUpdate = Date.now();
    this.downloadProgress.set(quizId, progress);
    await this.saveDownloadProgress();

    console.log(`[QuizOfflineDownloadService] Resumed download for quiz ${quizId}`);

    // Restart download
    await this.downloadQuiz(quizId, options);
    return true;
  }

  /**
   * Cancel a download
   */
  public async cancelDownload(quizId: string): Promise<boolean> {
    const progress = this.downloadProgress.get(quizId);

    if (!progress) {
      return false;
    }

    // Remove from active downloads
    this.activeDownloads.delete(quizId);

    // Remove progress
    this.downloadProgress.delete(quizId);
    await this.saveDownloadProgress();

    // Clear any partially cached data
    await this.clearCachedQuiz(quizId);

    console.log(`[QuizOfflineDownloadService] Cancelled download for quiz ${quizId}`);
    return true;
  }

  // ============================================================================
  // DATA FETCHING
  // ============================================================================

  private async fetchQuizData(quizId: string): Promise<any> {
    try {
      // Try to fetch from API first
      const response = await quizApi.getQuiz(quizId);
      return response;
    } catch (error) {
      console.error(`[QuizOfflineDownloadService] Error fetching quiz data:`, error);
      throw error;
    }
  }

  // ============================================================================
  // CACHING
  // ============================================================================

  private async cacheQuizData(
    quizId: string,
    quizData: any,
    options: DownloadOptions
  ): Promise<void> {
    const questions = quizData.questions;
    const totalQuestions = questions.length;

    // Cache in chunks
    for (let i = 0; i < totalQuestions; i += CACHE_CONFIG.CHUNK_SIZE) {
      const chunk = questions.slice(i, i + CACHE_CONFIG.CHUNK_SIZE);
      const chunkIndex = Math.floor(i / CACHE_CONFIG.CHUNK_SIZE);

      // Store chunk
      const chunkKey = `quiz_chunk_${quizId}_${chunkIndex}`;
      await AsyncStorage.setItem(chunkKey, JSON.stringify(chunk));

      // Update progress
      const progress = this.downloadProgress.get(quizId);
      if (progress) {
        progress.downloadedQuestions = i + chunk.length;
        progress.percentage = Math.round((progress.downloadedQuestions / totalQuestions) * 100);
        progress.lastUpdate = Date.now();
        this.downloadProgress.set(quizId, progress);
        await this.saveDownloadProgress();
        options.onProgress?.(progress);
      }

      // Small delay to prevent UI blocking
      await this.delay(50);
    }

    // Store quiz metadata
    const metadataKey = `quiz_metadata_${quizId}`;
    await AsyncStorage.setItem(metadataKey, JSON.stringify({
      quizId,
      title: quizData.title,
      topic: quizData.topic,
      difficulty: quizData.difficulty,
      sessionCode: quizData.sessionCode,
      questionCount: totalQuestions,
      chunks: Math.ceil(totalQuestions / CACHE_CONFIG.CHUNK_SIZE),
    }));
  }

  private async saveCacheMetadata(metadata: QuizCacheMetadata): Promise<void> {
    try {
      const allMetadata = await this.getAllCacheMetadata();
      allMetadata[metadata.quizId] = metadata;
      await AsyncStorage.setItem(STORAGE_KEYS.CACHE_METADATA, JSON.stringify(allMetadata));
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error saving cache metadata:', error);
    }
  }

  private async getAllCacheMetadata(): Promise<Record<string, QuizCacheMetadata>> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.CACHE_METADATA);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error getting cache metadata:', error);
      return {};
    }
  }

  // ============================================================================
  // CACHE VALIDATION
  // ============================================================================

  /**
   * Validate cached quiz data
   */
  public async validateCache(quizId: string): Promise<CacheValidationResult> {
    try {
      const metadata = await this.getCachedQuiz(quizId);

      if (!metadata) {
        return {
          isValid: false,
          isExpired: false,
          isPartial: false,
          size: 0,
          canResume: false,
        };
      }

      const isExpired = Date.now() > metadata.expiresAt;
      const isPartial = metadata.questionCount === 0;

      return {
        isValid: metadata.isValid && !isExpired && !isPartial,
        isExpired,
        isPartial,
        size: metadata.size,
        canResume: true,
        metadata,
      };
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error validating cache:', error);
      return {
        isValid: false,
        isExpired: false,
        isPartial: false,
        size: 0,
        canResume: false,
      };
    }
  }

  /**
   * Get cached quiz data
   */
  public async getCachedQuiz(quizId: string): Promise<CacheValidationResult & { metadata?: QuizCacheMetadata }> {
    try {
      const allMetadata = await this.getAllCacheMetadata();
      const metadata = allMetadata[quizId];

      if (!metadata) {
        return {
          isValid: false,
          isExpired: false,
          isPartial: false,
          size: 0,
          canResume: false,
        };
      }

      const isExpired = Date.now() > (metadata.expiresAt || 0);
      const isPartial = (metadata.questionCount || 0) === 0;

      return {
        isValid: metadata.isValid && !isExpired && !isPartial,
        isExpired,
        isPartial,
        size: metadata.size,
        canResume: true,
        metadata,
      };
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error getting cached quiz:', error);
      return {
        isValid: false,
        isExpired: false,
        isPartial: false,
        size: 0,
        canResume: false,
      };
    }
  }

  /**
   * Load cached quiz questions
   */
  public async loadCachedQuestions(quizId: string): Promise<QuizQuestion[] | null> {
    try {
      const metadataKey = `quiz_metadata_${quizId}`;
      const metadataData = await AsyncStorage.getItem(metadataKey);

      if (!metadataData) {
        return null;
      }

      const metadata = JSON.parse(metadataData);
      const questions: QuizQuestion[] = [];

      // Load all chunks
      for (let i = 0; i < metadata.chunks; i++) {
        const chunkKey = `quiz_chunk_${quizId}_${i}`;
        const chunkData = await AsyncStorage.getItem(chunkKey);

        if (chunkData) {
          const chunk = JSON.parse(chunkData);
          questions.push(...chunk);
        }
      }

      return questions;
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error loading cached questions:', error);
      return null;
    }
  }

  // ============================================================================
  // CACHE MANAGEMENT
  // ============================================================================

  /**
   * Clear cached quiz data
   */
  public async clearCachedQuiz(quizId: string): Promise<void> {
    try {
      // Remove metadata
      const allMetadata = await this.getAllCacheMetadata();
      delete allMetadata[quizId];
      await AsyncStorage.setItem(STORAGE_KEYS.CACHE_METADATA, JSON.stringify(allMetadata));

      // Remove quiz metadata
      const metadataKey = `quiz_metadata_${quizId}`;
      await AsyncStorage.removeItem(metadataKey);

      // Remove all chunks
      const allKeys = await AsyncStorage.getAllKeys();
      const chunkKeys = allKeys.filter(key => key.startsWith(`quiz_chunk_${quizId}_`));

      if (chunkKeys.length > 0) {
        await AsyncStorage.multiRemove(chunkKeys);
      }

      // Remove from offline manager
      await offlineManager.clearCachedQuiz(quizId);

      // Remove download progress
      this.downloadProgress.delete(quizId);
      await this.saveDownloadProgress();

      console.log(`[QuizOfflineDownloadService] Cleared cache for quiz ${quizId}`);
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error clearing cached quiz:', error);
    }
  }

  /**
   * Clear all cached quiz data
   */
  public async clearAllCache(): Promise<void> {
    try {
      const allMetadata = await this.getAllCacheMetadata();
      const quizIds = Object.keys(allMetadata);

      for (const quizId of quizIds) {
        await this.clearCachedQuiz(quizId);
      }

      // Clear metadata storage
      await AsyncStorage.removeItem(STORAGE_KEYS.CACHE_METADATA);

      // Clear offline manager cache
      await offlineManager.clearAllQuizCache();

      console.log('[QuizOfflineDownloadService] Cleared all quiz cache');
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error clearing all cache:', error);
    }
  }

  /**
   * Clean up expired cache
   */
  public async cleanupExpiredCache(): Promise<number> {
    try {
      const allMetadata = await this.getAllCacheMetadata();
      const now = Date.now();
      const expiredIds: string[] = [];

      for (const [quizId, metadata] of Object.entries(allMetadata)) {
        if (metadata.expiresAt < now) {
          expiredIds.push(quizId);
        }
      }

      for (const quizId of expiredIds) {
        await this.clearCachedQuiz(quizId);
      }

      console.log(`[QuizOfflineDownloadService] Cleaned up ${expiredIds.length} expired quizzes`);
      return expiredIds.length;
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error cleaning up expired cache:', error);
      return 0;
    }
  }

  // ============================================================================
  // QUEUE MANAGEMENT
  // ============================================================================

  /**
   * Add quiz to download queue
   */
  public async addToDownloadQueue(quizId: string): Promise<void> {
    if (!this.downloadQueue.includes(quizId)) {
      this.downloadQueue.push(quizId);
      await this.saveDownloadQueue();
      console.log(`[QuizOfflineDownloadService] Added quiz ${quizId} to download queue`);
    }
  }

  /**
   * Process download queue
   */
  public async processDownloadQueue(options: DownloadOptions = {}): Promise<void> {
    if (this.isProcessingQueue || this.downloadQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    try {
      for (const quizId of this.downloadQueue) {
        await this.downloadQuiz(quizId, options);

        // Remove from queue after processing
        this.downloadQueue = this.downloadQueue.filter(id => id !== quizId);
        await this.saveDownloadQueue();
      }

      console.log('[QuizOfflineDownloadService] Processed download queue');
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error processing download queue:', error);
    } finally {
      this.isProcessingQueue = false;
    }
  }

  // ============================================================================
  // UTILITIES
  // ============================================================================

  private calculateCacheSize(quizData: any): number {
    try {
      const jsonString = JSON.stringify(quizData);
      return jsonString.length;
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error calculating cache size:', error);
      return 0;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get download progress for a quiz
   */
  public getDownloadProgress(quizId: string): DownloadProgress | undefined {
    return this.downloadProgress.get(quizId);
  }

  /**
   * Get all download progress
   */
  public getAllDownloadProgress(): Record<string, DownloadProgress> {
    return Object.fromEntries(this.downloadProgress);
  }

  /**
   * Get cache statistics
   */
  public async getCacheStatistics(): Promise<{
    totalQuizzes: number;
    totalSize: number;
    expiredQuizzes: number;
    validQuizzes: number;
  }> {
    try {
      const allMetadata = await this.getAllCacheMetadata();
      const now = Date.now();

      let totalSize = 0;
      let expiredCount = 0;
      let validCount = 0;

      for (const metadata of Object.values(allMetadata)) {
        totalSize += metadata.size;
        if (metadata.expiresAt < now) {
          expiredCount++;
        } else if (metadata.isValid) {
          validCount++;
        }
      }

      return {
        totalQuizzes: Object.keys(allMetadata).length,
        totalSize,
        expiredQuizzes: expiredCount,
        validQuizzes: validCount,
      };
    } catch (error) {
      console.error('[QuizOfflineDownloadService] Error getting cache statistics:', error);
      return {
        totalQuizzes: 0,
        totalSize: 0,
        expiredQuizzes: 0,
        validQuizzes: 0,
      };
    }
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineDownloadService = QuizOfflineDownloadService.getInstance();

export default QuizOfflineDownloadService;
