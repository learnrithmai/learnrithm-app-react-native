/**
 * Signup Step G: Discovery and Referral
 *
 * Collects discovery source and optional referral code.
 *
 * Editorial Learning Aesthetic:
 * - Horizontal scrollable option pills
 * - Optional referral input
 * - Celebratory "Complete Setup" CTA
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { discoveryOptions } from '@/constants/onboardingOptions';
import { useAuth } from '@/context/AuthContext';
import type { RegisterRequest } from '@/lib/api/authService';
import oauthService from '@/lib/api/oauthService';
import { getStepNumber } from '@/utils/signupStepUtils';
import { useMemo } from 'react';

export default function SignupStepDiscoveryReferral() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();
  const { register, refreshUser, refreshSubscriptionStatus } = useAuth();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepDiscoveryReferral', method);
  }, [state.authMethod]);

  const [discovery, setDiscovery] = useState(state.howDidYouHear || '');
  const [referralCode, setReferralCode] = useState(state.referralCode || '');
  const [errors, setErrors] = useState<{ discovery?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const isValid = discovery.length > 0;

  const handleContinue = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!isValid) return;

    update('howDidYouHear', discovery);
    update('referralCode', referralCode);

    // Complete signup - call backend API
    try {
      setIsLoading(true);

      // Collect all user data from onboarding state
      const authMethodMap: Record<string, 'normal' | 'google' | 'apple' | 'facebook' | 'instagram' | 'twitter'> = {
        'email': 'normal',
        'apple': 'apple',
        'google': 'google',
        'facebook': 'facebook',
        'instagram': 'instagram',
        'twitter': 'twitter',
      };

      const parsedAge = state.age ? parseInt(state.age, 10) : undefined;

      const registerData = {
        name: state.name,
        email: state.email,
        password: state.password,
        country: state.country?.name,
        referralCode: referralCode || undefined,
        method: state.authMethod ? authMethodMap[state.authMethod] ?? 'normal' : 'normal',
        howDidYouFindUs: discovery,
        whoAreYou: state.whoAreYou,
        age: isNaN(parsedAge) ? undefined : parsedAge,
        privacyPolicy: true,
      };


      const isApplePrivateFlow =
        state.authMethod === 'apple' &&
        !!state.oauthAppleId &&
        !!state.oauthAccessToken &&
        !!state.oauthRefreshToken;

      if (isApplePrivateFlow) {
        if (!state.email) {
          throw new Error('Email is required to complete Apple Sign-In.');
        }

        await oauthService.handleApplePrivateEmail(
          state.oauthAppleId as string,
          state.email,
          state.name,
          {
            accessToken: state.oauthAccessToken as string,
            refreshToken: state.oauthRefreshToken as string,
          }
        );

        await refreshUser();
        await refreshSubscriptionStatus();
        router.replace('/dashboard');
        return;
      }

      // Add minimum delay to ensure loading state is visible
      const registrationPromise = register(registerData);
      const minLoadingPromise = new Promise(resolve => setTimeout(resolve, 1000));

      await Promise.all([registrationPromise, minLoadingPromise]);

      // Handle navigation after successful registration to maintain onboarding flow
      // Similar to OAuth flows, we navigate to complete onboarding instead of going directly to dashboard
      router.replace('/onboarding/Screen10_CourseReady');
    } catch (error: any) {
      console.error('Registration error:', error);
      console.error('Error response:', error.response?.data);

      // Show more detailed error message
      let errorMessage = 'Registration failed. Please try again.';
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.response?.data?.errorMsg) {
        errorMessage = error.response.data.errorMsg;
      } else if (error.response?.data?.details) {
        errorMessage = error.response.data.details;
      } else if (error.message) {
        errorMessage = error.message;
      }

      setErrors({
        discovery: errorMessage,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleSelectDiscovery = (option: typeof discoveryOptions[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDiscovery(option.id);
    setErrors({});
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
          <Text style={styles.title}>{copy.signup.step7.title}</Text>
          <Text style={styles.subtitle}>{copy.signup.step7.subtitle}</Text>
        </View>

        {/* Discovery Options */}
        <View style={styles.form}>
          <View style={styles.optionsLabel}>
            <Text style={styles.labelText}>{copy.signup.step7.discoveryLabel}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={true}
            contentContainerStyle={styles.optionsScroll}
          >
            {discoveryOptions.map((option) => {
              const isSelected = discovery === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  style={[styles.optionPill, isSelected && styles.optionPillSelected]}
                  onPress={() => handleSelectDiscovery(option)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.optionEmoji}>{option.emoji}</Text>
                  <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                    {option.label}
                  </Text>
                  {isSelected && (
                    <View style={styles.optionCheckmark}>
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={Colors.background.secondary}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Referral Code Input */}
        <View style={styles.referralContainer}>
          <Text style={styles.referralLabel}>{copy.signup.step7.referralLabel}</Text>
          <View style={[styles.inputWrapper, errors.discovery && styles.inputError]}>
            <TextInput
              style={styles.input}
              value={referralCode}
              onChangeText={setReferralCode}
              placeholder={copy.signup.step7.referralPlaceholder}
              placeholderTextColor={Colors.text.tertiary}
              selectionColor={Colors.primary}
            />
          </View>
        </View>

        {/* Error Display */}
        {errors.discovery && (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={20} color={Colors.warning} />
            <Text style={styles.errorText}>{errors.discovery}</Text>
          </View>
        )}
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, (!isValid || isLoading) && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!isValid || isLoading}
          accessibilityLabel={copy.signup.step7.complete}
        >
          <Text style={styles.buttonPrimaryText}>
            {isLoading ? 'Creating Account...' : copy.signup.step7.complete}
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

  progressContainer: {
    paddingHorizontal: Spacing.md,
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
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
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

  optionsLabel: {
    marginBottom: Spacing.md,
  },

  labelText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },

  optionsScroll: {
    paddingVertical: Spacing.md,
  },

  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: 1000,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginRight: Spacing.sm,
    marginBottom: Spacing.md,
  },

  optionPillSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },

  optionEmoji: {
    fontSize: 20,
    marginRight: Spacing.sm,
  },

  optionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
  },

  optionTextSelected: {
    color: Colors.primary,
  },

  optionCheckmark: {
    marginLeft: Spacing.sm,
  },

  referralContainer: {
    marginBottom: Spacing.lg,
  },

  referralLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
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

  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${Colors.warning}15`,
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: 8,
    padding: Spacing.sm,
    marginTop: Spacing.md,
  },

  errorText: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.warning,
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
