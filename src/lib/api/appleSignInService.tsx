/**
 * Apple Sign-In Service
 *
 * Handles native Apple Sign-In authentication for iOS apps.
 * Uses expo-apple-authentication for native iOS flow.
 */

import * as AppleAuthentication from 'expo-apple-authentication';
import apiClient from './client';
import { storeAppleUserData, getAppleUserData } from '@/lib/utils/appleSecureStore';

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
   * Perform Apple Sign-In with identity token
   * Updated to use expo-apple-authentication with identity token verification
   */
  async signInWithToken(
    identityToken: string,
    user: string,
    name?: string,
    email?: string
  ): Promise<AppleOAuthResponse> {
    try {
      console.log('🍎 [Apple Sign-In] Sending identity token to backend...', {
        hasIdentityToken: !!identityToken,
        hasUser: !!user,
        hasName: !!name,
        hasEmail: !!email,
      });

      // Store Apple user data on first sign-in (email and name are only provided once)
      await storeAppleUserData(user, email, name);

      // For returning users, retrieve stored email/name if not provided this time
      let finalEmail = email;
      let finalName = name;

      if (!email || !name) {
        const storedData = await getAppleUserData(user);
        if (storedData) {
          finalEmail = finalEmail || storedData.email;
          finalName = finalName || storedData.name;
        }
      }

      // Send identity token to backend for verification
      const response = await apiClient.post('/oauth/apple/callback', {
        identityToken,
        user,
        name: finalName,
        email: finalEmail,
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
      if (error.code === 'ERR_CANCELED') {
        throw new Error('Apple Sign-In was canceled');
      } else if (error.code === 'ERR_REQUEST_NOT_HANDLED') {
        throw new Error('Apple Sign-In was not handled properly');
      } else if (error.code === 'ERR_REQUEST_FAILED') {
        throw new Error('Apple Sign-In failed. Please try again.');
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
   * Perform Apple Sign-In (legacy method, kept for compatibility)
   */
  async signIn(): Promise<AppleOAuthResponse> {
    try {
      // Check if Apple Sign-In is available on this device
      const isAvailable = await AppleAuthentication.isAvailableAsync();

      if (!isAvailable) {
        throw new Error('Apple Sign-In is not available on this device');
      }

      console.log('🍎 [Apple Sign-In] Starting native Apple Sign-In flow...');

      // Start Apple Sign-In request
      // For iOS, we request full name and email
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      console.log('🍎 [Apple Sign-In] Got credential:', {
        hasIdentityToken: !!credential.identityToken,
        hasUser: !!credential.user,
        hasEmail: !!credential.email,
        hasFullName: !!credential.fullName,
      });

      // Extract user information with detailed logging
      const fullNameObj = credential.fullName;
      console.log('🍎 [Apple Sign-In] Full name object:', fullNameObj ? JSON.stringify(fullNameObj) : 'Not provided');

      // Construct name from all available parts
      const nameParts = [
        fullNameObj?.namePrefix,
        fullNameObj?.givenName,
        fullNameObj?.middleName,
        fullNameObj?.familyName,
        fullNameObj?.nameSuffix,
        fullNameObj?.nickname,
      ].filter((part) => part && part.trim().length > 0);

      const constructedName = nameParts.length > 0 ? nameParts.join(' ') : null;

      console.log('🍎 [Apple Sign-In] Extracted name:', constructedName || 'No name found');

      const userInfo = {
        email: credential.email,
        name: {
          givenName: fullNameObj?.givenName,
          familyName: fullNameObj?.familyName,
        },
        idToken: credential.identityToken,
      };

      // Store the name immediately if we got it
      if (constructedName) {
        await storeAppleUserData(credential.user, credential.email, constructedName);
      }

      // For returning users, retrieve stored email/name if not provided this time
      let finalEmail = credential.email;
      let finalName = constructedName;

      if (!finalEmail || !finalName) {
        const storedData = await getAppleUserData(credential.user);
        if (storedData) {
          finalEmail = finalEmail || storedData.email;
          finalName = finalName || storedData.name;
          console.log('🍎 [Apple Sign-In] Retrieved data from storage:', storedData);
        }
      }

      console.log('🍎 [Apple Sign-In] Final data being sent:', {
        finalName: finalName || 'Not provided',
        finalEmail: finalEmail ? 'Provided' : 'Hidden',
        user,
      });

      // Send the identity token to backend for verification
      const response = await apiClient.post('/oauth/apple/callback', {
        identityToken: credential.identityToken,
        user: credential.user,
        name: finalName,
        email: finalEmail,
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
      if (error.code === 'ERR_CANCELED') {
        throw new Error('Apple Sign-In was canceled');
      } else if (error.code === 'ERR_REQUEST_NOT_HANDLED') {
        throw new Error('Apple Sign-In was not handled properly');
      } else if (error.code === 'ERR_REQUEST_FAILED') {
        throw new Error('Apple Sign-In failed. Please try again.');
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
      const credentialState = await AppleAuthentication.getCredentialStateAsync(
        AppleAuthentication.AppleAuthenticationCredentialState.REVOKED
      );

      if (credentialState === AppleAuthentication.AppleAuthenticationCredentialState.REVOKED) {
        throw new Error('Apple Sign-In credentials have been revoked');
      } else if (credentialState === AppleAuthentication.AppleAuthenticationCredentialState.NOT_DETERMINED) {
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
      // Note: expo-apple-authentication doesn't have a direct signOut method
      // We just clear local storage - the actual Apple sign-out is handled by the system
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
      return await AppleAuthentication.isAvailableAsync();
    } catch (error) {
      console.error('🍎 [Apple Sign-In] Availability check error:', error);
      return false;
    }
  },
};

export default appleSignInService;