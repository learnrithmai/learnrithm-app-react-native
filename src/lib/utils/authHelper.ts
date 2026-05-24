/**
 * Authentication Helper
 *
 * Provides utilities for checking authentication status and handling auth errors
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'auth_access_token',
  REFRESH_TOKEN: 'auth_refresh_token',
  USER_DATA: 'auth_user_data',
  TOKEN_EXPIRES: 'auth_token_expires',
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = async (): Promise<boolean> => {
  try {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    return !!token;
  } catch (error) {
    console.error('Error checking authentication status:', error);
    return false;
  }
};

/**
 * Get authentication status details
 */
export const getAuthStatus = async (): Promise<{
  isAuthenticated: boolean;
  hasToken: boolean;
  hasUserData: boolean;
  tokenExpires: string | null;
}> => {
  try {
    const [token, userData, expiresAt] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.USER_DATA),
      AsyncStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES),
    ]);

    return {
      isAuthenticated: !!token,
      hasToken: !!token,
      hasUserData: !!userData,
      tokenExpires: expiresAt,
    };
  } catch (error) {
    console.error('Error getting auth status:', error);
    return {
      isAuthenticated: false,
      hasToken: false,
      hasUserData: false,
      tokenExpires: null,
    };
  }
};

/**
 * Handle authentication errors with user-friendly messages
 */
export const handleAuthError = (error: any): string => {
  if (!error) {
    return 'An unknown error occurred';
  }

  // Check for specific error types
  if (error.response?.status === 401) {
    return 'Authentication required. Please log in again.';
  }

  if (error.response?.status === 403) {
    return 'You do not have permission to access this resource.';
  }

  if (error.response?.status === 404) {
    return 'The requested resource was not found.';
  }

  if (error.message?.includes('Network Error')) {
    return 'Network error. Please check your internet connection.';
  }

  if (error.message?.includes('timeout')) {
    return 'Request timeout. Please try again.';
  }

  // Default error message
  return error.message || 'An error occurred. Please try again.';
};

/**
 * Clear authentication data
 */
export const clearAuth = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.ACCESS_TOKEN,
      STORAGE_KEYS.REFRESH_TOKEN,
      STORAGE_KEYS.USER_DATA,
      STORAGE_KEYS.TOKEN_EXPIRES,
    ]);
  } catch (error) {
    console.error('Error clearing auth data:', error);
  }
};

/**
 * Show authentication alert
 */
export const showAuthAlert = (error: any, Alert: any) => {
  const message = handleAuthError(error);

  if (error.response?.status === 401) {
    Alert.alert(
      'Authentication Required',
      message,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Login',
          onPress: () => {
            // Navigate to login screen
            // This would typically use router.push('/login')
            console.log('Navigate to login');
          },
        },
      ]
    );
  } else {
    Alert.alert('Error', message);
  }
};