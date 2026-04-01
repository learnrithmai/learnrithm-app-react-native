/**
 * Auth Choice Screen
 *
 * Presents three authentication options: Apple, Google, and Email.
 *
 * Editorial Learning Aesthetic:
 * - Clear visual hierarchy
 * - Social auth buttons with distinctive styling
 * - Unexpected asymmetrical layout
 */

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Animated,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useOnboarding } from '@/context/OnboardingContext';

export default function AuthChoiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const { setAuthMethod, update } = useOnboarding();

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleApple = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // For social auth, set auth method and start from age step (skip name/email and password)
    setAuthMethod('apple');
    update('currentStep', 3);
    // In production, you would get user data from Apple and pre-fill name/email here
    router.push('/auth/signup/SignupStepAge');
  };

  const handleGoogle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // For social auth, set auth method and start from age step (skip name/email and password)
    setAuthMethod('google');
    update('currentStep', 3);
    // In production, you would get user data from Google and pre-fill name/email here
    router.push('/auth/signup/SignupStepAge');
  };

  const handleEmail = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAuthMethod('email');
    // Reset current step for email signup (starts from step 1)
    update('currentStep', 1);
    router.push('/auth/signup/SignupStepNameEmail');
  };

  const handleSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/SignInScreen');
  };

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + Spacing.xl }]}>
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

      {/* Header - Unexpected generous spacing */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <Text style={styles.title}>{copy.authChoice.title}</Text>
        <Text style={styles.subtitle}>{copy.authChoice.subtitle}</Text>
      </Animated.View>

      {/* Space for unexpected layout */}
      <View style={styles.dividerSpace} />

      {/* Social Auth Buttons - Distinctive styling */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <TouchableOpacity
          style={styles.buttonApple}
          onPress={handleApple}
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

        <TouchableOpacity
          style={styles.buttonGoogle}
          onPress={handleGoogle}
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

        <TouchableOpacity
          style={styles.buttonEmail}
          onPress={handleEmail}
          activeOpacity={0.8}
          accessibilityLabel={copy.social.email}
        >
          <Text style={styles.buttonEmailText}>{copy.social.email}</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Spacer for unexpected layout */}
      <View style={styles.spacer} />

      {/* Sign In Link - Warm and inviting */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <TouchableOpacity
          style={styles.signInContainer}
          onPress={handleSignIn}
          activeOpacity={0.6}
        >
          <Text style={styles.signInText}>
            {copy.authChoice.alreadyHaveAccount}
            <Text style={styles.signInLink}>
              {copy.authChoice.signIn}
            </Text>
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.select({
      ios: Spacing.xxxl,
      android: Spacing.xl,
    }),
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
    marginBottom: Spacing.xl,
  },

  dividerSpace: {
    height: 32,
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

  buttonEmail: {
    backgroundColor: 'transparent',
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 2,
    borderColor: Colors.primary,
    marginBottom: Spacing.md,
  },

  buttonEmailText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },

  iconLeft: {
    marginRight: 8,
  },

  spacer: {
    flex: 1,
  },

  signInContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },

  signInText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },

  signInLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
