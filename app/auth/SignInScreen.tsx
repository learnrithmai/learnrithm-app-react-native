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
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useAuth } from '@/context/AuthContext';

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const { login, isLoading, authError, clearError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [showPassword, setShowPassword] = useState(false);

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
    router.back();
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
          <Ionicons
            name="close"
            size={24}
            color={Colors.text.primary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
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
            <View style={[styles.inputWrapper, errors.email && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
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
            <View style={[styles.inputWrapper, errors.password && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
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
                  name={showPassword ? "eye-off" : "eye"}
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
            <Text style={styles.forgotPasswordText}>{copy.signIn.forgotPassword}</Text>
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

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{copy.signIn.or}</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Social Auth */}
        <Animated.View style={styles.socialAuth}>
          {/* Apple */}
          <TouchableOpacity
            style={styles.buttonApple}
            onPress={() => console.log('Apple sign in')}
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

          {/* Google */}
          <TouchableOpacity
            style={styles.buttonGoogle}
            onPress={() => console.log('Google sign in')}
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
        <TouchableOpacity
          style={[styles.buttonPrimary, isLoading && styles.buttonDisabled]}
          onPress={handleSignIn}
          activeOpacity={0.8}
          disabled={isLoading}
          accessibilityLabel={copy.signIn.signIn}
        >
          <Text style={styles.buttonPrimaryText}>
            {isLoading ? '...' : copy.signIn.signIn}
          </Text>
        </TouchableOpacity>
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    minHeight: 48,
  },

  inputError: {
    borderColor: Colors.warning,
  },

  inputErrorText: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    minHeight: 48,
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
    fontFamily: 'DMSans_400Regular',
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

  buttonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },

  buttonPrimaryText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonDisabled: {
    opacity: 0.5,
  },
});
