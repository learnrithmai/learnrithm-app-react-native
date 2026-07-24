/**
 * Screen 5 - Course Generation Loading
 *
 * Shows a loading/generation process for creating the user's course.
 * First generates courses (1-100), then generates quizzes.
 * Features animated progress indicators and status messages.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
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
import { SCREEN_XP_VALUES, SCREEN_PROGRESS, ONBOARDING_COPY } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

type GenerationStage = 'courses' | 'complete' | 'quiz';

export default function Screen5_ProductDemo() {
  const insets = useSafeAreaInsets();
  const { data, addXP, completeScreen } = useGamifiedOnboarding();

  const [stage, setStage] = useState<GenerationStage>('courses');
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [showContinue, setShowContinue] = useState(false);
  const [xpAwarded, setXpAwarded] = useState(false);

  const progressWidth = useSharedValue(0);
  const fadeIn = useSharedValue(0);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: fadeIn.value,
  }));

  useEffect(() => {
    fadeIn.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    let currentProgress = 0;

    // Course generation stage
    const steps = [
      'Analyzing curriculum requirements...',
      'Gathering educational content...',
      'Structuring lesson plans...',
      'Creating practice materials...',
      'Finalizing course structure...',
    ];

    const courseInterval = setInterval(() => {
      if (currentProgress < 100) {
        currentProgress += 2;
        setProgress(currentProgress);
        progressWidth.value = withTiming(currentProgress, { duration: 100, easing: Easing.linear });

        // Update step text based on progress
        const stepIndex = Math.floor((currentProgress / 100) * steps.length);
        setCurrentStep(steps[Math.min(stepIndex, steps.length - 1)]);
      } else {
        clearInterval(courseInterval);
        setStage('complete');

        // Show completion message briefly
        setTimeout(() => {
          setStage('quiz');
          startQuizGeneration();
        }, 1000);
      }
    }, 60); // About 3 seconds to complete

    return () => clearInterval(courseInterval);
  }, []);

  const startQuizGeneration = () => {
    let quizProgress = 0;
    const quizSteps = [
      'Analyzing key concepts...',
      'Generating test questions...',
      'Creating multiple choice options...',
      'Setting difficulty levels...',
      'Finalizing quiz structure...',
    ];

    const quizInterval = setInterval(() => {
      if (quizProgress < 100) {
        quizProgress += 3;
        setProgress(quizProgress);
        progressWidth.value = withTiming(quizProgress, { duration: 100, easing: Easing.linear });

        const stepIndex = Math.floor((quizProgress / 100) * quizSteps.length);
        setCurrentStep(quizSteps[Math.min(stepIndex, quizSteps.length - 1)]);
      } else {
        clearInterval(quizInterval);
        setCurrentStep('✨ Course and quiz ready!');

        // Award XP and show continue button
        setTimeout(() => {
          if (!xpAwarded) {
            addXP(SCREEN_XP_VALUES[5]);
            setXpAwarded(true);
          }
          setShowContinue(true);
        }, 500);
      }
    }, 90); // About 3 seconds to complete
  };

  const handleContinue = () => {
    completeScreen(5);
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 5,
      [ANALYTICS_PARAMS.STEP_NAME]: 'ProductDemo',
    }).catch(console.error);
    router.push('/onboarding/Screen6_GoalSetting');
  };

  const getSubject = () => data.subject || 'your subject';
  const getStageTitle = () => {
    switch (stage) {
      case 'courses':
        return 'Generating your course...';
      case 'complete':
        return 'Course generated! ✓';
      case 'quiz':
        return 'Creating practice quizzes...';
      default:
        return '';
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[5]} xpEarned={SCREEN_XP_VALUES[5]} showXP />
        </View>

        {/* Header */}
        <Animated.View style={[styles.header, fadeStyle]}>
          <View style={styles.emojiContainer}>
            <Text style={styles.emoji}>⚡</Text>
          </View>
          <Text style={styles.title}>
            {getStageTitle()}
          </Text>
          <Text style={styles.subject}>
            {getSubject()}
          </Text>
        </Animated.View>

        {/* Progress Section */}
        <Animated.View style={[styles.progressSection, fadeStyle]}>
          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarTrack}>
              <Animated.View style={[styles.progressBarFill, progressStyle]} />
            </View>
            <Text style={styles.progressText}>{progress}%</Text>
          </View>

          {/* Current Step */}
          <Animated.View
            entering={FadeInUp.duration(400)}
            style={styles.stepContainer}
          >
            <Text style={styles.stepEmoji}>📝</Text>
            <Text style={styles.stepText}>{currentStep}</Text>
          </Animated.View>

          {/* Status Cards */}
          <View style={styles.statusCards}>
            <View style={[styles.statusCard, stage === 'courses' || stage === 'complete' ? styles.activeCard : styles.inactiveCard]}>
              <Text style={styles.statusEmoji}>📚</Text>
              <Text style={styles.statusText}>Course Generation</Text>
              <Text style={styles.statusSubtext}>
                {stage === 'courses' ? 'In progress...' : stage === 'complete' ? 'Complete ✓' : 'Pending'}
              </Text>
            </View>

            <View style={[styles.statusCard, stage === 'quiz' && progress < 100 ? styles.activeCard : progress === 100 ? styles.completedCard : styles.inactiveCard]}>
              <Text style={styles.statusEmoji}>✅</Text>
              <Text style={styles.statusText}>Quiz Creation</Text>
              <Text style={styles.statusSubtext}>
                {stage === 'quiz' && progress < 100 ? 'In progress...' : progress === 100 ? 'Complete ✓' : 'Pending'}
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Continue Button */}
        {showContinue && (
          <Animated.View
            entering={FadeInUp.duration(400)}
            style={styles.buttonContainer}
          >
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleContinue}
              activeOpacity={0.8}
              accessibilityLabel={ONBOARDING_COPY.screen5.cta}
              accessibilityRole="button"
            >
              <Text style={styles.continueButtonText}>
                {ONBOARDING_COPY.screen5.cta}
              </Text>
              <Text style={styles.continueButtonArrow}>→</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  xpBarContainer: {
    marginBottom: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  emojiContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  emoji: {
    fontSize: 40,
  },
  title: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 20,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
    fontWeight: '600',
  },
  subject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  progressSection: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  progressBarContainer: {
    marginBottom: Spacing.lg,
  },
  progressBarTrack: {
    height: 12,
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: 1000,
  },
  progressText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 24,
    fontWeight: '700',
    color: Colors.secondary,
    textAlign: 'center',
  },
  stepContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  stepEmoji: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  stepText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    flex: 1,
    fontWeight: '500',
  },
  statusCards: {
    gap: Spacing.md,
  },
  statusCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  activeCard: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  completedCard: {
    borderColor: Colors.secondary,
    backgroundColor: `${Colors.secondary}15`,
  },
  inactiveCard: {
    opacity: 0.5,
  },
  statusEmoji: {
    fontSize: 28,
    marginRight: Spacing.md,
  },
  statusText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    flex: 1,
  },
  statusSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  buttonContainer: {
    paddingBottom: Spacing.xl,
  },
  continueButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    flexDirection: 'row',
    gap: Spacing.sm,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  continueButtonArrow: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 20,
    color: Colors.background.secondary,
    fontWeight: '700',
  },
});