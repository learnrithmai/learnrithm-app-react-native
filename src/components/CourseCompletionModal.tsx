/**
 * Course Completion Modal
 *
 * Modal for displaying course completion status and certificate eligibility.
 * Shown after completing the final comprehensive quiz.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
} from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { progressTracking } from '@/services/progressTracking';
import { quizApi } from '@/lib/api/client';
import type { CourseReport } from '@/types/quizApi';

interface CourseCompletionModalProps {
  visible: boolean;
  courseId: string;
  onClose: () => void;
}

export interface CompletionData {
  completed: boolean;
  score: number;
  passed: boolean;
  completedAt: string;
  certificateEligible: boolean;
  courseProgress: {
    totalTopics: number;
    completedTopics: number;
    completedQuizzes: number;
    overallProgress: number;
  } | null;
}

export default function CourseCompletionModal({
  visible,
  courseId,
  onClose,
}: CourseCompletionModalProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [completionData, setCompletionData] = useState<CompletionData | null>(null);
  const [learningReport, setLearningReport] = useState<CourseReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCompletionData = async () => {
      if (!visible || !courseId) return;

      setLoading(true);
      setLearningReport(null);
      try {
        // Get final quiz results
        const finalQuizResults = await progressTracking.getFinalQuizResults(courseId);

        // Check certificate eligibility
        const certificateEligible = await progressTracking.isCertificateEligible(courseId);

        // Get course progress
        const courseProgress = await progressTracking.getOverallProgress(courseId);

        setCompletionData({
          completed: true,
          score: finalQuizResults?.score || 0,
          passed: finalQuizResults?.passed || false,
          completedAt: finalQuizResults?.completedAt || new Date().toISOString(),
          certificateEligible,
          courseProgress,
        });
      } catch (error) {
        console.error('Error loading completion data:', error);
      } finally {
        setLoading(false);
      }

      // Personalized learning report (evidence-based, from the adaptive engine).
      // Non-blocking: the modal renders fully without it; silent on failure.
      try {
        const res = await quizApi.getCourseReport(courseId);
        if (res.success && res.report) setLearningReport(res.report);
      } catch {
        /* report is optional enrichment — never block completion UX */
      }
    };

    loadCompletionData();
  }, [visible, courseId]);

  const handleViewCertificate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Navigate to certificate view
    router.push(`/course/certificate/${courseId}`);
    onClose();
  };

  const handleBackToCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
    onClose();
  };

  const handleViewResults = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/course/quiz-results/${courseId}`);
    onClose();
  };

  if (loading) {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={[styles.overlay, { paddingTop: insets.top }]}>
          <View style={[styles.content, { paddingBottom: insets.bottom }]}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading completion data...</Text>
          </View>
        </View>
      </Modal>
    );
  }

  const passed = completionData?.passed || false;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { paddingTop: insets.top }]}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom }]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeIn.duration(400)} style={styles.container}>
            {/* Close Button */}
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={28} color={Colors.text.primary} />
            </TouchableOpacity>

            {/* Celebration Icon */}
            <Animated.View
              entering={ZoomIn.delay(200).duration(500)}
              style={[
                styles.celebrationIcon,
                { backgroundColor: passed ? Colors.secondaryLight : '#FEE2E2' },
              ]}
            >
              <Ionicons
                name={passed ? 'trophy' : 'medal'}
                size={64}
                color={passed ? Colors.secondary : Colors.warning}
              />
            </Animated.View>

            {/* Title */}
            <Animated.Text
              entering={FadeInDown.delay(400).duration(400)}
              style={styles.title}
            >
              {passed ? 'Congratulations!' : 'Course Completed!'}
            </Animated.Text>

            {/* Subtitle */}
            <Animated.Text
              entering={FadeInDown.delay(600).duration(400)}
              style={styles.subtitle}
            >
              {passed
                ? 'You have successfully completed the course!'
                : 'You have finished all course material.'}
            </Animated.Text>

            {/* Score Card */}
            {completionData && (
              <Animated.View
                entering={FadeInDown.delay(800).duration(400)}
                style={[
                  styles.scoreCard,
                  { backgroundColor: passed ? Colors.primaryLight : '#FEE2E2' },
                ]}
              >
                <View style={styles.scoreRow}>
                  <Text style={styles.scoreLabel}>Final Quiz Score</Text>
                  <Text
                    style={[
                      styles.scoreValue,
                      { color: passed ? Colors.secondary : Colors.warning },
                    ]}
                  >
                    {completionData.score}%
                  </Text>
                </View>

                {completionData.courseProgress && (
                  <View style={styles.progressDetails}>
                    <View style={styles.progressItem}>
                      <Ionicons name="book" size={20} color={Colors.primary} />
                      <View style={styles.progressItemText}>
                        <Text style={styles.progressItemLabel}>Topics Completed</Text>
                        <Text style={styles.progressItemValue}>
                          {completionData.courseProgress.completedTopics}/
                          {completionData.courseProgress.totalTopics}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.progressItem}>
                      <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                      <View style={styles.progressItemText}>
                        <Text style={styles.progressItemLabel}>Quizzes Passed</Text>
                        <Text style={styles.progressItemValue}>
                          {completionData.courseProgress.completedQuizzes}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </Animated.View>
            )}

            {/* Certificate Section */}
            {completionData?.certificateEligible && (
              <Animated.View
                entering={FadeInDown.delay(1000).duration(400)}
                style={styles.certificateCard}
              >
                <View style={styles.certificateIcon}>
                  <Ionicons name="ribbon" size={32} color={Colors.secondary} />
                </View>
                <Text style={styles.certificateTitle}>Certificate Eligible</Text>
                <Text style={styles.certificateText}>
                  You have earned a certificate of completion!
                </Text>
              </Animated.View>
            )}

            {/* Personalized Learning Report (adaptive engine, evidence-based) */}
            {learningReport && (
              <Animated.View
                entering={FadeInDown.delay(1100).duration(400)}
                style={styles.reportCard}
              >
                <View style={styles.reportHeader}>
                  <Ionicons name="school" size={22} color={Colors.primary} />
                  <Text style={styles.reportTitle}>Your Learning Report</Text>
                </View>

                <Text style={styles.reportHeadline}>{learningReport.headline}</Text>
                {learningReport.journey ? (
                  <Text style={styles.reportJourney}>{learningReport.journey}</Text>
                ) : null}

                {learningReport.learnedWell.length > 0 && (
                  <View style={styles.reportSection}>
                    <Text style={styles.reportSectionTitle}>
                      <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />{' '}
                      You learned these well
                    </Text>
                    {learningReport.learnedWell.map((item) => (
                      <Text key={item.concept} style={styles.reportConcept}>
                        • {item.concept}
                      </Text>
                    ))}
                  </View>
                )}

                {learningReport.shouldReview.length > 0 && (
                  <View style={styles.reportSection}>
                    <Text style={styles.reportSectionTitle}>
                      <Ionicons name="refresh" size={16} color={Colors.warning} />{' '}
                      Worth another look
                    </Text>
                    {learningReport.shouldReview.map((item) => (
                      <Text key={item.concept} style={styles.reportConcept}>
                        • {item.concept}
                      </Text>
                    ))}
                  </View>
                )}

                {learningReport.recommendations.length > 0 && (
                  <View style={styles.reportSection}>
                    <Text style={styles.reportSectionTitle}>Your review plan</Text>
                    {learningReport.recommendations.map((rec) => (
                      <Text key={rec.concept} style={styles.reportConcept}>
                        • {rec.concept} — in {rec.reviewInDays} day{rec.reviewInDays === 1 ? '' : 's'}
                      </Text>
                    ))}
                  </View>
                )}

                {learningReport.evidenceNote ? (
                  <Text style={styles.reportNote}>{learningReport.evidenceNote}</Text>
                ) : null}
              </Animated.View>
            )}

            {/* Action Buttons */}
            <Animated.View
              entering={FadeInDown.delay(1200).duration(400)}
              style={styles.actions}
            >
              {completionData?.certificateEligible ? (
                <TouchableOpacity
                  style={[styles.actionButton, styles.primaryButton]}
                  onPress={handleViewCertificate}
                >
                  <Ionicons name="award" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryButtonText}>View Certificate</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.actionButton, styles.primaryButton]}
                  onPress={handleViewResults}
                >
                  <Ionicons name="stats-chart" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryButtonText}>View Results</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleBackToCourse}
              >
                <Ionicons name="arrow-back" size={20} color={Colors.primary} />
                <Text style={styles.secondaryButtonText}>Back to Course</Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        </ScrollView>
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
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  container: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    maxWidth: 400,
    width: '100%',
    ...Shadows.large,
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  celebrationIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Spacing.lg,
    ...Shadows.large,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  scoreCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  scoreLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  scoreValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    fontWeight: '700',
  },
  progressDetails: {
    gap: Spacing.md,
  },
  progressItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  progressItemText: {
    flex: 1,
  },
  progressItemLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: 2,
  },
  progressItemValue: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  certificateCard: {
    backgroundColor: Colors.secondaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  certificateIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  certificateTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.secondary,
    marginBottom: Spacing.xs,
  },
  certificateText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  reportCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  reportTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  reportHeadline: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  reportJourney: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  reportSection: {
    marginBottom: Spacing.md,
  },
  reportSectionTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  reportConcept: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  reportNote: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
    fontStyle: 'italic',
    marginTop: Spacing.xs,
  },
  actions: {
    gap: Spacing.md,
  },
  actionButton: {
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
    backgroundColor: Colors.primaryLight,
  },
  secondaryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.primary,
  },
});
