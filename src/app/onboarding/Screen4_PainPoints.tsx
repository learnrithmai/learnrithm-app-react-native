/**
 * Screen 4 - Pain Points (Multi-Select)
 *
 * User selects multiple pain points they experience.
 * Awards +75 XP on button press with manual navigation.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { PAIN_POINTS, SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

export default function Screen4_PainPoints() {
  const insets = useSafeAreaInsets();
  const { data, updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [selectedPainPoints, setSelectedPainPoints] = useState<string[]>([]);
  const [isButtonDisabled, setIsButtonDisabled] = useState(true);

  useEffect(() => {
    setIsButtonDisabled(selectedPainPoints.length === 0);
  }, [selectedPainPoints]);

  const handlePainPointToggle = (pointId: string) => {
    setSelectedPainPoints((prev) => {
      const newSelection = prev.includes(pointId)
        ? prev.filter((id) => id !== pointId)
        : [...prev, pointId];
      updateData('painPoints', newSelection);
      return newSelection;
    });
  };

  const handleContinue = () => {
    if (selectedPainPoints.length === 0) {
      return;
    }

    addXP(SCREEN_XP_VALUES[4]);
    completeScreen(4);
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 4,
      [ANALYTICS_PARAMS.STEP_NAME]: 'PainPoints',
    }).catch(console.error);
    router.push('/onboarding/Screen5_ProductDemo');
  };

  const getSubject = () => data.subject || 'your subject';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[4]} xpEarned={SCREEN_XP_VALUES[4]} />
        </View>

        {/* Rithm Placeholder */}
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>😩</Text>
          </View>
        </View>

        {/* Headline */}
        <Animated.Text
          entering={FadeInUp.delay(100).duration(400)}
          style={styles.headline}
        >
          {ONBOARDING_COPY.screen4.headline.replace('{subject}', getSubject())}
        </Animated.Text>

        {/* Instructions */}
        <Animated.Text
          entering={FadeInUp.delay(200).duration(400)}
          style={styles.instructions}
        >
          {ONBOARDING_COPY.screen4.instructions}
        </Animated.Text>

        {/* Pain Points Options Grid */}
        <View style={styles.optionsGrid}>
          {PAIN_POINTS.map((option, index) => {
            const isSelected = selectedPainPoints.includes(option.id);
            return (
              <Animated.View
                key={option.id}
                entering={FadeInUp.delay(300 + index * 60).duration(400)}
                style={styles.gridItem}
              >
                <TouchableOpacity
                  style={[
                    styles.optionCard,
                    isSelected && styles.selectedCard,
                  ]}
                  onPress={() => handlePainPointToggle(option.id)}
                  activeOpacity={0.8}
                  accessibilityLabel={option.label}
                  accessibilityRole="checkbox"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.optionContent}>
                    <Text style={styles.emoji}>{option.emoji}</Text>
                    <View style={styles.optionTextContainer}>
                      <Text
                        style={[
                          styles.optionLabel,
                          isSelected && styles.selectedLabel,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkmark}>
                        <Text style={styles.checkmarkText}>✓</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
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
          accessibilityLabel={ONBOARDING_COPY.screen4.cta}
          accessibilityRole="button"
          accessibilityState={{ disabled: isButtonDisabled }}
        >
          <Text
            style={[
              styles.continueButtonText,
              isButtonDisabled && styles.continueButtonDisabledText,
            ]}
          >
            {ONBOARDING_COPY.screen4.cta}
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
    marginBottom: Spacing.sm,
    lineHeight: 34,
  },
  instructions: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: -Spacing.md, // Negative margin to account for marginBottom
  },
  gridItem: {
    width: '48%',
    marginBottom: Spacing.md, // Consistent bottom margin
  },
  optionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    minHeight: 100, // Increased height for better proportions
  },
  selectedCard: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emoji: {
    fontSize: 24,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  selectedLabel: {
    color: Colors.primary,
    fontWeight: '600',
  },
  checkmark: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmarkText: {
    color: Colors.background.secondary,
    fontSize: 12,
    fontWeight: '700',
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