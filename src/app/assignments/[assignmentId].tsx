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
import { assignmentApi, Assignment as ApiAssignment } from '@/lib/api/client';

// Transform backend assignment to frontend display format
const transformAssignment = (apiAssignment: ApiAssignment) => {
  // Check if assignment has a submission (this means it's completed)
  const hasSubmission = !!apiAssignment.submission;
  const isCompleted = hasSubmission || apiAssignment.status === 'graded' || apiAssignment.status === 'expired';
  const score = apiAssignment.submission?.grade?.score;
  const grade = apiAssignment.submission?.grade;

  // Calculate XP reward based on assignment complexity
  const xpReward = Math.round(
    (apiAssignment.instructions?.length || 100) / 10 +
    (apiAssignment.maxWords ? apiAssignment.maxWords / 10 : 0)
  ) || 50;

  // Determine assignment type based on submission type and content
  const isTheoretical = apiAssignment.submissionType === 'text' ||
                       apiAssignment.instructions?.toLowerCase().includes('write') ||
                       apiAssignment.instructions?.toLowerCase().includes('essay') ||
                       apiAssignment.instructions?.toLowerCase().includes('explain');

  return {
    id: apiAssignment.id,
    type: isTheoretical ? 'theoretical' as const : 'quiz' as const,
    title: apiAssignment.title,
    subject: apiAssignment.courseSubject || apiAssignment.courseName,
    dueDate: apiAssignment.dueDate,
    status: isCompleted ? 'completed' as const : 'pending' as const,
    xpReward,
    wordLimit: isTheoretical ? (apiAssignment.maxWords ? `${Math.round(apiAssignment.maxWords * 0.8)}-${apiAssignment.maxWords} words` : 'No limit') : undefined,
    questionCount: !isTheoretical ? 10 : undefined, // Default for quiz type
    timeLimit: !isTheoretical ? 30 : undefined,
    instructions: apiAssignment.instructions,
    score,
    submittedAt: apiAssignment.submission?.submittedAt,
    previousAnswer: apiAssignment.submission?.textContent,
    grade, // Include full grade object with all AI feedback
  };
};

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
  grade?: any; // Include AI grade and feedback
}

type Assignment = QuizAssignment | TheoreticalAssignment;

export default function AssignmentDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { assignmentId } = useLocalSearchParams();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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

  const loadAssignment = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await assignmentApi.getAssignment(assignmentId as string);

      if (response.success && response.assignment) {
        const transformedAssignment = transformAssignment(response.assignment);
        setAssignment(transformedAssignment);

        // Load previous answer if exists
        if (transformedAssignment.type === 'theoretical' && transformedAssignment.previousAnswer) {
          setAnswer(transformedAssignment.previousAnswer);
        }
      } else {
        setError('Assignment not found');
      }
    } catch (err) {
      console.error('Error loading assignment:', err);
      setError('Failed to load assignment. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      router.back();
    } catch (error) {
      console.error('Navigation error:', error);
      router.replace('/dashboard');
    }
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

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSubmitting(true);

    try {
      const response = await assignmentApi.submitAssignment(assignmentId as string, {
        assignmentId: assignmentId as string,
        submissionType: 'text',
        textContent: answer.trim(),
      });

      if (response.success) {
        setShowSuccess(true);
        setTimeout(() => {
          setShowSuccess(false);
          router.back();
        }, 2000);
      } else {
        Alert.alert('Submission Failed', response.message || 'Please try again.');
      }
    } catch (err: any) {
      console.error('Error submitting assignment:', err);

      // Better error handling
      let errorMessage = 'Failed to submit your answer. Please try again.';
      let showDetails = false;

      if (err.response) {
        const status = err.response.status;
        const data = err.response.data;

        if (status === 400) {
          if (data?.message?.includes('already submitted')) {
            errorMessage = 'You have already submitted this assignment.';
            showDetails = true;

            // Provide submission details if available
            const details = [];
            if (data.submissionStatus) {
              details.push(`Status: ${data.submissionStatus}`);
            }
            if (data.submittedAt) {
              details.push(`Submitted: ${new Date(data.submittedAt).toLocaleString()}`);
            }
            if (data.gradeScore !== undefined) {
              details.push(`Grade: ${data.gradeScore}%`);
            }

            if (details.length > 0) {
              errorMessage += '\n\n' + details.join('\n');
            }
          } else {
            errorMessage = data?.message || 'Invalid submission data. Please check your answer and try again.';
          }
        } else if (status === 403) {
          errorMessage = 'You are not authorized to submit this assignment.';
        } else if (status === 404) {
          errorMessage = 'Assignment not found.';
        } else if (status === 409) {
          errorMessage = 'You have already submitted this assignment.';
        }
      } else if (err.message) {
        errorMessage = err.message;
      }

      Alert.alert(
        'Submission Failed',
        errorMessage,
        showDetails ? [
          {
            text: 'View All Assignments',
            onPress: () => router.push('/assignments'),
          },
          {
            text: 'Contact Support',
            onPress: () => console.log('Contact support'),
          },
        ] : undefined
      );
    } finally {
      setIsSubmitting(false);
    }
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

  if (error || !assignment) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={Colors.warning} />
          <Text style={styles.errorText}>{error || 'Assignment not found'}</Text>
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

        {/* Grade and AI Feedback Display */}
        {!isQuiz && isCompleted && assignment.grade && (
          <View style={styles.gradeCard}>
            <View style={styles.gradeHeader}>
              <Ionicons name="trophy" size={24} color={Colors.secondary} />
              <Text style={styles.gradeTitle}>Grade & Feedback</Text>
            </View>

            <View style={styles.gradeScoreContainer}>
              <Text style={styles.gradeLabel}>Your Score</Text>
              <Text style={[
                styles.gradeScore,
                assignment.grade.score >= 70 ? styles.gradeScoreHigh : assignment.grade.score >= 50 ? styles.gradeScoreMedium : styles.gradeScoreLow
              ]}>
                {assignment.grade.score}/100
              </Text>
            </View>

            <View style={styles.gradeSection}>
              <Text style={styles.gradeSectionTitle}>💪 Strengths</Text>
              {assignment.grade.strengths && assignment.grade.strengths.length > 0 ? (
                assignment.grade.strengths.map((strength, index) => (
                  <Text key={index} style={styles.gradeItem}>• {strength}</Text>
                ))
              ) : (
                <Text style={styles.gradeItem}>• No significant strengths identified</Text>
              )}
            </View>

            <View style={styles.gradeSection}>
              <Text style={styles.gradeSectionTitle}>📈 Areas for Improvement</Text>
              {assignment.grade.improvements && assignment.grade.improvements.length > 0 ? (
                assignment.grade.improvements.map((improvement, index) => (
                  <Text key={index} style={styles.gradeItem}>• {improvement}</Text>
                ))
              ) : (
                <Text style={styles.gradeItem}>• Keep practicing!</Text>
              )}
            </View>

            {assignment.grade.whereWentWrong && assignment.grade.whereWentWrong.length > 0 && (
              <View style={styles.gradeSection}>
                <Text style={styles.gradeSectionTitle}>❌ Where You Went Wrong</Text>
                {assignment.grade.whereWentWrong.map((mistake, index) => (
                  <Text key={index} style={styles.gradeItemError}>• {mistake}</Text>
                ))}
              </View>
            )}

            {assignment.grade.correctAnswer && (
              <View style={styles.gradeSection}>
                <Text style={styles.gradeSectionTitle}>✅ Correct Answer</Text>
                <Text style={styles.correctAnswerText}>{assignment.grade.correctAnswer}</Text>
              </View>
            )}

            {assignment.grade.aiSuggestions && assignment.grade.aiSuggestions.length > 0 && (
              <View style={styles.gradeSection}>
                <Text style={styles.gradeSectionTitle}>🎯 AI Suggestions</Text>
                {assignment.grade.aiSuggestions.map((suggestion, index) => (
                  <Text key={index} style={styles.gradeItem}>• {suggestion}</Text>
                ))}
              </View>
            )}

            {assignment.grade.detailedFeedback && (
              <View style={styles.gradeSection}>
                <Text style={styles.gradeSectionTitle}>📝 Detailed Feedback</Text>
                <Text style={styles.detailedFeedbackText}>{assignment.grade.detailedFeedback}</Text>
              </View>
            )}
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
  // Grade Display Styles
  gradeCard: {
    backgroundColor: Colors.secondary + '10',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.secondary,
    ...Shadows.medium,
  },
  gradeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  gradeTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.secondary,
    marginLeft: Spacing.sm,
    fontWeight: '700',
  },
  gradeScoreContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary + '50',
    borderRadius: BorderRadius.lg,
  },
  gradeLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  gradeScore: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
  },
  gradeScoreHigh: {
    color: Colors.secondary,
  },
  gradeScoreMedium: {
    color: '#F59E0B', // Orange
  },
  gradeScoreLow: {
    color: '#EF4444', // Red
  },
  gradeSection: {
    marginBottom: Spacing.md,
  },
  gradeSectionTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  gradeItem: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 22,
    marginBottom: Spacing.xs,
  },
  gradeItemError: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: '#EF4444',
    lineHeight: 22,
    marginBottom: Spacing.xs,
  },
  correctAnswerText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 24,
    backgroundColor: Colors.primary + '10',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.sm,
  },
  detailedFeedbackText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 24,
  },
});