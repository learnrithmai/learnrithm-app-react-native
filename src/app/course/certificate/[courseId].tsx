/**
 * Course Certificate Screen
 *
 * Displays a certificate of completion for users who have successfully
 * completed all course requirements and passed the final comprehensive quiz.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Image,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { progressTracking } from '@/services/progressTracking';

export default function CourseCertificateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { courseId } = useLocalSearchParams();

  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<any>(null);
  const [completionData, setCompletionData] = useState<{
    score: number;
    passed: boolean;
    completedAt: string;
  } | null>(null);
  const [courseProgress, setCourseProgress] = useState<any>(null);
  const [userName, setUserName] = useState('Student');

  useEffect(() => {
    const loadCertificateData = async () => {
      if (!courseId) return;

      try {
        setLoading(true);

        // Check if user is eligible for certificate
        const isEligible = await progressTracking.isCertificateEligible(courseId as string);

        if (!isEligible) {
          router.replace(`/course/detail/${courseId}`);
          return;
        }

        // Load course data
        const courseResponse = await quizApi.getCourse(courseId as string);
        if (courseResponse.success && courseResponse.course) {
          setCourse(courseResponse.course);
        }

        // Get completion data
        const finalQuizResults = await progressTracking.getFinalQuizResults(courseId as string);
        setCompletionData(finalQuizResults);

        // Get course progress
        const progress = await progressTracking.getOverallProgress(courseId as string);
        setCourseProgress(progress);

        // In a real app, you'd get the user's name from auth context
        // For now, using a placeholder
        setUserName('Alex Student');
      } catch (error) {
        console.error('Error loading certificate data:', error);
        router.replace(`/course/detail/${courseId}`);
      } finally {
        setLoading(false);
      }
    };

    loadCertificateData();
  }, [courseId]);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await Share.share({
        message: `I've completed the course "${course?.title}" with a score of ${completionData?.score}%!`,
        url: `https://learnrithm.com/course/${courseId}`,
      });
    } catch (error) {
      console.error('Error sharing certificate:', error);
    }
  };

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    // In a real app, this would generate a PDF certificate
    alert('Certificate download feature coming soon!');
  };

  const handleBackToCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace(`/course/detail/${courseId}`);
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading certificate...</Text>
        </View>
      </View>
    );
  }

  const completionDate = completionData?.completedAt
    ? new Date(completionData.completedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBackToCourse}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Certificate</Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          activeOpacity={0.7}
        >
          <Ionicons name="share-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
      >
        {/* Certificate Container */}
        <Animated.View
          entering={ZoomIn.duration(600)}
          style={styles.certificateContainer}
        >
          {/* Certificate Background */}
          <View style={styles.certificateBackground}>
            {/* Border */}
            <View style={styles.certificateBorder} />

            {/* Header */}
            <Animated.View
              entering={FadeInDown.delay(200).duration(400)}
              style={styles.certificateHeader}
            >
              <View style={styles.logoContainer}>
                <Ionicons name="trophy" size={48} color={Colors.warning} />
              </View>
              <Text style={styles.certificateTitle}>Certificate of Completion</Text>
              <Text style={styles.certificateSubtitle}>This certifies that</Text>
            </Animated.View>

            {/* Student Name */}
            <Animated.View
              entering={FadeInDown.delay(400).duration(400)}
              style={styles.studentNameContainer}
            >
              <Text style={styles.studentName}>{userName}</Text>
            </Animated.View>

            {/* Course Name */}
            <Animated.View
              entering={FadeInDown.delay(600).duration(400)}
              style={styles.courseNameContainer}
            >
              <Text style={styles.courseName}>has successfully completed</Text>
              <Text style={styles.courseTitle}>{course?.title}</Text>
            </Animated.View>

            {/* Stats */}
            <Animated.View
              entering={FadeInDown.delay(800).duration(400)}
              style={styles.statsContainer}
            >
              <View style={styles.statItem}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
                <View style={styles.statText}>
                  <Text style={styles.statLabel}>Final Quiz Score</Text>
                  <Text style={styles.statValue}>{completionData?.score}%</Text>
                </View>
              </View>

              <View style={styles.statItem}>
                <Ionicons name="book" size={24} color={Colors.primary} />
                <View style={styles.statText}>
                  <Text style={styles.statLabel}>Topics Completed</Text>
                  <Text style={styles.statValue}>
                    {courseProgress?.completedTopics}/{courseProgress?.totalTopics}
                  </Text>
                </View>
              </View>
            </Animated.View>

            {/* Footer */}
            <Animated.View
              entering={FadeInDown.delay(1000).duration(400)}
              style={styles.certificateFooter}
            >
              <View style={styles.signatureLine}>
                <Text style={styles.signatureLabel}>Instructor</Text>
                <View style={styles.signatureLine} />
              </View>

              <Text style={styles.dateText}>Completed on {completionDate}</Text>

              <View style={styles.issuerContainer}>
                <Ionicons name="ribbon" size={20} color={Colors.warning} />
                <Text style={styles.issuerText}>Issued by Learnrithm AI</Text>
              </View>
            </Animated.View>
          </View>
        </Animated.View>

        {/* Actions */}
        <Animated.View
          entering={FadeInDown.delay(1200).duration(400)}
          style={styles.actions}
        >
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryButton]}
            onPress={handleDownload}
          >
            <Ionicons name="download" size={20} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>Download Certificate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={handleBackToCourse}
          >
            <Ionicons name="arrow-back" size={20} color={Colors.primary} />
            <Text style={styles.secondaryButtonText}>Back to Course</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
  },
  shareButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  certificateContainer: {
    margin: Spacing.lg,
    aspectRatio: 4 / 3,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  certificateBackground: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    ...Shadows.large,
  },
  certificateBorder: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    bottom: 8,
    borderWidth: 3,
    borderColor: Colors.warning,
    borderRadius: BorderRadius.lg - 8,
    pointerEvents: 'none',
  },
  certificateHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.warningLight + '30',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  certificateTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    fontWeight: '700',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  certificateSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
  studentNameContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  studentName: {
    ...Typography.display,
    fontSize: 48,
    fontWeight: '700',
    color: Colors.warning,
    textAlign: 'center',
  },
  courseNameContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  courseName: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  courseTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.xl,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statText: {
    // No specific styling needed
  },
  statLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  statValue: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  certificateFooter: {
    alignItems: 'center',
  },
  signatureLine: {
    width: 200,
    height: 1,
    backgroundColor: Colors.ui.border,
    marginBottom: Spacing.sm,
  },
  signatureLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  dateText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
    marginBottom: Spacing.md,
  },
  issuerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  issuerText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
  },
  actionButton: {
    flex: 1,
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
