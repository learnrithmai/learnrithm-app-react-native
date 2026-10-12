/**
 * OAuth Authentication Service
 *
 * Handles all OAuth authentication operations with the backend API.
 * Supports native Google Sign-In and Apple Sign-In flows.
 */

import apiClient from './client';
import { signInWithGoogle, GoogleSignInResult } from '../../services/googleSignInService';

/** Firebase reserved sign_up fires ONLY on account creation (backend 201),
 *  never on repeat logins — same lazy pattern as authService.register. */
const trackSignupIfCreated = (response: any, method: 'google' | 'apple'): void => {
  if (response?.status === 201 && response.data?.userData?.user?.id) {
    import('@/services/analytics')
      .then(({ logRegistrationEvent }) => logRegistrationEvent(response.data.userData.user.id, method))
      .catch(() => {});
  }
};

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
   * Sign in with native Google Sign-In
   * Replaces web-based OAuth flow
   */
  async signInWithGoogleNative(): Promise<OAuthResponse> {
    try {
      // Sign in with native Google Sign-In
      const googleResult: GoogleSignInResult = await signInWithGoogle();

      if (!googleResult.success || !googleResult.idToken) {
        return {
          error: googleResult.error || 'Google Sign-In failed',
        } as OAuthResponse;
      }

      // Send Google ID token to backend for verification
      const response = await apiClient.post('/auth/google-native', {
        idToken: googleResult.idToken,
      });

      const data = response.data;

      // Firebase reserved sign_up — backend 201 = account was just created
      trackSignupIfCreated(response, 'google');

      // If successful with user data, store auth tokens
      if (data.userData && data.userData.user && data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(data.userData.tokens, data.userData.user);
      }

      return data;
    } catch (error: any) {
      console.error('Google native Sign-In error:', error);

      if (error.response?.status === 409) {
        // Account linking scenario
        return {
          error: 'Account with this email already exists. Please link your Google account.',
          requiresAccountLinking: true,
          existingEmail: error.response.data?.existingEmail || 'Unknown',
        } as OAuthResponse;
      } else if (error.response?.status === 401) {
        return { error: 'Invalid Google ID token. Please try again.' } as OAuthResponse;
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        return { error: 'Network error. Please check your connection and try again.' } as OAuthResponse;
      } else {
        return { error: error.response?.data?.error || 'Google Sign-In failed. Please try again.' } as OAuthResponse;
      }
    }
  },

  /**
   * Link Google account to existing user
   */
  async linkGoogleAccount(): Promise<OAuthResponse> {
    try {
      // Sign in with native Google Sign-In
      const googleResult: GoogleSignInResult = await signInWithGoogle();

      if (!googleResult.success || !googleResult.idToken) {
        return {
          error: googleResult.error || 'Google Sign-In failed',
        } as OAuthResponse;
      }

      // Send Google ID token to backend for linking
      const response = await apiClient.post('/auth/link-google', {
        idToken: googleResult.idToken,
      });

      return response.data;
    } catch (error: any) {
      console.error('Link Google account error:', error);

      if (error.response?.status === 409) {
        return { error: 'Google account is already linked to another account.' } as OAuthResponse;
      } else {
        return { error: error.response?.data?.error || 'Failed to link Google account.' } as OAuthResponse;
      }
    }
  },

  /**
   * Unlink Google account from user account
   */
  async unlinkGoogleAccount(userId: string): Promise<{ success: boolean; message: string; user: any }> {
    try {
      const response = await apiClient.post('/auth/unlink-google', { userId });
      return response.data;
    } catch (error: any) {
      console.error('Unlink Google account error:', error);
      throw new Error(error.response?.data?.error || 'Failed to unlink Google account');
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

      // Firebase reserved sign_up — backend 201 = account was just created
      trackSignupIfCreated(response, 'apple');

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
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        throw new Error('Network error. Please check your connection and try again.');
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

      // Firebase reserved sign_up — backend 201 = account was just created
      trackSignupIfCreated(response, 'google');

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
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        throw new Error('Network error. Please check your connection and try again.');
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
   * Handle Google Sign-In callback with server auth code
   * This method receives the server auth code from native Google Sign-In
   * and sends it to the backend for token exchange and user authentication
   */
  async handleGoogleCallback(serverAuthCode: string): Promise<OAuthResponse> {
    try {
      // Send the server auth code to backend for token exchange
      const response = await apiClient.post('/auth/google-server-code', {
        code: serverAuthCode,
      });

      const data = response.data;

      // Firebase reserved sign_up — backend 201 = account was just created
      trackSignupIfCreated(response, 'google');

      // If successful with user data, store auth tokens
      if (data.userData && data.userData.user && data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(data.userData.tokens, data.userData.user);
      }

      return data;
    } catch (error: any) {
      console.error('Google callback error:', error);

      // Provide detailed error feedback
      if (error.response?.status === 500) {
        console.error('Google OAuth backend error:', error.response.data);
        throw new Error('Google Sign-In is temporarily unavailable. Please try again later or contact support.');
      } else if (error.response?.status === 401) {
        console.error('Google OAuth authentication failed:', error.response.data);
        throw new Error('Google Sign-In authentication failed. Please try again.');
      } else if (error.response?.status === 409) {
        // Account linking scenario
        return {
          error: 'Account with this email already exists. Please link your Google account in settings.',
          requiresAccountLinking: true,
          existingEmail: error.response.data?.existingEmail || 'Unknown',
        } as OAuthResponse;
      } else if (error.response?.status === 403) {
        return {
          error: 'Account disabled. Please contact support@learnrithm.com',
          requiresAccountLinking: false,
          existingEmail: 'support@learnrithm.com',
        } as OAuthResponse;
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        return { error: 'Network error. Please check your connection and try again.' } as OAuthResponse;
      } else {
        throw new Error(error.response?.data?.error || 'Google Sign-In failed. Please try again.');
      }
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
