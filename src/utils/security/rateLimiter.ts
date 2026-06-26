/**
 * Rate Limiter
 *
 * Rate limiting utilities to prevent abuse:
 * - API request throttling
 * - Quiz submission limits
 * - Authentication attempt limits
 * - Quiz generation limits
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SecurityConfig, RateLimitConfig } from './securityConfig';

export interface RateLimitState {
  count: number;
  resetTime: number;
  blockedUntil: number;
  lastRequestTime: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remainingRequests: number;
  resetTime: number;
  blockedUntil: number;
  retryAfter?: number;
  error?: string;
}

/**
 * Rate Limiter Class
 */
export class RateLimiter {
  private static instance: RateLimiter;
  private config: SecurityConfig;
  private state: Map<string, RateLimitState> = new Map();
  private storagePrefix = 'rate_limit_';

  private constructor() {
    this.config = SecurityConfig.getInstance();
    this.loadStateFromStorage();
  }

  public static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter();
    }
    return RateLimiter.instance;
  }

  /**
   * Load rate limit state from storage
   */
  private async loadStateFromStorage(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const rateLimitKeys = keys.filter(key => key.startsWith(this.storagePrefix));

      for (const key of rateLimitKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          try {
            const state = JSON.parse(data) as RateLimitState;
            const endpoint = key.replace(this.storagePrefix, '');
            this.state.set(endpoint, state);
          } catch (error) {
            console.warn(`Failed to parse rate limit state for ${key}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Failed to load rate limit state:', error);
    }
  }

  /**
   * Save rate limit state to storage
   */
  private async saveStateToStorage(endpoint: string): Promise<void> {
    try {
      const state = this.state.get(endpoint);
      if (state) {
        const key = `${this.storagePrefix}${endpoint}`;
        await AsyncStorage.setItem(key, JSON.stringify(state));
      }
    } catch (error) {
      console.error(`Failed to save rate limit state for ${endpoint}:`, error);
    }
  }

  /**
   * Get rate limit state for endpoint
   */
  private getState(endpoint: string, config: RateLimitConfig): RateLimitState {
    if (!this.state.has(endpoint)) {
      const now = Date.now();
      this.state.set(endpoint, {
        count: 0,
        resetTime: now + config.windowMs,
        blockedUntil: 0,
        lastRequestTime: 0,
      });
    }
    return this.state.get(endpoint)!;
  }

  /**
   * Reset rate limit state if window has expired
   */
  private resetStateIfExpired(endpoint: string, config: RateLimitConfig): void {
    const state = this.state.get(endpoint);
    if (!state) return;

    const now = Date.now();

    // Check if reset time has passed
    if (now >= state.resetTime) {
      state.count = 0;
      state.resetTime = now + config.windowMs;
      state.blockedUntil = 0;
    }

    // Check if block has expired
    if (state.blockedUntil > 0 && now >= state.blockedUntil) {
      state.blockedUntil = 0;
      state.count = 0;
    }
  }

  /**
   * Check if request is allowed
   */
  public async checkLimit(endpoint: string): Promise<RateLimitResult> {
    const config = this.config.getRateLimitConfig(endpoint);

    if (!config) {
      // No rate limiting configured
      return {
        allowed: true,
        remainingRequests: Infinity,
        resetTime: 0,
        blockedUntil: 0,
      };
    }

    const now = Date.now();
    const state = this.getState(endpoint, config);

    // Reset if expired
    this.resetStateIfExpired(endpoint, config);

    // Check if blocked
    if (state.blockedUntil > now) {
      const retryAfter = Math.ceil((state.blockedUntil - now) / 1000);
      return {
        allowed: false,
        remainingRequests: 0,
        resetTime: state.resetTime,
        blockedUntil: state.blockedUntil,
        retryAfter,
        error: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
      };
    }

    // Check if limit exceeded
    if (state.count >= config.maxRequests) {
      // Block the request
      state.blockedUntil = now + config.blockDurationMs;
      await this.saveStateToStorage(endpoint);

      const retryAfter = Math.ceil(config.blockDurationMs / 1000);
      return {
        allowed: false,
        remainingRequests: 0,
        resetTime: state.resetTime,
        blockedUntil: state.blockedUntil,
        retryAfter,
        error: `Rate limit exceeded. Blocked for ${retryAfter} seconds.`,
      };
    }

    // Increment counter
    state.count++;
    state.lastRequestTime = now;
    await this.saveStateToStorage(endpoint);

    return {
      allowed: true,
      remainingRequests: config.maxRequests - state.count,
      resetTime: state.resetTime,
      blockedUntil: 0,
    };
  }

  /**
   * Check rate limit with custom identifier
   */
  public async checkLimitWithIdentifier(
    endpoint: string,
    identifier: string
  ): Promise<RateLimitResult> {
    const key = `${endpoint}:${identifier}`;
    return this.checkLimit(key);
  }

  /**
   * Reset rate limit for endpoint
   */
  public async resetLimit(endpoint: string): Promise<void> {
    const config = this.config.getRateLimitConfig(endpoint);
    if (!config) return;

    const now = Date.now();
    this.state.set(endpoint, {
      count: 0,
      resetTime: now + config.windowMs,
      blockedUntil: 0,
      lastRequestTime: 0,
    });

    await this.saveStateToStorage(endpoint);
  }

  /**
   * Get current rate limit status
   */
  public async getStatus(endpoint: string): Promise<RateLimitResult> {
    const config = this.config.getRateLimitConfig(endpoint);

    if (!config) {
      return {
        allowed: true,
        remainingRequests: Infinity,
        resetTime: 0,
        blockedUntil: 0,
      };
    }

    const state = this.getState(endpoint, config);
    this.resetStateIfExpired(endpoint, config);

    const now = Date.now();

    return {
      allowed: state.blockedUntil <= now && state.count < config.maxRequests,
      remainingRequests: Math.max(0, config.maxRequests - state.count),
      resetTime: state.resetTime,
      blockedUntil: state.blockedUntil,
      retryAfter: state.blockedUntil > now
        ? Math.ceil((state.blockedUntil - now) / 1000)
        : undefined,
    };
  }

  /**
   * Clear all rate limit states
   */
  public async clearAllLimits(): Promise<void> {
    this.state.clear();

    try {
      const keys = await AsyncStorage.getAllKeys();
      const rateLimitKeys = keys.filter(key => key.startsWith(this.storagePrefix));

      if (rateLimitKeys.length > 0) {
        await AsyncStorage.multiRemove(rateLimitKeys);
      }
    } catch (error) {
      console.error('Failed to clear rate limit states:', error);
    }
  }

  /**
   * Clean up expired states
   */
  public async cleanupExpiredStates(): Promise<void> {
    const now = Date.now();

    for (const [endpoint, state] of this.state.entries()) {
      // Remove states that have been expired for more than 1 hour
      if (state.resetTime < now - 3600000 && state.blockedUntil === 0) {
        this.state.delete(endpoint);

        try {
          const key = `${this.storagePrefix}${endpoint}`;
          await AsyncStorage.removeItem(key);
        } catch (error) {
          console.warn(`Failed to remove expired state for ${endpoint}:`, error);
        }
      }
    }
  }

  /**
   * Get all rate limit statuses
   */
  public async getAllStatuses(): Promise<Record<string, RateLimitResult>> {
    const statuses: Record<string, RateLimitResult> = {};

    for (const endpoint of this.state.keys()) {
      statuses[endpoint] = await this.getStatus(endpoint);
    }

    return statuses;
  }

  /**
   * Get rate limit statistics
   */
  public async getStatistics(): Promise<{
    totalEndpoints: number;
    activeBlocks: number;
    totalRequests: number;
    endpointDetails: Record<string, { count: number; blocked: boolean }>;
  }> {
    const now = Date.now();
    let activeBlocks = 0;
    let totalRequests = 0;
    const endpointDetails: Record<string, { count: number; blocked: boolean }> = {};

    for (const [endpoint, state] of this.state.entries()) {
      if (state.blockedUntil > now) {
        activeBlocks++;
      }

      totalRequests += state.count;
      endpointDetails[endpoint] = {
        count: state.count,
        blocked: state.blockedUntil > now,
      };
    }

    return {
      totalEndpoints: this.state.size,
      activeBlocks,
      totalRequests,
      endpointDetails,
    };
  }
}

// Export singleton instance
export const rateLimiter = RateLimiter.getInstance();

// Export convenience functions
export const checkLimit = (endpoint: string) => rateLimiter.checkLimit(endpoint);

export const checkLimitWithIdentifier = (endpoint: string, identifier: string) =>
  rateLimiter.checkLimitWithIdentifier(endpoint, identifier);

export const resetLimit = (endpoint: string) => rateLimiter.resetLimit(endpoint);

export const getStatus = (endpoint: string) => rateLimiter.getStatus(endpoint);

export const clearAllLimits = () => rateLimiter.clearAllLimits();

export const cleanupExpiredStates = () => rateLimiter.cleanupExpiredStates();

export const getAllStatuses = () => rateLimiter.getAllStatuses();

export const getStatistics = () => rateLimiter.getStatistics();

export default RateLimiter;
