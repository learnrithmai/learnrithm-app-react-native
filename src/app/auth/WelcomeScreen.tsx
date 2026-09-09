/**
 * Welcome Screen
 *
 * "Your learning journey starts here" - The first screen users see.
 *
 * Editorial Learning Aesthetic:
 * - Distinctive Playfair Display typography for hero
 * - Clean DM Sans for body text
 * - Warm educational color palette
 * - Unexpected layout with generous spacing
 * - Delightful micro-animations
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import Logo from '@/components/Logo';
import { logOnboardingEvent } from '@/services/analytics';
import { attService } from '@/services/att';
import { syncFacebookAdvertiserTracking } from '@/services/facebook';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Compact layout for short screens (e.g. iPhone SE: 667pt)
const isCompact = SCREEN_HEIGHT < 700;

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Animation values
  const floatAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(30)).current;

  // Floating animation for illustration
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -12,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Entry animations with stagger
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 600,
        delay: 200,
        useNativeDriver: true,
      }),
      Animated.timing(translateYAnim, {
        toValue: 0,
        duration: 600,
        delay: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Request ATT permission after screen loads (Apple App Store requirement)
    // This ensures ATT dialog appears before any tracking data collection
    requestATTPermission();
  }, []);

  // Request ATT permission (non-blocking, follows Apple guidelines)
  const requestATTPermission = async (): Promise<void> => {
    try {
      // Check if we can request permission (only one request allowed per install)
      const canRequest = await attService.canRequestPermission();

      if (canRequest) {
        // Wait 3 seconds before showing ATT prompt (soft ask timing)
        // This allows user to see the welcome screen first
        setTimeout(async () => {
          try {
            const status = await attService.requestPermission();
            console.log('[WelcomeScreen] ATT permission status:', status);
            // Re-sync Facebook ATE with the fresh ATT decision.
            syncFacebookAdvertiserTracking().catch((error) => {
              console.warn('[WelcomeScreen] Facebook ATE sync failed:', error);
            });
          } catch (error) {
            console.warn('[WelcomeScreen] ATT request failed:', error);
          }
        }, 3000);
      } else {
        // Permission already determined or previously requested
        const currentStatus = await attService.getStatus();
        console.log('[WelcomeScreen] ATT already set:', currentStatus);
        // ATT was answered in a previous session — sync Facebook ATE now.
        syncFacebookAdvertiserTracking().catch((error) => {
          console.warn('[WelcomeScreen] Facebook ATE sync failed:', error);
        });
      }
    } catch (error) {
      console.warn('[WelcomeScreen] ATT check failed:', error);
    }
  };

  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Log onboarding started event
    logOnboardingEvent('ONBOARDING_STARTED').catch(console.error);

    router.push('/onboarding/Screen1_GradeCheck');
  };

  const handleSignIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Log signup started event
    logOnboardingEvent('SIGNUP_STARTED').catch(console.error);

    router.push('/auth/SignInScreen');
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.screenContent,
        { paddingBottom: insets.bottom + Spacing.xl },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Illustration Zone - Unexpected generous spacing */}
      <Animated.View
        style={[
          styles.illustrationContainer,
          {
            opacity: opacityAnim,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.illustrationCircle,
            {
            transform: [{ translateY: floatAnim }],
          },
          ]}
        />
        <View style={styles.decorativeElements}>
          {/* Decorative shapes for visual interest */}
          <View style={[styles.decorCircle, { backgroundColor: Colors.primary }]} />
          <View style={[styles.decorCircle, { backgroundColor: Colors.secondary, top: '50%', left: '70%' }]} />
          <View style={[styles.decorLine, { backgroundColor: Colors.warning }]} />
        </View>
      </Animated.View>

      {/* Logo with distinctive branding */}
      <Animated.View style={{ opacity: opacityAnim }}>
        <Logo size={48} variant="centered" showWordmark={false} />
      </Animated.View>

      {/* Hero Headline - Elegant serif */}
      <Animated.View
        style={[
          styles.heroContainer,
          {
            opacity: opacityAnim,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
        <Text style={styles.heroText}>
          {copy.welcome.hero}
        </Text>
      </Animated.View>

      {/* Subheadline - Clean sans */}
      <Animated.View
        style={[
          styles.subtitleContainer,
          {
            opacity: opacityAnim,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
        <Text style={styles.subtitleText}>
          {copy.welcome.subhero}
        </Text>
      </Animated.View>

      {/* Spacer for unexpected layout */}
      <View style={styles.spacer} />

      {/* Primary CTA - Bold design */}
      <Animated.View
        style={[
          styles.ctaContainer,
          {
            opacity: opacityAnim,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.buttonPrimary}
          onPress={handleGetStarted}
          activeOpacity={0.8}
          accessibilityLabel={copy.welcome.getStarted}
        >
          <Text style={styles.buttonPrimaryText}>
            {copy.welcome.getStarted}
          </Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Secondary Action - Warm and inviting */}
      <Animated.View
        style={[
          styles.secondaryContainer,
          {
            opacity: opacityAnim,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.buttonSecondary}
          onPress={handleSignIn}
          activeOpacity={0.6}
          accessibilityLabel={copy.welcome.alreadyHaveAccount}
        >
          <Text style={styles.buttonSecondaryText}>
            {copy.welcome.alreadyHaveAccount}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    // Transparent so the shared AppBackground (site grid + glow) shows through.
    backgroundColor: 'transparent',
  },

  screenContent: {
    flexGrow: 1,
    paddingBottom: Spacing.xl,
  },

  illustrationContainer: {
    height: isCompact ? 200 : Math.min(SCREEN_HEIGHT * 0.45, 320),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },

  illustrationCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: Colors.primaryLight,
    position: 'absolute',
    top: 10,
    left: 10,
  },

  decorCircle: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.15,
  },

  decorLine: {
    position: 'absolute',
    width: 60,
    height: 4,
    borderRadius: 2,
    top: '30%',
    left: '20%',
    opacity: 0.2,
  },

  decorativeElements: {
    position: 'absolute',
    width: 200,
    height: 200,
  },

  wordmark: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 32,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },

  heroContainer: {
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },

  heroText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: isCompact ? 32 : 42,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: isCompact ? 38 : 48,
    letterSpacing: -1,
  },

  subtitleContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },

  subtitleText: {
    fontFamily: 'Syne_400Regular',
    fontSize: isCompact ? 15 : 18,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: isCompact ? 22 : 26,
  },

  spacer: {
    flex: 1,
  },

  ctaContainer: {
    marginBottom: Spacing.lg,
  },

  secondaryContainer: {
    marginBottom: Spacing.xl,
  },

  buttonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    shadowColor: 'rgba(2, 105, 224, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },

  buttonPrimaryText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonSecondary: {
    backgroundColor: 'transparent',
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },

  buttonSecondaryText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
});
