/**
 * Signup Step B: Password
 *
 * Second step of email signup flow.
 * Collects user's password with real-time strength indicator.
 *
 * Design characteristics:
 * - Progress bar (2 of 7)
 * - Password input with show/hide toggle
 * - Animated strength bar (weak/fair/strong)
 * - Strength label changes with password quality
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Animated,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { getStepNumber } from '@/utils/signupStepUtils';
import { useMemo } from 'react';

type PasswordStrength = 'weak' | 'fair' | 'strong';

const getStrength = (pwd: string): PasswordStrength => {
  if (pwd.length < 8) return 'weak';
  const hasUpper = /[A-Z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pwd);
  if (hasUpper && (hasNumber || hasSymbol)) return 'strong';
  if (hasUpper || hasNumber) return 'fair';
  return 'weak';
};

const strengthConfig = {
  weak: { color: '#EF4444', width: '33%', label: copy.signup.step2.weak },
  fair: { color: '#F59E0B', width: '66%', label: copy.signup.step2.fair },
  strong: { color: '#10B981', width: '100%', label: copy.signup.step2.strong },
};

export default function SignupStepPassword() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepPassword', method);
  }, [state.authMethod]);

  const [password, setPassword] = useState(state.password || '');
  const [error, setError] = useState<string>();
  const [strength, setStrength] = useState<PasswordStrength>('weak');
  const [strengthWidth] = useState(new Animated.Value(0));

  const strengthInfo = strengthConfig[strength];

  useEffect(() => {
    const newStrength = getStrength(password);
    setStrength(newStrength);

    Animated.timing(strengthWidth, {
      toValue: parseFloat(strengthConfig[newStrength].width) / 100,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [password]);

  const validate = () => {
    if (!password) {
      setError(copy.validation.passwordRequired);
      return false;
    }
    if (password.length < 8) {
      setError(copy.validation.passwordTooShort);
      return false;
    }
    setError(undefined);
    return true;
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (validate()) {
      update('password', password);
      router.push('/auth/signup/SignupStepAge');
    }
  };

  const [showPassword, setShowPassword] = useState(false);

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
        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            Step {stepNumber} of {totalSteps}
          </Text>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar} />
            <View style={[styles.progressBarFill, { width: `${(stepNumber / totalSteps) * 100}%` }]} />
          </View>
        </View>

        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{copy.signup.step2.title}</Text>
          <Text style={styles.subtitle}>{copy.signup.step2.subtitle}</Text>
        </View>

        {/* Password Input */}
        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signIn.password}</Text>
            <View style={[styles.inputWrapper, error && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Create a password"
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                secureTextEntry={!showPassword}
                returnKeyType="done"
                onSubmitEditing={handleContinue}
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
            {error && <Text style={styles.inputErrorText}>{error}</Text>}
          </View>

          {/* Strength Indicator */}
          <View style={styles.strengthContainer}>
            <View style={styles.strengthBarContainer}>
              <Animated.View
                style={[
                  styles.strengthBarFill,
                  {
                    backgroundColor: strengthInfo.color,
                    width: strengthWidth.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
            <Text style={[styles.strengthText, { color: strengthInfo.color }]}>
              {strengthInfo.label}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, password.length < 8 && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={password.length < 8}
          accessibilityLabel={copy.common.continue}
        >
          <Text style={styles.buttonPrimaryText}>{copy.common.continue}</Text>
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

  progressContainer: {
    marginBottom: Spacing.lg,
  },

  progressText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  progressBarContainer: {
    height: 6,
    width: '100%',
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },

  progressBar: {
    height: '100%',
    backgroundColor: 'transparent',
    borderRadius: 1000,
  },

  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: 1000,
  },

  headerContainer: {
    marginBottom: Spacing.lg,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
    lineHeight: 28,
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

  strengthContainer: {
    marginTop: Spacing.md,
  },

  strengthBarContainer: {
    height: 6,
    width: '100%',
    backgroundColor: Colors.background.secondary,
    borderRadius: 1000,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },

  strengthBarFill: {
    height: '100%',
    borderRadius: 1000,
  },

  strengthText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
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
