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
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { mockAuth } from '@/services/mockAuth';

export default function SignInScreen() {
  const router = useRouter();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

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

    setIsLoading(true);
    try {
      await mockAuth.signIn(email, password);
      // Navigate to welcome screen
      router.replace('/auth/WelcomeScreen');
    } catch (error) {
      console.error('Sign in error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    console.log('Forgot password');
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
    <View style={styles.screen}>
      <View style={[styles.container, { paddingBottom: 48 }]}>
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

        {/* Header */}
        <Animated.View style={{ opacity: fadeAnim }}>
          <Text style={styles.title}>{copy.signIn.title}</Text>
          <Text style={styles.subtitle}>{copy.signIn.subtitle}</Text>
        </Animated.View>

        {/* Form */}
        <Animated.View style={{ opacity: fadeAnim }}>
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
                secureTextEntry={true}
                returnKeyType="done"
                onSubmitEditing={handleSignIn}
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => {}}
                activeOpacity={0.6}
              >
                <Ionicons
                  name="eye"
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
        </Animated.View>

        {/* Sign In Button */}
        <Animated.View style={{ opacity: fadeAnim }}>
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
        </Animated.View>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{copy.signIn.or}</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Social Auth */}
        <Animated.View style={{ opacity: fadeAnim }}>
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
        <Animated.View style={{ opacity: fadeAnim }}>
          <TouchableOpacity
            style={styles.createAccountContainer}
            onPress={handleCreateAccount}
            activeOpacity={0.6}
          >
            <Text style={styles.createAccountText}>
              {copy.signIn.noAccount}
              <Text style={styles.createAccountLink}>
                {copy.signIn.createAccount}
              </Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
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
    marginBottom: Spacing.lg,
  },

  inputContainer: {
    marginBottom: Spacing.lg,
  },

  inputLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },

  inputWrapper: {
    position: 'relative',
  },

  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    minHeight: 56,
  },

  inputError: {
    borderColor: Colors.warning,
  },

  inputErrorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.warning,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  passwordToggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },

  forgotPassword: {
    alignItems: 'flex-end',
    marginBottom: Spacing.lg,
  },

  forgotPasswordText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },

  buttonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: Spacing.lg,
  },

  buttonPrimaryText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonDisabled: {
    opacity: 0.5,
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.lg,
  },

  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.ui.divider,
  },

  dividerText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.tertiary,
    marginHorizontal: Spacing.md,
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

  iconLeft: {
    marginRight: 8,
  },

  createAccountContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },

  createAccountText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },

  createAccountLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
