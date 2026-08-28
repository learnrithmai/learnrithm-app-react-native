/**
 * Question Explanation Modal Component
 *
 * Shows detailed explanations for quiz questions including:
 * - Question and answer breakdown
 * - Correct vs incorrect answer comparison
 * - Text explanation support
 * - Video explanation support (YouTube)
 * - Topic and difficulty indicators
 * - Educational feedback for learning
 *
 * Features:
 * - Modal presentation with smooth animations
 * - Video player integration for visual explanations
 * - Accessible UI with proper labels
 * - Responsive design for all screen sizes
 * - Performance optimized rendering
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { YouTubeVideoPlayer } from './YouTubeVideoPlayer';
import { QuizQuestion } from '@/lib/api/client';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface QuestionExplanationModalProps {
  visible: boolean;
  question: QuizQuestion;
  userAnswer?: string | number;
  onClose: () => void;
}

export const QuestionExplanationModal: React.FC<QuestionExplanationModalProps> = ({
  visible,
  question,
  userAnswer,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [videoLoading, setVideoLoading] = useState(false);
  const slideAnimation = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  const isCorrect = String(userAnswer) === String(question.correctAnswer);
  const hasExplanation = !!question.explanation;
  const hasVideo = !!question.explanationVideo;
  const hasTopic = !!question.topic;
  const hasDifficulty = !!question.difficulty;

  // Animate modal in/out
  useEffect(() => {
    if (visible) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Animated.timing(slideAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnimation, {
        toValue: SCREEN_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnimation]);

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
  };

  const handleVideoLoadStart = () => {
    setVideoLoading(true);
  };

  const handleVideoLoadEnd = () => {
    setVideoLoading(false);
  };

  const getDifficultyColor = (difficulty?: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy':
        return Colors.secondary;
      case 'medium':
        return Colors.warning;
      case 'hard':
        return Colors.error;
      default:
        return Colors.text.secondary;
    }
  };

  const getDifficultyLabel = (difficulty?: string) => {
    switch (difficulty?.toLowerCase()) {
      case 'easy':
        return 'Easy';
      case 'medium':
        return 'Medium';
      case 'hard':
        return 'Hard';
      default:
        return difficulty;
    }
  };

  const getVideoId = (videoUrl?: string): string | null => {
    if (!videoUrl) return null;

    // Handle different YouTube URL formats
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\s]+)/,
    ];

    for (const pattern of patterns) {
      const match = videoUrl.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    return null;
  };

  const videoId = getVideoId(question.explanationVideo);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      testID="question-explanation-modal"
      accessibilityRole="modal"
    >
      {/* Backdrop */}
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={handleClose}
        testID="modal-backdrop"
      >
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{ translateY: slideAnimation }],
              paddingBottom: insets.bottom,
            },
          ]}
          testID="modal-content"
        >
          <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
            {/* Header */}
            <View style={[styles.header, { paddingTop: insets.top }]}>
              <View style={styles.headerContent}>
                <View style={styles.headerLeft}>
                  {hasTopic && (
                    <View style={styles.topicBadge}>
                      <Ionicons name="library-outline" size={16} color={Colors.primary} />
                      <Text style={styles.topicText}>{question.topic}</Text>
                    </View>
                  )}
                  {hasDifficulty && (
                    <View
                      style={[
                        styles.difficultyBadge,
                        { backgroundColor: getDifficultyColor(question.difficulty) + '20' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.difficultyText,
                          { color: getDifficultyColor(question.difficulty) },
                        ]}
                      >
                        {getDifficultyLabel(question.difficulty)}
                      </Text>
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={handleClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  testID="close-button"
                  accessibilityLabel="Close explanation"
                  accessibilityRole="button"
                >
                  <Ionicons name="close" size={24} color={Colors.text.primary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.title}>Question Explanation</Text>
            </View>

            {/* Content */}
            <ScrollView
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={true}
            >
              {/* Question */}
              <View style={styles.section}>
                <Text style={styles.questionText}>{question.question}</Text>
              </View>

              {/* Answer Status */}
              <View
                style={[
                  styles.statusCard,
                  isCorrect ? styles.statusCardCorrect : styles.statusCardIncorrect,
                ]}
                testID="answer-status-card"
              >
                <View
                  style={[
                    styles.statusIconContainer,
                    isCorrect ? styles.statusIconCorrect : styles.statusIconIncorrect,
                  ]}
                >
                  <Ionicons
                    name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                    size={32}
                    color={isCorrect ? Colors.secondary : Colors.error}
                  />
                </View>

                <View style={styles.statusContent}>
                  <Text
                    style={[
                      styles.statusText,
                      isCorrect ? styles.statusTextCorrect : styles.statusTextIncorrect,
                    ]}
                  >
                    {isCorrect ? 'Correct!' : 'Incorrect'}
                  </Text>
                  {!isCorrect && userAnswer !== undefined && (
                    <Text style={styles.statusSubtext}>
                      Review the explanation below to understand the correct answer
                    </Text>
                  )}
                </View>
              </View>

              {/* Answer Breakdown */}
              <View style={styles.section} testID="answer-breakdown">
                <Text style={styles.sectionTitle}>Answer Breakdown</Text>

                <View style={styles.answerOptionsContainer} testID="answer-options">
                  {question.options?.map((option, index) => {
                    const isCorrectAnswer = String(option) === String(question.correctAnswer);
                    const isUserAnswer = String(option) === String(userAnswer);
                    const isSelected = isCorrectAnswer || (!isCorrect && isUserAnswer);

                    return (
                      <View
                        key={index}
                        style={[
                          styles.optionCard,
                          isSelected && styles.optionCardSelected,
                          isCorrectAnswer && styles.optionCardCorrect,
                          !isCorrect && isUserAnswer && styles.optionCardIncorrect,
                        ]}
                        testID={`answer-option-${index}`}
                      >
                        <View style={styles.optionContent}>
                          <View
                            style={[
                              styles.optionBullet,
                              isSelected && styles.optionBulletSelected,
                            ]}
                          >
                            {isCorrectAnswer && (
                              <Ionicons
                                name="checkmark"
                                size={16}
                                color={Colors.background.secondary}
                                testID="correct-answer-indicator"
                              />
                            )}
                            {!isCorrect && isUserAnswer && (
                              <Ionicons
                                name="close"
                                size={16}
                                color={Colors.background.secondary}
                                testID="incorrect-answer-indicator"
                              />
                            )}
                          </View>

                          <Text
                            style={[
                              styles.optionText,
                              isSelected && styles.optionTextSelected,
                            ]}
                          >
                            {option}
                          </Text>

                          {isCorrectAnswer && (
                            <Ionicons
                              name="checkmark-circle"
                              size={20}
                              color={Colors.secondary}
                              style={styles.optionIcon}
                            />
                          )}
                          {!isCorrect && isUserAnswer && (
                            <Ionicons
                              name="close-circle"
                              size={20}
                              color={Colors.error}
                              style={styles.optionIcon}
                            />
                          )}
                        </View>

                        {isCorrectAnswer && (
                          <View style={styles.correctBadge}>
                            <Text style={styles.correctBadgeText}>Correct Answer</Text>
                          </View>
                        )}
                        {!isCorrect && isUserAnswer && (
                          <View style={styles.incorrectBadge}>
                            <Text style={styles.incorrectBadgeText}>Your Answer</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Video Explanation */}
              {hasVideo && videoId && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Video Explanation</Text>

                  <View style={styles.videoContainer} testID="video-player">
                    {videoLoading && (
                      <View style={styles.videoLoading}>
                        <Text style={styles.videoLoadingText}>Loading video...</Text>
                      </View>
                    )}
                    <YouTubeVideoPlayer
                      videoId={videoId}
                      onLoadStart={handleVideoLoadStart}
                      onLoadEnd={handleVideoLoadEnd}
                      style={styles.videoPlayer}
                    />
                  </View>
                </View>
              )}

              {/* Text Explanation */}
              {hasExplanation && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Explanation</Text>

                  <View style={styles.explanationBox} testID="explanation-text">
                    <Ionicons
                      name="bulb-outline"
                      size={20}
                      color={Colors.warning}
                      style={styles.explanationIcon}
                    />
                    <Text style={styles.explanationText}>
                      {question.explanation}
                    </Text>
                  </View>
                </View>
              )}

              {/* Learning Tip */}
              <View style={styles.learningTip}>
                <Ionicons name="bulb-outline" size={16} color={Colors.warning} />
                <Text style={styles.learningTipText}>
                  {isCorrect
                    ? 'Great job! You got this question right.'
                    : 'Don\'t worry! Review the explanation to learn from this question.'}
                </Text>
              </View>
            </ScrollView>

            {/* Footer Action */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.closeButtonFooter}
                onPress={handleClose}
                activeOpacity={0.8}
              >
                <Text style={styles.closeButtonText}>Continue</Text>
                <Ionicons name="arrow-forward" size={20} color={Colors.background.secondary} />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Colors.background.primary,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    maxHeight: SCREEN_HEIGHT * 0.9,
    ...Shadows.large,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  topicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight + '30',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },
  topicText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  difficultyBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  difficultyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
  },
  closeButton: {
    padding: Spacing.xs,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  section: {
    marginBottom: Spacing.lg,
  },
  questionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    fontWeight: '600',
    lineHeight: 24,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  statusCardCorrect: {
    backgroundColor: Colors.secondaryLight + '20',
    borderWidth: 1,
    borderColor: Colors.secondary,
  },
  statusCardIncorrect: {
    backgroundColor: Colors.error + '10',
    borderWidth: 1,
    borderColor: Colors.error,
  },
  statusIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  statusIconCorrect: {
    backgroundColor: Colors.secondaryLight + '30',
  },
  statusIconIncorrect: {
    backgroundColor: Colors.error + '20',
  },
  statusContent: {
    flex: 1,
  },
  statusText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  statusTextCorrect: {
    color: Colors.secondaryDark,
  },
  statusTextIncorrect: {
    color: Colors.error,
  },
  statusSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  sectionTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  answerOptionsContainer: {
    gap: Spacing.sm,
  },
  optionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  optionCardSelected: {
    ...Shadows.medium,
  },
  optionCardCorrect: {
    backgroundColor: Colors.secondaryLight + '20',
    borderColor: Colors.secondary,
  },
  optionCardIncorrect: {
    backgroundColor: Colors.error + '10',
    borderColor: Colors.error,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  optionBullet: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.ui.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionBulletSelected: {
    backgroundColor: Colors.primary,
  },
  optionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    flex: 1,
    lineHeight: 20,
  },
  optionTextSelected: {
    fontWeight: '600',
  },
  optionIcon: {
    marginLeft: Spacing.xs,
  },
  correctBadge: {
    backgroundColor: Colors.secondary,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  correctBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.background.secondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  incorrectBadge: {
    backgroundColor: Colors.error,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  incorrectBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.background.secondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  videoContainer: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.background.dark,
    aspectRatio: 16 / 9,
  },
  videoLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background.dark,
    zIndex: 1,
  },
  videoLoadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.inverse,
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  explanationBox: {
    flexDirection: 'row',
    backgroundColor: Colors.warningLight + '20',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.warningLight,
  },
  explanationIcon: {
    marginTop: 2,
  },
  explanationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    flex: 1,
    lineHeight: 22,
  },
  learningTip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight + '20',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
  },
  learningTipText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
    flex: 1,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  closeButtonFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    minHeight: 52,
    ...Shadows.medium,
  },
  closeButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.background.secondary,
    fontWeight: '700',
  },
});
