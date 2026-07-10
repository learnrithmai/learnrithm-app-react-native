/**
 * Signup Step C: Age
 *
 * Third step of email signup flow.
 * Collects user's age for content recommendations.
 *
 * Design characteristics:
 * - Progress bar (3 of 7)
 * - Numeric keyboard
 * - Inline validation for age range (5-100)
 * - Single focused question
 */

import React, { useState } from 'react';
import {
  View,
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

export default function SignupStepAge() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepAge', method);
  }, [state.authMethod]);

  const [age, setAge] = useState(state.age || '');
  const [error, setError] = useState<string>();
  const [touched, setTouched] = useState(false);

  const validateAge = (value: string): string | undefined => {
    if (!value) return copy.validation.ageRequired;
    const ageNum = parseInt(value, 10);
    if (isNaN(ageNum) || ageNum < 5 || ageNum > 100) {
      return copy.validation.ageInvalid;
    }
    return undefined;
  };

  const isFormValid = () => {
    const ageNum = parseInt(age, 10);
    return !isNaN(ageNum) && ageNum >= 5 && ageNum <= 100;
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const ageError = validateAge(age);
    setError(ageError || undefined);

    if (!ageError) {
      update('age', age);
      router.push('/auth/signup/SignupStepCountry');
    }
  };

  const handleBlur = () => {
    setTouched(true);
    const ageError = validateAge(age);
    setError(ageError || undefined);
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
          <Text style={styles.title}>{copy.signup.step3.title}</Text>
          <Text style={styles.subtitle}>{copy.signup.step3.subtitle}</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signup.step3.label}</Text>
            <View style={[styles.inputWrapper, touched && error && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={age}
                onChangeText={setAge}
                onBlur={handleBlur}
                placeholder={copy.signup.step3.placeholder}
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={handleContinue}
                maxLength={3}
              />
            </View>
            {touched && error && (
              <Text style={styles.inputErrorText}>{error}</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, !isFormValid() && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!isFormValid()}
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
