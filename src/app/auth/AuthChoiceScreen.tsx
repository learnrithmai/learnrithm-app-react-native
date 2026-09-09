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
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as AppleAuthentication from 'expo-apple-authentication';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useOnboarding } from '@/context/OnboardingContext';
import { useAuth } from '@/context/AuthContext';
import oauthService from '@/lib/api/oauthService';
import Logo from '@/components/Logo';
import { storeAppleUserData, getAppleUserData } from '@/lib/utils/appleSecureStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  const { oauthLogin } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // OAuth entry gate (F-10): a brand-new user signing up via Apple/Google from
  // this screen must NOT skip the paywall. Returning users (onboarding already
  // complete) go straight to the dashboard. We key off the same flag the
  // onboarding flow writes (Screen10/Screen12) via ONBOARDING_STORAGE_KEYS.
  const ONBOARDING_COMPLETE_KEY = '@learnrithm/onboarding_complete';
  const completeOAuthEntry = async () => {
    try {
      const onboarded = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
      if (onboarded === 'true') {
        router.replace('/dashboard');
      } else {
        // Route new users through the paywall (Screen12 sets the flag on mount,
        // then navigates to dashboard / course creation itself).
        router.replace('/onboarding/Screen12_Paywall');
      }
    } catch (error) {
      console.error('[AuthChoice] onboarding_complete check failed:', error);
      // Defensive fallback: don't block the user out of the app.
      router.replace('/dashboard');
    }
  };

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

      // Check if Apple Sign-In is available on this device
      const isAvailable = await AppleAuthentication.isAvailableAsync();

      if (!isAvailable) {
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In is not available on this device. Requires iOS 13+.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Perform Apple sign-in with proper scopes
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      // Extract relevant data from credential
      const { user, email, fullName, identityToken } = credential;

      if (!identityToken) {
        throw new Error('Failed to get identity token from Apple');
      }

      // Normalize the name
      const normalizedName = normalizeAppleName(fullName);

      // Store Apple user data on first sign-in (email and name are only provided once)
      await storeAppleUserData(user, email, normalizedName);

      // For returning users, retrieve stored email/name if not provided this time
      let finalEmail = email;
      let finalName = normalizedName;

      if (!email || !normalizedName) {
        const storedData = await getAppleUserData(user);
        if (storedData) {
          finalEmail = finalEmail || storedData.email;
          finalName = finalName || storedData.name;
        }
      }

      // Call backend to verify identity token and exchange for JWT
      const response = await oauthService.handleAppleCallback(
        identityToken,
        user,
        finalName || undefined,
        finalEmail || undefined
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

      // Check if we got a valid name from backend response
      const userName = response.userData?.user?.name;

      // Complete OAuth login flow first
      try {
        await oauthLogin();
      } catch (authUpdateError) {
        console.error('Failed to complete OAuth login:', authUpdateError);
        Alert.alert(
          'Login Issue',
          'Authentication was successful but there was an issue completing the login. Please try again.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Now check if we need to collect name (after user is authenticated)
      if (!userName || userName === 'Student' || userName.length < 2) {
        await router.push({
          pathname: '/auth/OAuthNameCollection',
          params: {
            source: 'apple',
          },
        });
        setIsLoading(false);
        return;
      }

      // Name is valid — gate the dashboard behind the paywall for new users.
      completeOAuthEntry();
    } catch (error: any) {
      console.error('Apple sign-up error:', error);
      setIsLoading(false);

      // Handle specific error codes
      if (error.code === 'ERR_CANCELED') {
        // Don't show alert for cancelled - user intentionally cancelled
      } else if (error.code === 'ERR_REQUEST_NOT_HANDLED') {
        Alert.alert(
          'Apple Sign-In Not Handled',
          'Apple Sign-In was not handled properly by the system.',
          [{ text: 'OK' }]
        );
      } else if (error.code === 'ERR_REQUEST_FAILED') {
        Alert.alert(
          'Apple Sign-Up Failed',
          'Failed to complete Apple Sign-In. Please try again.',
          [{ text: 'OK' }]
        );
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
          forceCodeForRefreshToken: true, // Required to get server auth code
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

      console.log('Google Sign-In result:', {
        type: userInfo.type,
        hasServerAuthCode: !!userInfo.data?.serverAuthCode,
        hasIdToken: !!userInfo.data?.idToken,
        user: userInfo.data?.user,
      });

      // Get the ID token from the sign-in result (nested in data property)
      const idToken = userInfo.data?.idToken;

      if (!idToken) {
        console.error('Google Sign-In failed - no ID token available', {
          userInfo,
          availableKeys: Object.keys(userInfo),
          dataKeys: userInfo.data ? Object.keys(userInfo.data) : 'no data',
        });
        throw new Error('Failed to get ID token from Google');
      }

      // Call backend using the native endpoint
      const apiClient = (await import('@/lib/api/client')).default;
      const res = await apiClient.post('/auth/google-native', { idToken });
      const response = res.data;
      
      // Store auth tokens if successful
      if (response.userData && response.userData.user && response.userData.tokens) {
        const authServiceModule = (await import('@/lib/api/authService')).default;
        await authServiceModule.storeAuthData(response.userData.tokens, response.userData.user);
      }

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

      // Check if we got a valid name from backend response
      const userName = response.userData?.user?.name;

      // Complete OAuth login flow first
      try {
        await oauthLogin();
      } catch (authUpdateError) {
        console.error('Failed to complete OAuth login:', authUpdateError);
        Alert.alert(
          'Login Issue',
          'Authentication was successful but there was an issue completing the login. Please try again.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Now check if we need to collect name (after user is authenticated)
      if (!userName || userName === 'Student' || userName.length < 2) {
        await router.push({
          pathname: '/auth/OAuthNameCollection',
          params: {
            source: 'google',
          },
        });
        setIsLoading(false);
        return;
      }

      // Name is valid — gate the dashboard behind the paywall for new users.
      completeOAuthEntry();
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.screenContent,
        { paddingBottom: insets.bottom + Spacing.xl },
      ]}
      showsVerticalScrollIndicator={false}
    >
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

        {/* Google — iOS only (Android uses email auth) */}
        {Platform.OS === 'ios' && (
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
        )}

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    // Transparent so the shared AppBackground (site grid + glow) shows through.
    backgroundColor: 'transparent',
  },

  screenContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.select({
      ios: Spacing.xxxl,
      android: Spacing.xl,
    }),
    flexGrow: 1,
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'Syne_400Regular',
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
    fontFamily: 'Syne_400Regular',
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
    shadowColor: 'rgba(2, 105, 224, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },

  buttonGoogleText: {
    fontFamily: 'Syne_400Regular',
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
    fontFamily: 'Syne_400Regular',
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
    fontFamily: 'Syne_400Regular',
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
