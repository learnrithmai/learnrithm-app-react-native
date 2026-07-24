/**
 * Screen 7 - Social Proof
 *
 * Auto-scrolling testimonials carousel with stats.
 * Awards +50 XP with manual navigation.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeInUp,
  runOnJS,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { TESTIMONIALS, SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function Screen7_SocialProof() {
  const insets = useSafeAreaInsets();
  const { addXP, completeScreen } = useGamifiedOnboarding();
  const [currentTestimonialIndex, setCurrentTestimonialIndex] = useState(0);

  const scrollRef = useRef<ScrollView>(null);

  // Auto-scroll testimonials
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonialIndex((prev) => {
        const nextIndex = (prev + 1) % TESTIMONIALS.length;
        // Scroll to next testimonial
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            x: nextIndex * (SCREEN_WIDTH - Spacing.xl * 2),
            animated: true,
          });
        }
        return nextIndex;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const handleContinue = () => {
    addXP(SCREEN_XP_VALUES[7]);
    completeScreen(7);
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 7,
      [ANALYTICS_PARAMS.STEP_NAME]: 'SocialProof',
    }).catch(console.error);
    router.push('/onboarding/Screen8_NameInput');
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
          <XPBar progress={SCREEN_PROGRESS[7]} xpEarned={SCREEN_XP_VALUES[7]} />
        </View>

        {/* Rithm Placeholder */}
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>👥</Text>
          </View>
        </View>

        {/* Headline */}
        <Animated.Text
          entering={FadeInUp.delay(100).duration(400)}
          style={styles.headline}
        >
          {ONBOARDING_COPY.screen7.headline}
        </Animated.Text>

        {/* Testimonials Carousel */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(400)}
          style={styles.testimonialsContainer}
        >
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.testimonialsScroll}
          >
            {TESTIMONIALS.map((testimonial, index) => (
              <View key={index} style={styles.testimonialCard}>
                <Text style={styles.testimonialQuote}>
                  &ldquo;{testimonial.quote}&rdquo;
                </Text>
                <Text style={styles.testimonialAuthor}>
                  — {testimonial.author}
                </Text>
                <Text style={styles.testimonialInstitution}>
                  {testimonial.institution}
                </Text>
              </View>
            ))}
          </ScrollView>

          {/* Carousel Dots */}
          <View style={styles.carouselDots}>
            {TESTIMONIALS.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  index === currentTestimonialIndex && styles.activeDot,
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {/* Stats Row */}
        <Animated.View
          entering={FadeInUp.delay(300).duration(400)}
          style={styles.statsRow}
        >
          <Text style={styles.statsText}>{ONBOARDING_COPY.screen7.stats}</Text>
        </Animated.View>
      </ScrollView>

      {/* Continue Button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={styles.continueButton}
          onPress={handleContinue}
          activeOpacity={0.8}
          accessibilityLabel={ONBOARDING_COPY.screen7.cta}
          accessibilityRole="button"
        >
          <Text style={styles.continueButtonText}>
            {ONBOARDING_COPY.screen7.cta}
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
    marginBottom: Spacing.xl,
    lineHeight: 34,
  },
  testimonialsContainer: {
    marginBottom: Spacing.lg,
  },
  testimonialsScroll: {
    marginBottom: Spacing.sm,
  },
  testimonialCard: {
    width: SCREEN_WIDTH - Spacing.xl * 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    marginLeft: Spacing.md,
    marginRight: Spacing.md,
  },
  testimonialQuote: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    lineHeight: 24,
  },
  testimonialAuthor: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  testimonialInstitution: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  carouselDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.ui.divider,
  },
  activeDot: {
    backgroundColor: Colors.primary,
  },
  statsRow: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  statsText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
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
  continueButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});