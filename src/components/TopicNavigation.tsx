/**
 * Topic Navigation Component
 *
 * Provides next/previous navigation controls for course topics:
 * - Sequential topic navigation
 * - Navigation to quiz when required
 * - Progress-aware navigation
 * - Disabled state management
 * - Smooth transitions
 *
 * Features:
 * - Next/Previous topic buttons
 * - Quiz navigation when required
 * - Completion status display
 * - Keyboard shortcuts support
 * - Haptic feedback
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { TopicProgress } from '@/services/progressTracking';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TopicNavigationProps {
  currentTopic: TopicProgress | null;
  previousTopic: TopicProgress | null;
  nextTopic: TopicProgress | null;
  onNext?: () => void;
  onPrevious?: () => void;
  onQuizRequired?: () => void;
  disableNext?: boolean;
  disablePrevious?: boolean;
  showProgress?: boolean;
  compact?: boolean;
  floating?: boolean;
}

export const TopicNavigation: React.FC<TopicNavigationProps> = ({
  currentTopic,
  previousTopic,
  nextTopic,
  onNext,
  onPrevious,
  onQuizRequired,
  disableNext = false,
  disablePrevious = false,
  showProgress = true,
  compact = false,
  floating = false,
}) => {
  const router = useRouter();
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleNext = () => {
    if (disableNext || !nextTopic) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Check if quiz is required for current topic
    if (currentTopic?.hasQuiz && currentTopic.quizRequired && !currentTopic.lessonCompleted) {
      if (onQuizRequired) {
        onQuizRequired();
      }
      return;
    }

    if (onNext) {
      onNext();
    }
  };

  const handlePrevious = () => {
    if (disablePrevious || !previousTopic) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (onPrevious) {
      onPrevious();
    }
  };

  const navigateToTopic = (topic: TopicProgress) => {
    // Store topic data for navigation
    const topicData = {
      id: topic.id,
      courseId: topic.courseId,
      title: topic.title,
    };

    // Navigate to lesson screen
    router.push('/course/lesson');
  };

  const canGoNext = nextTopic && !disableNext;
  const canGoPrevious = previousTopic && !disablePrevious;
  const isQuizRequired = currentTopic?.hasQuiz && currentTopic.quizRequired && !currentTopic.lessonCompleted;

  const buttonStyle = compact ? styles.compactButton : styles.button;
  const buttonText = compact ? styles.compactButtonText : styles.buttonText;
  const containerStyle = floating ? styles.floatingContainer : styles.container;

  return (
    <Animated.View
      style={[
        containerStyle,
        {
          opacity: fadeAnim,
        },
      ]}
    >
      {/* Progress Bar */}
      {showProgress && currentTopic && !compact && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${currentTopic.status === 'completed' ? 100 : 50}%`,
                  backgroundColor:
                    currentTopic.status === 'completed'
                      ? Colors.secondary
                      : Colors.primary,
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {currentTopic.status === 'completed' ? 'Completed' : 'In Progress'}
          </Text>
        </View>
      )}

      {/* Navigation Buttons */}
      <View style={[styles.navigationButtons, compact && styles.compactNavigation]}>
        {/* Previous Button */}
        <TouchableOpacity
          style={[
            buttonStyle,
            styles.previousButton,
            !canGoPrevious && styles.buttonDisabled,
          ]}
          onPress={handlePrevious}
          disabled={!canGoPrevious}
          activeOpacity={0.7}
        >
          <Ionicons
            name="chevron-back"
            size={compact ? 16 : 20}
            color={canGoPrevious ? Colors.primary : Colors.text.tertiary}
          />
          {!compact && (
            <Text style={[buttonText, !canGoPrevious && styles.buttonTextDisabled]}>
              Previous
            </Text>
          )}
        </TouchableOpacity>

        {/* Current Topic Info */}
        {!compact && currentTopic && (
          <View style={styles.currentInfo}>
            <Text style={styles.currentTitle} numberOfLines={1}>
              {currentTopic.title}
            </Text>
            {isQuizRequired && (
              <View style={styles.quizRequiredBadge}>
                <Ionicons name="school" size={12} color={Colors.warning} />
                <Text style={styles.quizRequiredText}>Quiz Required</Text>
              </View>
            )}
          </View>
        )}

        {/* Next Button */}
        <TouchableOpacity
          style={[
            buttonStyle,
            styles.nextButton,
            (!canGoNext || isQuizRequired) && styles.buttonDisabled,
          ]}
          onPress={handleNext}
          disabled={!canGoNext || isQuizRequired}
          activeOpacity={0.7}
        >
          {!compact && (
            <Text style={[buttonText, (!canGoNext || isQuizRequired) && styles.buttonTextDisabled]}>
              {isQuizRequired ? 'Take Quiz' : 'Next'}
            </Text>
          )}
          <Ionicons
            name={isQuizRequired ? 'school' : 'chevron-forward'}
            size={compact ? 16 : 20}
            color={canGoNext && !isQuizRequired ? Colors.primary : Colors.text.tertiary}
          />
        </TouchableOpacity>
      </View>

      {/* Topic Sequence Info */}
      {showProgress && !compact && previousTopic && nextTopic && (
        <View style={styles.sequenceInfo}>
          <Text style={styles.sequenceText}>
            {previousTopic.title} ← {currentTopic?.title || 'Current'} → {nextTopic.title}
          </Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    padding: Spacing.md,
    ...Shadows.medium,
  },
  floatingContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    padding: Spacing.md,
    ...Shadows.large,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
    minWidth: 80,
  },
  navigationButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  compactNavigation: {
    gap: Spacing.xs,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.ui.divider,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    minHeight: 44,
    gap: Spacing.xs,
  },
  compactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.ui.divider,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    minHeight: 36,
    gap: Spacing.xs,
  },
  previousButton: {
    flex: 1,
  },
  nextButton: {
    flex: 1,
  },
  buttonDisabled: {
    backgroundColor: Colors.ui.divider,
    opacity: 0.5,
  },
  buttonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  compactButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.primary,
    fontWeight: '600',
  },
  buttonTextDisabled: {
    color: Colors.text.tertiary,
  },
  currentInfo: {
    flex: 2,
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  currentTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
  quizRequiredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight + '30',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  quizRequiredText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.warning,
    fontWeight: '600',
  },
  sequenceInfo: {
    marginTop: Spacing.sm,
    alignItems: 'center',
  },
  sequenceText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 2,
    color: Colors.text.tertiary,
    textAlign: 'center',
  },
});

export default TopicNavigation;
