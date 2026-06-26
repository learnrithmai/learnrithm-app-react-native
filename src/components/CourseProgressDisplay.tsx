/**
 * Course Progress Display Component
 *
 * Shows comprehensive progress information including:
 * - Overall course progress percentage
 * - Completed vs total topics
 * - Quiz completion status
 * - Current topic indicator
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { progressTracking, CourseProgress, TopicProgress } from '@/services/progressTracking';

interface CourseProgressDisplayProps {
  courseId: string;
  compact?: boolean;
  showStats?: boolean;
  onPress?: () => void;
  style?: any;
}

export const CourseProgressDisplay: React.FC<CourseProgressDisplayProps> = ({
  courseId,
  compact = false,
  showStats = true,
  onPress,
  style,
}) => {
  const router = useRouter();
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [currentTopic, setCurrentTopic] = useState<TopicProgress | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProgress = async () => {
      try {
        setLoading(true);

        // Get overall progress
        const courseProgress = await progressTracking.getOverallProgress(courseId);
        setProgress(courseProgress);

        // Get current topic
        const topic = await progressTracking.getCurrentTopic(courseId);
        setCurrentTopic(topic);
      } catch (error) {
        console.error('Error loading progress:', error);
      } finally {
        setLoading(false);
      }
    };

    loadProgress();
  }, [courseId]);

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push(`/course/detail/${courseId}`);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, style]}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  if (!progress) {
    return null;
  }

  const progressPercentage = progress.overallProgress;
  const isComplete = progressPercentage === 100;

  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.compactContainer, style]}
        onPress={handlePress}
        activeOpacity={0.7}
        disabled={!onPress}
      >
        <View style={styles.compactInfo}>
          <View style={styles.compactProgressBar}>
            <View
              style={[
                styles.compactProgressBarFill,
                { width: `${progressPercentage}%` },
              ]}
            />
          </View>
          <Text style={styles.compactText}>{progressPercentage}%</Text>
        </View>
        {isComplete && (
          <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
        )}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={handlePress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Course Progress</Text>
          {currentTopic && (
            <Text style={styles.subtitle}>
              Current: {currentTopic.title}
            </Text>
          )}
        </View>
        {isComplete && (
          <View style={styles.completedBadge}>
            <Ionicons name="trophy" size={16} color={Colors.secondary} />
            <Text style={styles.completedText}>Completed</Text>
          </View>
        )}
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${progressPercentage}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>{progressPercentage}%</Text>
      </View>

      {/* Stats */}
      {showStats && (
        <View style={styles.statsContainer}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{progress.completedTopics}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{progress.completedQuizzes}</Text>
            <Text style={styles.statLabel}>Quizzes</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{progress.totalTopics - progress.completedTopics}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{progress.totalTopics}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
        </View>
      )}

      {/* Current Topic Status */}
      {currentTopic && currentTopic.status !== 'completed' && (
        <View style={styles.topicStatus}>
          {currentTopic.hasQuiz && currentTopic.quizStatus !== 'passed' ? (
            <View style={styles.quizRequired}>
              <Ionicons name="school" size={16} color={Colors.warning} />
              <Text style={styles.quizRequiredText}>
                Quiz required to continue
              </Text>
            </View>
          ) : currentTopic.status === 'in_progress' ? (
            <View style={styles.inProgress}>
              <Ionicons name="play-circle" size={16} color={Colors.primary} />
              <Text style={styles.inProgressText}>In progress</Text>
            </View>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.small,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#D1FAE5',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  completedText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginRight: Spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.primary,
  },
  statLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.ui.divider,
    marginHorizontal: Spacing.md,
  },
  topicStatus: {
    marginTop: Spacing.sm,
  },
  quizRequired: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight || '#FEF3E7',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  quizRequiredText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.warning,
    fontWeight: '500',
  },
  inProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  inProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '500',
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Shadows.small,
  },
  compactInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  compactProgressBar: {
    width: 80,
    height: 6,
    backgroundColor: Colors.ui.divider,
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: Spacing.sm,
  },
  compactProgressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
  },
  compactText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  // Enhanced stats styling
  quizScore: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    fontWeight: '700',
    color: Colors.secondary,
  },
  pendingItems: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    color: Colors.warning,
    fontWeight: '600',
  },
});

export default CourseProgressDisplay;
