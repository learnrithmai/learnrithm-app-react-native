/**
 * Screen 2 - Study Level
 *
 * User selects their current study level/institution type.
 * Awards +75 XP on selection with auto-advance.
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
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import {
  STUDY_LEVEL_OPTIONS,
  SCREEN_XP_VALUES,
  SCREEN_PROGRESS,
  ONBOARDING_COPY,
} from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';

export default function Screen2_StudyLevel() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(2, 'study_level');
  const { updateData, addXP, completeScreen } = useGamifiedOnboarding();
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [showXPFloat, setShowXPFloat] = useState(false);

  // XP float animation
  const xpFloatY = useSharedValue(0);
  const xpFloatOpacity = useSharedValue(1);

  const xpFloatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: xpFloatY.value }],
    opacity: xpFloatOpacity.value,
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

  const handleLevelSelect = (levelId: string) => {
    if (selectedLevel) return;

    setSelectedLevel(levelId);
    updateData('studyLevel', levelId);
    addXP(SCREEN_XP_VALUES[2]);
    triggerXPFloat();

    setTimeout(() => {
      completeScreen(2);
      logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
        [ANALYTICS_PARAMS.STEP_NUMBER]: 2,
        [ANALYTICS_PARAMS.STEP_NAME]: 'StudyLevel',
      }).catch(console.error);
      router.push('/onboarding/Screen3_SubjectInput');
    }, 350);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Row with Back Button and XP Bar */}
        <View style={styles.topHeaderTitle}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.6}
            accessibilityLabel="Go back"
            accessibilityRole="button"
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={Colors.text.primary}
            />
          </TouchableOpacity>
          <View style={styles.xpBarContainer}>
            <XPBar
              progress={SCREEN_PROGRESS[2]}
              xpEarned={SCREEN_XP_VALUES[2]}
            />
            {showXPFloat && (
              <Animated.View style={[styles.xpFloat, xpFloatStyle]}>
                <Text style={styles.xpFloatText}>
                  +{SCREEN_XP_VALUES[2]} XP
                </Text>
              </Animated.View>
            )}
          </View>
        </View>

        {/* Rithm Placeholder */}
        <View style={styles.rithmPlaceholder}>
          <View style={styles.rithmCircle}>
            <Text style={styles.rithmEmoji}>🎓</Text>
          </View>
        </View>

        {/* Headline */}
        <Animated.Text
          entering={FadeInUp.delay(100).duration(400)}
          style={styles.headline}
        >
          {ONBOARDING_COPY.screen2.headline}
        </Animated.Text>

        {/* Study Level Options Grid */}
        <View style={styles.optionsGrid}>
          {STUDY_LEVEL_OPTIONS.map((option, index) => (
            <Animated.View
              key={option.id}
              entering={FadeInUp.delay(200 + index * 80).duration(400)}
              style={styles.gridItem}
            >
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  selectedLevel === option.id && styles.selectedCard,
                ]}
                onPress={() => handleLevelSelect(option.id)}
                activeOpacity={0.8}
                disabled={!!selectedLevel}
                accessibilityLabel={option.label}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedLevel === option.id }}
              >
                <View style={styles.optionContent}>
                  <Text style={styles.emoji}>{option.emoji}</Text>
                  <View style={styles.optionTextContainer}>
                    <Text style={styles.optionLabel}>{option.label}</Text>
                    {option.sublabel && (
                      <Text style={styles.optionSublabel}>
                        {option.sublabel}
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            </Animated.View>
          ))}
        </View>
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
  topHeaderTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  backButton: {
    padding: Spacing.xs,
    marginRight: Spacing.sm,
    marginLeft: -Spacing.xs,
  },
  xpBarContainer: {
    flex: 1,
    paddingTop: 10,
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
    minHeight: 120, // Increased height for better proportions
  },
  selectedCard: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  optionContent: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emoji: {
    fontSize: 28,
  },
  optionTextContainer: {
    alignItems: 'center',
  },
  optionLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    textAlign: 'center',
  },
  optionSublabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});
