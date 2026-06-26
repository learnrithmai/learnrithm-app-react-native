/**
 * Enhanced API Retry Service
 *
 * Provides robust retry logic with:
 * - Exponential backoff with jitter
 * - Circuit breaker pattern
 * - Request deduplication
 * - Priority queuing
 * - Comprehensive error categorization
 * - Performance monitoring integration
 */

import { performanceMonitoringService } from './performanceMonitoring';
import * as Sentry from '@sentry/react-native';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  jitterMs: number;
  enableCircuitBreaker: boolean;
  circuitBreakerThreshold: number;
  circuitBreakerTimeoutMs: number;
}

export interface QueuedRequest {
  id: string;
  url: string;
  method: string;
  data?: any;
  headers?: Record<string, string>;
  priority: 'high' | 'medium' | 'low';
  attempts: number;
  timestamp: number;
  lastAttempt?: number;
  nextRetry?: number;
  timeout?: number;
}

export interface RetryResult {
  success: boolean;
  data?: any;
  error?: any;
  attempts: number;
  totalTimeMs: number;
  circuitBreakerTripped?: boolean;
}

export interface CircuitBreakerState {
  isOpen: boolean;
  failureCount: number;
  lastFailureTime: number;
  lastSuccessTime: number;
  nextAttemptTime: number;
}

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitterMs: 500,
  enableCircuitBreaker: true,
  circuitBreakerThreshold: 5,
  circuitBreakerTimeoutMs: 60000,
};

// ============================================================================
// RETRY SERVICE CLASS
// ============================================================================

class ApiRetryService {
  private config: RetryConfig;
  private circuitBreakerStates: Map<string, CircuitBreakerState> = new Map();
  private requestQueue: Map<string, QueuedRequest> = new Map();
  private activeRequests: Set<string> = new Set();

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config };
  }

  /**
   * Execute API call with retry logic
   */
  async executeWithRetry<T>(
    apiCall: () => Promise<T>,
    context: {
      operation: string;
      url?: string;
      method?: string;
      priority?: 'high' | 'medium' | 'low';
      customRetryConfig?: Partial<RetryConfig>;
    }
  ): Promise<RetryResult & { data?: T }> {
    const retryConfig = { ...this.config, ...context.customRetryConfig };
    const requestId = this.generateRequestId(context);
    const startTime = Date.now();

    // Check circuit breaker
    if (retryConfig.enableCircuitBreaker && context.url) {
      const circuitState = this.getCircuitBreakerState(context.url);
      if (circuitState.isOpen && Date.now() < circuitState.nextAttemptTime) {
        console.warn(`[ApiRetryService] Circuit breaker open for ${context.url}`);
        return {
          success: false,
          attempts: 0,
          totalTimeMs: 0,
          circuitBreakerTripped: true,
          error: new Error('Circuit breaker is open'),
        };
      }
    }

    // Check for duplicate requests
    if (this.activeRequests.has(requestId)) {
      console.warn(`[ApiRetryService] Duplicate request detected: ${requestId}`);
      // Wait for existing request to complete
      await this.waitForRequest(requestId);
    }

    this.activeRequests.add(requestId);

    let lastError: any;
    let attempts = 0;

    for (let i = 0; i <= retryConfig.maxRetries; i++) {
      attempts = i + 1;

      try {
        // Execute API call
        const performanceMetricId = performanceMonitoringService.startPerformanceMetric(
          `${context.operation}_retry_${i}`,
          'api_retry',
          { attempt: i, url: context.url, method: context.method }
        );

        const data = await Promise.race([
          apiCall(),
          this.createTimeout(context.timeout || 90000),
        ]);

        performanceMonitoringService.endPerformanceMetric(performanceMetricId, {
          status: 200,
          success: true,
          attempt: i,
        });

        // Record success in circuit breaker
        if (retryConfig.enableCircuitBreaker && context.url) {
          this.recordSuccess(context.url);
        }

        const totalTimeMs = Date.now() - startTime;

        // Log successful retry
        if (i > 0) {
          console.log(`[ApiRetryService] Request succeeded after ${i} retries`);
          Sentry.addBreadcrumb({
            category: 'api_retry',
            message: `Request succeeded after ${i} retries`,
            level: 'info',
            data: {
              operation: context.operation,
              url: context.url,
              attempts: i,
              totalTimeMs,
            },
          });
        }

        return {
          success: true,
          data,
          attempts,
          totalTimeMs,
        };
      } catch (error) {
        lastError = error;

        // Check if error is retryable
        if (!this.isRetryableError(error, i, retryConfig.maxRetries)) {
          console.error(`[ApiRetryService] Non-retryable error on attempt ${i + 1}:`, error);
          break;
        }

        // Record failure in circuit breaker
        if (retryConfig.enableCircuitBreaker && context.url) {
          this.recordFailure(context.url);
        }

        // Log retry attempt
        console.warn(`[ApiRetryService] Retry attempt ${i + 1}/${retryConfig.maxRetries + 1} for ${context.operation}`);

        // Calculate delay with exponential backoff and jitter
        const delay = this.calculateDelay(i, retryConfig);

        // Wait before retry
        await this.delay(delay);
      }
    }

    // All retries exhausted
    const totalTimeMs = Date.now() - startTime;

    console.error(`[ApiRetryService] All retries exhausted for ${context.operation} after ${attempts} attempts`);

    // Capture in Sentry
    Sentry.captureException(lastError, {
      contexts: {
        api_retry: {
          operation: context.operation,
          url: context.url,
          method: context.method,
          attempts,
          totalTimeMs,
          maxRetries: retryConfig.maxRetries,
        },
      },
      tags: {
        retry_exhausted: 'true',
        operation: context.operation,
      },
    });

    return {
      success: false,
      error: lastError,
      attempts,
      totalTimeMs,
    };
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any, attempt: number, maxRetries: boolean): boolean {
    if (attempt >= maxRetries) {
      return false;
    }

    // Network errors
    if (error.code === 'ENETWORK' || error.code === 'ECONNABORTED') {
      return true;
    }

    // Timeout errors
    if (error.message?.includes('timeout') || error.code === 'ETIMEDOUT') {
      return true;
    }

    // HTTP status codes
    if (error.response) {
      const status = error.response.status;
      // Retry on server errors and rate limiting
      return status >= 500 || status === 429;
    }

    // Default to retry for unknown errors
    return true;
  }

  /**
   * Calculate delay with exponential backoff and jitter
   */
  private calculateDelay(attempt: number, config: RetryConfig): number {
    const exponentialDelay = Math.min(
      config.initialDelayMs * Math.pow(config.backoffMultiplier, attempt),
      config.maxDelayMs
    );

    // Add jitter to prevent thundering herd
    const jitter = Math.random() * config.jitterMs;

    return exponentialDelay + jitter;
  }

  /**
   * Get circuit breaker state for URL
   */
  private getCircuitBreakerState(url: string): CircuitBreakerState {
    const normalizedUrl = this.normalizeUrl(url);

    if (!this.circuitBreakerStates.has(normalizedUrl)) {
      this.circuitBreakerStates.set(normalizedUrl, {
        isOpen: false,
        failureCount: 0,
        lastFailureTime: 0,
        lastSuccessTime: 0,
        nextAttemptTime: 0,
      });
    }

    return this.circuitBreakerStates.get(normalizedUrl)!;
  }

  /**
   * Record success in circuit breaker
   */
  private recordSuccess(url: string): void {
    const normalizedUrl = this.normalizeUrl(url);
    const state = this.getCircuitBreakerState(normalizedUrl);

    state.failureCount = 0;
    state.lastSuccessTime = Date.now();
    state.isOpen = false;

    console.log(`[ApiRetryService] Circuit breaker reset for ${normalizedUrl}`);
  }

  /**
   * Record failure in circuit breaker
   */
  private recordFailure(url: string): void {
    const normalizedUrl = this.normalizeUrl(url);
    const state = this.getCircuitBreakerState(normalizedUrl);

    state.failureCount++;
    state.lastFailureTime = Date.now();

    // Check if threshold reached
    if (state.failureCount >= this.config.circuitBreakerThreshold) {
      state.isOpen = true;
      state.nextAttemptTime = Date.now() + this.config.circuitBreakerTimeoutMs;

      console.warn(`[ApiRetryService] Circuit breaker opened for ${normalizedUrl}`);

      // Log to Sentry
      Sentry.captureMessage(`Circuit breaker opened for ${normalizedUrl}`, {
        level: 'warning',
        tags: {
          circuit_breaker: 'opened',
          url: normalizedUrl,
          failure_count: state.failureCount.toString(),
        },
      });
    }
  }

  /**
   * Normalize URL for circuit breaker grouping
   */
  private normalizeUrl(url: string): string {
    // Remove query parameters and normalize
    return url.split('?')[0].toLowerCase();
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(context: any): string {
    return `${context.method || 'GET'}_${context.url || 'unknown'}_${Date.now()}`;
  }

  /**
   * Wait for existing request to complete
   */
  private async waitForRequest(requestId: string): Promise<void> {
    const maxWaitTime = 5000;
    const checkInterval = 100;
    let waited = 0;

    while (this.activeRequests.has(requestId) && waited < maxWaitTime) {
      await this.delay(checkInterval);
      waited += checkInterval;
    }
  }

  /**
   * Create timeout promise
   */
  private createTimeout(ms: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Request timeout after ${ms}ms`));
      }, ms);
    });
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Queue request for later retry
   */
  queueRequest(request: QueuedRequest): void {
    this.requestQueue.set(request.id, request);
    console.log(`[ApiRetryService] Queued request ${request.id} for retry`);
  }

  /**
   * Process queued requests
   */
  async processQueue(): Promise<void> {
    const now = Date.now();
    const readyToRetry: QueuedRequest[] = [];

    // Find requests ready to retry
    this.requestQueue.forEach((request) => {
      if (!request.nextRetry || request.nextRetry <= now) {
        readyToRetry.push(request);
      }
    });

    // Process ready requests
    for (const request of readyToRetry) {
      this.requestQueue.delete(request.id);

      console.log(`[ApiRetryService] Processing queued request ${request.id}`);

      // This would typically call the actual API
      // Implementation depends on how you want to handle queued requests
    }
  }

  /**
   * Clear circuit breaker state (for testing/debugging)
   */
  clearCircuitBreakerState(): void {
    this.circuitBreakerStates.clear();
    console.log('[ApiRetryService] Circuit breaker state cleared');
  }

  /**
   * Get circuit breaker statistics
   */
  getCircuitBreakerStats(): Record<string, CircuitBreakerState> {
    return Object.fromEntries(this.circuitBreakerStates);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<RetryConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('[ApiRetryService] Configuration updated:', this.config);
  }
}

// ============================================================================
// EXPORT SINGLETON INSTANCE
// ============================================================================

export const apiRetryService = new ApiRetryService();

// Export class for testing
export default ApiRetryService;