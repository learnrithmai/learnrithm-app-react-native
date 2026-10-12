/**
 * Token Refresh Service
 *
 * Automatic token refresh and management to prevent authentication
 * interruptions and improve user experience.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosError, AxiosInstance } from 'axios';

// Token keys
const TOKEN_KEYS = {
  ACCESS: 'auth_access_token',
  REFRESH: 'auth_refresh_token',
  EXPIRES: 'auth_token_expires',
  USER_DATA: 'auth_user_data'
};

// Token refresh state
interface TokenRefreshState {
  isRefreshing: boolean;
  refreshPromise: Promise<string | null> | null;
  failedAttempts: number;
  lastFailedAttempt: number;
  // BUG-007: true only when the most recent refresh failure was a definitive
  // server rejection (401/403) — never a network error.
  lastRefreshWasDefinitive: boolean;
}

// Refresh configuration
interface RefreshConfig {
  maxRetryAttempts: number;
  retryDelayMs: number;
  refreshBufferMs: number; // Refresh before expiration
  cooldownMs: number; // Cooldown after failed refresh
}

/**
 * Token Refresh Service Class
 */
export class TokenRefreshService {
  private static instance: TokenRefreshService;
  private state: TokenRefreshState = {
    isRefreshing: false,
    refreshPromise: null,
    failedAttempts: 0,
    lastFailedAttempt: 0,
    lastRefreshWasDefinitive: false
  };

  private config: RefreshConfig = {
    maxRetryAttempts: 3,
    retryDelayMs: 1000,
    refreshBufferMs: 5 * 60 * 1000, // 5 minutes
    cooldownMs: 60 * 1000 // 1 minute
  };

  private apiClient: AxiosInstance;
  private refreshEndpoint: string;

  private constructor() {
    const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.learnrithm.com/api/v2';
    this.refreshEndpoint = `${API_BASE_URL}/auth/refresh`;

    this.apiClient = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000, // 10 seconds
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  public static getInstance(): TokenRefreshService {
    if (!TokenRefreshService.instance) {
      TokenRefreshService.instance = new TokenRefreshService();
    }
    return TokenRefreshService.instance;
  }

  /**
   * Check if token is expired or will expire soon
   */
  public async isTokenExpiredOrExpiring(): Promise<boolean> {
    try {
      // BUG-007 follow-up: this read was missing `await` — the Promise object
      // was always truthy, parseInt coerced it to NaN, and NaN <= buffer was
      // false, so proactive refresh NEVER fired. Also: the stored value is an
      // ISO date string (authService.storeAuthData), not epoch millis.
      const expires = await AsyncStorage.getItem(TOKEN_KEYS.EXPIRES);
      if (!expires) return false;

      const parsed = Date.parse(expires);
      if (Number.isNaN(parsed)) {
        // Epoch-millis legacy format support
        const asMillis = parseInt(expires, 10);
        if (Number.isNaN(asMillis)) return false;
        return asMillis - Date.now() <= this.config.refreshBufferMs;
      }

      const now = Date.now();
      const bufferTime = this.config.refreshBufferMs;

      return parsed - now <= bufferTime;
    } catch (error) {
      console.error('[Token Refresh] Error checking token expiration:', error);
      return false;
    }
  }

  /**
   * Get stored access token
   */
  private async getAccessToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(TOKEN_KEYS.ACCESS);
    } catch (error) {
      console.error('[Token Refresh] Error getting access token:', error);
      return null;
    }
  }

  /**
   * Get stored refresh token
   */
  private async getRefreshToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(TOKEN_KEYS.REFRESH);
    } catch (error) {
      console.error('[Token Refresh] Error getting refresh token:', error);
      return null;
    }
  }

  /**
   * Store new tokens
   */
  private async storeTokens(tokens: {
    access: { token: string; expires: number };
    refresh: { token: string };
  }): Promise<void> {
    try {
      await AsyncStorage.setItem(TOKEN_KEYS.ACCESS, tokens.access.token);
      await AsyncStorage.setItem(TOKEN_KEYS.REFRESH, tokens.refresh.token);
      await AsyncStorage.setItem(TOKEN_KEYS.EXPIRES, tokens.access.expires.toString());

      console.log('[Token Refresh] Tokens stored successfully');
    } catch (error) {
      console.error('[Token Refresh] Error storing tokens:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  public async refreshAccessToken(): Promise<string | null> {
    // If already refreshing, return the existing promise
    if (this.state.isRefreshing && this.state.refreshPromise) {
      return this.state.refreshPromise;
    }

    // Check if we're in cooldown period
    const now = Date.now();
    if (this.state.failedAttempts >= this.config.maxRetryAttempts &&
      now - this.state.lastFailedAttempt < this.config.cooldownMs) {
      console.warn('[Token Refresh] In cooldown period, rejecting refresh request');
      return null;
    }

    // Reset failed attempts if cooldown has passed
    if (now - this.state.lastFailedAttempt > this.config.cooldownMs) {
      this.state.failedAttempts = 0;
    }

    // Start refresh process
    this.state.isRefreshing = true;
    this.state.refreshPromise = this.performRefresh();

    try {
      const newToken = await this.state.refreshPromise;
      return newToken;
    } finally {
      this.state.isRefreshing = false;
      this.state.refreshPromise = null;
    }
  }

  /**
   * Perform the actual token refresh
   */
  private async performRefresh(): Promise<string | null> {
    // BUG-007: false until a DEFINITIVE rejection proves otherwise — a refresh
    // that failed merely because the network was down must never clear auth.
    this.state.lastRefreshWasDefinitive = false;
    try {
      const refreshToken = await this.getRefreshToken();

      if (!refreshToken) {
        console.warn('[Token Refresh] No refresh token available');
        this.state.lastRefreshWasDefinitive = true;
        return null;
      }

      console.log('[Token Refresh] Attempting to refresh token...');

      const response = await this.apiClient.post('/auth/refresh', {
        refreshToken
      });

      if (response.data && response.data.access && response.data.refresh) {
        const tokens = {
          access: {
            token: response.data.access.token,
            expires: Date.now() + (response.data.access.expiresIn || 3600) * 1000
          },
          refresh: {
            token: response.data.refresh.token || refreshToken // Use new refresh token if provided
          }
        };

        await this.storeTokens(tokens);

        // Reset failed attempts on success
        this.state.failedAttempts = 0;

        console.log('[Token Refresh] Token refreshed successfully');
        return tokens.access.token;
      } else {
        console.error('[Token Refresh] Invalid response from refresh endpoint');
        this.trackFailedAttempt(false);
        return null;
      }
    } catch (error: any) {
      console.error('[Token Refresh] Token refresh failed:', error);
      // BUG-007: only a 401/403 from the refresh endpoint is a definitive auth
      // rejection. Counting OFFLINE attempts toward the failure cap and then
      // wiping the session logged Android users out during plain network blips.
      const status = error?.response?.status;
      const definitive = status === 401 || status === 403;
      this.state.lastRefreshWasDefinitive = definitive;
      this.trackFailedAttempt(definitive);
      return null;
    }
  }

  /**
   * Track failed refresh attempt
   */
  private trackFailedAttempt(definitive: boolean): void {
    this.state.failedAttempts++;
    this.state.lastFailedAttempt = Date.now();

    console.warn(`[Token Refresh] Failed attempt ${this.state.failedAttempts}/${this.config.maxRetryAttempts}`);

    // If max attempts reached AND the failure was a definitive server
    // rejection, clear tokens to force logout. Transient (network) failures
    // never clear the session — see BUG-007.
    if (definitive && this.state.failedAttempts >= this.config.maxRetryAttempts) {
      console.error('[Token Refresh] Refresh definitively rejected, clearing tokens');
      this.clearAllTokens();
    }
  }

  /**
   * Clear all stored tokens
   */
  private async clearAllTokens(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        TOKEN_KEYS.ACCESS,
        TOKEN_KEYS.REFRESH,
        TOKEN_KEYS.EXPIRES,
        TOKEN_KEYS.USER_DATA
      ]);
      console.log('[Token Refresh] All tokens cleared');
    } catch (error) {
      console.error('[Token Refresh] Error clearing tokens:', error);
    }
  }

  /**
   * Handle 401 error with automatic token refresh
   */
  public async handle401Error(
    originalError: AxiosError,
    originalRequest: any
  ): Promise<any> {
    console.log('[Token Refresh] Handling 401 error...');

    // Don't attempt refresh for auth endpoints
    if (originalError.config?.url?.includes('/auth/')) {
      console.warn('[Token Refresh] 401 error on auth endpoint, skipping refresh');
      throw originalError;
    }

    // Attempt to refresh token
    const newToken = await this.refreshAccessToken();

    if (newToken) {
      console.log('[Token Refresh] Token refreshed, retrying original request');

      // Update original request with new token
      originalRequest.headers.Authorization = `Bearer ${newToken}`;

      // Retry the original request
      return axios(originalRequest);
    } else {
      console.error('[Token Refresh] Token refresh failed, rejecting request');

      // BUG-007: only a DEFINITIVE rejection by the refresh endpoint may clear
      // the session and force logout. A network-blip failure must preserve it.
      if (this.state.lastRefreshWasDefinitive) {
        await this.clearAllTokens();

        // Trigger global auth error handler if available
        if (typeof global !== 'undefined' && (global as any).handleAuthError) {
          (global as any).handleAuthError();
        }
      }

      throw originalError;
    }
  }

  /**
   * Proactive token refresh (call before token expires)
   */
  public async proactiveRefresh(): Promise<boolean> {
    if (this.isTokenExpiredOrExpiring()) {
      console.log('[Token Refresh] Token expiring soon, proactively refreshing...');
      const newToken = await this.refreshAccessToken();
      return newToken !== null;
    }
    return true; // No refresh needed
  }

  /**
   * Reset retry attempts (call after successful login)
   */
  public resetRetryAttempts(): void {
    this.state.failedAttempts = 0;
    this.state.lastFailedAttempt = 0;
    console.log('[Token Refresh] Retry attempts reset');
  }

  /**
   * Get refresh service statistics
   */
  public getStatistics(): {
    isRefreshing: boolean;
    failedAttempts: number;
    lastFailedAttempt: number;
    isInCooldown: boolean;
  } {
    const now = Date.now();
    return {
      isRefreshing: this.state.isRefreshing,
      failedAttempts: this.state.failedAttempts,
      lastFailedAttempt: this.state.lastFailedAttempt,
      isInCooldown: this.state.failedAttempts >= this.config.maxRetryAttempts &&
        now - this.state.lastFailedAttempt < this.config.cooldownMs
    };
  }
}

// Export singleton instance
export const tokenRefreshService = TokenRefreshService.getInstance();

// Export convenience functions
export const refreshAccessToken = () => tokenRefreshService.refreshAccessToken();

export const handle401Error = (error: AxiosError, request: any) =>
  tokenRefreshService.handle401Error(error, request);

export const proactiveRefresh = () => tokenRefreshService.proactiveRefresh();

export const isTokenExpiredOrExpiring = () => tokenRefreshService.isTokenExpiredOrExpiring();

export const resetRetryAttempts = () => tokenRefreshService.resetRetryAttempts();

export default TokenRefreshService;