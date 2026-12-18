/**
 * Screen 6 - Goal Setting
 *
 * User selects daily study goal with recommended option.
 * Shows streak counter after selection.
 * Awards +100 XP with auto-advance.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import OptionTile from '@/components/OptionTile';
import { iconForOption } from '@/constants/onboardingIcons';
import MascotSays from '@/components/mascot/MascotSays';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { DAILY_GOAL_OPTIONS, SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { haptic } from '@/lib/haptics';

export default function Screen6_GoalSetting() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(6, 'goal_setting');
  const { updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);
  const [showStreak, setShowStreak] = useState(false);
  const [showXPFloat, setShowXPFloat] = useState(false);

  // XP float animation
  const xpFloatY = useSharedValue(0);
  const xpFloatOpacity = useSharedValue(1);

  const xpFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: xpFloatY.value }],
    opacity: xpFloatOpacity.value,
  }));

  // Streak counter animation
  const streakScale = useSharedValue(0);
  const streakOpacity = useSharedValue(0);

  const streakAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: streakScale.value }],
    opacity: streakOpacity.value,
  }));

  const triggerXPFloat = () => {
    setShowXPFloat(true);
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

  const triggerStreakAnimation = () => {
    streakScale.value = withSpring(1, { damping: 15, stiffness: 150 });
    streakOpacity.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handleGoalSelect = (goalId: string, minutes: number) => {
    haptic.select();
    if (selectedGoal) return;

    setSelectedGoal(goalId);
    updateData('dailyGoalMinutes', minutes);
    recordOnboardingAnswer(ONBOARDING_COPY.screen6.headline, `${DAILY_GOAL_OPTIONS.find((o) => o.id === goalId)?.label ?? `${minutes} minutes`} a day`);

    // Log goal selected event
    logOnboardingEvent('ONBOARDING_GOAL_SELECTED', {
      [ANALYTICS_PARAMS.DAILY_GOAL_MINUTES]: minutes,
    }).catch(console.error);

    addXP(SCREEN_XP_VALUES[6]);
    triggerXPFloat();

    // Show streak counter
    setTimeout(() => {
      setShowStreak(true);
      triggerStreakAnimation();
    }, 200);

    // Auto-advance after delay
    setTimeout(() => {
      completeScreen(6);
      // Next: the three study-flow steps (exam, distractions, first session).
      router.push('/onboarding/Screen6a_ExamCheck');
    }, 400);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[6]} xpEarned={SCREEN_XP_VALUES[6]} />
          {showXPFloat && (
            <Animated.View style={[styles.xpFloat, xpFloatStyle]}>
              <Text style={styles.xpFloatText}>+{SCREEN_XP_VALUES[6]} XP</Text>
            </Animated.View>
          )}
        </View>

        {/* The mascot asks this step's question and reacts to the answer. */}
        <MascotSays text={ONBOARDING_COPY.screen6.headline} mood={selectedGoal ? 'cheer' : 'talk'} />

        {/* Daily Goal Options */}
        <View style={styles.optionsContainer}>
          {DAILY_GOAL_OPTIONS.map((option, index) => {
            const isSelected = selectedGoal === option.id;
            const isRecommended = option.recommended;
            return (
              <Animated.View
                key={option.id}
                entering={FadeInUp.delay(200 + index * 80).duration(400)}
              >
                <OptionTile
                  layout="row"
                  label={option.label}
                  sublabel={option.sublabel || undefined}
                  icon={iconForOption(option.id)}
                  selected={isSelected}
                  disabled={!!selectedGoal}
                  badge={isRecommended ? ONBOARDING_COPY.screen6.recommended : undefined}
                  onPress={() => handleGoalSelect(option.id, option.minutes)}
                  accessibilityRole="radio"
                />
              </Animated.View>
            );
          })}
        </View>

        {/* Streak Counter */}
        {showStreak && (
          <Animated.View
            style={[styles.streakContainer, streakAnimatedStyle]}
            entering={FadeInUp.duration(400)}
          >
            <Text style={styles.streakText}>
              {ONBOARDING_COPY.screen6.streak}
            </Text>
          </Animated.View>
        )}
      </ScrollView>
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
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  xpBarContainer: {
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
    marginBottom: Spacing.xl,
    lineHeight: 34,
  },
  optionsContainer: {
    gap: Spacing.md,
  },
  optionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    minHeight: 80,
  },
  selectedCard: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  emoji: {
    fontSize: 28,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  selectedLabel: {
    color: Colors.primary,
  },
  optionSublabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  selectedSublabel: {
    color: Colors.primaryDark,
  },
  recommendedBadge: {
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginLeft: Spacing.sm,
  },
  recommendedText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 10,
    fontWeight: '700',
    color: Colors.background.secondary,
    letterSpacing: 0.3,
  },
  checkmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmarkText: {
    color: Colors.background.secondary,
    fontSize: 16,
    fontWeight: '700',
  },
  streakContainer: {
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  streakText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
  },
});