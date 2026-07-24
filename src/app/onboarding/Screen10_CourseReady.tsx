/**
 * Screen 10 - Starting Point Reveal
 *
 * Honest reveal of the user's real value-moment outcome — the sample result
 * captured on Screen 5. Nothing is fetched or created here (persistence is
 * deferred to Phase 2); this is a client-side reveal of the starting point we
 * derived from the user's own answers, bridging toward the personalized plan
 * (Screen 11) and the paywall.
 *
 * Replaces the previous hollow "Your course is ready!" theatre (a fake
 * loading spinner that pretended something was being built). The headline now
 * tells the truth across three outcome branches.
 *
 * Visual: dark "focus panel" (Focused Ember direction) — the emotional peak
 * before the paywall. Reflects the user's own data (subject) back at them.
 */

import React, { useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logOnboardingEvent } from '@/services/analytics';

// Focused Ember palette (onboarding visual direction).
// Defined locally — the shared Colors theme is intentionally untouched.
const Ember = {
  focus: '#150F09', // dark focus panel background
  ember: '#E8480C',
  emberBright: '#FF5A1F', // emphasized subject + CTA fill
  cream: '#F6EFE1', // primary text on dark
  creamMuted: '#CDBFA7', // secondary text on dark
  line: 'rgba(255,255,255,0.10)', // progress track on dark
};

export default function Screen10_CourseReady() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData, sampleResult } = useGamifiedOnboarding();

  // Animation values
  const scale = useSharedValue(0.96);
  const opacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // Trigger entrance animations on mount
  useEffect(() => {
    scale.value = withSpring(1, {
      damping: 18,
      stiffness: 150,
      mass: 1,
    });
    opacity.value = withTiming(1, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  // Ensure onboarding is marked complete.
  // The ONBOARDING_COMPLETED analytics event MUST stay — it is keyed downstream.
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');

        // Log onboarding completed event
        await logOnboardingEvent('ONBOARDING_COMPLETED').catch(console.error);
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };

    markOnboardingComplete();
  }, []);

  const handleStartPracticing = () => {
    router.push('/onboarding/Screen11_Reviews');
  };

  const getSubject = () => gamifiedData.subject || 'your subject';

  // Honest headline — driven by the real Screen 5 outcome (now a score out of
  // `total`, or null if the sample was skipped). The user's own subject is
  // emphasized in italic ember to mirror the Focused Ember outcome-headline
  // pattern (data reflected back at the user). One honest line per branch.
  const renderHeadline = () => {
    const subject = getSubject();
    const subjectEl = <Text style={styles.headlineSubject}>{subject}</Text>;

    if (sampleResult) {
      // Full-marks gets a slightly warmer lead-in; partial stays grounded.
      // Both name the real score the user just earned.
      const fullMarks = sampleResult.correct === sampleResult.total;
      const scoreEl = (
        <Text style={styles.headlineScore}>
          {sampleResult.correct}/{sampleResult.total}
        </Text>
      );

      if (fullMarks) {
        return (
          <Text style={styles.headline}>
            <Text style={styles.headlineText}>You got </Text>
            {scoreEl}
            <Text style={styles.headlineText}> — perfect. Here&apos;s your starting point in </Text>
            {subjectEl}
            <Text style={styles.headlineText}>.</Text>
          </Text>
        );
      }

      return (
        <Text style={styles.headline}>
          <Text style={styles.headlineText}>You got </Text>
          {scoreEl}
          <Text style={styles.headlineText}> — here&apos;s where we begin in </Text>
          {subjectEl}
          <Text style={styles.headlineText}>.</Text>
        </Text>
      );
    }

    // Skipped or no sample result — neutral, still honest.
    return (
      <Text style={styles.headline}>
        <Text style={styles.headlineText}>Here&apos;s your starting point in </Text>
        {subjectEl}
        <Text style={styles.headlineText}>.</Text>
      </Text>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Ambient ember glow — evokes the radial gradient of the focus panel */}
      <View style={styles.glow} pointerEvents="none" />

      <View style={styles.content}>
        {/* Progress Indicator (no XP, just progress) */}
        <View style={styles.progressIndicator}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${SCREEN_PROGRESS[10]}%` }]} />
          </View>
        </View>

        {/* Focus panel reveal */}
        <Animated.View style={[styles.focusPanel, animatedStyle]}>
          {/* Built-from-your-answers chip */}
          <Animated.View
            entering={FadeInUp.delay(120).duration(600)}
            style={styles.chipWrap}
          >
            <View style={styles.chip}>
              <View style={styles.chipDot} />
              <Text style={styles.chipText}>Built from your answers</Text>
            </View>
          </Animated.View>

          {/* Headline */}
          <Animated.View
            entering={FadeInUp.delay(220).duration(600)}
            style={styles.messageContainer}
          >
            {renderHeadline()}
          </Animated.View>

          {/* Subtext — one-line bridge toward the personalized plan / paywall */}
          <Animated.Text
            entering={FadeInUp.delay(360).duration(600)}
            style={styles.subtext}
          >
            Your personalized plan is up next.
          </Animated.Text>
        </Animated.View>

        {/* Start Button */}
        <Animated.View
          entering={FadeInUp.delay(520).duration(600)}
          style={styles.buttonContainer}
        >
          <TouchableOpacity
            style={styles.startButton}
            onPress={handleStartPracticing}
            activeOpacity={0.85}
            accessibilityLabel="Start practicing"
            accessibilityRole="button"
          >
            <Text style={styles.startButtonText}>Start practicing</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Ember.focus,
  },
  glow: {
    position: 'absolute',
    top: -140,
    right: -90,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: Ember.ember,
    opacity: 0.12,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
  },
  progressIndicator: {
    width: '100%',
  },
  progressTrack: {
    height: 4,
    backgroundColor: Ember.line,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Ember.ember,
    borderRadius: 1000,
  },
  focusPanel: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  chipWrap: {
    marginBottom: Spacing.lg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Ember.ember,
    marginRight: 7,
  },
  chipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11.5,
    fontWeight: '600',
    color: Ember.creamMuted,
    letterSpacing: 0.2,
  },
  messageContainer: {
    marginBottom: Spacing.md,
  },
  headline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: Ember.cream,
    textAlign: 'left',
  },
  headlineText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontWeight: '600',
    color: Ember.cream,
  },
  headlineSubject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontStyle: 'italic',
    fontWeight: '600',
    color: Ember.emberBright,
  },
  headlineScore: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontWeight: '700',
    color: Ember.emberBright,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: Ember.creamMuted,
    textAlign: 'left',
    maxWidth: '90%',
  },
  buttonContainer: {
    width: '100%',
  },
  startButton: {
    backgroundColor: Ember.ember,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
    shadowColor: Ember.ember,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 6,
  },
  startButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
