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
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { TRENDING_TOPICS, SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

export default function Screen3_SubjectInput() {
  const insets = useSafeAreaInsets();
  const { updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [subject, setSubject] = useState('');
  const [isButtonDisabled, setIsButtonDisabled] = useState(true);

  useEffect(() => {
    setIsButtonDisabled(subject.length < 2);
  }, [subject]);

  const handleTrendingTopic = (topic: string) => {
    setSubject(topic);
    // Provide haptic feedback
  };

  const handleContinue = () => {
    if (subject.length < 2) {
      Alert.alert('Subject Required', 'Please enter at least 2 characters for your subject.');
      return;
    }

    updateData('subject', subject);

    // Log subject entered event
    logOnboardingEvent('ONBOARDING_SUBJECT_ENTERED', {
      [ANALYTICS_PARAMS.SUBJECT]: subject,
    }).catch(console.error);

    addXP(SCREEN_XP_VALUES[3]);
    completeScreen(3);
    router.push('/onboarding/Screen4_PainPoints');
  };

  const getButtonText = () => {
    if (isButtonDisabled) {
      return ONBOARDING_COPY.screen3.ctaDisabled;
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

        {/* Rithm Placeholder */}
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>📚</Text>
          </View>
        </View>

        {/* Headline */}
        <Animated.Text
          entering={FadeInUp.delay(100).duration(400)}
          style={styles.headline}
        >
          {ONBOARDING_COPY.screen3.headline}
        </Animated.Text>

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
            returnKeyType="done"
            onSubmitEditing={handleContinue}
            accessibilityLabel="Subject input"
            accessibilityHint="Enter the subject or topic you want to master"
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
        <TouchableOpacity
          style={[
            styles.continueButton,
            isButtonDisabled && styles.continueButtonDisabled,
          ]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={isButtonDisabled}
          accessibilityLabel={getButtonText()}
          accessibilityRole="button"
          accessibilityState={{ disabled: isButtonDisabled }}
        >
          <Text
            style={[
              styles.continueButtonText,
              isButtonDisabled && styles.continueButtonDisabledText,
            ]}
          >
            {getButtonText()}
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
    minHeight: 56,
    textAlign: 'center',
  },
  trendingContainer: {
    marginBottom: Spacing.lg,
  },
  trendingLabel: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
});