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
  TouchableOpacity,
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
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY, ANIMATION_DURATIONS } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

export default function Screen8_NameInput() {
  const insets = useSafeAreaInsets();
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

      {/* Rithm Placeholder */}
      {!isBuilding && (
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>👋</Text>
          </View>
        </View>
      )}

      {/* Building Animation */}
      {isBuilding && (
        <Animated.View style={[styles.buildingContainer, buildingAnimatedStyle]}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.buildingText}>
            {ONBOARDING_COPY.screen8.building.replace('{subject}', data.subject || 'your course')}
          </Text>
        </Animated.View>
      )}

      {!isBuilding && (
        <>
          {/* Headline */}
          <Animated.Text
            entering={FadeInUp.delay(100).duration(400)}
            style={styles.headline}
          >
            {ONBOARDING_COPY.screen8.headline}
          </Animated.Text>

          {/* Subtext */}
          <Animated.Text
            entering={FadeInUp.delay(200).duration(400)}
            style={styles.subtext}
          >
            {ONBOARDING_COPY.screen8.subtext}
          </Animated.Text>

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
        <TouchableOpacity
          style={[
            styles.continueButton,
            isButtonDisabled && styles.continueButtonDisabled,
            isBuilding && styles.continueButtonBuilding,
          ]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={isButtonDisabled || isBuilding}
          accessibilityLabel={getButtonText()}
          accessibilityRole="button"
          accessibilityState={{ disabled: isButtonDisabled || isBuilding }}
        >
          {isBuilding ? (
            <Text style={styles.buildingButtonText}>{getButtonText()}</Text>
          ) : (
            <Text
              style={[
                styles.continueButtonText,
                isButtonDisabled && styles.continueButtonDisabledText,
              ]}
            >
              {getButtonText()}
            </Text>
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 34,
    paddingHorizontal: Spacing.md,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  continueButtonDisabled: {
    backgroundColor: Colors.ui.divider,
  },
  continueButtonBuilding: {
    backgroundColor: Colors.primaryDark,
  },
  continueButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  continueButtonDisabledText: {
    color: Colors.text.tertiary,
  },
  buildingButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '600',
  },
});