/**
 * Offline Request Queue Service
 *
 * Manages offline request queue with:
 * - Automatic retry when connection restored
 * - Request prioritization
 * - Deduplication
 * - Persistent storage
 * - Request validation
 * - Sync status tracking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import NetInfo from '@react-native-community/netinfo';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface QueuedRequest {
  id: string;
  url: string;
  method: string;
  data?: any;
  headers?: Record<string, string>;
  priority: 'high' | 'medium' | 'low';
  category: 'quiz_submit' | 'progress_sync' | 'analytics' | 'general';
  timestamp: number;
  attempts: number;
  maxAttempts: number;
  nextRetry?: number;
  timeout?: number;
  metadata?: Record<string, any>;
  validationRules?: ValidationRule[];
}

export interface ValidationRule {
  field: string;
  required: boolean;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
}

export interface QueueStats {
  totalRequests: number;
  pendingRequests: number;
  failedRequests: number;
  succeededRequests: number;
  byPriority: Record<string, number>;
  byCategory: Record<string, number>;
}

export interface SyncResult {
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
  errors: Array<{
    requestId: string;
    error: string;
  }>;
}

// ============================================================================
// QUEUE CONFIGURATION
// ============================================================================

const QUEUE_CONFIG = {
  MAX_QUEUE_SIZE: 100,
  MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  DEFAULT_MAX_ATTEMPTS: 3,
  SYNC_BATCH_SIZE: 10,
  SYNC_INTERVAL_MS: 30000, // 30 seconds
  RETRY_DELAYS: [1000, 5000, 15000, 30000], // Progressive delays
};

const STORAGE_KEY = 'offline_request_queue';
const STATS_KEY = 'offline_queue_stats';

// ============================================================================
// QUEUE SERVICE CLASS
// ============================================================================

class OfflineRequestQueueService {
  private queue: Map<string, QueuedRequest> = new Map();
  private isProcessing: boolean = false;
  private isOnline: boolean = true;
  private syncInterval: NodeJS.Timeout | null = null;
  private stats: QueueStats = {
    totalRequests: 0,
    pendingRequests: 0,
    failedRequests: 0,
    succeededRequests: 0,
    byPriority: { high: 0, medium: 0, low: 0 },
    byCategory: {},
  };

  constructor() {
    this.initialize();
  }

  /**
   * Initialize the queue service
   */
  private async initialize(): Promise<void> {
    try {
      // Load persisted queue
      await this.loadQueue();

      // Load stats
      await this.loadStats();

      // Check network status
      const netInfo = await NetInfo.fetch();
      this.isOnline = netInfo.isConnected ?? true;

      // Set up network listener
      NetInfo.addEventListener((state) => {
        const wasOffline = !this.isOnline;
        this.isOnline = state.isConnected ?? true;

        if (wasOffline && this.isOnline) {
          console.log('[OfflineQueue] Connection restored, processing queue');
          this.processQueue();
        }
      });

      // Set up periodic sync
      this.startPeriodicSync();

      console.log('[OfflineQueue] Service initialized', {
        queueSize: this.queue.size,
        isOnline: this.isOnline,
      });
    } catch (error) {
      console.error('[OfflineQueue] Initialization error:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'offline_queue',
          operation: 'initialize',
        },
      });
    }
  }

  /**
   * Add request to queue
   */
  async enqueue(request: QueuedRequest): Promise<string> {
    // Validate request
    const validation = this.validateRequest(request);
    if (!validation.isValid) {
      throw new Error(`Invalid request: ${validation.errors.join(', ')}`);
    }

    // Check for duplicates
    const duplicateId = this.findDuplicate(request);
    if (duplicateId) {
      console.log(`[OfflineQueue] Duplicate request found: ${duplicateId}`);
      return duplicateId;
    }

    // Check queue size limit
    if (this.queue.size >= QUEUE_CONFIG.MAX_QUEUE_SIZE) {
      // Remove oldest low-priority request
      this.removeOldestLowPriority();
    }

    // Set default values
    request.id = request.id || this.generateRequestId();
    request.timestamp = Date.now();
    request.attempts = 0;
    request.maxAttempts = request.maxAttempts || QUEUE_CONFIG.DEFAULT_MAX_ATTEMPTS;

    // Add to queue
    this.queue.set(request.id, request);

    // Update stats
    this.stats.totalRequests++;
    this.stats.pendingRequests++;
    this.stats.byPriority[request.priority]++;
    this.stats.byCategory[request.category] = (this.stats.byCategory[request.category] || 0) + 1;

    // Persist queue
    await this.persistQueue();

    console.log(`[OfflineQueue] Request enqueued: ${request.id}`);

    // Try to process immediately if online
    if (this.isOnline) {
      this.processQueue();
    }

    return request.id;
  }

  /**
   * Remove request from queue
   */
  async dequeue(requestId: string): Promise<boolean> {
    const request = this.queue.get(requestId);
    if (!request) {
      return false;
    }

    this.queue.delete(requestId);

    // Update stats
    this.stats.pendingRequests--;
    this.stats.byPriority[request.priority]--;

    await this.persistQueue();

    console.log(`[OfflineQueue] Request dequeued: ${requestId}`);
    return true;
  }

  /**
   * Process queued requests
   */
  async processQueue(): Promise<SyncResult> {
    if (this.isProcessing) {
      console.log('[OfflineQueue] Already processing queue');
      return {
        processed: 0,
        succeeded: 0,
        failed: 0,
        remaining: this.queue.size,
        errors: [],
      };
    }

    if (!this.isOnline) {
      console.log('[OfflineQueue] Offline, skipping queue processing');
      return {
        processed: 0,
        succeeded: 0,
        failed: 0,
        remaining: this.queue.size,
        errors: [],
      };
    }

    this.isProcessing = true;

    const result: SyncResult = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      remaining: 0,
      errors: [],
    };

    try {
      // Get requests ready to retry
      const readyRequests = this.getReadyRequests();

      console.log(`[OfflineQueue] Processing ${readyRequests.length} queued requests`);

      // Process in batches
      for (let i = 0; i < readyRequests.length; i += QUEUE_CONFIG.SYNC_BATCH_SIZE) {
        const batch = readyRequests.slice(i, i + QUEUE_CONFIG.SYNC_BATCH_SIZE);

        for (const request of batch) {
          try {
            result.processed++;

            // Execute request (this would call your actual API)
            const success = await this.executeRequest(request);

            if (success) {
              // Remove from queue
              await this.dequeue(request.id);
              result.succeeded++;

              // Update stats
              this.stats.succeededRequests++;
            } else {
              // Update retry info
              await this.updateRequestRetry(request);
              result.failed++;

              // Update stats
              this.stats.failedRequests++;

              result.errors.push({
                requestId: request.id,
                error: 'Request execution failed',
              });
            }
          } catch (error) {
            console.error(`[OfflineQueue] Error processing request ${request.id}:`, error);

            // Update retry info
            await this.updateRequestRetry(request);

            result.failed++;

            result.errors.push({
              requestId: request.id,
              error: error instanceof Error ? error.message : 'Unknown error',
            });

            // Update stats
            this.stats.failedRequests++;
          }
        }

        // Small delay between batches
        await this.delay(100);
      }

      result.remaining = this.queue.size;

      console.log('[OfflineQueue] Queue processing complete', result);

      // Persist stats
      await this.persistStats();

    } catch (error) {
      console.error('[OfflineQueue] Error processing queue:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'offline_queue',
          operation: 'process_queue',
        },
      });
    } finally {
      this.isProcessing = false;
    }

    return result;
  }

  /**
   * Get requests ready to retry
   */
  private getReadyRequests(): QueuedRequest[] {
    const now = Date.now();
    const requests = Array.from(this.queue.values());

    // Filter requests ready to retry
    const readyRequests = requests.filter(
      (request) =>
        !request.nextRetry || request.nextRetry <= now || request.attempts === 0
    );

    // Sort by priority and timestamp
    readyRequests.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];

      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      // Within same priority, sort by timestamp
      return a.timestamp - b.timestamp;
    });

    return readyRequests;
  }

  /**
   * Execute queued request
   */
  private async executeRequest(request: QueuedRequest): Promise<boolean> {
    // This is a placeholder - you would implement actual API call logic here
    // For now, we'll just simulate a successful execution

    console.log(`[OfflineQueue] Executing request ${request.id}:`, {
      url: request.url,
      method: request.method,
      attempts: request.attempts,
    });

    // Simulate API call
    try {
      // In real implementation, you would call your API client here
      // For example:
      // const response = await fetch(request.url, {
      //   method: request.method,
      //   headers: request.headers,
      //   body: request.data ? JSON.stringify(request.data) : undefined,
      // });
      // return response.ok;

      // Placeholder: always succeed
      return true;
    } catch (error) {
      console.error(`[OfflineQueue] Request execution failed:`, error);
      return false;
    }
  }

  /**
   * Update request retry information
   */
  private async updateRequestRetry(request: QueuedRequest): Promise<void> {
    request.attempts++;

    // Check if max attempts reached
    if (request.attempts >= request.maxAttempts) {
      console.warn(`[OfflineQueue] Max attempts reached for request ${request.id}`);
      await this.dequeue(request.id);
      return;
    }

    // Calculate next retry time
    const delayIndex = Math.min(request.attempts - 1, QUEUE_CONFIG.RETRY_DELAYS.length - 1);
    request.nextRetry = Date.now() + QUEUE_CONFIG.RETRY_DELAYS[delayIndex];

    // Update in queue
    this.queue.set(request.id, request);

    // Persist
    await this.persistQueue();

    console.log(`[OfflineQueue] Scheduled retry ${request.attempts}/${request.maxAttempts} for request ${request.id}`);
  }

  /**
   * Validate request
   */
  private validateRequest(request: QueuedRequest): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
    };

    // Check required fields
    if (!request.url) {
      result.errors.push('URL is required');
      result.isValid = false;
    }

    if (!request.method) {
      result.errors.push('Method is required');
      result.isValid = false;
    }

    // Validate priority
    const validPriorities = ['high', 'medium', 'low'];
    if (!validPriorities.includes(request.priority)) {
      result.errors.push(`Invalid priority: ${request.priority}`);
      result.isValid = false;
    }

    // Validate category
    const validCategories = ['quiz_submit', 'progress_sync', 'analytics', 'general'];
    if (!validCategories.includes(request.category)) {
      result.errors.push(`Invalid category: ${request.category}`);
      result.isValid = false;
    }

    // Apply custom validation rules
    if (request.validationRules) {
      for (const rule of request.validationRules) {
        const value = request.data?.[rule.field];

        if (rule.required && (value === undefined || value === null)) {
          result.errors.push(`Field '${rule.field}' is required`);
          result.isValid = false;
          continue;
        }

        if (value !== undefined && value !== null) {
          // Type validation
          if (rule.type === 'string' && typeof value !== 'string') {
            result.errors.push(`Field '${rule.field}' must be a string`);
            result.isValid = false;
          } else if (rule.type === 'number' && typeof value !== 'number') {
            result.errors.push(`Field '${rule.field}' must be a number`);
            result.isValid = false;
          } else if (rule.type === 'boolean' && typeof value !== 'boolean') {
            result.errors.push(`Field '${rule.field}' must be a boolean`);
            result.isValid = false;
          } else if (rule.type === 'array' && !Array.isArray(value)) {
            result.errors.push(`Field '${rule.field}' must be an array`);
            result.isValid = false;
          }

          // String-specific validation
          if (rule.type === 'string' && typeof value === 'string') {
            if (rule.minLength && value.length < rule.minLength) {
              result.errors.push(`Field '${rule.field}' must be at least ${rule.minLength} characters`);
              result.isValid = false;
            }
            if (rule.maxLength && value.length > rule.maxLength) {
              result.errors.push(`Field '${rule.field}' must be at most ${rule.maxLength} characters`);
              result.isValid = false;
            }
            if (rule.pattern && !rule.pattern.test(value)) {
              result.errors.push(`Field '${rule.field}' does not match required pattern`);
              result.isValid = false;
            }
          }

          // Number-specific validation
          if (rule.type === 'number' && typeof value === 'number') {
            if (rule.min !== undefined && value < rule.min) {
              result.errors.push(`Field '${rule.field}' must be at least ${rule.min}`);
              result.isValid = false;
            }
            if (rule.max !== undefined && value > rule.max) {
              result.errors.push(`Field '${rule.field}' must be at most ${rule.max}`);
              result.isValid = false;
            }
          }
        }
      }
    }

    return result;
  }

  /**
   * Find duplicate request
   */
  private findDuplicate(request: QueuedRequest): string | null {
    for (const [id, queuedRequest] of this.queue.entries()) {
      if (
        queuedRequest.url === request.url &&
        queuedRequest.method === request.method &&
        JSON.stringify(queuedRequest.data) === JSON.stringify(request.data)
      ) {
        return id;
      }
    }
    return null;
  }

  /**
   * Remove oldest low-priority request
   */
  private removeOldestLowPriority(): void {
    let oldestId: string | null = null;
    let oldestTimestamp = Date.now();

    for (const [id, request] of this.queue.entries()) {
      if (request.priority === 'low' && request.timestamp < oldestTimestamp) {
        oldestId = id;
        oldestTimestamp = request.timestamp;
      }
    }

    if (oldestId) {
      this.queue.delete(oldestId);
      console.log(`[OfflineQueue] Removed oldest low-priority request: ${oldestId}`);
    }
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Persist queue to storage
   */
  private async persistQueue(): Promise<void> {
    try {
      const queueData = Array.from(this.queue.entries());
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(queueData));
    } catch (error) {
      console.error('[OfflineQueue] Failed to persist queue:', error);
    }
  }

  /**
   * Load queue from storage
   */
  private async loadQueue(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        const queueData = JSON.parse(data) as Array<[string, QueuedRequest]>;
        this.queue = new Map(queueData);

        // Clean up old requests
        await this.cleanupOldRequests();

        console.log(`[OfflineQueue] Loaded ${this.queue.size} requests from storage`);
      }
    } catch (error) {
      console.error('[OfflineQueue] Failed to load queue:', error);
    }
  }

  /**
   * Persist stats to storage
   */
  private async persistStats(): Promise<void> {
    try {
      await AsyncStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
    } catch (error) {
      console.error('[OfflineQueue] Failed to persist stats:', error);
    }
  }

  /**
   * Load stats from storage
   */
  private async loadStats(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STATS_KEY);
      if (data) {
        this.stats = JSON.parse(data);
      }
    } catch (error) {
      console.error('[OfflineQueue] Failed to load stats:', error);
    }
  }

  /**
   * Clean up old requests
   */
  private async cleanupOldRequests(): Promise<void> {
    const now = Date.now();
    const toDelete: string[] = [];

    for (const [id, request] of this.queue.entries()) {
      if (now - request.timestamp > QUEUE_CONFIG.MAX_AGE_MS) {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      this.queue.delete(id);
    }

    if (toDelete.length > 0) {
      console.log(`[OfflineQueue] Cleaned up ${toDelete.length} old requests`);
      await this.persistQueue();
    }
  }

  /**
   * Start periodic sync
   */
  private startPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(() => {
      if (this.isOnline && this.queue.size > 0) {
        this.processQueue();
      }
    }, QUEUE_CONFIG.SYNC_INTERVAL_MS);
  }

  /**
   * Stop periodic sync
   */
  private stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    return {
      ...this.stats,
      pendingRequests: this.queue.size,
    };
  }

  /**
   * Clear queue
   */
  async clearQueue(): Promise<void> {
    this.queue.clear();
    await this.persistQueue();
    console.log('[OfflineQueue] Queue cleared');
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// TYPES
// ============================================================================

interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// ============================================================================
// EXPORT SINGLETON INSTANCE
// ============================================================================

export const offlineRequestQueue = new OfflineRequestQueueService();

// Export class for testing
export default OfflineRequestQueueService;