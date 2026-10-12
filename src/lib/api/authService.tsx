/**
 * Authentication Service
 *
 * Handles all authentication operations with the backend API.
 * Manages token storage, user sessions, and auth state.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from './client';
// Funnel instrumentation (BUG-012): the signup wizard screens fire the custom
// `signup_completed` event, but the Firebase RESERVED `sign_up` event (the one
// Google Ads / the funnel dashboards count) was never fired anywhere — the
// shared `logRegistrationEvent` in the analytics service had zero callers.
// This service is the allowed chokepoint: every email signup funnelled through
// authService.register lands here after the backend confirms the account.
// NOTE: imported lazily inside register() (not statically) — a static import
// would pull the native Firebase Analytics module into every test/flow that
// merely imports authService.

// Storage keys
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'auth_access_token',
  REFRESH_TOKEN: 'auth_refresh_token',
  USER_DATA: 'auth_user_data',
  TOKEN_EXPIRES: 'auth_token_expires',
};

// User interface matching backend response
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  method: string;
  lastLogin: string;
  image?: string;
  isVerified?: boolean;
  country?: string;
  plan?: string;
  birthDate?: string;
  whoAreYou?: string;
  howDidYouFindUs?: string;
}

// Token interface
export interface AuthTokens {
  access: {
    token: string;
    expires: string;
  };
  refresh: {
    token: string;
    expires: string;
  };
}

// Auth response from backend
export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

// Login/Register request interface
export interface LoginRequest {
  email: string;
  password: string;
  method?: 'normal' | 'google' | 'apple' | 'facebook' | 'instagram' | 'twitter';
  dontRememberMe?: boolean;
}

// Register request interface
export interface RegisterRequest {
  name: string;
  email: string;
  password?: string;
  country?: string;
  referralCode?: string;
  method?: 'normal' | 'google' | 'apple' | 'facebook' | 'instagram' | 'twitter';
  howDidYouFindUs?: string;
  whoAreYou?: string;
  age?: number;
  birthday?: string;
  parentsEmail?: string;
  privacyPolicy: boolean;
}

// ─── Token refresh (BUG-007) ─────────────────────────────────────────────────
// Outcome of an attempted token refresh. Only 'invalid' may force a logout.
//   'refreshed'  — new tokens stored; caller should retry the failed request
//   'invalid'    — refresh endpoint definitively rejected the session
//                  (401/403) or no refresh token exists → auth data cleared
//   'transient'  — network error / timeout / 5xx → session PRESERVED
export type TokenRefreshOutcome = 'refreshed' | 'invalid' | 'transient';

export interface TokenRefreshResult {
  outcome: TokenRefreshOutcome;
  tokens: AuthTokens | null;
}

// Module-level single-flight: every refresh caller (autoLogin, the API
// client's 401 interceptor, future proactive refreshers) shares one in-flight
// refresh, so parallel 401s can never mint overlapping sessions or double-fire
// a logout decision.
let refreshInFlight: Promise<TokenRefreshResult> | null = null;

/**
 * Authentication Service
 */
export const authService = {
  /**
   * Store authentication data in AsyncStorage
   */
  async storeAuthData(tokens: AuthTokens, user: AuthUser): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access.token),
        AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh.token),
        AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(user)),
        AsyncStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRES, tokens.access.expires),
      ]);
    } catch (error) {
      console.error('Error storing auth data:', error);
      throw new Error('Failed to store authentication data');
    }
  },

  /**
   * Clear all authentication data from AsyncStorage
   */
  async clearAuthData(): Promise<void> {
    try {
      await Promise.all([
        AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN),
        AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN),
        AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA),
        AsyncStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRES),
      ]);
    } catch (error) {
      console.error('Error clearing auth data:', error);
      throw new Error('Failed to clear authentication data');
    }
  },

  /**
   * Get stored access token
   */
  async getAccessToken(): Promise<string | null> {
    try {
      const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      return token;
    } catch (error) {
      console.error('Error getting access token:', error);
      return null;
    }
  },

  /**
   * Get stored refresh token
   */
  async getRefreshToken(): Promise<string | null> {
    try {
      const token = await AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      return token;
    } catch (error) {
      console.error('Error getting refresh token:', error);
      return null;
    }
  },

  /**
   * Get stored user data
   */
  async getUserData(): Promise<AuthUser | null> {
    try {
      const userData = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error getting user data:', error);
      return null;
    }
  },

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      const token = await this.getAccessToken();
      const user = await this.getUserData();
      return !!(token && user);
    } catch (error) {
      console.error('Error checking authentication status:', error);
      return false;
    }
  },

  /**
   * Login with email and password
   */
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      // Resolve the device timezone once (lazy — expo-localization is a
      // native module import). Persisted by the backend so schedulers
      // (daily assignments, streak reminders) can fire at the learner's
      // LOCAL morning instead of UTC.
      let deviceTimezone: string | undefined;
      try {
        const Localization = require('expo-localization');
        deviceTimezone = Localization?.getCalendars?.()?.[0]?.timeZone
          || Localization?.timezone
          || undefined;
      } catch {
        /* timezone stays undefined — backend falls back to its default */
      }

      const response = await apiClient.post('/auth/login', {
        email: credentials.email,
        password: credentials.password,
        method: credentials.method || 'normal',
        dontRememberMe: credentials.dontRememberMe || false,
        ...(deviceTimezone ? { timezone: deviceTimezone } : {}),
      });

      // Handle both response formats: direct or wrapped in userData
      const authData: AuthResponse = response.data.userData || response.data;

      // Store auth data
      await this.storeAuthData(authData.tokens, authData.user);

      return authData;
    } catch (error: any) {
      console.error('Login error:', error);

      if (error.response?.status === 401) {
        throw new Error(
          'Incorrect email or password. Please try again or reset your password.'
        );
      } else if (error.response?.status === 404) {
        throw new Error(
          'No account found with this email. Please check your email or create an account.'
        );
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        throw new Error(
          'Network error. Please check your connection and try again.'
        );
      } else {
        // Prefer the backend's error message; surface a correlation id when the
        // backend provided one so failures are traceable in server logs.
        const backendError = error.response?.data?.error;
        const correlationId = error.response?.data?.correlationId;
        const message = backendError
          ? correlationId
            ? `${backendError} (ref: ${correlationId})`
            : backendError
          : correlationId
            ? `Login failed. Please try again. (ref: ${correlationId})`
            : 'Login failed. Please try again.';
        throw new Error(message);
      }
    }
  },

  /**
   * Register a new user
   */
  async register(userData: RegisterRequest): Promise<AuthResponse> {
    try {
      const response = await apiClient.post('/auth/register', userData);

      // Handle both response formats: direct or wrapped in userData
      const authData: AuthResponse = response.data.userData || response.data;

      // Store auth data
      await this.storeAuthData(authData.tokens, authData.user);

      // Firebase reserved `sign_up` event + AppsFlyer registration (BUG-012).
      // Best-effort and lazily imported: logRegistrationEvent catches its own
      // errors, so a broken analytics call can never fail a successful
      // registration. The custom `signup_completed` event stays in the wizard
      // screen — both now exist.
      import('@/services/analytics')
        .then(({ logRegistrationEvent }) =>
          logRegistrationEvent(
            authData.user?.id ?? '',
            userData.method || 'email'
          )
        )
        .catch(() => {});

      return authData;
    } catch (error: any) {
      console.error('Registration error:', error);

      if (error.response?.status === 409) {
        throw new Error(
          'An account with this email already exists. Please try logging in or use a different email.'
        );
      } else if (error.response?.status === 400) {
        throw new Error(
          error.response?.data?.error ||
            'Invalid registration data. Please check your information and try again.'
        );
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        throw new Error(
          'Network error. Please check your connection and try again.'
        );
      } else {
        throw new Error(
          error.response?.data?.error ||
            'Registration failed. Please try again.'
        );
      }
    }
  },

  /**
   * Logout user
   */
  async logout(): Promise<void> {
    try {
      const refreshToken = await this.getRefreshToken();

      if (refreshToken) {
        // Notify backend to invalidate refresh token
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } catch (error) {
      console.error('Logout API error:', error);
      // Continue with local logout even if API call fails
    } finally {
      // Always clear local auth data
      await this.clearAuthData();
    }
  },

  /**
   * Refresh access token using refresh token (legacy shape — returns tokens
   * or null; see refreshTokensDetailed for the outcome-typed version used by
   * the API client's 401 interceptor).
   */
  async refreshTokens(): Promise<AuthTokens | null> {
    const result = await this.refreshTokensDetailed();
    return result.tokens;
  },

  /**
   * Refresh access token using refresh token, with an explicit OUTCOME so the
   * caller can distinguish "session is definitively dead" from "network was
   * down for a moment" (BUG-007: Android users were force-logged-out at
   * random because every refresh failure path looked like an auth rejection).
   *
   * Outcomes:
   *   'refreshed'  — new tokens stored; caller should retry the failed request
   *   'invalid'    — refresh endpoint returned 401/403 (definitive auth
   *                  rejection) OR no refresh token exists → auth data has
   *                  been cleared, caller may force a logout
   *   'transient'  — network error / timeout / 5xx / unexpected status → the
   *                  stored session is PRESERVED and auth data untouched
   *
   * Single-flight: autoLogin(), the API client's 401 interceptor and any
   * proactive refresher share ONE in-flight refresh promise, so parallel 401s
   * (or a 401 racing the cold-start refresh) can never double-refresh.
   */
  async refreshTokensDetailed(): Promise<TokenRefreshResult> {
    if (refreshInFlight) {
      return refreshInFlight;
    }

    refreshInFlight = (async (): Promise<TokenRefreshResult> => {
      try {
        const refreshToken = await this.getRefreshToken();

        if (!refreshToken) {
          console.warn('[Auth] Token refresh: no refresh token stored');
          return { outcome: 'invalid', tokens: null };
        }

        // The backend reads the refresh token from the `jwt` cookie
        // (req.cookies.jwt — server.ts mounts cookie-parser globally). The
        // server never SETS that cookie for mobile clients and React Native
        // has no persistent cookie jar on Android, so the token is sent BOTH
        // as an explicit Cookie header (what the refresh endpoint parses) and
        // in the body (what /auth/logout parses).
        const response = await apiClient.post(
          '/auth/refresh-tokens',
          { refreshToken },
          { headers: { Cookie: `jwt=${refreshToken}` } }
        );

        // Backend wraps the payload in { success, tokens }; accept the bare
        // shape too so a future API change can't silently break the unwrap.
        const newTokens: AuthTokens | null =
          response.data?.tokens ?? response.data ?? null;

        if (!newTokens?.access?.token || !newTokens?.refresh?.token) {
          console.error('[Auth] Token refresh: malformed response payload');
          await this.clearAuthData();
          return { outcome: 'invalid', tokens: null };
        }

        // Update stored tokens
        await Promise.all([
          AsyncStorage.setItem(
            STORAGE_KEYS.ACCESS_TOKEN,
            newTokens.access.token
          ),
          AsyncStorage.setItem(
            STORAGE_KEYS.REFRESH_TOKEN,
            newTokens.refresh.token
          ),
          AsyncStorage.setItem(
            STORAGE_KEYS.TOKEN_EXPIRES,
            newTokens.access.expires
          ),
        ]);

        console.log('[Auth] Tokens refreshed successfully');
        return { outcome: 'refreshed', tokens: newTokens };
      } catch (error: any) {
        const status = error?.response?.status;

        // DEFINITIVE rejection by the refresh endpoint → the session cannot
        // be recovered → clear it. Anything else (offline, timeout, 5xx, 404
        // route miss) is TRANSIENT: the stored session MUST be kept. Wiping
        // auth on transient failures is exactly what produced BUG-007's
        // "logged out at random without signing out" reports.
        if (status === 401 || status === 403) {
          console.error(
            `[Auth] Token refresh rejected by server (${status}) — clearing session`
          );
          await this.clearAuthData();
          return { outcome: 'invalid', tokens: null };
        }

        console.warn(
          `[Auth] Token refresh failed transiently (status: ${
            status ?? 'network'
          }) — session preserved`
        );
        return { outcome: 'transient', tokens: null };
      }
    })();

    try {
      return await refreshInFlight;
    } finally {
      refreshInFlight = null;
    }
  },

  /**
   * Request password reset email
   */
  async forgotPassword(email: string): Promise<void> {
    try {
      await apiClient.post('/auth/forgot-password', { email });
    } catch (error: any) {
      console.error('Forgot password error:', error);

      if (error.response?.status === 404) {
        throw new Error(
          'No account found with this email. Please check your email or create an account.'
        );
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        throw new Error(
          'Network error. Please check your connection and try again.'
        );
      } else {
        throw new Error(
          error.response?.data?.error ||
            'Failed to send reset email. Please try again.'
        );
      }
    }
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      await apiClient.post(`/auth/reset-password?token=${token}`, {
        password: newPassword,
      });
    } catch (error: any) {
      console.error('Reset password error:', error);
      throw new Error(
        error.response?.data?.error ||
          'Failed to reset password. Please try again.'
      );
    }
  },

  /**
   * Send email verification
   */
  async sendVerificationEmail(): Promise<void> {
    try {
      await apiClient.post('/auth/send-verification-email');
    } catch (error: any) {
      console.error('Send verification email error:', error);
      throw new Error(
        error.response?.data?.error ||
          'Failed to send verification email. Please try again.'
      );
    }
  },

  /**
   * Verify email with token
   */
  async verifyEmail(token: string): Promise<void> {
    try {
      await apiClient.post(`/auth/verify-email?token=${token}`);
    } catch (error: any) {
      console.error('Verify email error:', error);
      throw new Error(
        error.response?.data?.error ||
          'Failed to verify email. Please try again.'
      );
    }
  },

  /**
   * Auto-login on app start using stored tokens
   */
  async autoLogin(): Promise<{ user: AuthUser | null; needsReauth: boolean }> {
    try {
      const isAuthenticated = await this.isAuthenticated();

      if (!isAuthenticated) {
        return { user: null, needsReauth: true };
      }

      // Check if access token is expired
      const expiresStr = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES);
      if (expiresStr) {
        const expires = new Date(expiresStr);
        if (expires < new Date()) {
          // Token expired, try to refresh
          const newTokens = await this.refreshTokens();
          if (!newTokens) {
            // If refresh failed but we still have user data, try to continue with existing token
            // The API will return 401 if the token is truly invalid, forcing re-login then
            const user = await this.getUserData();
            if (user) {
              console.warn('[Auth] Token refresh failed, continuing with existing token');
              return { user, needsReauth: false };
            }
            return { user: null, needsReauth: true };
          }
        }
      }

      // Get user data
      const user = await this.getUserData();
      return { user, needsReauth: false };
    } catch (error) {
      console.error('Auto-login error:', error);
      return { user: null, needsReauth: true };
    }
  },

  /**
   * Get subscription status from backend
   * This provides a fallback source of truth from the database
   */
  async getSubscriptionStatus(): Promise<{
    isPro: boolean;
    subscriptionStatus?: string;
    subscriptionPlan?: string;
  }> {
    try {
      const token = await this.getAccessToken();
      if (!token) {
        return { isPro: false };
      }

      const response = await apiClient.get('/user/me');
      const data = response.data;

      return {
        isPro: data.isPro || false,
        subscriptionStatus: data.subscriptionStatus,
        subscriptionPlan: data.subscriptionPlan,
      };
    } catch (error) {
      console.error('Error getting subscription status:', error);
      return { isPro: false };
    }
  },

  /**
   * Update user profile (name, birthdate, etc.)
   */
  async updateUser(userData: {
    id: string;
    name?: string;
    birthDate?: string;
  }): Promise<AuthUser> {
    try {
      const response = await apiClient.post('/user/update-info', userData);
      const updatedUser = response.data.user || response.data;

      // Update stored user data
      await AsyncStorage.setItem(
        STORAGE_KEYS.USER_DATA,
        JSON.stringify(updatedUser)
      );

      return updatedUser;
    } catch (error: any) {
      console.error('Update user error:', error);
      throw new Error(
        error.response?.data?.error ||
          'Failed to update profile. Please try again.'
      );
    }
  },
};

export default authService;
