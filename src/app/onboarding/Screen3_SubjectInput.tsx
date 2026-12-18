/**
 * Screen 3 - Subject Input
 *
 * User enters their subject/topic of interest with trending topic chips.
 * Awards +100 XP on button press with manual navigation.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { TRENDING_TOPICS, SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import AppButton from '@/components/AppButton';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { haptic } from '@/lib/haptics';

/** Kito's required free-text question on this step. */
export const GOAL_QUESTION = 'What do you want to learn, and why?';
const GOAL_MIN_CHARS = 8;

export default function Screen3_SubjectInput() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(3, 'subject_input');
  const { updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [subject, setSubject] = useState('');
  // Required: what they want to learn and why, in their own words.
  const [goal, setGoal] = useState('');
  const [isButtonDisabled, setIsButtonDisabled] = useState(true);

  useEffect(() => {
    setIsButtonDisabled(subject.trim().length < 2 || goal.trim().length < GOAL_MIN_CHARS);
  }, [subject, goal]);

  const handleTrendingTopic = (topic: string) => {
    haptic.select();
    setSubject(topic);
    // Provide haptic feedback
  };

  const handleContinue = () => {
    if (subject.length < 2) {
      Alert.alert('Subject Required', 'Please enter at least 2 characters for your subject.');
      return;
    }

    if (goal.trim().length < GOAL_MIN_CHARS) {
      Alert.alert('Tell Kito why', 'Write a few words about what you want to learn and why.');
      return;
    }

    updateData('subject', subject);
    updateData('learningGoal', goal.trim());
    recordOnboardingAnswer(ONBOARDING_COPY.screen3.headline, subject.trim());
    recordOnboardingAnswer(GOAL_QUESTION, goal.trim());

    // Log subject entered event
    logOnboardingEvent('ONBOARDING_SUBJECT_ENTERED', {
      [ANALYTICS_PARAMS.SUBJECT]: subject,
    }).catch(console.error);

    addXP(SCREEN_XP_VALUES[3]);
    completeScreen(3);
    router.push('/onboarding/Screen4_PainPoints');
  };

  const getButtonText = () => {
    if (subject.trim().length < 2) {
      return ONBOARDING_COPY.screen3.ctaDisabled;
    }
    if (isButtonDisabled) {
      return 'Tell Kito why first';
    }
    return ONBOARDING_COPY.screen3.cta;
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[3]} xpEarned={SCREEN_XP_VALUES[3]} />
        </View>

        {/* The mascot asks this step's question and reacts to the answer. */}
        <KitoChatRecap />
        <MascotSays text={ONBOARDING_COPY.screen3.headline} mood={subject.trim().length >= 2 ? 'cheer' : 'think'} />

        {/* Subject Input */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(400)}
          style={styles.inputContainer}
        >
          <TextInput
            style={styles.input}
            value={subject}
            onChangeText={setSubject}
            placeholder={ONBOARDING_COPY.screen3.placeholder}
            placeholderTextColor={Colors.text.tertiary}
            selectionColor={Colors.primary}
            autoCapitalize="words"
            autoFocus
            returnKeyType="next"
            accessibilityLabel="Subject input"
            accessibilityHint="Enter the subject or topic you want to master"
          />
        </Animated.View>

        {/* What they want to learn, and why (required, their own words). */}
        <Animated.View entering={FadeInUp.delay(250).duration(400)} style={styles.inputContainer}>
          <Text style={styles.trendingLabel}>{GOAL_QUESTION}</Text>
          <TextInput
            style={[styles.input, styles.goalInput]}
            value={goal}
            onChangeText={setGoal}
            placeholder="e.g. Pass my chemistry exam in May, or learn Python for a job"
            placeholderTextColor={Colors.text.tertiary}
            selectionColor={Colors.primary}
            multiline
            maxLength={300}
            accessibilityLabel="What you want to learn and why"
            testID="onboarding-goal-input"
          />
        </Animated.View>

        {/* Trending Topics */}
        <Animated.View
          entering={FadeInUp.delay(300).duration(400)}
          style={styles.trendingContainer}
        >
          <Text style={styles.trendingLabel}>Trending topics:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.trendingScroll}
          >
            {TRENDING_TOPICS.map((topic, index) => (
              <TouchableOpacity
                key={topic}
                style={styles.trendingChip}
                onPress={() => handleTrendingTopic(topic)}
                activeOpacity={0.8}
              >
                <Text style={styles.trendingChipText}>{topic}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
      </ScrollView>

      {/* Continue Button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title={getButtonText()}
          onPress={handleContinue}
          disabled={isButtonDisabled}
          style={styles.continueButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  goalInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 34,
  },
  inputContainer: {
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
  trendingContainer: {
    marginBottom: Spacing.lg,
  },
  trendingLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  trendingScroll: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  trendingChip: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  trendingChipText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '500',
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