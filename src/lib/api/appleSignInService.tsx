/**
 * Apple Sign-In Service
 *
 * Handles native Apple Sign-In authentication for iOS apps.
 * Uses @invertase/react-native-apple-authentication for native iOS flow.
 */

import { appleAuth } from '@invertase/react-native-apple-authentication';
import apiClient from './client';

// Apple Sign-In response from backend
interface AppleOAuthResponse {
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
 * Apple Sign-In Service
 */
export const appleSignInService = {
  /**
   * Perform Apple Sign-In
   * This uses the native iOS Apple Sign-In flow
   */
  async signIn(): Promise<AppleOAuthResponse> {
    try {
      // Check if Apple Sign-In is available on this device
      const isAvailable = await appleAuth.isAvailableAsync();

      if (!isAvailable) {
        throw new Error('Apple Sign-In is not available on this device');
      }

      console.log('🍎 [Apple Sign-In] Starting native Apple Sign-In flow...');

      // Start Apple Sign-In request
      // For iOS, we request full name and email
      const appleAuthRequestResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.FULL_NAME, appleAuth.Scope.EMAIL],
      });

      console.log('🍎 [Apple Sign-In] Got authorization code:', {
        hasCode: !!appleAuthRequestResponse.authorizationCode,
        hasIdentityToken: !!appleAuthRequestResponse.identityToken,
        hasUser: !!appleAuthRequestResponse.user,
        email: appleAuthRequestResponse.email,
        state: appleAuthRequestResponse.state,
      });

      // Extract user information
      const userInfo = {
        email: appleAuthRequestResponse.email,
        name: {
          givenName: appleAuthRequestResponse.fullName?.givenName,
          familyName: appleAuthRequestResponse.fullName?.familyName,
        },
        idToken: appleAuthRequestResponse.identityToken,
        nonce: appleAuthRequestResponse.nonce,
      };

      // Send the authorization code to backend for token exchange
      // For iOS apps, we use 'ios' as clientType
      const response = await apiClient.post('/oauth/apple/callback', {
        code: appleAuthRequestResponse.authorizationCode,
        user: userInfo,
        name: appleAuthRequestResponse.fullName,
        clientType: 'ios',
      });

      console.log('🍎 [Apple Sign-In] Backend response:', response.data);

      // Store auth tokens if successful
      if (response.data.userData && response.data.userData.user && response.data.userData.tokens) {
        const authService = (await import('./authService')).default;
        await authService.storeAuthData(response.data.userData.tokens, response.data.userData.user);
      }

      return response.data;
    } catch (error: any) {
      console.error('🍎 [Apple Sign-In] Error:', error);

      // Handle specific Apple Sign-In errors
      if (error.code === appleAuth.Error.CANCELED) {
        throw new Error('Apple Sign-In was canceled');
      } else if (error.code === appleAuth.Error.FAILED) {
        throw new Error('Apple Sign-In failed. Please try again.');
      } else if (error.code === appleAuth.Error.NOT_HANDLED) {
        throw new Error('Apple Sign-In was not handled properly');
      } else if (error.code === appleAuth.Error.UNKNOWN) {
        throw new Error('An unknown error occurred during Apple Sign-In');
      } else if (error.response?.status === 500) {
        console.error('Apple OAuth backend error:', error.response.data);
        throw new Error('Apple Sign-In is temporarily unavailable. Please try again later or contact support.');
      } else if (error.response?.status === 401) {
        console.error('Apple OAuth authentication failed:', error.response.data);
        throw new Error('Apple Sign-In authentication failed. Please try again.');
      } else if (error.response?.status === 409) {
        // Account linking conflict
        const data = error.response.data;
        throw new Error(
          data.requiresAccountLinking
            ? 'This Apple ID is already associated with a different account. Please link your accounts.'
            : 'This Apple ID is already in use. Please try signing in with a different method.'
        );
      } else {
        throw new Error(error.response?.data?.error || error.message || 'Apple Sign-In failed. Please try again.');
      }
    }
  },

  /**
   * Get user credential (for re-authentication scenarios)
   */
  async getCredential(): Promise<{ idToken: string; user: any }> {
    try {
      const credentialState = await appleAuth.getCredentialStateForUser(
        appleAuth.User
      );

      if (credentialState === appleAuth.State.REVOKED) {
        throw new Error('Apple Sign-In credentials have been revoked');
      } else if (credentialState === appleAuth.State.NOT_DETERMINED) {
        throw new Error('Apple Sign-In credentials not found');
      }

      // Get new credentials
      return this.signIn();
    } catch (error) {
      console.error('🍎 [Apple Sign-In] Get credential error:', error);
      throw new Error('Failed to retrieve Apple credentials. Please sign in again.');
    }
  },

  /**
   * Sign out from Apple Sign-In
   */
  async signOut(): Promise<void> {
    try {
      await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGOUT,
      });
      console.log('🍎 [Apple Sign-In] Signed out successfully');
    } catch (error) {
      console.error('🍎 [Apple Sign-In] Sign out error:', error);
      // Don't throw error for sign out, as it's often handled silently
    }
  },

  /**
   * Check if Apple Sign-In is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      return await appleAuth.isAvailableAsync();
    } catch (error) {
      console.error('🍎 [Apple Sign-In] Availability check error:', error);
      return false;
    }
  },
};

export default appleSignInService;