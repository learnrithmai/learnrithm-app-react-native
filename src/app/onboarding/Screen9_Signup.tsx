/**
 * Screen 9 - Signup (Progress Protection)
 *
 * Framed as saving personalized course progress.
 * Reuses existing Google/Apple/Email auth functions from SignInScreen.
 * Writes gamified onboarding data to user profile metadata.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as AppleAuthentication from 'expo-apple-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { SCREEN_PROGRESS, ONBOARDING_COPY, ONBOARDING_STORAGE_KEYS } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { authService, RegisterRequest } from '@/lib/api/authService';
import oauthService from '@/lib/api/oauthService';
import { storeAppleUserData, getAppleUserData } from '@/lib/utils/appleSecureStore';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

// XP count-up animation value
const TOTAL_XP = 700; // Sum of all XP from screens 1-8 (screens 9-12 don't award XP)

type AppleFullName = {
  givenName?: string;
  familyName?: string;
  middleName?: string;
  namePrefix?: string;
  nameSuffix?: string;
  nickname?: string;
};

const normalizeAppleName = (fullName?: AppleFullName | string | null): string | null => {
  if (!fullName) {
    console.log('[Apple Name] No fullName provided');
    return null;
  }

  // Handle string case
  if (typeof fullName === 'string') {
    const trimmed = fullName.trim();
    const result = trimmed.length > 0 ? trimmed : null;
    console.log('[Apple Name] String input:', result);
    return result;
  }

  // Handle object case
  console.log('[Apple Name] Object input:', JSON.stringify(fullName));

  const parts = [
    fullName.namePrefix,
    fullName.givenName,
    fullName.middleName,
    fullName.familyName,
    fullName.nameSuffix,
  ].filter((part) => typeof part === 'string' && part.trim().length > 0) as string[];

  if (parts.length > 0) {
    const result = parts.join(' ');
    console.log('[Apple Name] Constructed from parts:', result);
    return result;
  }

  // Fallback to nickname
  if (typeof fullName.nickname === 'string' && fullName.nickname.trim()) {
    const result = fullName.nickname.trim();
    console.log('[Apple Name] Using nickname:', result);
    return result;
  }

  console.log('[Apple Name] No valid name found');
  return null;
};

export default function Screen9_Signup() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData, xpState } = useGamifiedOnboarding();
  const { update: updateTraditionalOnboarding, setAuthMethod } = useOnboarding();
  const { register, oauthLogin, isLoading: authLoading } = useAuth();
  const [xpCount, setXpCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  // XP count-up animation
  useEffect(() => {
    let current = 0;
    const duration = 1200; // 1.2 seconds
    const interval = 16; // ~60fps
    const increment = TOTAL_XP / (duration / interval);

    const timer = setInterval(() => {
      current += increment;
      if (current >= TOTAL_XP) {
        current = TOTAL_XP;
        clearInterval(timer);
      }
      setXpCount(Math.floor(current));
    }, interval);

    return () => clearInterval(timer);
  }, []);

  const handleSkip = () => {
    Alert.alert(
      'Skip Signup?',
      ONBOARDING_COPY.screen9.skipWarning,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Skip Anyway',
          style: 'destructive',
          onPress: () => {
            // Log onboarding step completed event for skip
            logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
              [ANALYTICS_PARAMS.STEP_NUMBER]: 9,
              [ANALYTICS_PARAMS.STEP_NAME]: 'Signup_Skipped',
              [ANALYTICS_PARAMS.TOTAL_XP]: xpState.totalXP,
            }).catch(console.error);

            // Navigate to course ready without saving
            router.push('/onboarding/Screen10_CourseReady');
          },
        },
      ]
    );
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsLoading(true);
      setAuthMethod('google');

      // Check if running in Expo Go
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build.\n\nTo use social sign-in, create a development build:\n\n• iOS: npx expo run:ios\n• Android: npx expo run:android',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Dynamic import Google Sign-In
      let GoogleSignin: any;
      try {
        const googleModule = await import('@react-native-google-signin/google-signin');
        GoogleSignin = googleModule.GoogleSignin;
      } catch (importError) {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Configure Google Sign-In
      const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '290479659526-rf98v7p2fj24bglvso6br340gbvi7her.apps.googleusercontent.com';
      const googleIOSClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || googleWebClientId;

      GoogleSignin.configure({
        webClientId: googleWebClientId,
        iosClientId: googleIOSClientId,
        offlineAccess: true,
      });

      // Check Play Services
      await GoogleSignin.hasPlayServices();

      // Sign in
      const userInfo = await GoogleSignin.signIn();
      const { serverAuthCode } = await GoogleSignin.getTokens();

      if (!serverAuthCode) {
        throw new Error('Failed to get authorization code from Google');
      }

      // Call backend (backend will detect country from request IP automatically)
      const response = await oauthService.handleGoogleCallback(serverAuthCode);

      if (response.requiresAccountLinking) {
        Alert.alert(
          'Account Already Exists',
          `An account with email ${response.existingEmail} already exists. Please sign in with your email and password, then link your Google account in settings.`,
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Check if backend user has a valid name
      const userName = response.userData?.user?.name;
      const needsNameCollection = !userName || userName === 'Student' || userName.length < 2;

      // First authenticate the user (sets them in AuthContext)
      try {
        await oauthLogin();
        console.log('[Google Sign-In] User authenticated successfully');
      } catch (authError) {
        console.error('[Google Sign-In] Authentication error:', authError);
        Alert.alert(
          'Login Issue',
          'Authentication was successful but there was an issue completing the login. Please try again.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Then check if name collection is needed
      if (needsNameCollection) {
        console.log('[Google Sign-In] No valid name from backend, navigating to name collection');
        // Save gamified onboarding data before redirecting
        await saveOnboardingData();
        // Redirect to name collection
        await router.push({
          pathname: '/auth/OAuthNameCollection',
          params: {
            source: 'google',
          },
        });
        setIsLoading(false);
        return;
      }

      // Name is valid, save onboarding data and proceed
      await saveOnboardingData();
      router.push('/onboarding/Screen10_CourseReady');

    } catch (error: any) {
      console.error('Google sign-up error:', error);
      Alert.alert(
        'Google Sign-Up Failed',
        error.message || 'An error occurred during Google sign-up',
        [{ text: 'OK' }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setIsLoading(true);
      setAuthMethod('apple');

      // Check availability
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In requires a development build.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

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

      // Sign in with Apple
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      const { user, email, fullName, identityToken } = credential;

      console.log('[Apple Sign-In] Received credential:', {
        user,
        email: email ? 'Provided' : 'Hidden',
        fullName: fullName ? JSON.stringify(fullName) : 'Not provided',
      });

      if (!identityToken) {
        throw new Error('Failed to get identity token from Apple');
      }

      // Normalize name from Apple response
      let normalizedName = normalizeAppleName(fullName);

      // Log name extraction results
      console.log('[Apple Sign-In] Extracted name:', normalizedName || 'No name found');

      // Store the name immediately if we got it
      if (normalizedName) {
        await storeAppleUserData(user, email || null, normalizedName);
      }

      // Try to get stored name if we didn't get one from this sign-in
      if (!normalizedName) {
        console.log('[Apple Sign-In] No name from current sign-in, checking storage...');
        const storedData = await getAppleUserData(user);
        if (storedData && storedData.name) {
          normalizedName = storedData.name;
          console.log('[Apple Sign-In] Retrieved name from storage:', normalizedName);
        }
      }

      // Get email (may be null if user chose to hide it)
      let finalEmail = email;
      if (!finalEmail) {
        const storedData = await getAppleUserData(user);
        if (storedData && storedData.email) {
          finalEmail = storedData.email;
          console.log('[Apple Sign-In] Retrieved email from storage');
        }
      }

      // Call backend with whatever name we have (even if null/invalid)
      // Backend will detect country from request IP automatically
      const response = await oauthService.handleAppleCallback(
        identityToken,
        user,
        normalizedName || 'Student',
        finalEmail || undefined
      );

      if (response.requiresAccountLinking) {
        Alert.alert(
          'Account Already Exists',
          `An account with email ${response.existingEmail} already exists.`,
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Check if backend user has a valid name
      const backendUserName = response.userData?.user?.name;
      const needsNameCollection = !backendUserName || backendUserName === 'Student' || backendUserName.length < 2;

      // First authenticate the user (sets them in AuthContext)
      try {
        await oauthLogin();
        console.log('[Apple Sign-In] User authenticated successfully');
      } catch (authError) {
        console.error('[Apple Sign-In] Authentication error:', authError);
        Alert.alert(
          'Login Issue',
          'Authentication was successful but there was an issue completing the login. Please try again.',
          [{ text: 'OK' }]
        );
        setIsLoading(false);
        return;
      }

      // Then check if name collection is needed
      if (needsNameCollection) {
        console.log('[Apple Sign-In] No valid name from backend, navigating to name collection');
        // Save gamified onboarding data before redirecting
        await saveOnboardingData();
        // Redirect to name collection
        await router.push({
          pathname: '/auth/OAuthNameCollection',
          params: {
            source: 'apple',
          },
        });
        setIsLoading(false);
        return;
      }

      // Name is valid, save onboarding data and proceed
      await saveOnboardingData();
      router.push('/onboarding/Screen10_CourseReady');

    } catch (error: any) {
      console.error('Apple sign-up error:', error);
      Alert.alert(
        'Apple Sign-Up Failed',
        error.message || 'An error occurred during Apple sign-up',
        [{ text: 'OK' }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSignup = () => {
    setAuthMethod('email');
    // Navigate to traditional email signup flow
    router.push('/auth/signup/SignupStepNameEmail');
  };

  const handlePrivacyPolicy = () => {
    const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
    if (privacyPolicyUrl) {
      Linking.openURL(privacyPolicyUrl).catch(err => {
        console.error('Could not open privacy policy:', err);
        Alert.alert('Error', 'Could not open privacy policy. Please visit learnrithm.com/privacy');
      });
    } else {
      Alert.alert('Error', 'Privacy policy URL not configured');
    }
  };

  const handleTermsOfService = () => {
    const termsOfServiceUrl = process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL;
    if (termsOfServiceUrl) {
      Linking.openURL(termsOfServiceUrl).catch(err => {
        console.error('Could not open terms of service:', err);
        Alert.alert('Error', 'Could not open terms of service. Please visit learnrithm.com/terms');
      });
    } else {
      Alert.alert('Error', 'Terms of service URL not configured');
    }
  };

  const saveOnboardingData = async () => {
    try {
      // Save onboarding completion status
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEYS.ONBOARDING_COMPLETE, 'true');

      // Save gamified onboarding data
      await AsyncStorage.setItem(
        ONBOARDING_STORAGE_KEYS.ONBOARDING_DATA,
        JSON.stringify(gamifiedData)
      );

      // Log onboarding step completed event for signup step
      logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
        [ANALYTICS_PARAMS.STEP_NUMBER]: 9,
        [ANALYTICS_PARAMS.STEP_NAME]: 'Signup',
        [ANALYTICS_PARAMS.TOTAL_XP]: xpState.totalXP,
      }).catch(console.error);

      console.log('[Onboarding] Gamified data saved:', gamifiedData);
    } catch (error) {
      console.error('[Onboarding] Failed to save data:', error);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[9]} />
        </View>

        {/* XP Celebration */}
        <View style={styles.xpCelebrationContainer}>
          <Text style={styles.xpCelebrationText}>
            {ONBOARDING_COPY.screen9.xpCelebration.replace('{xp}', xpCount.toString())}
          </Text>
        </View>

        {/* Rithm Placeholder */}
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>🏆</Text>
          </View>
        </View>

        {/* Headline */}
        <Text style={styles.headline}>
          {ONBOARDING_COPY.screen9.headline.replace('{subject}', gamifiedData.subject || 'your course')}
        </Text>

        {/* Subtext */}
        <Text style={styles.subtext}>
          {ONBOARDING_COPY.screen9.subtext}
        </Text>

        {/* Auth Buttons */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <>
            {/* Google */}
            <TouchableOpacity
              style={styles.buttonGoogle}
              onPress={handleGoogleSignIn}
              activeOpacity={0.8}
              accessibilityLabel={ONBOARDING_COPY.screen9.google}
            >
              <Ionicons
                name="logo-google"
                size={20}
                color={Colors.text.primary}
                style={styles.iconLeft}
              />
              <Text style={styles.buttonGoogleText}>
                {ONBOARDING_COPY.screen9.google}
              </Text>
            </TouchableOpacity>

            {/* Apple - iOS only */}
            {Platform.OS === 'ios' && (
              <TouchableOpacity
                style={styles.buttonApple}
                onPress={handleAppleSignIn}
                activeOpacity={0.8}
                accessibilityLabel={ONBOARDING_COPY.screen9.apple}
              >
                <Ionicons
                  name="logo-apple"
                  size={20}
                  color={Colors.background.secondary}
                  style={styles.iconLeft}
                />
                <Text style={styles.buttonAppleText}>
                  {ONBOARDING_COPY.screen9.apple}
                </Text>
              </TouchableOpacity>
            )}

            {/* Email */}
            <TouchableOpacity
              style={styles.buttonEmail}
              onPress={handleEmailSignup}
              activeOpacity={0.8}
              accessibilityLabel={ONBOARDING_COPY.screen9.email}
            >
              <Text style={styles.buttonEmailText}>
                {ONBOARDING_COPY.screen9.email}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {/* Privacy Policy and Terms of Service */}
        <View style={styles.legalContainer}>
          <Text style={styles.legalText}>
            By continuing, you agree to our{' '}
            <Text style={styles.legalLink} onPress={handleTermsOfService}>
              Terms of Service
            </Text>
            {' '}and{' '}
            <Text style={styles.legalLink} onPress={handlePrivacyPolicy}>
              Privacy Policy
            </Text>
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  xpBarContainer: {
    marginBottom: Spacing.lg,
  },
  xpCelebrationContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  xpCelebrationText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 32,
    fontWeight: '700',
    color: Colors.secondary,
    textAlign: 'center',
  },
  rithmPlaceholder: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  rithmCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rithmEmoji: {
    fontSize: 32,
  },
  headline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 34,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  buttonGoogle: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: Colors.social.googleBorder,
    marginBottom: Spacing.md,
  },
  buttonGoogleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  buttonApple: {
    backgroundColor: Colors.social.apple,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  buttonAppleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '600',
  },
  buttonEmail: {
    backgroundColor: 'transparent',
    borderRadius: BorderRadius.pill,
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
  legalContainer: {
    alignItems: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  legalText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  legalLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  skipContainer: {
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  skipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.tertiary,
    textDecorationLine: 'underline',
  },
});