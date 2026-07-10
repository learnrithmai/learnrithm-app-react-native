/**
 * Signup Step A: Name and Email
 *
 * First step of email signup flow.
 *
 * Editorial Learning Aesthetic:
 * - Progress indicator
 * - Sophisticated typography
 * - Clean form design
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { authService, RegisterRequest } from '@/lib/api/authService';
import { getStepNumber } from '@/utils/signupStepUtils';

export default function SignupStepNameEmail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, setAuthMethod } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepNameEmail', method);
  }, [state.authMethod]);

  const [name, setName] = useState(state.name || '');
  const [email, setEmail] = useState(state.email || '');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [touched, setTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const validateName = (value: string): string | undefined => {
    if (!value) return copy.validation.nameRequired;
    if (value.length < 2) return copy.validation.nameTooShort;
    if (value.length > 50) return copy.validation.nameTooLong;
    return undefined;
  };

  const validateEmail = (value: string): string | undefined => {
    if (!value) return copy.validation.emailRequired;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return copy.validation.emailInvalid;
    return undefined;
  };

  // Memoize validation status to avoid re-renders
  const isValid = useMemo(() => {
    const nameError = validateName(name);
    const emailError = validateEmail(email);
    return !nameError && !emailError;
  }, [name, email]);

  const validate = () => {
    const nameError = validateName(name);
    const emailError = validateEmail(email);
    setErrors({ name: nameError, email: emailError });
    return !nameError && !emailError;
  };

  const handleContinue = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (validate()) {
      setIsLoading(true);

      try {
        // Update state
        update('name', name);
        update('email', email);
        setAuthMethod('email');

        // Navigate based on auth method
        if (state.authMethod === 'apple') {
          router.push('/auth/signup/SignupStepAge');
        } else {
          router.push('/auth/signup/SignupStepPassword');
        }
      } catch (error) {
        console.error('Navigation error:', error);
        setTouched(true);
      } finally {
        setIsLoading(false);
      }
    } else {
      setTouched(true);
    }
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
          <Text style={styles.title}>{copy.signup.step1.title}</Text>
          <Text style={styles.subtitle}>{copy.signup.step1.subtitle}</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {/* Name Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signup.step1.nameLabel}</Text>
            <View style={[styles.inputWrapper, touched && errors.name && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder={copy.signup.step1.namePlaceholder}
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => {}}
              />
            </View>
            {touched && errors.name && (
              <Text style={styles.inputErrorText}>{errors.name}</Text>
            )}
          </View>

          {/* Email Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signup.step1.emailLabel}</Text>
            <View style={[styles.inputWrapper, touched && errors.email && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder={copy.signup.step1.emailPlaceholder}
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                autoCapitalize="none"
                keyboardType="email-address"
                returnKeyType="next"
                onSubmitEditing={() => {}}
              />
            </View>
            {touched && errors.email && (
              <Text style={styles.inputErrorText}>{errors.email}</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, (!isValid || isLoading) && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!isValid || isLoading}
          accessibilityLabel={copy.signup.step1.continue}
        >
          {isLoading ? (
            <ActivityIndicator color={Colors.background.secondary} />
          ) : (
            <Text style={styles.buttonPrimaryText}>{copy.signup.step1.continue}</Text>
          )}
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
