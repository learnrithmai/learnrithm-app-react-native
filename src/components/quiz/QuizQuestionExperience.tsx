/**
 * Quiz Question Experience
 *
 * The question-taking surface shared by the full quiz screen
 * (src/app/quiz/[quizId].tsx) and the in-course checkpoint quiz
 * (src/components/QuizModal.tsx), so both look and behave identically:
 * - Editorial question card (Playfair) with letter-tile answer options
 * - Correct = green, wrong = warm orange, selected = blue
 * - Full-screen cream feedback overlay with randomized copy, points
 *   subtitle, explanation, inline YouTube video (with an "Open in YouTube
 *   App" fallback) and an explicit Next Question / See Results button
 * - Confetti for correct answers, shake for wrong ones
 *
 * The parent owns the state (selection, feedback, score, streak, answer
 * locking and persistence); this component only renders and animates.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizQuestion } from '@/constants/quizData';
import { quizCopy } from '@/constants/quizCopy';
import { useQuizVibration } from '@/hooks/useQuizVibration';
import ExplanationVideo from '@/components/quiz/ExplanationVideo';

/** The slice of QuizQuestion this experience actually renders. */
export type QuizExperienceQuestion = Pick<
  QuizQuestion,
  'question' | 'options' | 'correctAnswer' | 'explanation' | 'explanationVideo' | 'points'
>;

// Normalize a raw explanation video (bare ID or full YouTube URL) down to a
// bare video ID for the embed URL — mirrors onboarding Screen5. null means
// "no video" (we render the text explanation only, if any).
const getYouTubeId = (value?: string): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([^&?/\s]{6,})/
  );
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{6,12}$/.test(trimmed)) return trimmed;
  return null;
};

// Random index into a copy list — only ever called from press handlers so the
// rendered title and its accessibility label always agree.
const pickCopyIndex = (list: readonly string[]): number =>
  Math.floor(Math.random() * list.length);

interface QuizQuestionExperienceProps {
  question: QuizExperienceQuestion;
  questionIndex: number;
  totalQuestions: number;
  selectedAnswer: number | null;
  showFeedback: boolean;
  isCorrect: boolean;
  streak: number;
  /** Points earned for this answer; falls back to the question's base points. */
  pointsAwarded?: number;
  onSelectAnswer: (index: number) => void;
  onNext: () => void;
  isLastQuestion: boolean;
  /** Bookmark / hint controls rendered in the question card header. */
  headerRight?: React.ReactNode;
  /** Set to false when the parent already drives haptics (the /quiz screen). */
  enableVibration?: boolean;
  /** Honors the caller's reduce-motion detection when provided. */
  reduceMotionEnabled?: boolean;
}

export function QuizQuestionExperience({
  question,
  questionIndex,
  totalQuestions,
  selectedAnswer,
  showFeedback,
  isCorrect,
  streak,
  pointsAwarded,
  onSelectAnswer,
  onNext,
  isLastQuestion,
  headerRight,
  enableVibration = true,
  reduceMotionEnabled,
}: QuizQuestionExperienceProps) {
  // Animations owned here: shake (wrong answer), confetti (correct answer)
  // and the 200ms feedback overlay fade.
  const [shakeAnimation] = useState(new Animated.Value(0));
  const [confettiScale] = useState(new Animated.Value(0));
  const [feedbackOpacity] = useState(new Animated.Value(0));

  // Which copy variant to show — rolled once per answer, at press time.
  const [feedbackRoll, setFeedbackRoll] = useState({ correct: 0, incorrect: 0, streak: 0 });

  // Reduce-motion preference, unless the caller already tracks it.
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const prefersReducedMotion = reduceMotionEnabled ?? systemReduceMotion;

  const { triggerSelectionVibration, triggerAnswerVibration } = useQuizVibration();

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setSystemReduceMotion(enabled);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setSystemReduceMotion(enabled);
    });
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  // Fade the overlay in and fire the win/lose animation when feedback shows.
  useEffect(() => {
    if (!showFeedback) return;
    feedbackOpacity.setValue(0);
    Animated.timing(feedbackOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    if (isCorrect) {
      // Confetti pop
      confettiScale.setValue(0);
      Animated.sequence([
        Animated.timing(confettiScale, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(confettiScale, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Shake the question card
      shakeAnimation.setValue(0);
      Animated.sequence([
        Animated.timing(shakeAnimation, {
          toValue: 10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: -10,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: 5,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: -5,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: 0,
          duration: 50,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [showFeedback, isCorrect, feedbackOpacity, confettiScale, shakeAnimation]);

  const explanationVideoId = getYouTubeId(question.explanationVideo);
  const pointsLabel = pointsAwarded ?? question.points;

  const correctTitle =
    quizCopy.feedback.correct[feedbackRoll.correct] ?? quizCopy.feedback.correct[0];
  const incorrectTitle =
    quizCopy.feedback.incorrect[feedbackRoll.incorrect] ?? quizCopy.feedback.incorrect[0];
  const streakMessage = (
    quizCopy.feedback.streak[feedbackRoll.streak] ?? quizCopy.feedback.streak[0]
  ).replace('{count}', streak.toString());

  const handlePress = async (index: number) => {
    // Roll the feedback copy now so the title is stable for the whole overlay.
    setFeedbackRoll({
      correct: pickCopyIndex(quizCopy.feedback.correct),
      incorrect: pickCopyIndex(quizCopy.feedback.incorrect),
      streak: pickCopyIndex(quizCopy.feedback.streak),
    });
    if (enableVibration) {
      await triggerSelectionVibration();
      await triggerAnswerVibration(index === question.correctAnswer);
    }
    onSelectAnswer(index);
  };

  return (
    <>
      {/* Question Card */}
      <Animated.View
        style={[
          styles.questionCard,
          {
            transform: [{ translateX: shakeAnimation }],
          },
        ]}
        accessible={true}
        accessibilityLabel={`Question ${questionIndex + 1} of ${totalQuestions}`}
        accessibilityRole="region"
        accessibilityLiveRegion="polite"
      >
        <View
          style={styles.questionHeader}
          accessible={true}
          accessibilityRole="region"
        >
          <Text
            style={styles.questionText}
            accessible={true}
            accessibilityLabel={`Question ${questionIndex + 1}: ${question.question}`}
            accessibilityRole="text"
            accessibilityLiveRegion="polite"
          >
            {question.question}
          </Text>
          {headerRight ? (
            <View
              style={styles.headerActions}
              accessible={true}
              accessibilityLabel="Question actions"
              accessibilityRole="toolbar"
            >
              {headerRight}
            </View>
          ) : null}
        </View>
      </Animated.View>

      {/* Answer Options */}
      <View
        style={styles.answersContainer}
        accessible={true}
        accessibilityLabel={`Answer options for question ${questionIndex + 1}`}
        accessibilityRole="radiogroup"
        importantForAccessibility="yes"
      >
        {question.options.map((option, index) => {
          const isSelected = selectedAnswer === index;
          const isCorrectAnswer = index === question.correctAnswer;
          const showCorrect = showFeedback && isCorrectAnswer;
          const showIncorrect = showFeedback && isSelected && !isCorrectAnswer;

          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.answerOption,
                isSelected && styles.answerSelected,
                showCorrect && styles.answerCorrect,
                showIncorrect && styles.answerIncorrect,
              ]}
              onPress={() => handlePress(index)}
              disabled={selectedAnswer !== null}
              activeOpacity={0.8}
              accessible={true}
              accessibilityLabel={`Option ${String.fromCharCode(65 + index)}: ${option}${isSelected ? '. Selected' : ''}${showCorrect ? '. Correct answer' : ''}${showIncorrect ? '. Incorrect answer' : ''}`}
              accessibilityHint={`Double tap to select ${String.fromCharCode(65 + index)}${isSelected ? ' (currently selected)' : ''}`}
              accessibilityRole="button"
              accessibilityState={{
                selected: isSelected,
                disabled: selectedAnswer !== null,
              }}
              accessibilityLiveRegion={showFeedback ? 'polite' : 'none'}
              testID={`quiz-answer-option-${index}`}
            >
              <View
                style={[
                  styles.answerIndicator,
                  isSelected && styles.answerIndicatorSelected,
                  showCorrect && styles.answerIndicatorCorrect,
                  showIncorrect && styles.answerIndicatorIncorrect,
                ]}
                accessible={true}
                accessibilityLabel={showCorrect ? 'Correct answer indicator' : showIncorrect ? 'Incorrect answer indicator' : `Answer option ${String.fromCharCode(65 + index)}`}
                accessibilityRole="text"
              >
                {showCorrect ? (
                  <Ionicons
                    name="checkmark"
                    size={20}
                    color={Colors.background.secondary}
                    accessible={true}
                    accessibilityLabel="Correct answer checkmark"
                  />
                ) : showIncorrect ? (
                  <Ionicons
                    name="close"
                    size={20}
                    color={Colors.background.secondary}
                    accessible={true}
                    accessibilityLabel="Incorrect answer cross"
                  />
                ) : (
                  <Text
                    style={styles.answerIndicatorText}
                    accessible={true}
                    accessibilityLabel={`Option ${String.fromCharCode(65 + index)}`}
                  >
                    {String.fromCharCode(65 + index)}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.answerText,
                  isSelected && styles.answerTextSelected,
                  showCorrect && styles.answerTextCorrect,
                  showIncorrect && styles.answerTextIncorrect,
                ]}
              >
                {option}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Feedback Overlay */}
      {showFeedback && (
        <Animated.View
          style={[
            styles.feedbackOverlay,
            {
              opacity: feedbackOpacity.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
              }),
            },
          ]}
          accessible={true}
          accessibilityLabel={isCorrect ? 'Correct answer feedback' : 'Incorrect answer feedback'}
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          importantForAccessibility="yes"
        >
          {/* Scrollable so the explanation VIDEO (last element, 210px) is
              always reachable — with a long text explanation the centered
              overlay pushed it below the screen with no way to scroll.
              flex:1 (not size-to-content) — ScrollViews without explicit
              height can collapse to 0 inside centered overlays on iOS. */}
          <ScrollView
            style={styles.feedbackScroll}
            contentContainerStyle={styles.feedbackScrollContent}
            showsVerticalScrollIndicator={false}
          >
          {isCorrect ? (
            <View
              style={styles.correctFeedback}
              accessible={true}
              accessibilityLabel={`Correct! ${correctTitle}. ${streak >= 3 ? streakMessage : `You earned ${pointsLabel} points`}`}
              accessibilityRole="text"
            >
              <Text
                style={styles.feedbackTitle}
                accessible={true}
                accessibilityLabel={correctTitle}
                accessibilityRole="text"
              >
                {correctTitle}
              </Text>
              <Text
                style={styles.feedbackSubtitle}
                accessible={true}
                accessibilityLabel={streak >= 3 ? streakMessage : `You earned ${pointsLabel} points`}
                accessibilityRole="text"
              >
                {streak >= 3 ? streakMessage : `+${pointsLabel} points`}
              </Text>
            </View>
          ) : (
            <View
              style={styles.incorrectFeedback}
              accessible={true}
              accessibilityLabel={`Incorrect. ${incorrectTitle}. The correct answer is ${question.options[question.correctAnswer]}`}
              accessibilityRole="alert"
            >
              <Text
                style={styles.feedbackTitle}
                accessible={true}
                accessibilityLabel={incorrectTitle}
                accessibilityRole="text"
              >
                {incorrectTitle}
              </Text>
              <Text
                style={styles.feedbackSubtitle}
                accessible={true}
                accessibilityLabel={`The correct answer is ${question.options[question.correctAnswer]}`}
                accessibilityRole="text"
              >
                The correct answer is: {question.options[question.correctAnswer]}
              </Text>
            </View>
          )}

          {/* Explanation text for every answered question; the YouTube video
              plays only when the learner FAILED the question — the moment
              they want to understand why. */}
          {question.explanation ? (
            <Text
              style={styles.feedbackExplanation}
              accessible={true}
              accessibilityLabel={`Explanation: ${question.explanation}`}
              accessibilityRole="text"
            >
              {question.explanation}
            </Text>
          ) : null}
          {!isCorrect && explanationVideoId && (
            <ExplanationVideo videoId={explanationVideoId} />
          )}

          {/* Action Buttons */}
          <View
            style={styles.feedbackActions}
            accessible={true}
            accessibilityLabel="Quiz feedback actions"
            accessibilityRole="region"
          >
            <TouchableOpacity
              style={styles.nextButton}
              onPress={onNext}
              activeOpacity={0.8}
              accessible={true}
              accessibilityLabel={isLastQuestion
                ? `Finish quiz. Submit all answers and see results`
                : `Next question. Go to question ${questionIndex + 2} of ${totalQuestions}`}
              accessibilityHint={isLastQuestion
                ? 'Double tap to complete quiz and view results'
                : 'Double tap to continue to next question'}
              accessibilityRole="button"
              testID="quiz-next-button"
            >
              <Text style={styles.nextButtonText}>
                {isLastQuestion
                  ? quizCopy.quizTaking.finishButton
                  : quizCopy.quizTaking.nextButton}
              </Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </Animated.View>
      )}

      {/* Confetti Effect */}
      {showFeedback && isCorrect && !prefersReducedMotion && (
        <Animated.View
          style={[
            styles.confetti,
            {
              opacity: confettiScale.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
              }),
              transform: [
                {
                  scale: confettiScale.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.5, 1.2],
                  }),
                },
              ],
            },
          ]}
          accessible={true}
          accessibilityLabel="Celebration animation"
          accessibilityRole="image"
          importantForAccessibility="no"
        >
          <Text style={styles.confettiEmoji} accessibilityLabel="Celebration emoji">🎉</Text>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  questionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    ...Shadows.large,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  questionText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.3,
    flex: 1,
    textAlign: 'left',
    alignSelf: 'flex-start',
  },
  answersContainer: {
    gap: Spacing.md,
  },
  answerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.medium,
  },
  answerSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  answerCorrect: {
    borderColor: Colors.secondary,
    borderWidth: 2,
    backgroundColor: Colors.secondary + '10',
  },
  answerIncorrect: {
    borderColor: Colors.warning,
    borderWidth: 2,
    backgroundColor: Colors.warning + '10',
  },
  answerIndicator: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  answerIndicatorSelected: {
    backgroundColor: Colors.primary,
  },
  answerIndicatorCorrect: {
    backgroundColor: Colors.secondary,
  },
  answerIndicatorIncorrect: {
    backgroundColor: Colors.warning,
  },
  answerIndicatorText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  answerText: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.large * 1.4,
  },
  answerTextSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  answerTextCorrect: {
    color: Colors.secondary,
    fontWeight: '700',
  },
  answerTextIncorrect: {
    color: Colors.warning,
  },
  feedbackOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    padding: Spacing.xl,
  },
  // Scroll container inside the feedback overlay — fills the overlay
  // (flex:1) and centers its content via contentContainerStyle; content
  // scrolls when the explanation + video overflow.
  feedbackScroll: {
    flex: 1,
    width: '100%',
  },
  feedbackScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  correctFeedback: {
    alignItems: 'center',
  },
  incorrectFeedback: {
    alignItems: 'center',
  },
  feedbackTitle: {
    ...Typography.display,
    fontSize: 32,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  feedbackSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  feedbackActions: {
    width: '100%',
    gap: Spacing.md,
    // Breathing room between the video block above and the Next/See Results
    // button — they sat flush together once the video landed above it.
    marginTop: Spacing.lg,
  },
  // Inline explanation text + YouTube video (feedback overlay) — mirrors
  // onboarding Screen5. The video is rendered exactly like the course lesson
  // page: a WebView embed with an "Open in YouTube App" fallback on error.
  feedbackExplanation: {
    width: '100%',
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: Typography.body.fontSize.regular * 1.5,
    marginBottom: Spacing.md,
  },

  // Confetti burst (correct answers) — emoji popping over the feedback
  // overlay. Reconstructed after a botched style cleanup removed the tail of
  // this styles block.
  confetti: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    zIndex: 10,
  },
  confettiEmoji: {
    fontSize: 64,
  },
  nextButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 220,
  },
  nextButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.inverse,
  },
});
