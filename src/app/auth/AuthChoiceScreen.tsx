/**
 * Auth Choice Screen
 *
 * Presents three authentication options: Apple, Google, and Email.
 *
 * Editorial Learning Aesthetic:
 * - Clear visual hierarchy
 * - Social auth buttons with distinctive styling
 * - Unexpected asymmetrical layout
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Animated,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useOnboarding } from '@/context/OnboardingContext';
import oauthService from '@/lib/api/oauthService';
import Logo from '@/components/Logo';

type AppleFullName = {
  givenName?: string;
  familyName?: string;
  middleName?: string;
  namePrefix?: string;
  nameSuffix?: string;
  nickname?: string;
};

const normalizeAppleName = (fullName?: AppleFullName | string | null): string | null => {
  if (!fullName) return null;

  if (typeof fullName === 'string') {
    const trimmed = fullName.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  const parts = [
    fullName.namePrefix,
    fullName.givenName,
    fullName.middleName,
    fullName.familyName,
    fullName.nameSuffix,
  ].filter((part) => typeof part === 'string' && part.trim().length > 0) as string[];

  if (parts.length > 0) {
    return parts.join(' ');
  }

  if (typeof fullName.nickname === 'string' && fullName.nickname.trim()) {
    return fullName.nickname.trim();
  }

  return null;
};

export default function AuthChoiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const { setAuthMethod, update } = useOnboarding();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Use router.replace instead of router.back to avoid navigation errors
    router.replace('/');
  };

  const handleApple = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);

      // Check if running in Expo Go (native modules won't be available)
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In requires a development build.\n\nTo use social sign-in, create a development build:\n\n• iOS: npx expo run:ios\n• Android: npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Try to dynamically import Apple auth
      let appleAuth: any;

      try {
        const appleModule = await import('@invertase/react-native-apple-authentication');
        appleAuth = appleModule.appleAuth;
      } catch (importError) {
        console.error('Failed to import Apple auth:', importError);
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In requires a development build. Please create a development build with: npx expo run:ios or npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Check if Apple authentication is available
      if (!appleAuth || !appleAuth.isSupported) {
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In is not available on this device',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Perform Apple sign-in
      const appleAuthRequestResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      });

      // Get the authorization code
      const { authorizationCode, user, email, fullName } = appleAuthRequestResponse;

      if (!authorizationCode) {
        throw new Error('Failed to get authorization code from Apple');
      }

      // Call backend to exchange code for tokens
      const normalizedName = normalizeAppleName(fullName);

      const response = await oauthService.handleAppleCallback(
        authorizationCode,
        user,
        normalizedName || undefined,
        'ios'
      );

      if (response.requiresAccountLinking) {
        Alert.alert(
          'Account Already Exists',
          `An account with email ${response.existingEmail} already exists. Please sign in with your email and password, then link your Apple account in settings.`,
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Handle private email case
      if (response.needsEmail) {
        // Store OAuth data in onboarding context for later use
        update('oauthProvider', 'apple');
        update('oauthAppleId', response.appleId);
        update('oauthName', response.name);
        update('oauthAccessToken', response.accessToken);
        update('oauthRefreshToken', response.refreshToken);
        update('name', response.name || '');
        update('email', '');

        // Navigate to email input screen for private email
        setAuthMethod('apple');
        update('currentStep', 1);
        router.push('/auth/signup/SignupStepNameEmail');
        setIsLoading(false);
        return;
      }

      // If login was successful, the auth context will handle navigation
      setIsLoading(false);
    } catch (error: any) {
      console.error('Apple sign-up error:', error);
      setIsLoading(false);

      // Handle specific error codes
      const knownErrors = ['CANCELLED', 'FAILED', 'NOT_HANDLED', 'UNKNOWN', '1000'];

      if (error.code && knownErrors.some(err => error.code.includes(err))) {
        if (error.code.includes('CANCELLED')) {
          console.log('Apple sign-in cancelled');
        } else if (error.code === '1000') {
          // AuthorizationError - Bundle ID mismatch or missing configuration
          Alert.alert(
            'Apple Sign-In Configuration Error',
            'Apple Sign-In requires proper configuration:\n\n1. Bundle ID must match Apple Developer Portal\n2. Apple Sign-In must be enabled in Xcode capabilities\n3. Apple Team ID and Key ID must be configured\n\nPlease contact your developer to configure Apple Sign-In.',
            [{ text: 'OK' }]
          );
        } else if (error.code.includes('FAILED')) {
          Alert.alert(
            'Apple Sign-Up Failed',
            error.message || 'An error occurred during Apple sign-up',
            [{ text: 'OK' }]
          );
        } else if (error.code.includes('NOT_HANDLED')) {
          Alert.alert(
            'Apple Sign-In Not Handled',
            'Apple Sign-In was not handled properly',
            [{ text: 'OK' }]
          );
        }
      } else {
        Alert.alert(
          'Apple Sign-Up Failed',
          error.message || 'An error occurred during Apple sign-up',
          [{ text: 'OK' }]
        );
      }
    }
  };

  const handleGoogle = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setIsLoading(true);

      // Check if running in Expo Go (native modules won't be available)
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build.\n\nTo use social sign-in, create a development build:\n\n• iOS: npx expo run:ios\n• Android: npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Try to dynamically import Google Sign-In
      let GoogleSignin: any;
      let statusCodes: any;

      try {
        const googleModule = await import('@react-native-google-signin/google-signin');
        GoogleSignin = googleModule.GoogleSignin;
        statusCodes = googleModule.statusCodes;
      } catch (importError) {
        console.error('Failed to import Google Sign-In:', importError);
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build. Please create a development build with: npx expo run:ios or npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Check if Google Sign-In is available
      if (!GoogleSignin) {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build. Please create a development build with: npx expo run:ios or npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Try to configure Google Sign-In
      try {
        const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '290479659526-rf98v7p2fj24bglvso6br340gbvi7her.apps.googleusercontent.com';
        const googleIOSClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || googleWebClientId;

        GoogleSignin.configure({
          webClientId: googleWebClientId,
          iosClientId: googleIOSClientId,
          offlineAccess: true,
        });
      } catch (configError) {
        console.error('Failed to configure Google Sign-In:', configError);
        Alert.alert(
          'Google Sign-In Configuration Error',
          'Google Sign-In requires proper configuration. Please contact your developer to set up Google Sign-In for this app.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Check if device supports Google Play Services
      try {
        await GoogleSignin.hasPlayServices();
      } catch (playServicesError) {
        Alert.alert(
          'Google Play Services Not Available',
          'Please install Google Play Services to use Google Sign-In',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Sign in with Google
      const userInfo = await GoogleSignin.signIn();

      // Get the authorization code
      const { serverAuthCode } = await GoogleSignin.getTokens();

      if (!serverAuthCode) {
        throw new Error('Failed to get authorization code from Google');
      }

      // Call backend to exchange code for tokens
      const response = await oauthService.handleGoogleCallback(serverAuthCode);

      if (response.requiresAccountLinking) {
        Alert.alert(
          'Account Already Exists',
          `An account with email ${response.existingEmail} already exists. Please sign in with your email and password, then link your Google account in settings.`,
          [{ text: 'OK' }]
        );
        // Sign out from Google
        try {
          await GoogleSignin.signOut();
        } catch (e) {
          // Ignore sign-out errors
        }
        setIsLoading(false);
        return;
      }

      // If login was successful, the auth context will handle navigation
      setIsLoading(false);
    } catch (error: any) {
      console.error('Google sign-up error:', error);
      setIsLoading(false);

      // Handle specific error codes if statusCodes is available
      const knownErrors = [
        'SIGN_IN_CANCELLED',
        'IN_PROGRESS',
        'PLAY_SERVICES_NOT_AVAILABLE',
      ];

      if (error.code && knownErrors.includes(error.code)) {
        if (error.code === 'SIGN_IN_CANCELLED') {
          console.log('Google sign-in cancelled');
        } else if (error.code === 'PLAY_SERVICES_NOT_AVAILABLE') {
          Alert.alert(
            'Google Play Services Not Available',
            'Please install Google Play Services to use Google Sign-In',
            [{ text: 'OK' }]
          );
        }
      } else {
        Alert.alert(
          'Google Sign-Up Failed',
          error.message || 'An error occurred during Google sign-up',
          [{ text: 'OK' }]
        );
      }

      // Sign out from Google on error
      try {
        const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
        if (GoogleSignin) {
          await GoogleSignin.signOut();
        }
      } catch (signOutError) {
        console.error('Error signing out from Google:', signOutError);
      }
    }
  };

  const handleEmail = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAuthMethod('email');
    // Reset current step for email signup (starts from step 1)
    update('currentStep', 1);
    router.push('/auth/signup/SignupStepNameEmail');
  };

  const handleSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/SignInScreen');
  };

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + Spacing.xl }]}>
      {/* Back Button - Minimal */}
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
        activeOpacity={0.6}
        accessibilityLabel="Go back"
        accessibilityRole="button"
      >
        <Ionicons
          name="chevron-back"
          size={28}
          color={Colors.text.primary}
        />
      </TouchableOpacity>

      {/* Logo */}
      <Logo size={48} variant="centered" showWordmark={false} />

      {/* Header - Unexpected generous spacing */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <Text style={styles.title}>{copy.authChoice.title}</Text>
        <Text style={styles.subtitle}>{copy.authChoice.subtitle}</Text>
      </Animated.View>

      {/* Space for unexpected layout */}
      <View style={styles.dividerSpace} />

      {/* Social Auth Buttons - Distinctive styling */}
      <Animated.View style={{ opacity: fadeAnim }}>
        {/* Apple - Only show on iOS */}
        {Platform.OS === 'ios' && (
          <TouchableOpacity
            style={[styles.buttonApple, isLoading && styles.buttonDisabled]}
            onPress={handleApple}
            activeOpacity={0.8}
            accessibilityLabel={copy.social.apple}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={Colors.background.secondary} />
            ) : (
              <>
                <Ionicons
                  name="logo-apple"
                  size={20}
                  color={Colors.background.secondary}
                  style={styles.iconLeft}
                />
                <Text style={styles.buttonAppleText}>{copy.social.apple}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Google */}
        <TouchableOpacity
          style={[styles.buttonGoogle, isLoading && styles.buttonDisabled]}
          onPress={handleGoogle}
          activeOpacity={0.8}
          accessibilityLabel={copy.social.google}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={Colors.text.primary} />
          ) : (
            <>
              <Ionicons
                name="logo-google"
                size={20}
                color={Colors.text.primary}
                style={styles.iconLeft}
              />
              <Text style={styles.buttonGoogleText}>{copy.social.google}</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.buttonEmail, isLoading && styles.buttonDisabled]}
          onPress={handleEmail}
          activeOpacity={0.8}
          accessibilityLabel={copy.social.email}
          disabled={isLoading}
        >
          <Text style={styles.buttonEmailText}>{copy.social.email}</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Spacer for unexpected layout */}
      <View style={styles.spacer} />

      {/* Sign In Link - Warm and inviting */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <TouchableOpacity
          style={styles.signInContainer}
          onPress={handleSignIn}
          activeOpacity={0.6}
        >
          <Text style={styles.signInText}>
            {copy.authChoice.alreadyHaveAccount}
            <Text style={styles.signInLink}>
              {copy.authChoice.signIn}
            </Text>
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.select({
      ios: Spacing.xxxl,
      android: Spacing.xl,
    }),
  },

  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
    marginLeft: -4,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginBottom: Spacing.xl,
  },

  dividerSpace: {
    height: 32,
  },

  buttonApple: {
    backgroundColor: Colors.social.apple,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    marginBottom: Spacing.md,
    shadowColor: 'rgba(0, 0, 0, 0.12)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },

  buttonAppleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '600',
  },

  buttonGoogle: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: Colors.social.googleBorder,
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },

  buttonGoogleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },

  buttonEmail: {
    backgroundColor: 'transparent',
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 2,
    borderColor: Colors.primary,
    marginBottom: Spacing.md,
  },

  buttonEmailText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },

  iconLeft: {
    marginRight: 8,
  },

  spacer: {
    flex: 1,
  },

  signInContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },

  signInText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },

  signInLink: {
    color: Colors.primary,
    fontWeight: '600',
  },

  buttonDisabled: {
    opacity: 0.5,
  },
});
