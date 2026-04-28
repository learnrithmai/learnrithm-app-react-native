/**
 * Assignment Detail Page
 *
 * Shows assignment details and allows users to:
 * - View quiz information and start/retake quiz
 * - View theoretical questions and submit answers
 * - See previous submissions and scores
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Spacing,
  BorderRadius,
  Shadows,
  Typography,
} from '@/styles/theme';
import * as Haptics from 'expo-haptics';

// Assignment Types
interface QuizAssignment {
  id: string;
  type: 'quiz';
  title: string;
  subject: string;
  dueDate: string;
  status: 'pending' | 'completed';
  xpReward: number;
  questionCount: number;
  score?: number;
  timeLimit?: number;
  instructions?: string;
}

interface TheoreticalAssignment {
  id: string;
  type: 'theoretical';
  title: string;
  subject: string;
  dueDate: string;
  status: 'pending' | 'completed';
  xpReward: number;
  wordLimit: string;
  instructions: string;
  submittedAt?: string;
  previousAnswer?: string;
}

type Assignment = QuizAssignment | TheoreticalAssignment;

// Mock Assignment Data
const mockAssignments: Record<string, Assignment> = {
  'quiz-1': {
    id: 'quiz-1',
    type: 'quiz',
    title: 'Chapter 5: Algebra Quiz',
    subject: 'Mathematics',
    dueDate: '2026-04-15',
    status: 'pending',
    xpReward: 50,
    questionCount: 10,
    timeLimit: 30,
    instructions: 'Test your knowledge of algebraic expressions and equations.',
  },
  'quiz-2': {
    id: 'quiz-2',
    type: 'quiz',
    title: 'Photosynthesis Assessment',
    subject: 'Biology',
    dueDate: '2026-04-18',
    status: 'completed',
    xpReward: 40,
    questionCount: 8,
    score: 85,
    timeLimit: 20,
    instructions: 'Demonstrate your understanding of photosynthesis process.',
  },
  'quiz-3': {
    id: 'quiz-3',
    type: 'quiz',
    title: 'World War II Test',
    subject: 'History',
    dueDate: '2026-04-20',
    status: 'pending',
    xpReward: 60,
    questionCount: 15,
    timeLimit: 45,
    instructions: 'Comprehensive test on World War II events and impacts.',
  },
  'theory-1': {
    id: 'theory-1',
    type: 'theoretical',
    title: 'Essay: The Solar System',
    subject: 'Science',
    dueDate: '2026-04-16',
    status: 'pending',
    xpReward: 100,
    wordLimit: '200-300 words',
    instructions: 'Explain the formation of the solar system and describe each planet in detail. Include information about their sizes, distances from the sun, and unique characteristics.',
  },
  'theory-2': {
    id: 'theory-2',
    type: 'theoretical',
    title: 'Problem Solving: Linear Equations',
    subject: 'Mathematics',
    dueDate: '2026-04-17',
    status: 'completed',
    xpReward: 75,
    wordLimit: 'No limit',
    instructions: 'Solve the following linear equations showing all your steps:\n\n1. 2x + 5 = 15\n2. 3(x - 2) = 12\n3. 5x - 7 = 3x + 9',
    submittedAt: '2026-04-12',
    previousAnswer: 'Solution:\n1. 2x + 5 = 15\n   2x = 15 - 5\n   2x = 10\n   x = 5\n\n2. 3(x - 2) = 12\n   3x - 6 = 12\n   3x = 18\n   x = 6\n\n3. 5x - 7 = 3x + 9\n   2x = 16\n   x = 8',
  },
  'theory-3': {
    id: 'theory-3',
    type: 'theoretical',
    title: 'Creative Writing: My Favorite Season',
    subject: 'Language Arts',
    dueDate: '2026-04-22',
    status: 'pending',
    xpReward: 80,
    wordLimit: '150-200 words',
    instructions: 'Write a creative paragraph about your favorite season. Describe what makes it special to you and what activities you enjoy during this time of year.',
  },
};

export default function AssignmentDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { assignmentId } = useLocalSearchParams();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [answer, setAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [scaleAnimation] = useState(new Animated.Value(0));

  useEffect(() => {
    loadAssignment();
  }, [assignmentId]);

  useEffect(() => {
    if (showSuccess) {
      Animated.spring(scaleAnimation, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }).start();
    }
  }, [showSuccess]);

  const loadAssignment = () => {
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      const foundAssignment = mockAssignments[assignmentId as string] || null;
      setAssignment(foundAssignment);

      // Load previous answer if exists
      if (foundAssignment && foundAssignment.type === 'theoretical' && foundAssignment.previousAnswer) {
        setAnswer(foundAssignment.previousAnswer);
      }

      setIsLoading(false);
    }, 500);
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleStartQuiz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (assignment && assignment.type === 'quiz') {
      // Navigate to quiz page (this would connect to your quiz system)
      router.push(`/quiz/${assignment.id}?questionCount=${assignment.questionCount}`);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answer.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Please enter your answer', 'Your answer cannot be empty.');
      return;
    }

    // Check word limit if specified
    if (assignment && assignment.type === 'theoretical' && assignment.wordLimit !== 'No limit') {
      const wordCount = answer.trim().split(/\s+/).length;
      const match = assignment.wordLimit.match(/(\d+)-(\d+)/);
      if (match) {
        const minWords = parseInt(match[1]);
        const maxWords = parseInt(match[2]);
        if (wordCount < minWords || wordCount > maxWords) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert(
            'Word Limit',
            `Your answer should be between ${minWords} and ${maxWords} words. Current: ${wordCount} words.`
          );
          return;
        }
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSubmitting(true);

    // Simulate submission
    setTimeout(() => {
      setIsSubmitting(false);
      setShowSuccess(true);

      // Add XP reward (in real app, this would come from backend)
      // You could integrate with GamificationContext here

      setTimeout(() => {
        setShowSuccess(false);
        router.back();
      }, 2000);
    }, 1500);
  };

  const getWordCount = () => {
    return answer.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  if (isLoading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading assignment...</Text>
        </View>
      </View>
    );
  }

  if (!assignment) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={Colors.warning} />
          <Text style={styles.errorText}>Assignment not found</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            activeOpacity={0.8}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isQuiz = assignment.type === 'quiz';
  const isCompleted = assignment.status === 'completed';

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={handleBack}
          activeOpacity={0.6}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Assignment Details</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero Section */}
        <View style={styles.hero}>
          <View style={[
            styles.typeBadge,
            { backgroundColor: isQuiz ? Colors.primary + '15' : Colors.warning + '15' }
          ]}>
            <Ionicons
              name={isQuiz ? 'list' : 'document-text'}
              size={20}
              color={isQuiz ? Colors.primary : Colors.warning}
            />
            <Text style={[
              styles.typeBadgeText,
              { color: isQuiz ? Colors.primary : Colors.warning }
            ]}>
              {isQuiz ? 'Quiz' : 'Written Answer'}
            </Text>
          </View>

          <Text style={styles.title}>{assignment.title}</Text>
          <Text style={styles.subject}>{assignment.subject}</Text>
        </View>

        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Status</Text>
            <View style={[
              styles.statusBadge,
              { backgroundColor: isCompleted ? Colors.secondary + '15' : Colors.warning + '15' }
            ]}>
              <Text style={[
                styles.statusText,
                { color: isCompleted ? Colors.secondary : Colors.warning }
              ]}>
                {isCompleted ? 'Completed' : 'Pending'}
              </Text>
            </View>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Due Date</Text>
            <Text style={styles.statusValue}>
              {new Date(assignment.dueDate).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>XP Reward</Text>
            <Text style={styles.xpReward}>+{assignment.xpReward} XP</Text>
          </View>

          {isQuiz && 'score' in assignment && assignment.score !== undefined && (
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Your Score</Text>
              <Text style={styles.score}>{assignment.score}%</Text>
            </View>
          )}

          {isQuiz && 'timeLimit' in assignment && assignment.timeLimit && (
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Time Limit</Text>
              <Text style={styles.statusValue}>{assignment.timeLimit} minutes</Text>
            </View>
          )}

          {!isQuiz && 'wordLimit' in assignment && (
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Word Limit</Text>
              <Text style={styles.statusValue}>{assignment.wordLimit}</Text>
            </View>
          )}
        </View>

        {/* Instructions Card */}
        <View style={styles.instructionsCard}>
          <Text style={styles.instructionsTitle}>Instructions</Text>
          <Text style={styles.instructionsText}>
            {assignment.instructions}
          </Text>
        </View>

        {/* Quiz Specific Info */}
        {isQuiz && (
          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={20} color={Colors.primary} />
            <Text style={styles.infoText}>
              This quiz contains {assignment.questionCount} questions. Make sure you have studied before starting.
            </Text>
          </View>
        )}

        {/* Answer Input for Theoretical Questions */}
        {!isQuiz && !isCompleted && (
          <View style={styles.answerSection}>
            <Text style={styles.answerLabel}>Your Answer</Text>
            <TextInput
              style={styles.answerInput}
              placeholder="Type your answer here..."
              placeholderTextColor={Colors.text.tertiary}
              value={answer}
              onChangeText={setAnswer}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
            />
            <View style={styles.wordCountContainer}>
              <Text style={[
                styles.wordCountText,
                getWordCount() > 0 && styles.wordCountTextActive
              ]}>
                {getWordCount()} words
              </Text>
              {assignment.wordLimit !== 'No limit' && (
                <Text style={styles.wordLimitText}>
                  ({assignment.wordLimit})
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Previous Submission Display */}
        {!isQuiz && isCompleted && 'previousAnswer' in assignment && assignment.previousAnswer && (
          <View style={styles.previousSubmissionCard}>
            <Text style={styles.previousSubmissionTitle}>Your Previous Answer</Text>
            <Text style={styles.previousSubmissionText}>
              {assignment.previousAnswer}
            </Text>
            <Text style={styles.submittedDate}>
              Submitted on {new Date(assignment.submittedAt!).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
        )}

        {/* Bottom Spacer */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Success Modal */}
      {showSuccess && (
        <View style={styles.successOverlay}>
          <Animated.View style={[
            styles.successModal,
            {
              transform: [{ scale: scaleAnimation }]
            }
          ]}>
            <View style={styles.successIconContainer}>
              <Ionicons name="checkmark-circle" size={64} color={Colors.secondary} />
            </View>
            <Text style={styles.successTitle}>Submitted!</Text>
            <Text style={styles.successMessage}>
              You earned +{assignment.xpReward} XP
            </Text>
          </Animated.View>
        </View>
      )}

      {/* Bottom Action Bar */}
      {!showSuccess && (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + Spacing.md }]}>
          {isQuiz ? (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleStartQuiz}
              activeOpacity={0.8}
            >
              <Ionicons name={isCompleted ? 'refresh' : 'play'} size={20} color="#FFFFFF" />
              <Text style={styles.actionButtonText}>
                {isCompleted ? 'Retake Quiz' : 'Start Quiz'}
              </Text>
            </TouchableOpacity>
          ) : (
            !isCompleted && (
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  (!answer.trim() || isSubmitting) && styles.actionButtonDisabled,
                ]}
                onPress={handleSubmitAnswer}
                disabled={!answer.trim() || isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="send" size={20} color="#FFFFFF" />
                    <Text style={styles.actionButtonText}>Submit Answer</Text>
                  </>
                )}
              </TouchableOpacity>
            )
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.pill,
  },
  backButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginLeft: Spacing.md,
  },
  headerSpacer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
  },
  hero: {
    marginBottom: Spacing.lg,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  typeBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    marginLeft: Spacing.xs,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  subject: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
  },
  statusCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.medium,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  statusLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  statusValue: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  statusText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
  },
  xpReward: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.secondary,
    fontWeight: '700',
  },
  score: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.primary,
    fontWeight: '700',
  },
  instructionsCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.medium,
  },
  instructionsTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    fontWeight: '700',
  },
  instructionsText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    alignItems: 'flex-start',
  },
  infoText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 22,
  },
  answerSection: {
    marginBottom: Spacing.lg,
  },
  answerLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  answerInput: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    minHeight: 200,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
  },
  wordCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  wordCountText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
  },
  wordCountTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  wordLimitText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
    marginLeft: Spacing.xs,
  },
  previousSubmissionCard: {
    backgroundColor: Colors.secondary + '10',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  previousSubmissionTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.secondary,
    marginBottom: Spacing.md,
    fontWeight: '700',
  },
  previousSubmissionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 24,
    marginBottom: Spacing.md,
  },
  submittedDate: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontStyle: 'italic',
  },
  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    padding: Spacing.md,
    ...Shadows.medium,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    minHeight: 56,
    ...Shadows.medium,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  successOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successModal: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.large,
  },
  successIconContainer: {
    marginBottom: Spacing.md,
  },
  successTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  successMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.secondary,
    fontWeight: '700',
  },
});