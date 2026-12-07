/**
 * Sign In Screen
 *
 * Allows existing users to sign in with email/password.
 *
 * Editorial Learning Aesthetic:
 * - Clean, focused layout
 * - Sophisticated typography
 * - Clear form hierarchy
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Animated,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  Keyboard,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as AppleAuthentication from 'expo-apple-authentication';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useAuth } from '@/context/AuthContext';
import { useOnboarding } from '@/context/OnboardingContext';
import oauthService from '@/lib/api/oauthService';
import Logo from '@/components/Logo';
import AppButton from '@/components/AppButton';
import {
  storeAppleUserData,
  getAppleUserData,
} from '@/lib/utils/appleSecureStore';

type AppleFullName = {
  givenName?: string;
  familyName?: string;
  middleName?: string;
  namePrefix?: string;
  nameSuffix?: string;
  nickname?: string;
};

const normalizeAppleName = (
  fullName?: AppleFullName | string | null
): string | null => {
  if (!fullName) {
    return null;
  }

  // Handle string case
  if (typeof fullName === 'string') {
    const trimmed = fullName.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  // Handle object case
  const parts = [
    fullName.namePrefix,
    fullName.givenName,
    fullName.middleName,
    fullName.familyName,
    fullName.nameSuffix,
  ].filter(
    (part) => typeof part === 'string' && part.trim().length > 0
  ) as string[];

  if (parts.length > 0) {
    return parts.join(' ');
  }

  // Fallback to nickname
  if (typeof fullName.nickname === 'string' && fullName.nickname.trim()) {
    return fullName.nickname.trim();
  }

  return null;
};

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const {
    login,
    oauthLogin,
    isLoading,
    authError,
    clearError,
    fetchUserFromBackend,
    isAuthenticated,
    setUser,
  } = useAuth();
  const { update, setAuthMethod } = useOnboarding();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {}
  );
  const [showPassword, setShowPassword] = useState(false);

  // Redirect to dashboard as soon as the auth context reports a successful login.
  // The AuthContext.login() updates `isAuthenticated` but does not navigate itself,
  // and the / route guard only fires when the user is on /. Without this effect
  // login silently succeeds and the screen stays put.
  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};

    if (!email) {
      newErrors.email = copy.validation.emailRequired;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = copy.validation.emailInvalid;
    }

    if (!password) {
      newErrors.password = copy.validation.passwordRequired;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignIn = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (!validate()) return;

    // The sign-in error shows below the form, where an open keyboard hides it.
    Keyboard.dismiss();

    try {
      clearError(); // Clear any previous auth errors
      await login({
        email,
        password,
        method: 'normal',
      });
      // Navigation is handled by the auth context on successful login
    } catch (error: any) {
      // Error is handled by auth context, but we can show additional feedback if needed
      console.error('Sign in error:', error);
    }
  };

  const handleForgotPassword = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/ForgotPasswordScreen');
  };

  const handleCreateAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/AuthChoiceScreen');
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // GO_BACK is unhandled when sign-in is the FIRST screen in history
    // (cold start after session expiry, deep link) — guard it and land on
    // the auth entry instead of erroring.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/auth/AuthChoiceScreen');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Check if running in Expo Go (native modules won't be available)
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build.\n\nTo use social sign-in, create a development build:\n\n• iOS: npx expo run:ios\n• Android: npx expo run:android',
          [{ text: 'OK' }]
        );
        return;
      }

      // Try to dynamically import Google Sign-In
      let GoogleSignin: any;
      let statusCodes: any;

      try {
        const googleModule =
          await import('@react-native-google-signin/google-signin');
        GoogleSignin = googleModule.GoogleSignin;
        statusCodes = googleModule.statusCodes;
      } catch (importError) {
        console.error('Failed to import Google Sign-In:', importError);
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build. Please create a development build with: npx expo run:ios or npx expo run:android',
          [{ text: 'OK' }]
        );
        return;
      }

      // Check if Google Sign-In is available
      if (!GoogleSignin) {
        Alert.alert(
          'Google Sign-In Not Available',
          'Google Sign-In requires a development build. Please create a development build with: npx expo run:ios or npx expo run:android',
          [{ text: 'OK' }]
        );
        return;
      }

      // Try to configure Google Sign-In
      try {
        const googleWebClientId =
          process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
          '290479659526-rf98v7p2fj24bglvso6br340gbvi7her.apps.googleusercontent.com';
        const googleIOSClientId =
          process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || googleWebClientId;

        GoogleSignin.configure({
          webClientId: googleWebClientId,
          iosClientId: googleIOSClientId,
          offlineAccess: true,
          // REQUIRED to keep receiving a serverAuthCode after the first
          // consent — without it Google returns null on subsequent
          // sign-ins ("Failed to get authorization code from Google").
          forceCodeForRefreshToken: true,
        });
      } catch (configError) {
        console.error('Failed to configure Google Sign-In:', configError);
        Alert.alert(
          'Google Sign-In Configuration Error',
          'Google Sign-In requires proper configuration. Please contact your developer to set up Google Sign-In for this app.',
          [{ text: 'OK' }]
        );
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
        return;
      }

      // Sign in via the shared native helper: reads the library's real
      // response shape ({type:'success', data:{idToken}}), posts the ID
      // token to /auth/google-native (verified against Google's public
      // tokeninfo endpoint — NO client secret needed), and stores tokens.
      // The previous hand-rolled path tried to exchange a serverAuthCode,
      // which requires a web client secret the backend never had.
      const response = await oauthService.signInWithGoogleNative();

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
        return;
      }

      // Check if we got a valid name from Google
      const userName = response.userData?.user?.name;

      // Seed the context with the user the OAuth response ALREADY carries —
      // oauthLogin's /user/me refresh can silently fail (it still sets
      // isAuthenticated), which previously left `user` null and broke the
      // next screen ("User ID not found").
      if (response.userData?.user) {
        setUser(response.userData.user as any);
      }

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
        return;
      }
    } catch (error: any) {
      console.error('Google sign-in error:', error);

      // Handle specific error codes if statusCodes is available
      const knownErrors = [
        'SIGN_IN_CANCELLED',
        'IN_PROGRESS',
        'PLAY_SERVICES_NOT_AVAILABLE',
      ];

      if (error.code && knownErrors.includes(error.code)) {
        if (error.code === 'PLAY_SERVICES_NOT_AVAILABLE') {
          Alert.alert(
            'Google Play Services Not Available',
            'Please install Google Play Services to use Google Sign-In',
            [{ text: 'OK' }]
          );
        }
      } else {
        Alert.alert(
          'Google Sign-In Failed',
          error.message || 'An error occurred during Google sign-in',
          [{ text: 'OK' }]
        );
      }

      // Sign out from Google on error
      try {
        const { GoogleSignin } =
          await import('@react-native-google-signin/google-signin');
        if (GoogleSignin) {
          await GoogleSignin.signOut();
        }
      } catch (signOutError) {
        console.error('Error signing out from Google:', signOutError);
      }
    }
  };

  const handleAppleSignIn = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Check if running in Expo Go (native modules won't be available)
      if (Constants.appOwnership === 'expo') {
        Alert.alert(
          'Apple Sign-In Not Available',
          'Apple Sign-In requires a development build.\n\nTo use social sign-in, create a development build:\n\n• iOS: npx expo run:ios\n• Android: npx expo run:android',
          [{ text: 'OK' }]
        );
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
      let normalizedName = normalizeAppleName(fullName);

      // Store the name immediately if we got it
      if (normalizedName) {
        await storeAppleUserData(user, email || null, normalizedName);
      }

      // Try to get stored name if we didn't get one from this sign-in
      if (!normalizedName) {
        const storedData = await getAppleUserData(user);
        if (storedData && storedData.name) {
          normalizedName = storedData.name;
        }
      }

      // Get email (may be null if user chose to hide it)
      let finalEmail = email;
      if (!finalEmail) {
        const storedData = await getAppleUserData(user);
        if (storedData && storedData.email) {
          finalEmail = storedData.email;
        }
      }

      // Call backend to verify identity token and exchange for JWT
      const response = await oauthService.handleAppleCallback(
        identityToken,
        user,
        normalizedName,
        finalEmail || undefined
      );

      if (response.requiresAccountLinking) {
        Alert.alert(
          'Account Already Exists',
          `An account with email ${response.existingEmail} already exists. Please sign in with your email and password, then link your Apple account in settings.`,
          [{ text: 'OK' }]
        );
        return;
      }

      // Check if we got a valid name from backend response
      const userName = response.userData?.user?.name;

      // Seed the context with the user the OAuth response ALREADY carries —
      // oauthLogin's /user/me refresh can silently fail (it still sets
      // isAuthenticated), which previously left `user` null and broke the
      // next screen ("User ID not found").
      if (response.userData?.user) {
        setUser(response.userData.user as any);
      }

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
        return;
      }
    } catch (error: any) {
      console.error('Apple sign-in error:', error);

      // Handle specific error codes
      if (error.code === 'ERR_CANCELED') {
        // Don't show alert for cancelled - user intentionally cancelled
      } else if (error.code === 'ERR_REQUEST_NOT_HANDLED') {
        Alert.alert(
          'Apple Sign-In Not Handled',
          'Apple Sign-In was not handled properly by the system.',
          [{ text: 'OK' }]
        );
      } else if (error.code === 'ERR_REQUEST_CANCELED') {
        // User cancelled - silently ignore
      } else {
        Alert.alert(
          'Apple Sign-In Error',
          'An error occurred during Apple Sign-In. Please try again.',
          [{ text: 'OK' }]
        );
      }
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Back Button - Fixed at top */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <Logo size={40} variant="centered" showWordmark={false} />

        {/* Header */}
        <Animated.View style={styles.headerContainer}>
          <Text style={styles.title}>{copy.signIn.title}</Text>
          <Text style={styles.subtitle}>{copy.signIn.subtitle}</Text>
        </Animated.View>

        {/* Form */}
        <Animated.View style={styles.form}>
          {/* Email Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signIn.email}</Text>
            <View
              style={[styles.inputWrapper, errors.email && styles.inputError]}
            >
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                testID="signin-email"
                placeholder="your@email.com"
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                autoCapitalize="none"
                keyboardType="email-address"
                returnKeyType="next"
                onSubmitEditing={() => {}}
              />
            </View>
            {errors.email && (
              <Text style={styles.inputErrorText}>{errors.email}</Text>
            )}
          </View>

          {/* Password Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signIn.password}</Text>
            <View
              style={[
                styles.inputWrapper,
                errors.password && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                testID="signin-password"
                placeholder="Enter your password"
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                secureTextEntry={!showPassword}
                returnKeyType="done"
                onSubmitEditing={handleSignIn}
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
                activeOpacity={0.6}
              >
                <Ionicons
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={20}
                  color={Colors.text.tertiary}
                />
              </TouchableOpacity>
            </View>
            {errors.password && (
              <Text style={styles.inputErrorText}>{errors.password}</Text>
            )}
          </View>

          {/* Forgot Password */}
          <TouchableOpacity
            style={styles.forgotPassword}
            onPress={handleForgotPassword}
            activeOpacity={0.6}
          >
            <Text style={styles.forgotPasswordText}>
              {copy.signIn.forgotPassword}
            </Text>
          </TouchableOpacity>

          {/* Auth Error Display */}
          {authError && (
            <View style={styles.authErrorContainer}>
              <Ionicons name="alert-circle" size={20} color={Colors.warning} />
              <Text style={styles.authErrorText}>{authError}</Text>
              <TouchableOpacity
                onPress={clearError}
                style={styles.authErrorClose}
              >
                <Ionicons name="close" size={20} color={Colors.warning} />
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>

        {/* Divider — only when social auth (iOS) is shown */}
        {Platform.OS === 'ios' && (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{copy.signIn.or}</Text>
            <View style={styles.dividerLine} />
          </View>
        )}

        {/* Social Auth */}
        <Animated.View style={styles.socialAuth}>
          {/* Apple - Only show on iOS */}
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={styles.buttonApple}
              onPress={handleAppleSignIn}
              activeOpacity={0.8}
              accessibilityLabel={copy.social.apple}
            >
              <Ionicons
                name="logo-apple"
                size={20}
                color={Colors.background.secondary}
                style={styles.iconLeft}
              />
              <Text style={styles.buttonAppleText}>{copy.social.apple}</Text>
            </TouchableOpacity>
          )}

          {/* Google — iOS only (Android uses email auth) */}
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={styles.buttonGoogle}
              onPress={handleGoogleSignIn}
              activeOpacity={0.8}
              accessibilityLabel={copy.social.google}
            >
              <Ionicons
                name="logo-google"
                size={20}
                color={Colors.text.primary}
                style={styles.iconLeft}
              />
              <Text style={styles.buttonGoogleText}>{copy.social.google}</Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* Create Account Link */}
        <Animated.View style={styles.createAccountContainer}>
          <TouchableOpacity
            style={styles.createAccountLink}
            onPress={handleCreateAccount}
            activeOpacity={0.6}
          >
            <Text style={styles.createAccountText}>
              {copy.signIn.noAccount}
              <Text style={styles.createAccount}>
                {copy.signIn.createAccount}
              </Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      {/* Sign In Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title={copy.signIn.signIn}
          onPress={handleSignIn}
          loading={isLoading}
          accessibilityLabel={copy.signIn.signIn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  topBar: {
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    height: 50,
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
  },

  headerContainer: {
    marginBottom: Spacing.xl,
  },

  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  form: {
    marginBottom: Spacing.lg,
  },

  inputContainer: {
    marginBottom: Spacing.md,
  },

  inputLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  inputWrapper: {
    position: 'relative',
  },

  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    minHeight: 48,
  },

  inputError: {
    borderColor: Colors.warning,
  },

  inputErrorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.warning,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  forgotPassword: {
    alignItems: 'flex-end',
    marginBottom: Spacing.md,
  },

  forgotPasswordText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '600',
  },

  authErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${Colors.warning}15`,
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: 8,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
  },

  authErrorText: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.warning,
    marginLeft: Spacing.xs,
  },

  authErrorClose: {
    marginLeft: Spacing.xs,
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },

  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.ui.divider,
  },

  dividerText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.tertiary,
    marginHorizontal: Spacing.md,
  },

  socialAuth: {
    marginBottom: Spacing.lg,
  },

  buttonApple: {
    backgroundColor: Colors.social.apple,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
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
    minHeight: 48,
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

  iconLeft: {
    marginRight: 8,
  },

  createAccountContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },

  createAccountLink: {
    marginBottom: Spacing.md,
  },

  createAccountText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },

  createAccount: {
    color: Colors.primary,
    fontWeight: '600',
  },

  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
});
