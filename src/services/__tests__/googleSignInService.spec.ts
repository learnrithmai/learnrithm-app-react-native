// src/services/__tests__/googleSignInService.spec.ts
import { describe, it, expect, vi, beforeEach, afterEach } from '@jest/globals';
import {
  configureGoogleSignIn,
  signInWithGoogle,
  signOutGoogle,
  getCurrentGoogleUser,
  clearGoogleSignInState,
  checkPlayServicesAvailable,
} from '../googleSignInService';

// Mock React Native Platform
vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
  },
}));

// Mock GoogleSignin
const mockGoogleSignin = {
  configure: vi.fn(),
  hasPlayServices: vi.fn().mockResolvedValue(true),
  signIn: vi.fn().mockResolvedValue({
    type: 'success',
    data: {
      idToken: 'mock-id-token',
      user: {
        email: 'test@example.com',
        name: 'Test User',
        photo: 'https://example.com/photo.jpg',
      },
    },
  }),
  signOut: vi.fn().mockResolvedValue(undefined),
  getCurrentUser: vi.fn().mockResolvedValue({
    user: {
      email: 'test@example.com',
      name: 'Test User',
      photo: 'https://example.com/photo.jpg',
    },
  }),
  revokeAccess: vi.fn().mockResolvedValue(undefined),
};

const mockStatusCodes = {
  IN_PROGRESS: 'IN_PROGRESS',
  PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  SIGN_IN_REQUIRED: 'SIGN_IN_REQUIRED',
  SIGN_IN_SUCCESS: 'SIGN_IN_SUCCESS',
};

vi.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogleSignin,
  statusCodes: mockStatusCodes,
}));

// Mock environment variables
const mockEnv = {
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'test-web-client-id.apps.googleusercontent.com',
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'test-ios-client-id.apps.googleusercontent.com',
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: 'test-android-client-id.apps.googleusercontent.com',
};

describe('googleSignInService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Set up environment variables
    process.env = { ...mockEnv };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('configureGoogleSignIn', () => {
    it('should configure Google Sign-In with platform-specific config', async () => {
      await configureGoogleSignIn();

      expect(mockGoogleSignin.configure).toHaveBeenCalledWith({
        webClientId: 'test-web-client-id.apps.googleusercontent.com',
        iosClientId: 'test-ios-client-id.apps.googleusercontent.com',
        androidClientId: 'test-android-client-id.apps.googleusercontent.com',
        offlineAccess: true,
        forceCodeForRefreshToken: true,
      });
    });

    it('should handle configuration errors gracefully', async () => {
      mockGoogleSignin.configure.mockImplementationOnce(() => {
        throw new Error('Configuration failed');
      });

      await expect(configureGoogleSignIn()).rejects.toThrow('Configuration failed');
    });

    it('should configure without undefined values', async () => {
      delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

      await configureGoogleSignIn();

      expect(mockGoogleSignin.configure).toHaveBeenCalledWith({
        iosClientId: 'test-ios-client-id.apps.googleusercontent.com',
        androidClientId: 'test-android-client-id.apps.googleusercontent.com',
        offlineAccess: true,
        forceCodeForRefreshToken: true,
      });
    });
  });

  describe('checkPlayServicesAvailable', () => {
    it('should return true when Play Services are available on Android', async () => {
      // Mock Android platform
      const { Platform } = require('react-native');
      Platform.OS = 'android';

      const result = await checkPlayServicesAvailable();

      expect(result).toBe(true);
      expect(mockGoogleSignin.hasPlayServices).toHaveBeenCalled();
    });

    it('should return true on iOS (no Play Services check)', async () => {
      // Mock iOS platform
      const { Platform } = require('react-native');
      Platform.OS = 'ios';

      const result = await checkPlayServicesAvailable();

      expect(result).toBe(true);
      expect(mockGoogleSignin.hasPlayServices).not.toHaveBeenCalled();
    });

    it('should return false when Play Services are not available', async () => {
      // Mock Android platform
      const { Platform } = require('react-native');
      Platform.OS = 'android';

      mockGoogleSignin.hasPlayServices.mockResolvedValueOnce(false);

      const result = await checkPlayServicesAvailable();

      expect(result).toBe(false);
    });
  });

  describe('signInWithGoogle', () => {
    it('should sign in with Google successfully', async () => {
      const result = await signInWithGoogle();

      expect(result.success).toBe(true);
      expect(result.idToken).toBe('mock-id-token');
      expect(result.user).toEqual({
        email: 'test@example.com',
        name: 'Test User',
        photo: 'https://example.com/photo.jpg',
      });
    });

    it('should handle user cancellation', async () => {
      mockGoogleSignin.signIn.mockResolvedValueOnce({
        type: 'cancelled',
      });

      const result = await signInWithGoogle();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sign-in was cancelled by user');
    });

    it('should handle missing ID token', async () => {
      mockGoogleSignin.signIn.mockResolvedValueOnce({
        type: 'success',
        data: {
          user: {
            email: 'test@example.com',
            name: 'Test User',
          },
        },
      });

      const result = await signInWithGoogle();

      expect(result.success).toBe(false);
      expect(result.error).toBe('No ID token received from Google');
    });

    it('should handle Play Services not available', async () => {
      // Mock Android platform
      const { Platform } = require('react-native');
      Platform.OS = 'android';

      mockGoogleSignin.hasPlayServices.mockResolvedValueOnce(false);

      const result = await signInWithGoogle();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Google Play Services not available or outdated');
    });

    it('should handle IN_PROGRESS status', async () => {
      const error = new Error('Sign-in already in progress');
      (error as any).code = mockStatusCodes.IN_PROGRESS;

      mockGoogleSignin.signIn.mockRejectedValueOnce(error);

      const result = await signInWithGoogle();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sign-in already in progress');
    });

    it('should handle unknown sign-in errors', async () => {
      mockGoogleSignin.signIn.mockResolvedValueOnce({
        type: 'unknown_error',
      });

      const result = await signInWithGoogle();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Sign-in failed with status: unknown_error');
    });
  });

  describe('signOutGoogle', () => {
    it('should sign out from Google successfully', async () => {
      await signOutGoogle();

      expect(mockGoogleSignin.signOut).toHaveBeenCalled();
    });

    it('should handle sign-out errors', async () => {
      mockGoogleSignin.signOut.mockRejectedValueOnce(new Error('Sign-out failed'));

      await expect(signOutGoogle()).rejects.toThrow('Sign-out failed');
    });
  });

  describe('getCurrentGoogleUser', () => {
    it('should get current user successfully', async () => {
      const result = await getCurrentGoogleUser();

      expect(result).not.toBeNull();
      expect(result?.success).toBe(true);
      expect(result?.user).toEqual({
        email: 'test@example.com',
        name: 'Test User',
        photo: 'https://example.com/photo.jpg',
      });
    });

    it('should return null when no user is signed in', async () => {
      mockGoogleSignin.getCurrentUser.mockResolvedValueOnce(null);

      const result = await getCurrentGoogleUser();

      expect(result).toBeNull();
    });

    it('should handle errors gracefully', async () => {
      mockGoogleSignin.getCurrentUser.mockRejectedValueOnce(new Error('Get user failed'));

      const result = await getCurrentGoogleUser();

      expect(result).toBeNull();
    });
  });

  describe('clearGoogleSignInState', () => {
    it('should clear Google Sign-In state successfully', async () => {
      await clearGoogleSignInState();

      expect(mockGoogleSignin.revokeAccess).toHaveBeenCalled();
      expect(mockGoogleSignin.signOut).toHaveBeenCalled();
    });

    it('should handle errors when clearing state', async () => {
      mockGoogleSignin.revokeAccess.mockRejectedValueOnce(new Error('Clear state failed'));

      await expect(clearGoogleSignInState()).rejects.toThrow('Clear state failed');
    });
  });
});