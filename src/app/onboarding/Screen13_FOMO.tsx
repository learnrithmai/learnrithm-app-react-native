/**
 * Screen 13 - FOMO (Fear Of Missing Out)
 *
 * Shows user what they'll achieve through a real student success story
 * Feels personal and authentic, not AI-generated
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function Screen13_FOMO() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const [isLoading, setIsLoading] = useState(false);

  // Animation values
  const fadeValue = useSharedValue(0);
  const slideValue = useSharedValue(30);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: fadeValue.value,
  }));

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideValue.value }],
    opacity: fadeValue.value,
  }));

  // Trigger animations
  useEffect(() => {
    fadeValue.value = withTiming(1, {
      duration: 800,
      easing: Easing.out(Easing.cubic),
    });
    slideValue.value = withTiming(0, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  const getSubject = () => gamifiedData.subject || 'your subject';

  const handleGetStarted = () => {
    setIsLoading(true);
    setTimeout(() => {
      router.push('/onboarding/Screen12_Paywall');
    }, 300);
  };

  const markOnboardingComplete = async () => {
    try {
      await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
      console.log('[Onboarding] Marked as complete at FOMO screen');
    } catch (error) {
      console.error('[Onboarding] Failed to mark completion:', error);
    }
  };

  useEffect(() => {
    markOnboardingComplete();
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Indicator */}
        <View style={styles.progressIndicator}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${SCREEN_PROGRESS[13]}%` }]} />
          </View>
        </View>

        {/* Main Content */}
        <Animated.View
          style={[styles.content, slideStyle]}
        >
          {/* Personal Story */}
          <Animated.Text
            entering={FadeInUp.duration(600)}
            style={styles.storyText}
          >
            I was struggling with {getSubject()} last semester.
            {'\n\n'}I tried everything - extra classes, tutoring, reading the textbook twice.
            {'\n\n'}Nothing seemed to work.
            {'\n\n'}Then I found Learnrithm.
          </Animated.Text>

          {/* Timeline */}
          <Animated.View
            entering={FadeInUp.duration(600).delay(400)}
            style={styles.timeline}
          >
            <View style={styles.timelineItem}>
              <View style={styles.timelineDot} />
              <Text style={styles.timelineDate}>Week 1</Text>
              <Text style={styles.timelineText}>
                Started getting {getSubject()} problems right that I used to miss
              </Text>
            </View>

            <View style={styles.timelineItem}>
              <View style={styles.timelineDot} />
              <Text style={styles.timelineDate}>Week 3</Text>
              <Text style={styles.timelineText}>
                Midterm came around. I was actually prepared instead of panicking
              </Text>
            </View>

            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, styles.timelineDotLast]} />
              <Text style={styles.timelineDate}>Finals</Text>
              <Text style={styles.timelineText}>
                Got the highest grade in the class. My professor actually asked me how I did it.
              </Text>
            </View>
          </Animated.View>

          {/* Real Result */}
          <Animated.View
            entering={FadeInUp.duration(600).delay(800)}
            style={styles.resultBox}
          >
            <Text style={styles.resultTitle}>This wasn't a one-time thing</Text>
            <Text style={styles.resultText}>
              The more I used it, the better I got. I went from getting C's to consistently scoring in the 90s.{'\n\n'}Now exams don't stress me out anymore because I know I'm prepared.
            </Text>
          </Animated.View>

          {/* Simple CTA */}
          <Animated.View
            entering={FadeInUp.duration(600).delay(1000)}
            style={[styles.ctaSection, { paddingBottom: insets.bottom }]}
          >
            <Text style={styles.ctaText}>
              That could be you too
            </Text>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={handleGetStarted}
              activeOpacity={0.8}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={Colors.background.secondary} size="small" />
              ) : (
                <Text style={styles.ctaButtonText}>
                  Try {getSubject()} for yourself
                </Text>
              )}
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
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
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  progressIndicator: {
    width: '100%',
    marginBottom: Spacing.lg,
  },
  progressTrack: {
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 1000,
  },
  content: {
    marginBottom: Spacing.xl,
  },
  storyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
    lineHeight: 28,
    marginBottom: Spacing.xl,
  },
  timeline: {
    marginBottom: Spacing.xl,
  },
  timelineItem: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    marginRight: Spacing.md,
    marginTop: 6,
  },
  timelineDotLast: {
    backgroundColor: Colors.secondary,
  },
  timelineDate: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: Colors.text.secondary,
    marginRight: Spacing.md,
    marginTop: 6,
    minWidth: 60,
  },
  timelineText: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  resultBox: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderLeftWidth: 3,
    borderStyle: 'solid',
    borderLeftColor: Colors.primary,
  },
  resultTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  resultText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.secondary,
    lineHeight: 22,
  },
  ctaSection: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  ctaText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  ctaButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    minWidth: 200,
  },
  ctaButtonText: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.background.secondary,
  },
});