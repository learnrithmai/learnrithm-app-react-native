// src/services/googleSignInService.ts
import { Platform } from 'react-native';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';

export interface GoogleSignInResult {
  success: boolean;
  idToken?: string;
  user?: {
    email: string;
    name: string;
    photo?: string;
  };
  error?: string;
}

export interface GoogleSignInConfig {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
  offlineAccess?: boolean;
  hostedDomain?: string;
  forceCodeForRefreshToken?: boolean;
}

/**
 * Configure Google Sign-In with platform-specific settings
 * Must be called before attempting to sign in
 */
export async function configureGoogleSignIn(): Promise<void> {
  try {
    const config: GoogleSignInConfig = {
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      offlineAccess: true, // Used for refresh token
      forceCodeForRefreshToken: true, // Required for refresh token
    };

    // Remove undefined values
    Object.keys(config).forEach(key => {
      if (config[key as keyof GoogleSignInConfig] === undefined) {
        delete config[key as keyof GoogleSignInConfig];
      }
    });

    GoogleSignin.configure(config);

    console.log('✅ Google Sign-In configured successfully for', Platform.OS);
  } catch (error) {
    console.error('❌ Google Sign-In configuration error:', error);
    throw error;
  }
}

/**
 * Check if Google Play Services are available (Android only)
 */
export async function checkPlayServicesAvailable(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      const hasPlayServices = await GoogleSignin.hasPlayServices();
      return hasPlayServices;
    } catch (error) {
      console.error('❌ Google Play Services check error:', error);
      return false;
    }
  }
  return true; // iOS doesn't use Play Services
}

/**
 * Sign in with Google
 * Returns ID token that can be sent to backend for verification
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  try {
    // Check Play Services on Android
    const hasPlayServices = await checkPlayServicesAvailable();
    if (!hasPlayServices) {
      return {
        success: false,
        error: 'Google Play Services not available or outdated',
      };
    }

    // Attempt sign in
    const signInResult = await GoogleSignin.signIn();

    // Handle different result types
    if (signInResult.type === 'success') {
      const { data } = signInResult;

      // Check if we have the ID token
      if (!data?.idToken) {
        return {
          success: false,
          error: 'No ID token received from Google',
        };
      }

      return {
        success: true,
        idToken: data.idToken,
        user: {
          email: data.user.email,
          name: data.user.name,
          photo: data.user.photo,
        },
      };
    }

    // Handle cancellation
    if (signInResult.type === 'cancelled') {
      return {
        success: false,
        error: 'Sign-in was cancelled by user',
      };
    }

    // Handle other statuses
    return {
      success: false,
      error: `Sign-in failed with status: ${signInResult.type}`,
    };

  } catch (error: any) {
    console.error('❌ Google Sign-In error:', error);

    // Handle specific error codes
    if (error.code === statusCodes.IN_PROGRESS) {
      return {
        success: false,
        error: 'Sign-in already in progress',
      };
    }

    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return {
        success: false,
        error: 'Google Play Services not available',
      };
    }

    return {
      success: false,
      error: error.message || 'Unknown sign-in error',
    };
  }
}

/**
 * Sign out from Google
 * Should be called when user logs out from the app
 */
export async function signOutGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
    console.log('✅ Signed out from Google successfully');
  } catch (error) {
    console.error('❌ Google Sign-Out error:', error);
    throw error;
  }
}

/**
 * Get current user info (if signed in)
 */
export async function getCurrentGoogleUser(): Promise<GoogleSignInResult | null> {
  try {
    const user = await GoogleSignin.getCurrentUser();

    if (user) {
      return {
        success: true,
        user: {
          email: user.user.email,
          name: user.user.name,
          photo: user.user.photo,
        },
      };
    }

    return null;
  } catch (error) {
    console.error('❌ Get current user error:', error);
    return null;
  }
}

/**
 * Clear Google Sign-In state (useful for error recovery)
 */
export async function clearGoogleSignInState(): Promise<void> {
  try {
    await GoogleSignin.revokeAccess();
    await signOutGoogle();
    console.log('✅ Google Sign-In state cleared');
  } catch (error) {
    console.error('❌ Clear Google Sign-In state error:', error);
    throw error;
  }
}