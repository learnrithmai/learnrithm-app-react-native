/**
 * Final Quiz Trigger Component
 *
 * Detects when all course topics are completed and triggers the comprehensive final quiz.
 * Shows prompts and handles navigation to the final quiz screen.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  ZoomIn,
} from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { progressTracking } from '@/services/progressTracking';

interface FinalQuizTriggerProps {
  courseId: string;
  visible?: boolean;
  autoTrigger?: boolean;
}

export default function FinalQuizTrigger({
  courseId,
  visible = false,
  autoTrigger = false,
}: FinalQuizTriggerProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showPrompt, setShowPrompt] = useState(visible);
  const [shouldTrigger, setShouldTrigger] = useState(false);
  const [loading, setLoading] = useState(false);
  const [courseData, setCourseData] = useState<{
    totalTopics: number;
    completedTopics: number;
    overallProgress: number;
  } | null>(null);

  useEffect(() => {
    const checkFinalQuizEligibility = async () => {
      if (!courseId || !autoTrigger) return;

      try {
        setLoading(true);
        const triggerQuiz = await progressTracking.shouldTriggerFinalQuiz(courseId);

        if (triggerQuiz) {
          // Get course progress data
          const progress = await progressTracking.getOverallProgress(courseId);

          // Only show the modal if there are actual topics and some progress
          if (progress && progress.totalTopics > 0 && progress.completedTopics > 0) {
            setCourseData({
              totalTopics: progress.totalTopics,
              completedTopics: progress.completedTopics,
              overallProgress: progress.overallProgress,
            });

            // Only show if actually completed (not just errors)
            if (progress.completedTopics >= progress.totalTopics) {
              setShouldTrigger(true);
              setShowPrompt(true);
            }
          } else {
            console.log('[FinalQuizTrigger] Not showing modal - no valid progress data');
          }
        }
      } catch (error) {
        console.error('Error checking final quiz eligibility:', error);
        // Don't show modal on error
      } finally {
        setLoading(false);
      }
    };

    checkFinalQuizEligibility();
  }, [courseId, autoTrigger]);

  const handleStartFinalQuiz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setShowPrompt(false);
    router.push(`/course/comprehensive-quiz/${courseId}`);
  };

  const handleLater = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
  };

  if (!showPrompt || loading) {
    return null;
  }

  return (
    <Modal
      visible={showPrompt}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      <View style={[styles.overlay, { paddingTop: insets.top }]}>
        <Animated.View
          entering={FadeIn.duration(300)}
          style={styles.container}
        >
          <Animated.View
            entering={ZoomIn.delay(200).duration(400)}
            style={styles.iconContainer}
          >
            <Ionicons name="trophy" size={48} color={Colors.warning} />
          </Animated.View>

          <Animated.Text
            entering={FadeInDown.delay(400).duration(400)}
            style={styles.title}
          >
            All Topics Completed!
          </Animated.Text>

          <Animated.Text
            entering={FadeInDown.delay(600).duration(400)}
            style={styles.subtitle}
          >
            You've completed all {courseData?.totalTopics || 0} topics. Ready for the final comprehensive quiz?
          </Animated.Text>

          {/* Progress Summary */}
          {courseData && (
            <Animated.View
              entering={FadeInDown.delay(800).duration(400)}
              style={styles.progressSummary}
            >
              <View style={styles.statRow}>
                <View style={styles.statItem}>
                  <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                  <Text style={styles.statText}>
                    {courseData.completedTopics}/{courseData.totalTopics} Topics
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="stats-chart" size={20} color={Colors.primary} />
                  <Text style={styles.statText}>
                    {courseData.overallProgress}% Progress
                  </Text>
                </View>
              </View>
            </Animated.View>
          )}

          {/* Quiz Info */}
          <Animated.View
            entering={FadeInDown.delay(1000).duration(400)}
            style={styles.quizInfo}
          >
            <Text style={styles.quizInfoTitle}>Final Comprehensive Quiz</Text>
            <Text style={styles.quizInfoText}>
              • 25 questions covering all topics
            </Text>
            <Text style={styles.quizInfoText}>
              • {courseData?.totalTopics || 5} questions per topic
            </Text>
            <Text style={styles.quizInfoText}>
              • 70% score required to pass
            </Text>
            <Text style={styles.quizInfoText}>
              • Earn certificate upon passing
            </Text>
          </Animated.View>

          {/* Actions */}
          <Animated.View
            entering={FadeInDown.delay(1200).duration(400)}
            style={styles.actions}
          >
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={handleStartFinalQuiz}
            >
              <Ionicons name="play" size={20} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>Start Final Quiz</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={handleLater}
            >
              <Text style={styles.secondaryButtonText}>Later</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Close Button */}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleDismiss}
          >
            <Ionicons name="close" size={24} color={Colors.text.tertiary} />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  container: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    ...Shadows.large,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.warningLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  progressSummary: {
    width: '100%',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  quizInfo: {
    width: '100%',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  quizInfoTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  quizInfoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    paddingLeft: Spacing.md,
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    ...Shadows.medium,
  },
  primaryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  secondaryButton: {
    backgroundColor: Colors.background.primary,
  },
  secondaryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    padding: Spacing.sm,
  },
});
