/**
 * Screen 8 - Name Input
 *
 * User enters their name with dynamic button label.
 * Shows building animation before navigation to signup.
 * Awards +100 XP with manual navigation.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import Mascot from '@/components/mascot/Mascot';
import MascotSays from '@/components/mascot/MascotSays';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY, ANIMATION_DURATIONS } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import AppButton from '@/components/AppButton';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';

export default function Screen8_NameInput() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(8, 'name_input');
  const { data, updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [name, setName] = useState('');
  const [isButtonDisabled, setIsButtonDisabled] = useState(true);
  const [isBuilding, setIsBuilding] = useState(false);
  const [showXPFloat, setShowXPFloat] = useState(false);

  // XP float animation
  const xpFloatY = useSharedValue(0);
  const xpFloatOpacity = useSharedValue(1);

  const xpFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: xpFloatY.value }],
    opacity: xpFloatOpacity.value,
  }));

  // Building animation
  const buildingProgress = useSharedValue(0);

  const buildingAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buildingProgress.value }],
    opacity: buildingProgress.value,
  }));

  useEffect(() => {
    setIsButtonDisabled(name.length < 2);
  }, [name]);

  const triggerXPFloat = () => {
    setShowXPFloat(true);

    // Animate Y position upward and opacity fade
    xpFloatY.value = withTiming(-50, {
      duration: 800,
      easing: Easing.out(Easing.cubic),
    });
    xpFloatOpacity.value = withTiming(0, {
      duration: 800,
      easing: Easing.out(Easing.cubic),
    });

    setTimeout(() => {
      setShowXPFloat(false);
      xpFloatY.value = 0;
      xpFloatOpacity.value = 1;
    }, 800);
  };

  const handleContinue = () => {
    if (name.length < 2) return;

    // Award XP
    addXP(SCREEN_XP_VALUES[8]);
    triggerXPFloat();

    // Start building animation
    setIsBuilding(true);
    buildingProgress.value = withSequence(
      withTiming(1, {
        duration: ANIMATION_DURATIONS.BUILDING_ANIMATION,
        easing: Easing.out(Easing.cubic),
      }),
      withTiming(1, {
        duration: 200,
      })
    );

    // Navigate to signup after animation
    setTimeout(() => {
      updateData('name', name);
      // Private: shown in the chat, never sent to the backend or ad networks.
      recordOnboardingAnswer(ONBOARDING_COPY.screen8.headline, name, { private: true, reply: `Nice to meet you, ${name.trim()}. Let's save your plan.` });
      completeScreen(8);
      logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
        [ANALYTICS_PARAMS.STEP_NUMBER]: 8,
        [ANALYTICS_PARAMS.STEP_NAME]: 'NameInput',
      }).catch(console.error);
      router.push('/onboarding/Screen9_Signup');
    }, ANIMATION_DURATIONS.BUILDING_ANIMATION);
  };

  const getButtonText = () => {
    if (isBuilding) {
      return ONBOARDING_COPY.screen8.building.replace('{subject}', data.subject || 'your course');
    }
    if (name.length < 2) {
      return 'Let\'s go →';
    }
    return `Let's go, ${name} →`;
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* XP Bar */}
      <View style={styles.xpBarContainer}>
        <XPBar progress={SCREEN_PROGRESS[8]} xpEarned={SCREEN_XP_VALUES[8]} />
        {showXPFloat && (
          <Animated.View style={[styles.xpFloat, xpFloatStyle]}>
            <Text style={styles.xpFloatText}>+{SCREEN_XP_VALUES[8]} XP</Text>
          </Animated.View>
        )}
      </View>

      {/* Building Animation */}
      {isBuilding && (
        <Animated.View style={[styles.buildingContainer, buildingAnimatedStyle]}>
          <Mascot mood="dance" size={150} />
          <Text style={styles.buildingText}>
            {ONBOARDING_COPY.screen8.building.replace('{subject}', data.subject || 'your course')}
          </Text>
        </Animated.View>
      )}

      {!isBuilding && (
        <>
          <MascotSays
            style={styles.mascotRow}
            text={ONBOARDING_COPY.screen8.headline}
            detail={ONBOARDING_COPY.screen8.subtext}
            mood={name.trim().length >= 2 ? 'cheer' : 'wave'}
          />

          {/* Name Input */}
          <Animated.View
            entering={FadeInUp.delay(300).duration(400)}
            style={styles.inputContainer}
          >
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={ONBOARDING_COPY.screen8.placeholder}
              placeholderTextColor={Colors.text.tertiary}
              selectionColor={Colors.primary}
              autoCapitalize="words"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleContinue}
              accessibilityLabel="Name input"
              accessibilityHint="Enter your name so we can personalize your experience"
            />
          </Animated.View>
        </>
      )}

      {/* Continue Button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title={getButtonText()}
          onPress={handleContinue}
          disabled={isButtonDisabled || isBuilding}
          style={styles.continueButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mascotRow: {
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.lg,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  xpBarContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
  },
  xpFloat: {
    position: 'absolute',
    top: -20,
    right: Spacing.md,
  },
  xpFloatText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
  rithmPlaceholder: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  rithmCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rithmEmoji: {
    fontSize: 32,
  },
  headline: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 34,
    paddingHorizontal: Spacing.md,
  },
  subtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  inputContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
  },
  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
    minHeight: 56,
    textAlign: 'center',
  },
  buildingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  buildingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  continueButton: {
    minHeight: 56,
  },
});