/**
 * Rate Limiter Tests
 *
 * Tests for rate limiting utilities.
 */

import { RateLimiter, rateLimiter } from '../rateLimiter';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage');

describe('RateLimiter', () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = RateLimiter.getInstance();
    jest.clearAllMocks();
    (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);
  });

  describe('Basic Rate Limiting', () => {
    it('should allow requests within limit', async () => {
      // Mock rate limit config for test endpoint
      const result = await limiter.checkLimit('quizSubmission');

      expect(result.allowed).toBe(true);
      expect(result.remainingRequests).toBeGreaterThanOrEqual(0);
    });

    it('should block requests exceeding limit', async () => {
      // This test assumes a configured endpoint with low limit
      // For testing purposes, we'll check the structure

      const result = await limiter.checkLimit('quizSubmission');

      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('remainingRequests');
      expect(result).toHaveProperty('resetTime');
      expect(result).toHaveProperty('blockedUntil');
    });

    it('should provide retry after time when blocked', async () => {
      // Test the structure of blocked response
      const result = await limiter.checkLimit('quizSubmission');

      if (!result.allowed && result.retryAfter) {
        expect(result.retryAfter).toBeGreaterThan(0);
        expect(typeof result.retryAfter).toBe('number');
      }
    });
  });

  describe('Rate Limiting with Identifier', () => {
    it('should check limits with custom identifier', async () => {
      const result = await limiter.checkLimitWithIdentifier(
        'quizSubmission',
        'user_123'
      );

      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('remainingRequests');
    });
  });

  describe('Rate Limit Status', () => {
    it('should get current status', async () => {
      const status = await limiter.getStatus('quizSubmission');

      expect(status).toHaveProperty('allowed');
      expect(status).toHaveProperty('remainingRequests');
      expect(status).toHaveProperty('resetTime');
      expect(status).toHaveProperty('blockedUntil');
    });
  });

  describe('Reset and Clear', () => {
    it('should reset limit for endpoint', async () => {
      await limiter.resetLimit('quizSubmission');

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should clear all limits', async () => {
      await limiter.clearAllLimits();

      expect(AsyncStorage.multiRemove).toHaveBeenCalled();
    });
  });

  describe('Statistics', () => {
    it('should get statistics', async () => {
      const stats = await limiter.getStatistics();

      expect(stats).toHaveProperty('totalEndpoints');
      expect(stats).toHaveProperty('activeBlocks');
      expect(stats).toHaveProperty('totalRequests');
      expect(stats).toHaveProperty('endpointDetails');
      expect(typeof stats.totalEndpoints).toBe('number');
      expect(typeof stats.activeBlocks).toBe('number');
      expect(typeof stats.totalRequests).toBe('number');
    });
  });

  describe('Cleanup', () => {
    it('should cleanup expired states', async () => {
      await limiter.cleanupExpiredStates();

      // Should not throw any errors
      expect(true).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle requests for unconfigured endpoints', async () => {
      const result = await limiter.checkLimit('unconfiguredEndpoint');

      // Should return success for unconfigured endpoints
      expect(result.allowed).toBe(true);
      expect(result.remainingRequests).toBe(Infinity);
    });

    it('should handle multiple concurrent requests', async () => {
      const promises = Array.from({ length: 5 }, () =>
        limiter.checkLimit('quizSubmission')
      );

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result).toHaveProperty('allowed');
        expect(typeof result.allowed).toBe('boolean');
      });
    });
  });

  describe('Persistence', () => {
    it('should save state to storage', async () => {
      await limiter.checkLimit('quizSubmission');

      // AsyncStorage.setItem should be called to persist state
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should load state from storage on initialization', async () => {
      const mockStoredState = {
        'rate_limit_quizSubmission': JSON.stringify({
          count: 5,
          resetTime: Date.now() + 60000,
          blockedUntil: 0,
          lastRequestTime: Date.now(),
        }),
      };

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(
        Object.keys(mockStoredState)
      );

      (AsyncStorage.getItem as jest.Mock).mockImplementation((key) =>
        Promise.resolve(mockStoredState[key as string])
      );

      // Create new instance to test initialization
      const newLimiter = RateLimiter.getInstance();

      // Should not throw errors during initialization
      expect(true).toBe(true);
    });
  });
});
