/**
 * Apple Sign-In Button Component
 *
 * Native iOS Apple Sign-In button component that handles:
 * - Native iOS Apple Sign-In flow
 * - Authorization code exchange with backend
 * - User session management
 * - Error handling and user feedback
 */

import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as AppleAuthentication from 'expo-apple-authentication';
import appleSignInService from '@/lib/api/appleSignInService';

// Types
interface AppleSignInButtonProps {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
  style?: any;
  disabled?: boolean;
  loadingText?: string;
  buttonText?: string;
}

interface AppleUser {
  email?: string;
  name?: {
    givenName?: string;
    familyName?: string;
  };
  idToken?: string;
  nonce?: string;
}

/**
 * Apple Sign-In Button Component
 */
export const AppleSignInButton: React.FC<AppleSignInButtonProps> = ({
  onSuccess,
  onError,
  style,
  disabled = false,
  loadingText = 'Signing in...',
  buttonText = 'Continue with Apple',
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);

  React.useEffect(() => {
    checkAvailability();
  }, []);

  const checkAvailability = async () => {
    try {
      const available = await appleSignInService.isAvailable();
      setIsAvailable(available);
      console.log('🍎 [Apple Sign-In] Available:', available);
    } catch (error) {
      console.error('🍎 [Apple Sign-In] Availability check failed:', error);
      setIsAvailable(false);
    }
  };

  const handleAppleSignIn = async () => {
    if (isLoading || disabled) return;

    setIsLoading(true);

    try {
      console.log('🍎 [Apple Sign-In] Starting native Apple Sign-In flow...');

      // Check if Apple Sign-In is available
      const isAvailable = await AppleAuthentication.isAvailableAsync();

      if (!isAvailable) {
        throw new Error('Apple Sign-In is not available on this device');
      }

      // Perform native Apple Sign-In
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

      const normalizedName = nameParts.length > 0 ? nameParts.join(' ') : null;

      console.log('🍎 [Apple Sign-In] Extracted name:', normalizedName || 'No name found');

      const userInfo: AppleUser = {
        email: credential.email,
        name: {
          givenName: fullNameObj?.givenName,
          familyName: fullNameObj?.familyName,
        },
        idToken: credential.identityToken,
      };

      console.log('🍎 [Apple Sign-In] User info extracted:', {
        email: userInfo.email,
        hasName: !!userInfo.name,
        hasIdToken: !!userInfo.idToken,
      });

      // Call the updated oauth service
      const response = await appleSignInService.signInWithToken(
        credential.identityToken,
        credential.user,
        normalizedName,
        credential.email
      );

      console.log('🍎 [Apple Sign-In] Backend response:', {
        success: response.success,
        hasUserData: !!response.userData,
        hasUser: !!response.userData?.user,
        needsEmail: response.needsEmail,
      });

      // Handle successful sign-in
      if (response.success && response.userData?.user) {
        const userName = response.userData.user.name;
        const userEmail = response.userData.user.email;

        console.log('🍎 [Apple Sign-In] Sign-in successful for:', userEmail);
        console.log('🍎 [Apple Sign-In] User name:', userName);

        // Check if name is missing or invalid
        if (!userName || userName === 'Student' || userName.length < 2) {
          console.log('🍎 [Apple Sign-In] No valid name, navigating to name collection');
          await router.push({
            pathname: '/auth/OAuthNameCollection',
            params: {
              source: 'apple',
              name: userName || null,
              email: userEmail || null,
            },
          });
          onSuccess?.();
        } else {
          onSuccess?.();
        }
      } else if (response.needsEmail) {
        // User needs to provide email (Apple privacy feature)
        Alert.alert(
          'Email Required',
          'Please provide your email address to continue with Apple Sign-In.',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsLoading(false) },
            {
              text: 'OK',
              onPress: () => {
                // You can add email collection UI here
                setIsLoading(false);
              }
            }
          ]
        );
      }
    } catch (error: any) {
      console.error('🍎 [Apple Sign-In] Error:', error);

      // Handle specific Apple Sign-In errors
      let errorMessage = 'Apple Sign-In failed. Please try again.';

      if (error.code === 'ERR_CANCELED') {
        errorMessage = 'Apple Sign-In was canceled.';
      } else if (error.code === 'ERR_REQUEST_NOT_HANDLED') {
        errorMessage = 'Apple Sign-In was not handled properly.';
      } else if (error.code === 'ERR_REQUEST_FAILED') {
        errorMessage = 'Apple Sign-In failed. Please try again.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      // Show error alert
      Alert.alert(
        'Sign-In Error',
        errorMessage,
        [
          { text: 'OK', onPress: () => {} }
        ]
      );

      onError?.(error);
    } finally {
      setIsLoading(false);
    }
  };

  // Don't render if not available (iOS only) or disabled
  if (!isAvailable && Platform.OS === 'ios') {
    return null;
  }

  if (Platform.OS !== 'ios') {
    // On non-iOS platforms, show a message
    return (
      <View style={[styles.unavailableContainer, style]}>
        <Text style={styles.unavailableText}>
          Apple Sign-In is only available on iOS devices
        </Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={handleAppleSignIn}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      style={[
        styles.container,
        disabled && styles.disabled,
        style,
      ]}
    >
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#000000" />
          <Text style={styles.loadingText}>{loadingText}</Text>
        </View>
      ) : (
        <>
          <AppleAuthentication.AppleAuthenticationButton
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            cornerRadius={12}
            onPress={handleAppleSignIn}
            style={styles.appleButton}
          />
          <Text style={styles.fallbackButtonText}>{buttonText}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  loadingText: {
    color: '#FFFFFF',
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  appleButton: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  fallbackButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  unavailableContainer: {
    backgroundColor: '#000000',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  unavailableText: {
    color: '#FFFFFF',
    fontSize: 14,
    textAlign: 'center',
  },
});

export default AppleSignInButton;