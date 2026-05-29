/**
 * Screen 10 - Course Ready
 *
 * Shows personalized message that the user's course is ready.
 * Displays the selected subject and a "Start practicing" button.
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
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
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logOnboardingEvent } from '@/services/analytics';

export default function Screen10_CourseReady() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const [isLoading, setIsLoading] = useState(false);

  // Animation values
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // Trigger animations on mount
  useEffect(() => {
    scale.value = withSpring(1, {
      damping: 15,
      stiffness: 150,
      mass: 1,
    });
    opacity.value = withTiming(1, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  // Ensure onboarding is marked complete
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');

        // Log onboarding completed event
        await logOnboardingEvent('ONBOARDING_COMPLETED').catch(console.error);

        console.log('[Onboarding] Marked as complete at course ready screen');
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };

    markOnboardingComplete();
  }, []);

  const handleStartPracticing = () => {
    setIsLoading(true);
    setTimeout(() => {
      router.push('/onboarding/Screen11_Reviews');
    }, 300);
  };

  const getSubject = () => gamifiedData.subject || 'your subject';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* Progress Indicator (no XP, just progress) */}
        <View style={styles.progressIndicator}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${SCREEN_PROGRESS[10]}%` }]} />
          </View>
        </View>
        {/* Animated Celebration */}
        <Animated.View style={[styles.celebrationContainer, animatedStyle]}>
          <View style={styles.emojiContainer}>
            <Text style={styles.emoji}>🎉</Text>
          </View>
        </Animated.View>

        {/* Main Message */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(600)}
          style={styles.messageContainer}
        >
          <Text style={styles.headline}>
            Your course on
          </Text>
          <Text style={styles.subject}>
            {getSubject()}
          </Text>
          <Text style={styles.headline}>
            is ready!
          </Text>
        </Animated.View>

        {/* Subtext */}
        <Animated.Text
          entering={FadeInUp.delay(400).duration(600)}
          style={styles.subtext}
        >
          Start practicing now and track your progress
        </Animated.Text>

        {/* Start Button */}
        <Animated.View
          entering={FadeInUp.delay(600).duration(600)}
          style={styles.buttonContainer}
        >
          <TouchableOpacity
            style={styles.startButton}
            onPress={handleStartPracticing}
            activeOpacity={0.8}
            disabled={isLoading}
            accessibilityLabel="Start practicing"
            accessibilityRole="button"
          >
            {isLoading ? (
              <ActivityIndicator color={Colors.background.secondary} size="small" />
            ) : (
              <Text style={styles.startButtonText}>
                Start practicing
              </Text>
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  progressIndicator: {
    width: '100%',
    marginBottom: Spacing.xl,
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
  celebrationContainer: {
    marginBottom: Spacing.xl,
  },
  emojiContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  emoji: {
    fontSize: 64,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  headline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 24,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 32,
  },
  subject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.primary,
    textAlign: 'center',
    marginVertical: Spacing.xs,
    lineHeight: 40,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  buttonContainer: {
    width: '100%',
  },
  startButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  startButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});