/**
 * Authentication Utility Functions
 *
 * Helper functions for authentication operations,
 * token validation, and error handling.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Storage keys (must match authService)
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'auth_access_token',
  REFRESH_TOKEN: 'auth_refresh_token',
  USER_DATA: 'auth_user_data',
  TOKEN_EXPIRES: 'auth_token_expires',
};

/**
 * Check if a token is expired
 */
export const isTokenExpired = (expiresAt: string): boolean => {
  const expiryDate = new Date(expiresAt);
  const now = new Date();
  return expiryDate < now;
};

/**
 * Get time until token expiry in milliseconds
 */
export const getTimeUntilExpiry = (expiresAt: string): number => {
  const expiryDate = new Date(expiresAt);
  const now = new Date();
  return expiryDate.getTime() - now.getTime();
};

/**
 * Format expiry time for display
 */
export const formatExpiryTime = (expiresAt: string): string => {
  const timeUntilExpiry = getTimeUntilExpiry(expiresAt);

  if (timeUntilExpiry <= 0) {
    return 'Expired';
  }

  const minutes = Math.floor(timeUntilExpiry / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days} day${days > 1 ? 's' : ''}`;
  } else if (hours > 0) {
    return `${hours} hour${hours > 1 ? 's' : ''}`;
  } else if (minutes > 0) {
    return `${minutes} minute${minutes > 1 ? 's' : ''}`;
  } else {
    return 'Less than a minute';
  }
};

/**
 * Validate email format
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate password strength
 */
export const validatePasswordStrength = (password: string): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];

  if (password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password should contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password should contain at least one lowercase letter');
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password should contain at least one number');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Clear all authentication data (emergency logout)
 */
export const emergencyLogout = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.ACCESS_TOKEN,
      STORAGE_KEYS.REFRESH_TOKEN,
      STORAGE_KEYS.USER_DATA,
      STORAGE_KEYS.TOKEN_EXPIRES,
    ]);

    // Emit logout event
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth-logout'));
    }
  } catch (error) {
    console.error('Emergency logout error:', error);
  }
};

/**
 * Get authentication status summary
 */
export const getAuthStatus = async (): Promise<{
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  hasUserData: boolean;
  isTokenExpired: boolean;
  timeUntilExpiry: string | null;
}> => {
  try {
    const [accessToken, refreshToken, userData, expiresAt] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
      AsyncStorage.getItem(STORAGE_KEYS.USER_DATA),
      AsyncStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES),
    ]);

    const tokenExpired = expiresAt ? isTokenExpired(expiresAt) : true;
    const timeUntilExpiry = expiresAt ? formatExpiryTime(expiresAt) : null;

    return {
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
      hasUserData: !!userData,
      isTokenExpired: tokenExpired,
      timeUntilExpiry,
    };
  } catch (error) {
    console.error('Error getting auth status:', error);
    return {
      hasAccessToken: false,
      hasRefreshToken: false,
      hasUserData: false,
      isTokenExpired: true,
      timeUntilExpiry: null,
    };
  }
};

/**
 * Sanitize user data for display (remove sensitive info)
 */
export const sanitizeUserData = (userData: any): any => {
  if (!userData || typeof userData !== 'object') {
    return userData;
  }

  const { password, ...sanitizedData } = userData;
  return sanitizedData;
};

/**
 * Get user display name (fallback to email if name not available)
 */
export const getUserDisplayName = (user: { name?: string; email?: string }): string => {
  return user?.name || user?.email || 'User';
};

/**
 * Get user initials for avatar
 */
export const getUserInitials = (user: { name?: string; email?: string }): string => {
  const name = user?.name || user?.email || 'U';

  if (name.includes(' ')) {
    const parts = name.split(' ');
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  } else {
    return name.substring(0, 2).toUpperCase();
  }
};