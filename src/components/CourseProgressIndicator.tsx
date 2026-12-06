/**
 * Enhanced Course Progress Indicator Component
 *
 * Sophisticated visual progress indicator showing topic sequence with completion status.
 * Enhanced with animations, better visual hierarchy, and interactive navigation.
 *
 * Features:
 * - Visual completion status with animated transitions
 * - Quiz status indicators with score display
 * - Tap-to-navigate functionality
 * - Enhanced visual polish with shadows and gradients
 * - Progress percentage display
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Topic status types
export type TopicStatus = 'completed' | 'current' | 'pending' | 'locked';

// Quiz status types
export type QuizStatus = 'not_started' | 'in_progress' | 'passed' | 'failed';

// Topic data interface
export interface Topic {
  id: string;
  title: string;
  order: number;
  status: TopicStatus;
  hasQuiz: boolean;
  quizCompleted?: boolean;
  quizScore?: number;
  quizStatus?: QuizStatus;
  quizRequired?: boolean;
  lessonCompleted?: boolean;
  isFinalTopic?: boolean;
  progressPercent?: number;
}

interface CourseProgressIndicatorProps {
  courseId?: string;
  topics: Topic[];
  currentTopicId?: string;
  onTopicPress?: (topic: Topic) => void;
  horizontal?: boolean;
  showLabels?: boolean;
  compact?: boolean;
}

export const CourseProgressIndicator: React.FC<CourseProgressIndicatorProps> = ({
  courseId,
  topics: initialTopics,
  currentTopicId,
  onTopicPress,
  horizontal = false,
  showLabels = true,
  compact = false,
}) => {
  const [topics, setTopics] = useState<Topic[]>(initialTopics);
  const [loading, setLoading] = useState(false);

  // Load topics from API if courseId is provided
  useEffect(() => {
    const loadTopics = async () => {
      if (!courseId) return;

      setLoading(true);
      try {
        const response = await quizApi.getCourseTopics(courseId);
        if (response.success && response.topics) {
          const formattedTopics = response.topics.map((topic: any) => ({
            id: topic.id,
            title: topic.title,
            order: topic.order,
            status: topic.status || 'pending',
            hasQuiz: topic.hasQuiz || false,
            quizCompleted: topic.quizCompleted,
            quizScore: topic.quizScore,
          }));
          setTopics(formattedTopics);
        }
      } catch (error) {
        console.error('Failed to load course topics:', error);
      } finally {
        setLoading(false);
      }
    };

    if (courseId) {
      loadTopics();
    }
  }, [courseId]);

  const handleTopicPress = (topic: Topic) => {
    // Enhanced haptic feedback based on topic status
    if (topic.status === 'completed') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (topic.status === 'current') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (topic.status === 'locked') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackStyle.Warning);
      return; // Don't proceed for locked topics
    }

    if (onTopicPress && (topic.status === 'completed' || topic.status === 'current')) {
      onTopicPress(topic);
    }
  };

  const renderTopicIndicator = (topic: Topic, index: number) => {
    const isCompleted = topic.status === 'completed';
    const isCurrent = topic.status === 'current' || topic.id === currentTopicId;
    const isLocked = topic.status === 'locked';
    const isPending = topic.status === 'pending';

    // Enhanced circle styling with gradients and shadows
    const circleBackgroundColor = isCompleted
      ? Colors.secondary
      : isCurrent
      ? Colors.primary
      : 'transparent';

    const circleBorderColor = isCompleted
      ? Colors.secondary
      : isCurrent
      ? Colors.primary
      : isLocked
      ? Colors.ui.border
      : Colors.text.tertiary;

    const circleBorderWidth = isCompleted || isCurrent ? 0 : 2;

    // Enhanced shadow effects
    const circleShadow = isCompleted
      ? Shadows.medium
      : isCurrent
      ? { ...Shadows.medium, shadowColor: Colors.primary, shadowOpacity: 0.4 }
      : Shadows.small;

    // Enhanced quiz status with better visual feedback
    const showQuizIcon = topic.hasQuiz && !isLocked;
    let quizIconName = 'radio-button-off';
    let quizIconColor = Colors.text.tertiary;
    let quizBackgroundColor = 'transparent';

    if (topic.hasQuiz) {
      if (topic.quizStatus === 'passed' || topic.quizCompleted) {
        quizIconName = 'checkmark-circle';
        quizIconColor = Colors.secondary;
        quizBackgroundColor = Colors.secondaryLight || '#D1FAE5';
      } else if (topic.quizStatus === 'failed') {
        quizIconName = 'close-circle';
        quizIconColor = Colors.error;
        quizBackgroundColor = '#FEE2E2';
      } else if (topic.quizStatus === 'in_progress') {
        quizIconName = 'hourglass';
        quizIconColor = Colors.warning;
        quizBackgroundColor = Colors.warningLight || '#FEF3E7';
      } else if (topic.quizRequired && isCompleted) {
        quizIconName = 'alert-circle';
        quizIconColor = Colors.warning;
        quizBackgroundColor = Colors.warningLight || '#FEF3E7';
      }
    }

    // Progress percentage for enhanced visual feedback
    const showProgress = topic.progressPercent !== undefined && topic.progressPercent > 0;
    const progressColor = topic.progressPercent >= 100 ? Colors.secondary : Colors.primary;

    if (compact) {
      return (
        <TouchableOpacity
          key={topic.id}
          style={[
            styles.compactTopic,
            isCurrent && styles.compactTopicCurrent,
            isLocked && styles.compactTopicLocked
          ]}
          onPress={() => handleTopicPress(topic)}
          disabled={isLocked || isPending}
          activeOpacity={0.7}
        >
          <View style={styles.compactIndicatorContainer}>
            {/* Progress ring for in-progress topics */}
            {showProgress && !isCompleted && (
              <View style={styles.compactProgressRing}>
                <View
                  style={[
                    styles.compactProgressFill,
                    {
                      width: `${topic.progressPercent}%`,
                      backgroundColor: progressColor,
                    },
                  ]}
                />
              </View>
            )}

            <View
              style={[
                styles.compactCircle,
                {
                  backgroundColor: circleBackgroundColor,
                  borderColor: circleBorderColor,
                  borderWidth: circleBorderWidth,
                },
                circleShadow,
              ]}
            >
              {isCompleted && (
                <Ionicons name="checkmark" size={12} color={Colors.background.secondary} />
              )}
              {isCurrent && !isCompleted && (
                <View style={styles.currentPulse} />
              )}
              {isLocked && (
                <Ionicons name="lock-closed" size={10} color={Colors.text.tertiary} />
              )}
            </View>

            {/* Enhanced quiz badge with background */}
            {showQuizIcon && (
              <View style={[styles.compactQuizBadge, { backgroundColor: quizBackgroundColor }]}>
                <Ionicons name={quizIconName} size={10} color={quizIconColor} />
              </View>
            )}

            {/* Progress percentage indicator */}
            {showProgress && !isCompleted && (
              <View style={styles.compactProgressBadge}>
                <Text style={styles.compactProgressText}>
                  {Math.round(topic.progressPercent || 0)}%
                </Text>
              </View>
            )}
          </View>

          {showLabels && (
            <Text style={[styles.compactLabel, isCurrent && styles.compactLabelCurrent]} numberOfLines={1}>
              {topic.title}
            </Text>
          )}
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={topic.id}
        style={[
          styles.topic,
          isCurrent && styles.topicCurrent,
          isLocked && styles.topicLocked
        ]}
        onPress={() => handleTopicPress(topic)}
        disabled={isLocked || isPending}
        activeOpacity={0.7}
      >
        <View style={styles.topicContainer}>
          {/* Enhanced Connection Line with progress indication */}
          {index < topics.length - 1 && (
            <View
              style={[
                styles.connectionLine,
                isCompleted ? styles.connectionLineCompleted : null,
              ]}
            >
              {showProgress && !isCompleted && (
                <View
                  style={[
                    styles.connectionLineProgress,
                    {
                      height: `${topic.progressPercent || 0}%`,
                      backgroundColor: progressColor,
                    },
                  ]}
                />
              )}
            </View>
          )}

          {/* Enhanced Topic Circle with visual depth */}
          <View
            style={[
              styles.topicCircle,
              {
                backgroundColor: circleBackgroundColor,
                borderColor: circleBorderColor,
                borderWidth: circleBorderWidth,
              },
              isCurrent && styles.currentCircle,
              circleShadow,
            ]}
          >
            {isCompleted && (
              <Ionicons name="checkmark" size={20} color={Colors.background.secondary} />
            )}
            {isCurrent && !isCompleted && (
              <>
                <View style={styles.currentDot} />
                <View style={styles.currentPulseRing} />
              </>
            )}
            {isLocked && (
              <Ionicons name="lock-closed" size={16} color={Colors.text.tertiary} />
            )}
          </View>

          {/* Enhanced Quiz Status Badge with background and score */}
          {showQuizIcon && (
            <View style={[styles.quizBadge, { backgroundColor: quizBackgroundColor }]}>
              <Ionicons name={quizIconName} size={14} color={quizIconColor} />
              {topic.quizScore !== undefined && topic.quizScore > 0 && (
                <Text style={styles.quizBadgeScore}>{topic.quizScore}%</Text>
              )}
            </View>
          )}

          {/* Progress indicator for in-progress topics */}
          {showProgress && !isCompleted && (
            <View style={styles.progressIndicator}>
              <Text style={styles.progressText}>{Math.round(topic.progressPercent || 0)}%</Text>
            </View>
          )}

          {/* Enhanced Topic Label */}
          {showLabels && (
            <Text
              style={[
                styles.topicLabel,
                isCurrent && styles.currentLabel,
                isLocked && styles.lockedLabel
              ]}
              numberOfLines={2}
            >
              {topic.title}
            </Text>
          )}

          {/* Enhanced Quiz Score Display */}
          {topic.hasQuiz && (topic.quizStatus === 'passed' || topic.quizCompleted) && topic.quizScore !== undefined && (
            <View style={styles.quizScoreContainer}>
              <Ionicons name="trophy" size={12} color={Colors.secondary} />
              <Text style={styles.quizScore}>{topic.quizScore}%</Text>
            </View>
          )}

          {/* Pending Quiz Indicator */}
          {topic.hasQuiz && topic.quizRequired && !topic.quizCompleted && topic.quizStatus !== 'passed' && isCompleted && (
            <View style={styles.pendingQuizBadge}>
              <Ionicons name="arrow-forward" size={10} color={Colors.warning} />
              <Text style={styles.pendingQuizText}>Quiz Required</Text>
            </View>
          )}

          {/* Enhanced Status Icon */}
          {isCurrent && (
            <View style={styles.currentBadge}>
              <Ionicons name="arrow-redo" size={12} color={Colors.primary} />
              <Text style={styles.currentBadgeText}>In Progress</Text>
            </View>
          )}

          {/* Completion Badge */}
          {isCompleted && (
            <View style={styles.completedBadge}>
              <Ionicons name="checkmark-done" size={12} color={Colors.secondary} />
              <Text style={styles.completedBadgeText}>Completed</Text>
            </View>
          )}

          {/* Final Topic Indicator */}
          {topic.isFinalTopic && isCompleted && (
            <View style={styles.finalTopicBadge}>
              <Ionicons name="flag" size={12} color={Colors.secondary} />
              <Text style={styles.finalTopicText}>Final Topic</Text>
            </View>
          )}

          {/* Locked indicator */}
          {isLocked && (
            <View style={styles.lockedBadge}>
              <Ionicons name="lock-closed" size={10} color={Colors.text.tertiary} />
              <Text style={styles.lockedBadgeText}>Locked</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading progress...</Text>
      </View>
    );
  }

  if (topics.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No topics available</Text>
      </View>
    );
  }

  if (horizontal) {
    return (
      <View style={[styles.horizontalContainer, compact && styles.compactHorizontalContainer]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalScrollContent}
        >
          {topics.map((topic, index) => renderTopicIndicator(topic, index))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.verticalContainer}>
      {topics.map((topic, index) => renderTopicIndicator(topic, index))}
    </View>
  );
};

const styles = StyleSheet.create({
  // Loading state
  loadingContainer: {
    padding: Spacing.lg,
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  emptyContainer: {
    padding: Spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
  },

  // Horizontal layout
  horizontalContainer: {
    paddingVertical: Spacing.md,
  },
  compactHorizontalContainer: {
    paddingVertical: Spacing.sm,
  },
  horizontalScrollContent: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.lg,
  },

  // Vertical layout
  verticalContainer: {
    paddingVertical: Spacing.md,
  },

  // Topic container (vertical) with enhanced states
  topic: {
    marginBottom: Spacing.md,
  },
  topicCurrent: {
    backgroundColor: Colors.primaryLight + '20', // 20% opacity
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  topicLocked: {
    opacity: 0.6,
  },
  topicContainer: {
    alignItems: 'center',
    position: 'relative',
  },

  // Connection line between topics (enhanced with progress)
  connectionLine: {
    position: 'absolute',
    top: 24,
    left: 15,
    width: 2,
    height: 40,
    backgroundColor: Colors.ui.divider,
    zIndex: 0,
    borderRadius: 1,
    overflow: 'hidden',
  },
  connectionLineCompleted: {
    backgroundColor: Colors.secondary,
  },
  connectionLineProgress: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.primary,
    borderRadius: 1,
  },

  // Topic circle
  topicCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...Shadows.small,
  },
  currentCircle: {
    ...Shadows.medium,
    shadowColor: Colors.primary,
    shadowOpacity: 0.3,
  },

  // Current topic pulse (enhanced)
  currentDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.background.secondary,
  },
  currentPulseRing: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.primary,
    opacity: 0.3,
  },

  // Enhanced quiz badge
  quizBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.background.secondary,
    borderRadius: 10,
    padding: 2,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    ...Shadows.small,
  },
  quizBadgeCompleted: {
    borderColor: Colors.secondary,
  },
  quizBadgeScore: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.text.secondary,
    fontWeight: '600',
  },

  // Topic label
  topicLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
    // Wide enough that a two-word topic breaks between words, not inside one.
    width: 116,
  },
  currentLabel: {
    color: Colors.primary,
    fontWeight: '600',
  },
  lockedLabel: {
    color: Colors.text.tertiary,
    fontStyle: 'italic',
  },

  // Progress indicator for in-progress topics
  progressIndicator: {
    position: 'absolute',
    top: -4,
    left: -4,
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 3,
    color: Colors.primary,
    fontWeight: '700',
  },

  // Enhanced quiz score display
  quizScore: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.secondary,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  quizScoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: 4,
  },

  // Current badge
  currentBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    marginTop: Spacing.xs,
  },
  currentBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.primary,
    fontWeight: '600',
  },

  // Enhanced compact layout styles
  compactTopic: {
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  compactTopicCurrent: {
    backgroundColor: Colors.primaryLight + '30',
    borderRadius: BorderRadius.sm,
    padding: Spacing.xs,
  },
  compactTopicLocked: {
    opacity: 0.5,
  },
  compactIndicatorContainer: {
    position: 'relative',
  },
  compactCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.background.secondary,
  },
  compactProgressRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.ui.divider,
    backgroundColor: 'transparent',
  },
  compactProgressFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.primary,
    borderRadius: 14,
  },
  compactQuizBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    padding: 1,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  compactProgressBadge: {
    position: 'absolute',
    top: -2,
    left: -2,
    backgroundColor: Colors.primaryLight,
    borderRadius: 6,
    paddingHorizontal: 2,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  compactProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 4,
    color: Colors.primary,
    fontWeight: '700',
  },
  compactLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
    maxWidth: 60,
  },
  compactLabelCurrent: {
    color: Colors.primary,
    fontWeight: '600',
  },
  // Enhanced badge styles
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#D1FAE5',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.secondary,
  },
  completedBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.secondary,
    fontWeight: '700',
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: 4,
  },
  lockedBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 3,
    color: Colors.text.tertiary,
    fontWeight: '600',
  },

  // Pending quiz badge (enhanced)
  pendingQuizBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight || '#FEF3E7',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  pendingQuizText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.warning,
    fontWeight: '600',
  },
  // Final topic badge (enhanced)
  finalTopicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#D1FAE5',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.secondary,
  },
  finalTopicText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.secondary,
    fontWeight: '600',
  },
});

export default CourseProgressIndicator;
