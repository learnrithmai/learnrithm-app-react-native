/**
 * Quiz Resume Modal Component
 *
 * Modal UI for prompting users to resume incomplete quizzes:
 * - Displays quiz progress information
 * - Shows time elapsed and remaining
 * - Provides resume and restart options
 * - Accessible and user-friendly design
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

// ============================================================================
// TYPES
// ============================================================================

export interface QuizProgressSummary {
  currentQuestion: number;
  answeredQuestions: number;
  score: number;
  timeElapsed: number;
  completionPercentage: number;
}

export interface QuizResumeModalProps {
  visible: boolean;
  onResume: () => void;
  onRestart: () => void;
  onDismiss: () => void;
  progressSummary?: QuizProgressSummary;
  quizTitle?: string;
  timeLimit?: number;
  isLoading?: boolean;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// ============================================================================
// COMPONENT
// ============================================================================

export function QuizResumeModal({
  visible,
  onResume,
  onRestart,
  onDismiss,
  progressSummary,
  quizTitle,
  timeLimit,
  isLoading = false,
}: QuizResumeModalProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      logQuizEvent('quiz_resume_prompt_shown', {
        [ANALYTICS_PARAMS.QUIZ_TITLE]: quizTitle || 'unknown',
        [ANALYTICS_PARAMS.QUIZ_PROGRESS]: progressSummary?.completionPercentage || 0,
      });
    }
  }, [visible, quizTitle, progressSummary]);

  const handleResume = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    logQuizEvent('quiz_resume_selected', {
      [ANALYTICS_PARAMS.QUIZ_TITLE]: quizTitle || 'unknown',
    });
    onResume();
  };

  const handleRestart = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    logQuizEvent('quiz_restart_selected', {
      [ANALYTICS_PARAMS.QUIZ_TITLE]: quizTitle || 'unknown',
    });
    onRestart();
  };

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logQuizEvent('quiz_resume_dismissed', {
      [ANALYTICS_PARAMS.QUIZ_TITLE]: quizTitle || 'unknown',
    });
    onDismiss();
  };

  const modalStyle = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={[styles.modalOverlay, modalStyle]}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Ionicons name="reload-outline" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.title}>Resume Quiz</Text>
            {quizTitle && (
              <Text style={styles.subtitle}>{quizTitle}</Text>
            )}
          </View>

          {/* Progress Summary */}
          {progressSummary && (
            <View style={styles.progressSummary}>
              <View style={styles.progressRow}>
                <View style={styles.progressItem}>
                  <Text style={styles.progressLabel}>Question</Text>
                  <Text style={styles.progressValue}>
                    {progressSummary.currentQuestion + 1}
                  </Text>
                </View>

                <View style={styles.progressItem}>
                  <Text style={styles.progressLabel}>Answered</Text>
                  <Text style={styles.progressValue}>
                    {progressSummary.answeredQuestions}
                  </Text>
                </View>

                <View style={styles.progressItem}>
                  <Text style={styles.progressLabel}>Score</Text>
                  <Text style={styles.progressValue}>
                    {progressSummary.score}
                  </Text>
                </View>
              </View>

              <View style={styles.progressRow}>
                <View style={styles.progressItem}>
                  <Text style={styles.progressLabel}>Time</Text>
                  <Text style={styles.progressValue}>
                    {formatTime(progressSummary.timeElapsed)}
                  </Text>
                </View>

                {timeLimit && (
                  <View style={styles.progressItem}>
                    <Text style={styles.progressLabel}>Limit</Text>
                    <Text style={styles.progressValue}>
                      {formatTime(timeLimit)}
                    </Text>
                  </View>
                )}

                <View style={styles.progressItem}>
                  <Text style={styles.progressLabel}>Progress</Text>
                  <Text style={styles.progressValue}>
                    {progressSummary.completionPercentage}%
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Message */}
          <View style={styles.messageContainer}>
            <Text style={styles.messageText}>
              {progressSummary && progressSummary.completionPercentage > 0
                ? `You're ${progressSummary.completionPercentage}% through this quiz. Would you like to continue where you left off?`
                : 'Would you like to continue this quiz or start fresh?'}
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={[styles.button, styles.resumeButton]}
              onPress={handleResume}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Resume quiz"
              accessibilityHint="Continue from where you left off"
            >
              {isLoading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="play-forward" size={20} color={Colors.white} />
                  <Text style={styles.resumeButtonText}>Resume</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.restartButton]}
              onPress={handleRestart}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Start quiz fresh"
              accessibilityHint="Restart the quiz from the beginning"
            >
              <Text style={styles.restartButtonText}>Start Fresh</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.dismissButton]}
              onPress={handleDismiss}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={styles.dismissButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },

  modalContent: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    width: '100%',
    maxWidth: 400,
    ...Shadows.md,
  },

  header: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },

  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },

  title: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },

  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  progressSummary: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },

  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
  },

  progressItem: {
    alignItems: 'center',
  },

  progressLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },

  progressValue: {
    ...Typography.h3,
    color: Colors.text,
    fontWeight: '600',
  },

  messageContainer: {
    marginBottom: Spacing.lg,
  },

  messageText: {
    ...Typography.body,
    color: Colors.text,
    textAlign: 'center',
    lineHeight: 22,
  },

  actionsContainer: {
    gap: Spacing.sm,
  },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    minHeight: 48,
  },

  resumeButton: {
    backgroundColor: Colors.primary,
  },

  resumeButtonText: {
    ...Typography.button,
    color: Colors.white,
    marginLeft: Spacing.xs,
  },

  restartButton: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  restartButtonText: {
    ...Typography.button,
    color: Colors.text,
  },

  dismissButton: {
    backgroundColor: 'transparent',
  },

  dismissButtonText: {
    ...Typography.button,
    color: Colors.textSecondary,
  },
});

export default QuizResumeModal;