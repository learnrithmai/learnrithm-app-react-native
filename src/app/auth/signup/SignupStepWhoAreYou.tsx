/**
 * Signup Step E: Who Are You
 *
 * User role selection with animated cards.
 *
 * Editorial Learning Aesthetic:
 * - Grid layout with role cards
 * - Role-specific styling
 * - Simple selection
 */

import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ROLE_ICONS } from '@/constants/onboardingIcons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { roleOptions } from '@/constants/onboardingOptions';
import { getStepNumber } from '@/utils/signupStepUtils';
import { useMemo } from 'react';
import AppButton from '@/components/AppButton';

export default function SignupStepWhoAreYou() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepWhoAreYou', method);
  }, [state.authMethod]);

  const selectedRole = state.whoAreYou;

  const handleSelectRole = (role: typeof roleOptions[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('whoAreYou', role.id);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!selectedRole) return;
    const role = roleOptions.find((r) => r.id === selectedRole);
    if (role) recordOnboardingAnswer(copy.signup.step5.title, role.label, { flow: 'signup' });
    router.push('/auth/signup/SignupStepInstitution');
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

      {/* Scrollable middle: the auth layout brackets this screen with ad
          docks (up to ~200dp each with a fill), and this column's intrinsic
          height exceeds what's left on small phones — without a ScrollView
          the Continue button ended up beneath the bottom dock, unreachable
          (user report 2026-11). Same pattern as SignupStepAge. */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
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
        {/* The signup chat so far: the last answer and Kito's reply. */}
        <KitoChatRecap flow="signup" />
        <MascotSays
          text={copy.signup.step5.title}
          detail={copy.signup.step5.subtitle}
          mood="talk"
        />

        {/* Role Cards Grid */}
        <View style={styles.cardsContainer}>
          {roleOptions.map((role) => {
            const isSelected = selectedRole === role.id;

            return (
              <TouchableOpacity
                key={role.id}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => handleSelectRole(role)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={(ROLE_ICONS[role.id] ?? ROLE_ICONS.other).name}
                  size={28}
                  color={(ROLE_ICONS[role.id] ?? ROLE_ICONS.other).tint}
                  style={styles.emoji}
                />
                <Text style={styles.roleLabel}>{role.label}</Text>
                {role.subtitle && (
                  <Text style={styles.roleSubtitle}>{role.subtitle}</Text>
                )}
                {isSelected && (
                  <View style={styles.checkmarkContainer}>
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={Colors.secondary}
                    />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title={copy.signup.step5.continue}
          onPress={handleContinue}
          disabled={!selectedRole}
          accessibilityLabel={copy.signup.step5.continue}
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

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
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

  progressContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },

  progressText: {
    fontFamily: 'Syne_400Regular',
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    lineHeight: 28,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  cardsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
  },

  card: {
    width: '48%',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#E1E1E2',
  },

  cardSelected: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },

  emoji: {
    marginBottom: Spacing.xs,
  },

  roleLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
    fontWeight: '600',
  },

  roleSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },

  checkmarkContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
});
