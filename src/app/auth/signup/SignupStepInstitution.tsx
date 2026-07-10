/**
 * Signup Step F: Institution
 *
 * Collects user's school, university, or company name.
 *
 * Editorial Learning Aesthetic:
 * - Single focused text input
 * - Auto-capitalize for proper names
 */

import React, { useState, useMemo } from 'react';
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

export default function SignupStepInstitution() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepInstitution', method);
  }, [state.authMethod]);

  const [institution, setInstitution] = useState(state.institutionName || '');
  const [errors, setErrors] = useState<{ institution?: string }>({});
  const [touched, setTouched] = useState(false);

  // Memoize validation status to avoid re-renders
  const isValid = useMemo(() => {
    return institution && institution.length >= 2;
  }, [institution]);

  const validate = () => {
    if (!institution) {
      setErrors({ institution: copy.validation.institutionRequired });
      return false;
    }
    if (institution.length < 2) {
      setErrors({ institution: copy.validation.institutionTooShort });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (validate()) {
      update('institutionName', institution);
      router.push('/auth/signup/SignupStepDiscoveryReferral');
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
          <Text style={styles.title}>{copy.signup.step6.title}</Text>
          <Text style={styles.subtitle}>{copy.signup.step6.subtitle}</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {/* Institution Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{copy.signup.step6.label}</Text>
            <View style={[styles.inputWrapper, touched && errors.institution && styles.inputError]}>
              <TextInput
                style={styles.input}
                value={institution}
                onChangeText={setInstitution}
                placeholder={copy.signup.step6.placeholder}
                placeholderTextColor={Colors.text.tertiary}
                selectionColor={Colors.primary}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => {}}
              />
            </View>
            {touched && errors.institution && (
              <Text style={styles.inputErrorText}>{errors.institution}</Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, !isValid && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!isValid}
          accessibilityLabel={copy.signup.step6.continue}
        >
          <Text style={styles.buttonPrimaryText}>{copy.signup.step6.continue}</Text>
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
