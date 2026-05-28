/**
 * OAuth Authentication Service
 *
 * Handles all OAuth authentication operations with the backend API.
 * Supports Google and Apple Sign-In flows.
 */

import apiClient from './client';

// OAuth token interface
export interface OAuthTokens {
  accessToken: string;
  idToken?: string;
  refreshToken?: string;
}

// OAuth response from backend
export interface OAuthResponse {
  success: string;
  userData?: {
    user: {
      id: string;
      name: string;
      email: string;
      method: string;
      lastLogin: string;
      image?: string;
      isVerified?: boolean;
      country?: string;
      plan?: string;
    };
    tokens: {
      access: {
        token: string;
        expires: string;
      };
      refresh: {
        token: string;
        expires: string;
      };
    };
  };
  needsEmail?: boolean;
  appleId?: string;
  name?: string;
  accessToken?: string;
  refreshToken?: string;
  requiresAccountLinking?: boolean;
  existingEmail?: string;
  requiresDifferentMethod?: boolean;
  requiresEmailVerification?: boolean;
  error?: string;
}

/**
 * OAuth Service
 */
export const oauthService = {
  /**
   * Get Google OAuth authorization URL
   */
  async getGoogleAuthUrl(state?: string): Promise<{ authUrl: string }> {
    try {
      const response = await apiClient.get('/oauth/google/url', {
        params: { state },
      });
      return response.data;
    } catch (error: any) {
      console.error('Get Google auth URL error:', error);
      throw new Error(error.response?.data?.error || 'Failed to get Google auth URL');
    }
  },

  /**
   * Handle Google OAuth callback
   */
  async handleGoogleCallback(code: string): Promise<OAuthResponse> {
    try {
      const response = await apiClient.get('/oauth/google/callback', {
        params: { code },
      });

      const data = response.data;

      // If successful with user data, store auth tokens
      if (data.userData && data.userData.user && data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(data.userData.tokens, data.userData.user);
      }

      return data;
    } catch (error: any) {
      console.error('Google callback error:', error);
      throw new Error(error.response?.data?.error || 'Google authentication failed');
    }
  },

  /**
   * Get Apple Sign In authorization URL
   */
  async getAppleAuthUrl(state?: string): Promise<{ authUrl: string }> {
    try {
      const response = await apiClient.get('/oauth/apple/url', {
        params: { state },
      });
      return response.data;
    } catch (error: any) {
      console.error('Get Apple auth URL error:', error);
      throw new Error(error.response?.data?.error || 'Failed to get Apple auth URL');
    }
  },

/**
 * Handle Apple Sign In callback
 * Updated to use identityToken verification instead of authorization code exchange
 */
  async handleAppleCallback(
    identityToken: string,
    user: string,
    name?: string,
    email?: string
  ): Promise<OAuthResponse> {
    try {
      const response = await apiClient.post('/oauth/apple/callback', {
        identityToken,
        user,
        name,
        email,
        clientType: 'ios',
      });

      const data = response.data;

      // If successful with user data, store auth tokens
      if (data.userData && data.userData.user && data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(data.userData.tokens, data.userData.user);
      }

      return data;
    } catch (error: any) {
      console.error('Apple callback error:', error);

      // Provide detailed error feedback
      if (error.response?.status === 500) {
        console.error('Apple OAuth backend error:', error.response.data);
        throw new Error('Apple Sign-In is temporarily unavailable. Please try again later or contact support.');
      } else if (error.response?.status === 401) {
        console.error('Apple OAuth authentication failed:', error.response.data);
        throw new Error('Apple Sign-In authentication failed. Please try again.');
      } else if (error.response?.status === 409) {
        // Account linking scenario
        return {
          error: 'Account with this email already exists. Please link your Apple account in settings.',
          requiresAccountLinking: true,
          existingEmail: error.response.data?.existingEmail || 'Unknown',
        } as OAuthResponse;
      }

      throw new Error(error.response?.data?.error || 'Apple authentication failed');
    }
  },

  /**
   * Handle Apple sign in with private email
   */
  async handleApplePrivateEmail(
    appleId: string,
    email: string,
    name: string,
    tokens: OAuthTokens
  ): Promise<OAuthResponse> {
    try {
      const response = await apiClient.post('/oauth/apple/private-email', {
        appleId,
        email,
        name,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });

      const data = response.data;

      // If successful with user data, store auth tokens
      if (data.userData && data.userData.user && data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(data.userData.tokens, data.userData.user);
      }

      return data;
    } catch (error: any) {
      console.error('Apple private email error:', error);

      if (error.response?.status === 409) {
        throw new Error(error.response?.data?.error || 'An account with this email already exists. Please use a different email.');
      } else {
        throw new Error(error.response?.data?.error || 'Failed to create account with private email');
      }
    }
  },

  /**
   * Link social account to existing user account
   */
  async linkSocialAccount(
    userId: string,
    provider: 'google' | 'apple',
    socialId: string,
    tokens: OAuthTokens
  ): Promise<{ success: boolean; message: string; user: any }> {
    try {
      const response = await apiClient.post('/oauth/link', {
        userId,
        provider,
        socialId,
        accessToken: tokens.accessToken,
        idToken: tokens.idToken,
      });

      return response.data;
    } catch (error: any) {
      console.error('Link social account error:', error);
      throw new Error(error.response?.data?.error || 'Failed to link social account');
    }
  },

  /**
   * Unlink social account from user account
   */
  async unlinkSocialAccount(
    userId: string,
    provider: 'google' | 'apple'
  ): Promise<{ success: boolean; message: string; user: any }> {
    try {
      const response = await apiClient.post('/oauth/unlink', {
        userId,
        provider,
      });

      return response.data;
    } catch (error: any) {
      console.error('Unlink social account error:', error);
      throw new Error(error.response?.data?.error || 'Failed to unlink social account');
    }
  },
};

export default oauthService;
