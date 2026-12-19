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
  Modal,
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
import Mascot from '@/components/mascot/Mascot';
import AppButton from '@/components/AppButton';

// Feedback copy carries emoji; the sheet uses an icon and the mascot instead.
const stripEmoji = (text: string) =>
  text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B50}]/gu, '').trim();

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
  /**
   * 'sheet' (default): feedback slides up over the page. 'inline': feedback is
   * a card under the options, so the options stay visible (guided study).
   */
  feedbackPlacement?: 'sheet' | 'inline';
  /** Hide the "+N points" line when the question carries no points. */
  hidePoints?: boolean;
  /** Label for the button after feedback (defaults to Next Question / See Results). */
  nextLabel?: string;
  /** Inline feedback only: called once the feedback card is laid out. */
  onFeedbackLayout?: () => void;
}

/** Long questions shrink so the options stay on screen. */
export function questionTextSize(text: string): { fontSize: number; lineHeight: number } {
  const length = (text ?? '').length;
  if (length > 200) return { fontSize: 16, lineHeight: 23 };
  if (length > 110) return { fontSize: 18, lineHeight: 26 };
  return { fontSize: 22, lineHeight: 30 };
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
  feedbackPlacement = 'sheet',
  hidePoints = false,
  nextLabel,
  onFeedbackLayout,
}: QuizQuestionExperienceProps) {
  const inline = feedbackPlacement === 'inline';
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
        accessibilityRole="none"
        accessibilityLiveRegion="polite"
      >
        <View
          style={styles.questionHeader}
          accessible={true}
          accessibilityRole="none"
        >
          <Text
            style={[styles.questionText, questionTextSize(question.question)]}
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
                showIncorrect && inline && styles.answerIncorrectInline,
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
                  showIncorrect && inline && styles.answerIndicatorIncorrectInline,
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
                  showIncorrect && inline && styles.answerTextIncorrectInline,
                ]}
              >
                {option}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Feedback sheet: slides up from the bottom so the question stays
          readable above it and the Next button is always on screen. */}
      {inline && showFeedback ? (
        <View
          style={[styles.inlineCard, isCorrect ? styles.sheetCorrect : styles.sheetIncorrect]}
          accessibilityLiveRegion="assertive"
          onLayout={onFeedbackLayout}
          testID="quiz-inline-feedback"
        >
          <View style={styles.sheetHeader}>
            <Mascot mood={isCorrect ? 'cheer' : 'sad'} size={56} />
            <View style={styles.sheetHeaderText}>
              <View style={styles.sheetVerdictRow}>
                <Ionicons
                  name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                  size={22}
                  color={isCorrect ? Colors.secondary : Colors.error}
                />
                <Text
                  style={[styles.feedbackTitle, { color: isCorrect ? Colors.secondaryDark : Colors.error }]}
                  accessibilityRole="alert"
                >
                  {isCorrect ? stripEmoji(correctTitle) : 'Not quite'}
                </Text>
              </View>
              {isCorrect ? (
                streak >= 3 ? (
                  <Text style={styles.feedbackSubtitle}>{stripEmoji(streakMessage)}</Text>
                ) : hidePoints ? null : (
                  <Text style={styles.feedbackSubtitle}>{`+${pointsLabel} points`}</Text>
                )
              ) : (
                <Text style={styles.feedbackSubtitle}>
                  {`Correct answer: ${question.options[question.correctAnswer] ?? ''}`}
                </Text>
              )}
            </View>
          </View>
          {question.explanation ? (
            <Text style={styles.feedbackExplanation} accessibilityLabel={`Explanation: ${question.explanation}`}>
              {question.explanation}
            </Text>
          ) : null}
          {!isCorrect && explanationVideoId ? <ExplanationVideo videoId={explanationVideoId} /> : null}
          <AppButton
            title={nextLabel ?? (isLastQuestion ? quizCopy.quizTaking.finishButton : quizCopy.quizTaking.nextButton)}
            onPress={onNext}
            style={styles.inlineNext}
            testID="quiz-next-button"
          />
        </View>
      ) : null}

      <Modal
        visible={showFeedback && !inline}
        transparent
        animationType={prefersReducedMotion ? 'none' : 'slide'}
        statusBarTranslucent
        onRequestClose={() => {}}
      >
        <View style={styles.sheetBackdrop} pointerEvents="box-none">
          <View
            style={[
              styles.sheet,
              isCorrect ? styles.sheetCorrect : styles.sheetIncorrect,
            ]}
            accessibilityLiveRegion="assertive"
          >
            <View style={styles.sheetHeader}>
              <Mascot mood={isCorrect ? 'cheer' : 'sad'} size={72} />
              <View style={styles.sheetHeaderText}>
                <View style={styles.sheetVerdictRow}>
                  <Ionicons
                    name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                    size={22}
                    color={isCorrect ? Colors.secondary : Colors.error}
                  />
                  <Text
                    style={[
                      styles.feedbackTitle,
                      { color: isCorrect ? Colors.secondaryDark : Colors.error },
                    ]}
                    accessibilityRole="alert"
                  >
                    {stripEmoji(isCorrect ? correctTitle : incorrectTitle)}
                  </Text>
                </View>
                <Text style={styles.feedbackSubtitle}>
                  {isCorrect
                    ? streak >= 3
                      ? stripEmoji(streakMessage)
                      : hidePoints
                        ? ''
                        : `+${pointsLabel} points`
                    : `Correct answer: ${question.options[question.correctAnswer]}`}
                </Text>
              </View>
            </View>

            {/* Explanation for every answered question; the video plays only
                when the learner missed it. Scrolls inside the sheet. */}
            {question.explanation || (!isCorrect && explanationVideoId) ? (
              <ScrollView
                style={styles.feedbackScroll}
                showsVerticalScrollIndicator={false}
              >
                {question.explanation ? (
                  <Text
                    style={styles.feedbackExplanation}
                    accessibilityLabel={`Explanation: ${question.explanation}`}
                  >
                    {question.explanation}
                  </Text>
                ) : null}
                {!isCorrect && explanationVideoId && (
                  <ExplanationVideo videoId={explanationVideoId} />
                )}
              </ScrollView>
            ) : null}

            <TouchableOpacity
              style={[styles.nextButton, isCorrect && styles.nextButtonCorrect]}
              onPress={onNext}
              activeOpacity={0.8}
              accessible={true}
              accessibilityLabel={isLastQuestion
                ? `Finish quiz. Submit all answers and see results`
                : `Next question. Go to question ${questionIndex + 2} of ${totalQuestions}`}
              accessibilityRole="button"
              testID="quiz-next-button"
            >
              <Text style={styles.nextButtonText}>
                {nextLabel ??
                  (isLastQuestion
                    ? quizCopy.quizTaking.finishButton
                    : quizCopy.quizTaking.nextButton)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  questionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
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
    fontSize: 22,
    color: Colors.text.primary,
    lineHeight: 30,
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
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },
  answerSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  answerCorrect: {
    borderColor: Colors.secondary,
    backgroundColor: Colors.secondary + '14',
  },
  answerIncorrect: {
    borderColor: Colors.warning,
    backgroundColor: Colors.warning + '14',
  },
  // Inline feedback (guided study): the wrong option matches the red of the
  // feedback card and the review cards.
  answerIncorrectInline: {
    borderColor: Colors.error,
    backgroundColor: Colors.error + '14',
  },
  answerIndicatorIncorrectInline: {
    backgroundColor: Colors.error,
  },
  answerTextIncorrectInline: {
    color: Colors.error,
  },
  inlineCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  inlineNext: {
    alignSelf: 'stretch',
    marginTop: Spacing.sm,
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
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '72%',
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  sheetCorrect: {
    backgroundColor: '#E9F6EE',
    borderColor: '#BFE3CD',
  },
  sheetIncorrect: {
    backgroundColor: '#FDECEE',
    borderColor: '#F6C6CB',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetVerdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackScroll: {
    flexGrow: 0,
    flexShrink: 1,
    marginBottom: Spacing.sm,
  },
  feedbackTitle: {
    ...Typography.display,
    fontSize: 20,
    flex: 1,
  },
  feedbackSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginTop: 4,
  },
  feedbackExplanation: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
    marginBottom: Spacing.md,
  },
  nextButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    borderBottomWidth: 5,
    borderBottomColor: Colors.primaryDark,
  },
  nextButtonCorrect: {
    backgroundColor: Colors.secondary,
    borderBottomColor: Colors.secondaryDark,
  },
  nextButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.text.inverse,
  },
});
