/**
 * Quiz Completion Animations Component
 *
 * Comprehensive animation package for quiz completion:
 * - Success celebration with trophy
 * - Score counting animation
 * - Confetti effects
 * - Progress bar animations
 * - Coordinated animation sequence
 * - Performance-based visual feedback
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { QuizConfetti } from './QuizConfetti';
import { QuizSuccessAnimation } from './QuizSuccessAnimation';
import { QuizScoreCelebration } from './QuizScoreCelebration';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { Colors, Spacing } from '@/styles/theme';

interface QuizCompletionAnimationsProps {
  score?: number;
  totalQuestions?: number;
  accuracy?: number;
  timeTaken?: number;
  showConfetti?: boolean;
  showSuccessAnimation?: boolean;
  showScoreCelebration?: boolean;
  showProgressBars?: boolean;
  autoStart?: boolean;
  onAnimationComplete?: () => void;
  testID?: string;
}

export function QuizCompletionAnimations({
  score = 0,
  totalQuestions = 0,
  accuracy = 0,
  timeTaken = 0,
  showConfetti = true,
  showSuccessAnimation = true,
  showScoreCelebration = true,
  showProgressBars = true,
  autoStart = true,
  onAnimationComplete,
  testID = 'quiz-completion-animations',
}: QuizCompletionAnimationsProps) {
  const insets = useSafeAreaInsets();
  const [animationPhase, setAnimationPhase] = useState<number>(0);
  const [hasTriggeredHaptics, setHasTriggeredHaptics] = useState(false);
  const animationCompleteRef = useRef(false);

  useEffect(() => {
    if (autoStart && !hasTriggeredHaptics) {
      triggerHaptics();
      setHasTriggeredHaptics(true);
      startAnimationSequence();
    }
  }, [autoStart]);

  const triggerHaptics = async () => {
    try {
      // Success haptic pattern
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      );
    } catch (error) {
      // Silently fail if haptics aren't available
    }
  };

  const startAnimationSequence = () => {
    // Phase 1: Initial success (immediate)
    setAnimationPhase(1);

    // Phase 2: Score celebration (500ms delay)
    setTimeout(() => {
      setAnimationPhase(2);
    }, 500);

    // Phase 3: Full reveal (1000ms delay)
    setTimeout(() => {
      setAnimationPhase(3);
    }, 1000);

    // Animation complete (2500ms total)
    setTimeout(() => {
      animationCompleteRef.current = true;
      if (onAnimationComplete) {
        onAnimationComplete();
      }
    }, 2500);
  };

  const getPerformanceLevel = () => {
    if (accuracy >= 90) return 'excellent';
    if (accuracy >= 75) return 'great';
    if (accuracy >= 60) return 'good';
    return 'needs-work';
  };

  const performanceLevel = getPerformanceLevel();
  const progressPercentage = totalQuestions > 0 ? (score / totalQuestions) * 100 : 0;
  const accuracyPercentage = accuracy;
  const timeProgress = Math.min((timeTaken / 300) * 100, 100); // Normalize to 5 minutes

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: insets.bottom + Spacing.xl },
      ]}
      testID={testID}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Confetti Overlay */}
        {showConfetti && animationPhase >= 1 && (
          <QuizConfetti
            config={{
              particleCount: performanceLevel === 'excellent' ? 150 : 100,
              duration: 3000,
            }}
            autoStart={true}
          />
        )}

        {/* Success Animation */}
        {showSuccessAnimation && animationPhase >= 1 && (
          <QuizSuccessAnimation
            score={score}
            totalQuestions={totalQuestions}
            accuracy={accuracy}
            showTrophy={performanceLevel === 'excellent' || performanceLevel === 'great'}
            showMessage={true}
            autoStart={true}
          />
        )}

        {/* Score Celebration */}
        {showScoreCelebration && animationPhase >= 2 && (
          <View style={styles.section}>
            <QuizScoreCelebration
              score={score}
              totalQuestions={totalQuestions}
              showIcon={true}
              showProgress={false}
              autoStart={true}
            />
          </View>
        )}

        {/* Progress Bars */}
        {showProgressBars && animationPhase >= 3 && (
          <View style={styles.section}>
            <AnimatedProgressBar
              progress={progressPercentage}
              height={12}
              showLabel={true}
              colorStart={Colors.primary}
              colorEnd={Colors.secondary}
              duration={1500}
              delay={1000}
            />

            <View style={styles.spacer} />

            <AnimatedProgressBar
              progress={accuracyPercentage}
              height={10}
              showLabel={true}
              colorStart={Colors.secondary}
              colorEnd={Colors.warning}
              duration={1500}
              delay={1200}
            />

            <View style={styles.spacer} />

            <AnimatedProgressBar
              progress={timeProgress}
              height={8}
              showLabel={false}
              colorStart={Colors.primary}
              colorEnd={Colors.warning}
              duration={1500}
              delay={1400}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  section: {
    marginVertical: Spacing.lg,
  },
  spacer: {
    height: Spacing.md,
  },
});
