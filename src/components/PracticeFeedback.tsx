/**
 * Practice Feedback Component
 *
 * Displays helpful feedback during practice mode including:
 * - Correct/incorrect status
 * - Explanation display
 * - Improvement suggestions
 * - Encouragement messages
 * - Topic recommendations
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { PracticeFeedback as PracticeFeedbackType } from '@/types/quizPractice';
import { MarkdownMathRenderer } from '@/components/MarkdownMathRenderer';
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';

interface PracticeFeedbackProps {
  /** Feedback data to display */
  feedback: PracticeFeedbackType;
  /** Callback when user dismisses feedback */
  onDismiss?: () => void;
  /** Optional custom container style */
  containerStyle?: ViewStyle;
  /** Optional custom title style */
  titleStyle?: TextStyle;
  /** Whether to show video explanations */
  showVideo?: boolean;
  /** Test ID for testing */
  testID?: string;
}

export const PracticeFeedback: React.FC<PracticeFeedbackProps> = ({
  feedback,
  onDismiss,
  containerStyle,
  titleStyle,
  showVideo = true,
  testID,
}) => {
  const [videoLoading, setVideoLoading] = useState(false);
  const player = useVideoPlayer(
    feedback.explanationVideo || '',
    (player) => {
      player.loop = false;
      player.play();
    }
  );

  const handleDismiss = () => {
    onDismiss?.();
  };

  const statusColor = feedback.isCorrect
    ? Colors.success.green
    : Colors.error.red;

  const statusIcon = feedback.isCorrect ? 'checkmark-circle' : 'close-circle';
  const statusText = feedback.isCorrect ? 'Correct!' : 'Not quite...';

  return (
    <View style={[styles.container, containerStyle]} testID={testID}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.statusContainer}>
          <Ionicons
            name={statusIcon}
            size={24}
            color={statusColor}
            style={styles.statusIcon}
          />
          <Text
            style={[
              styles.statusText,
              { color: statusColor },
              titleStyle,
            ]}
          >
            {statusText}
          </Text>
        </View>

        {onDismiss && (
          <TouchableOpacity
            onPress={handleDismiss}
            style={styles.dismissButton}
            accessibilityLabel="Dismiss feedback"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={24} color={Colors.text.secondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Answer comparison */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Answer</Text>
        <View style={[
          styles.answerBox,
          { backgroundColor: feedback.isCorrect ? Colors.success.green10 : Colors.error.red10 }
        ]}>
          <Text style={[
            styles.answerText,
            { color: feedback.isCorrect ? Colors.success.green700 : Colors.error.red700 }
          ]}>
            {feedback.userAnswer + 1}
          </Text>
        </View>

        {!feedback.isCorrect && (
          <>
            <Text style={styles.sectionTitle}>Correct Answer</Text>
            <View style={[styles.answerBox, { backgroundColor: Colors.success.green10 }]}>
              <Text style={[styles.answerText, { color: Colors.success.green700 }]}>
                {feedback.correctAnswer + 1}
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Explanation */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Explanation</Text>
        {/* Explanations can contain LaTeX ($...$ / $$...$$); render through the
            math-aware renderer instead of raw Text. */}
        <MarkdownMathErrorBoundary>
          <MarkdownMathRenderer content={feedback.explanation} />
        </MarkdownMathErrorBoundary>
      </View>

      {/* Video explanation */}
      {showVideo && feedback.explanationVideo && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Video Explanation</Text>
          <View style={styles.videoContainer}>
            {videoLoading && (
              <View style={styles.videoLoading}>
                <Text style={styles.loadingText}>Loading video...</Text>
              </View>
            )}
            <VideoView
              style={styles.video}
              player={player}
              allowsFullscreen
              allowsPictureInPicture
              nativeControls
            />
          </View>
        </View>
      )}

      {/* Suggestions */}
      {feedback.suggestions && feedback.suggestions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Suggestions</Text>
          {feedback.suggestions.map((suggestion, index) => (
            <View key={index} style={styles.suggestionItem}>
              <Ionicons
                name="bulb"
                size={16}
                color={Colors.warning.yellow}
                style={styles.suggestionIcon}
              />
              <Text style={styles.suggestionText}>{suggestion}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Related topics */}
      {feedback.relatedTopics && feedback.relatedTopics.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Related Topics</Text>
          <View style={styles.topicsContainer}>
            {feedback.relatedTopics.map((topic, index) => (
              <View key={index} style={styles.topicBadge}>
                <Text style={styles.topicText}>{topic}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Encouragement */}
      {feedback.showEncouragement && feedback.encouragementMessage && (
        <View style={styles.encouragement}>
          <Ionicons
            name="heart"
            size={20}
            color={Colors.primary}
            style={styles.encouragementIcon}
          />
          <Text style={styles.encouragementText}>
            {feedback.encouragementMessage}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.neutral.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    marginRight: Spacing.sm,
  },
  statusText: {
    fontFamily: Typography.fontFamily.semibold,
    fontSize: 18,
  },
  dismissButton: {
    padding: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontFamily: Typography.fontFamily.semibold,
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  answerBox: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  answerText: {
    fontFamily: Typography.fontFamily.semibold,
    fontSize: 24,
  },
  explanation: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 14,
    color: Colors.text.primary,
    lineHeight: 20,
  },
  videoContainer: {
    height: 200,
    backgroundColor: Colors.neutral.black,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  video: {
    flex: 1,
  },
  videoLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.neutral.black,
  },
  loadingText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 14,
    color: Colors.neutral.white,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
    backgroundColor: Colors.warning.yellow10,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  suggestionIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  suggestionText: {
    flex: 1,
    fontFamily: Typography.fontFamily.regular,
    fontSize: 14,
    color: Colors.text.primary,
    lineHeight: 20,
  },
  topicsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  topicBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  topicText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: Colors.primary,
  },
  encouragement: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  encouragementIcon: {
    marginRight: Spacing.sm,
  },
  encouragementText: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: 14,
    color: Colors.primary,
    lineHeight: 20,
  },
});

export default PracticeFeedback;
