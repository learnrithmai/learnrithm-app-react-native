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

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { roleOptions } from '@/constants/onboardingOptions';
import { getStepNumber } from '@/utils/signupStepUtils';
import { useMemo } from 'react';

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
        <Text style={styles.title}>{copy.signup.step5.title}</Text>
        <Text style={styles.subtitle}>{copy.signup.step5.subtitle}</Text>
      </View>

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
              <Text style={styles.emoji}>{role.emoji}</Text>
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

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.buttonPrimary, !selectedRole && styles.buttonDisabled]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!selectedRole}
          accessibilityLabel={copy.signup.step5.continue}
        >
          <Text style={styles.buttonPrimaryText}>{copy.signup.step5.continue}</Text>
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
    shadowColor: 'rgba(26, 95, 159, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },

  cardSelected: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },

  emoji: {
    fontSize: 28,
    marginBottom: Spacing.xs,
  },

  roleLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
    fontWeight: '600',
  },

  roleSubtitle: {
    fontFamily: 'DMSans_400Regular',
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
