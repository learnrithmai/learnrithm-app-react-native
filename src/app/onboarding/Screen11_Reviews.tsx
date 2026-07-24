/**
 * Screen 11 - Reviews
 *
 * Shows student testimonials and reviews.
 * Features a "Continue" button to proceed to paywall.
 */

import React, { useState, useRef, useEffect } from 'react';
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
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const REVIEWS = [
  {
    quote: "I went from a D to a B+ in Economics in 6 weeks.",
    author: 'Sarah',
    institution: 'University of Manchester',
    rating: 5,
  },
  {
    quote: "Generated my entire SAT prep course in one night.",
    author: 'Michael',
    institution: 'High School Senior',
    rating: 5,
  },
  {
    quote: "The quiz feature caught things I'd completely forgotten.",
    author: 'Emma',
    institution: 'Harvard Year 2',
    rating: 5,
  },
  {
    quote: "Finally found a study method that actually works for me.",
    author: 'David',
    institution: 'MIT Sophomore',
    rating: 5,
  },
  {
    quote: "My exam scores improved by 30% in just one month.",
    author: 'Lisa',
    institution: 'Stanford Freshman',
    rating: 5,
  },
];

export default function Screen11_Reviews() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  // Auto-scroll reviews
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentReviewIndex((prev) => {
        const nextIndex = (prev + 1) % REVIEWS.length;
        // Scroll to next review
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            x: nextIndex * (SCREEN_WIDTH - Spacing.xl * 2),
            animated: true,
          });
        }
        return nextIndex;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handleContinue = () => {
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 11,
      [ANALYTICS_PARAMS.STEP_NAME]: 'Reviews',
    }).catch(console.error);
    router.push('/onboarding/Screen13_FOMO');
  };

  const getSubject = () => gamifiedData.subject || 'your subject';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Progress Indicator */}
      <View style={styles.progressIndicator}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${SCREEN_PROGRESS[11]}%` }]} />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View
          entering={FadeInUp.delay(100).duration(400)}
          style={styles.header}
        >
          <View style={styles.headerEmojiContainer}>
            <Text style={styles.headerEmoji}>⭐</Text>
          </View>
          <Text style={styles.headline}>
            Students love learning
          </Text>
          <Text style={styles.subject}>
            {getSubject()}
          </Text>
          <Text style={styles.headline}>
            with Learnrithm
          </Text>
        </Animated.View>

        {/* Reviews Carousel */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(400)}
          style={styles.reviewsContainer}
        >
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.reviewsScroll}
          >
            {REVIEWS.map((review, index) => (
              <View key={index} style={styles.reviewCard}>
                {/* Stars */}
                <View style={styles.starsContainer}>
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Text key={i} style={styles.star}>⭐</Text>
                  ))}
                </View>

                {/* Quote */}
                <Text style={styles.reviewQuote}>
                  &ldquo;{review.quote}&rdquo;
                </Text>

                {/* Author */}
                <View style={styles.authorContainer}>
                  <Text style={styles.reviewAuthor}>
                    {review.author}
                  </Text>
                  <Text style={styles.reviewInstitution}>
                    {review.institution}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Carousel Dots */}
          <View style={styles.carouselDots}>
            {REVIEWS.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  index === currentReviewIndex && styles.activeDot,
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {/* Stats */}
        <Animated.View
          entering={FadeInUp.delay(300).duration(400)}
          style={styles.statsContainer}
        >
          <View style={styles.statRow}>
            <Text style={styles.statNumber}>100k+</Text>
            <Text style={styles.statLabel}>Happy Students</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statNumber}>4.8</Text>
            <Text style={styles.statLabel}>App Store Rating</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statNumber}>20M+</Text>
            <Text style={styles.statLabel}>Courses Generated</Text>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Continue Button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={styles.continueButton}
          onPress={handleContinue}
          activeOpacity={0.8}
          accessibilityLabel="Continue"
          accessibilityRole="button"
        >
          <Text style={styles.continueButtonText}>
            Continue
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
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  headerEmojiContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  headerEmoji: {
    fontSize: 32,
  },
  headline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 20,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 28,
  },
  subject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.primary,
    textAlign: 'center',
    marginVertical: Spacing.xs,
  },
  reviewsContainer: {
    marginBottom: Spacing.xl,
  },
  reviewsScroll: {
    marginBottom: Spacing.sm,
  },
  reviewCard: {
    width: SCREEN_WIDTH - Spacing.xl * 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    marginLeft: Spacing.md,
    marginRight: Spacing.md,
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  starsContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  star: {
    fontSize: 20,
    marginRight: 4,
  },
  reviewQuote: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.lg,
    lineHeight: 24,
  },
  authorContainer: {
    alignItems: 'flex-start',
  },
  reviewAuthor: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  reviewInstitution: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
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
  statsContainer: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  statNumber: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.primary,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
    shadowColor: Colors.ui.shadow,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 4,
  },
  continueButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  progressIndicator: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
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
});