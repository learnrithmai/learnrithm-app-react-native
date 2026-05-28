/**
 * Apple Sign-In Secure Storage Utility
 *
 * Handles secure storage of Apple user data (email, name) on first sign-in.
 * Apple only sends email and name on the FIRST sign-in, never again.
 * We must store these securely for returning users.
 */

import * as SecureStore from 'expo-secure-store';

// Storage keys
const APPLE_STORAGE_KEYS = {
  EMAIL_PREFIX: 'apple_email_',
  NAME_PREFIX: 'apple_name_',
};

/**
 * Store Apple user data for first sign-in
 * @param appleId - The unique Apple user identifier (user field from Apple auth)
 * @param email - User's email (only provided on first sign-in)
 * @param fullName - User's full name (only provided on first sign-in)
 */
export async function storeAppleUserData(
  appleId: string,
  email: string | null,
  fullName: string | null
): Promise<void> {
  try {
    if (email) {
      await SecureStore.setItemAsync(
        APPLE_STORAGE_KEYS.EMAIL_PREFIX + appleId,
        email
      );
    }

    if (fullName) {
      await SecureStore.setItemAsync(
        APPLE_STORAGE_KEYS.NAME_PREFIX + appleId,
        fullName
      );
    }

    console.log('[Apple Storage] Stored user data for:', appleId);
  } catch (error) {
    console.error('[Apple Storage] Failed to store user data:', error);
    throw new Error('Failed to store Apple user data securely');
  }
}

/**
 * Retrieve stored Apple user data
 * @param appleId - The unique Apple user identifier
 * @returns Object with email and name, or null if not found
 */
export async function getAppleUserData(
  appleId: string
): Promise<{ email: string | null; name: string | null } | null> {
  try {
    const email = await SecureStore.getItemAsync(
      APPLE_STORAGE_KEYS.EMAIL_PREFIX + appleId
    );
    const name = await SecureStore.getItemAsync(
      APPLE_STORAGE_KEYS.NAME_PREFIX + appleId
    );

    if (email || name) {
      console.log('[Apple Storage] Retrieved user data for:', appleId);
      return { email, name };
    }

    console.log('[Apple Storage] No stored data found for:', appleId);
    return null;
  } catch (error) {
    console.error('[Apple Storage] Failed to retrieve user data:', error);
    return null;
  }
}

/**
 * Check if we have stored data for an Apple user
 * @param appleId - The unique Apple user identifier
 * @returns true if we have stored data
 */
export async function hasAppleUserData(appleId: string): Promise<boolean> {
  try {
    const hasEmail = await SecureStore.getItemAsync(
      APPLE_STORAGE_KEYS.EMAIL_PREFIX + appleId
    );
    const hasName = await SecureStore.getItemAsync(
      APPLE_STORAGE_KEYS.NAME_PREFIX + appleId
    );

    return !!(hasEmail || hasName);
  } catch (error) {
    console.error('[Apple Storage] Failed to check user data:', error);
    return false;
  }
}

/**
 * Clear stored Apple user data (useful for debugging or account deletion)
 * @param appleId - The unique Apple user identifier
 */
export async function clearAppleUserData(appleId: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(APPLE_STORAGE_KEYS.EMAIL_PREFIX + appleId);
    await SecureStore.deleteItemAsync(APPLE_STORAGE_KEYS.NAME_PREFIX + appleId);
    console.log('[Apple Storage] Cleared user data for:', appleId);
  } catch (error) {
    console.error('[Apple Storage] Failed to clear user data:', error);
  }
}

/**
 * Get all stored Apple user IDs (useful for debugging/migration)
 * @returns Array of Apple user IDs that have stored data
 */
export async function getAllStoredAppleUserIds(): Promise<string[]> {
  // Note: SecureStore doesn't provide a way to list all keys
  // This is a limitation of the secure storage approach
  console.warn('[Apple Storage] Cannot list all stored user IDs due to SecureStore limitations');
  return [];
}