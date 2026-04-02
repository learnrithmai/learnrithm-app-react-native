/**
 * Quiz Screen
 *
 * Interactive quiz with enhanced explanations, video explanations
 * for wrong answers, and comprehensive feedback.
 */

import React, { useState, useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getQuiz } from '@/constants/courseData';
import * as Haptics from 'expo-haptics';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const VIDEO_HEIGHT = 200;

interface UserAnswer {
  questionId: string;
  selectedAnswer: number | null;
  isCorrect: boolean | null;
}

export default function QuizScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quizId } = useLocalSearchParams();

  const quiz = useMemo(() => getQuiz(quizId as string), [quizId]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [showResults, setShowResults] = useState(false);

  const currentQuestion = quiz?.questions[currentQuestionIndex];

  // Sample explanation videos (in real app, these would be from course data)
  const getExplanationVideo = (questionId: string) => {
    // Return a sample video URL for demonstration
    return 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
  };

  // Initialize video player with current question's video
  const videoUrl = currentQuestion && showExplanation ? getExplanationVideo(currentQuestion.id) : '';
  const player = useVideoPlayer(videoUrl, (player) => {
    player.loop = false;
    player.play();
  });

  const handleSelectAnswer = (answerIndex: number) => {
    if (showResults) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedAnswer(answerIndex);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswer === null || !currentQuestion) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const isCorrect = selectedAnswer === currentQuestion.correctAnswer;
    if (isCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    const answer: UserAnswer = {
      questionId: currentQuestion.id,
      selectedAnswer,
      isCorrect,
    };

    setUserAnswers([...userAnswers, answer]);
    setShowExplanation(true);
  };

  const handleNextQuestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentQuestionIndex < (quiz?.questions.length || 0) - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedAnswer(null);
      setShowExplanation(false);
    } else {
      setShowResults(true);
    }
  };

  const handleRetry = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCurrentQuestionIndex(0);
    setSelectedAnswer(null);
    setShowExplanation(false);
    setUserAnswers([]);
    setShowResults(false);
  };

  const handleBackToLesson = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.back();
  };

  const renderOption = (option: string, index: number) => {
    const isSelected = selectedAnswer === index;
    const showResult = showExplanation;
    const isCorrectOption = index === currentQuestion?.correctAnswer;
    const isWrongSelection = isSelected && !isCorrectOption && showResult;

    return (
      <TouchableOpacity
        key={index}
        style={[
          styles.option,
          isSelected && !showResult && styles.optionSelected,
          showResult && isCorrectOption && styles.optionCorrect,
          showResult && isWrongSelection && styles.optionWrong,
        ]}
        onPress={() => handleSelectAnswer(index)}
        activeOpacity={0.7}
        disabled={showExplanation || showResults}
      >
        <View style={[
          styles.optionDot,
          isSelected && !showResult && styles.optionDotSelected,
          showResult && isCorrectOption && styles.optionDotCorrect,
          showResult && isWrongSelection && styles.optionDotWrong,
        ]}>
          {showResult && isCorrectOption && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
          {showResult && isWrongSelection && <Ionicons name="close" size={16} color="#FFFFFF" />}
        </View>
        <Text style={[
          styles.optionText,
          isSelected && !showResult && styles.optionTextSelected,
          showResult && isCorrectOption && styles.optionTextCorrect,
          showResult && isWrongSelection && styles.optionTextWrong,
        ]}>
          {option}
        </Text>
        {showResult && isCorrectOption && (
          <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
        )}
        {showResult && isWrongSelection && (
          <Ionicons name="close-circle" size={20} color={Colors.warning} />
        )}
      </TouchableOpacity>
    );
  };

  if (!quiz) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Quiz not found</Text>
      </View>
    );
  }

  // Calculate results
  const correctAnswers = userAnswers.filter((a) => a.isCorrect).length;
  const score = Math.round((correctAnswers / quiz.questions.length) * 100);
  const passed = score >= quiz.passingScore;

  if (showResults) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBackToLesson}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={24} color={Colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Quiz Results</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {/* Score Card */}
          <View style={[styles.scoreCard, { backgroundColor: passed ? Colors.primaryLight : '#FEE2E2' }]}>
            <View style={[styles.scoreIcon, { backgroundColor: passed ? Colors.primary : Colors.warning }]}>
              <Ionicons name={passed ? 'trophy' : 'close'} size={48} color="#FFFFFF" />
            </View>
            <Text style={styles.scoreNumber}>{score}%</Text>
            <Text style={[styles.scoreLabel, { color: passed ? Colors.primary : Colors.warning }]}>
              {passed ? 'Passed!' : 'Not Passed'}
            </Text>
            <Text style={styles.scoreSubtext}>
              {correctAnswers}/{quiz.questions.length} correct • {quiz.passingScore}% required to pass
            </Text>
          </View>

          {/* Review Answers */}
          <Text style={styles.sectionTitle}>Review Answers</Text>

          {userAnswers.map((answer, index) => {
            const question = quiz.questions.find((q) => q.id === answer.questionId);
            if (!question) return null;

            return (
              <View key={answer.questionId} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={[styles.reviewBadge, { backgroundColor: answer.isCorrect ? '#D1FAE5' : '#FEE2E2' }]}>
                    <Text style={[styles.reviewBadgeText, { color: answer.isCorrect ? Colors.secondary : Colors.warning }]}>
                      {answer.isCorrect ? 'Correct' : 'Incorrect'}
                    </Text>
                  </View>
                  <Text style={styles.reviewQuestionNumber}>Question {index + 1}</Text>
                </View>

                <Text style={styles.reviewQuestion}>{question.question}</Text>

                <View style={styles.reviewAnswerSection}>
                  <Text style={styles.reviewAnswerLabel}>Your Answer:</Text>
                  <Text style={[styles.reviewAnswer, !answer.isCorrect && styles.reviewAnswerWrong]}>
                    {question.options[answer.selectedAnswer || 0]}
                  </Text>
                  {!answer.isCorrect && (
                    <>
                      <Text style={styles.reviewAnswerLabel}>Correct Answer:</Text>
                      <Text style={styles.correctAnswer}>
                        {question.options[question.correctAnswer]}
                      </Text>
                    </>
                  )}
                </View>

                {question.explanation && (
                  <View style={styles.explanationSection}>
                    <Text style={styles.explanationLabel}>Explanation:</Text>
                    <Text style={styles.explanationText}>{question.explanation}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        {/* Bottom Actions */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRetry}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={20} color={Colors.primary} />
            <Text style={styles.retryButtonText}>Retry Quiz</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.continueButton, { backgroundColor: Colors.primary }]}
            onPress={handleBackToLesson}
            activeOpacity={0.8}
          >
            <Text style={styles.continueButtonText}>Back to Lesson</Text>
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const currentAnswer = userAnswers.find((a) => a.questionId === currentQuestion?.id);
  const isWrong = currentAnswer?.isCorrect === false;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBackToLesson}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{quiz.title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${((currentQuestionIndex + 1) / quiz.questions.length) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {currentQuestionIndex + 1}/{quiz.questions.length}
        </Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {currentQuestion && (
          <>
            {/* Question Card */}
            <View style={styles.questionCard}>
              <Text style={styles.questionNumber}>Question {currentQuestionIndex + 1}</Text>
              <Text style={styles.questionText}>{currentQuestion.question}</Text>

              {/* Options */}
              <View style={styles.optionsContainer}>
                {currentQuestion.options.map((option, index) => renderOption(option, index))}
              </View>

              {/* Enhanced Explanation Section */}
              {showExplanation && (
                <View style={styles.explanationContainer}>
                  {/* Answer Status */}
                  <View style={[styles.answerStatus, {
                    backgroundColor: currentAnswer?.isCorrect ? '#D1FAE5' : '#FEE2E2'
                  }]}>
                    <Ionicons
                      name={currentAnswer?.isCorrect ? 'checkmark-circle' : 'close-circle'}
                      size={24}
                      color={currentAnswer?.isCorrect ? Colors.secondary : Colors.warning}
                    />
                    <Text style={[styles.answerStatusText, {
                      color: currentAnswer?.isCorrect ? Colors.secondary : Colors.warning
                    }]}>
                      {currentAnswer?.isCorrect ? 'Correct!' : 'Incorrect'}
                    </Text>
                  </View>

                  {/* Correct Answer Display */}
                  {!currentAnswer?.isCorrect && (
                    <View style={styles.correctAnswerContainer}>
                      <Text style={styles.correctAnswerLabel}>Correct Answer:</Text>
                      <View style={styles.correctAnswerBox}>
                        <Text style={styles.correctAnswerText}>
                          {currentQuestion.options[currentQuestion.correctAnswer]}
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Text Explanation */}
                  {currentQuestion.explanation && (
                    <View style={styles.explanationSection}>
                      <Text style={styles.explanationLabel}>Explanation:</Text>
                      <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
                    </View>
                  )}

                  {/* Video Explanation for Wrong Answers */}
                  {isWrong && (
                    <View style={styles.videoExplanationSection}>
                      <Text style={styles.videoExplanationLabel}>
                        <Ionicons name="play-circle" size={20} color={Colors.primary} />
                        Video Explanation
                      </Text>
                      <View style={styles.videoContainer}>
                        <VideoView
                          style={styles.video}
                          player={player}
                          allowsFullscreen
                          nativeControls
                        />
                      </View>
                      <Text style={styles.videoExplanationSubtext}>
                        Watch this short video to understand why this is the correct answer.
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Bottom Action */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        {!showExplanation ? (
          <TouchableOpacity
            style={[styles.submitButton, !selectedAnswer && styles.submitButtonDisabled]}
            onPress={handleSubmitAnswer}
            activeOpacity={0.8}
            disabled={!selectedAnswer}
          >
            <Text style={styles.submitButtonText}>Submit Answer</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.nextButton, { backgroundColor: Colors.primary }]}
            onPress={handleNextQuestion}
            activeOpacity={0.8}
          >
            <Text style={styles.nextButtonText}>
              {currentQuestionIndex < quiz.questions.length - 1 ? 'Next Question' : 'See Results'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginHorizontal: 40,
  },
  headerSpacer: {
    width: 40,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.ui.divider,
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: Spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  questionCard: {
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
  },
  questionNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  questionText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.2,
    marginBottom: Spacing.lg,
  },
  optionsContainer: {
    gap: Spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  optionCorrect: {
    backgroundColor: '#D1FAE5',
    borderColor: Colors.secondary,
  },
  optionWrong: {
    backgroundColor: '#FEE2E2',
    borderColor: Colors.warning,
  },
  optionDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  optionDotSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  optionDotCorrect: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  optionDotWrong: {
    backgroundColor: Colors.warning,
    borderColor: Colors.warning,
  },
  optionText: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  optionTextSelected: {
    color: Colors.primary,
  },
  optionTextCorrect: {
    color: Colors.secondary,
  },
  optionTextWrong: {
    color: Colors.warning,
  },
  explanationContainer: {
    marginTop: Spacing.lg,
  },
  answerStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  answerStatusText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    marginLeft: Spacing.sm,
  },
  correctAnswerContainer: {
    marginBottom: Spacing.md,
  },
  correctAnswerLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  correctAnswerBox: {
    backgroundColor: '#D1FAE5',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  correctAnswerText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.secondary,
  },
  explanationSection: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  explanationLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  explanationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  videoExplanationSection: {
    marginTop: Spacing.md,
  },
  videoExplanationLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  videoContainer: {
    width: '100%',
    height: VIDEO_HEIGHT,
    backgroundColor: Colors.background.dark,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  videoExplanationSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  submitButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    ...Shadows.medium,
  },
  submitButtonDisabled: {
    backgroundColor: Colors.ui.border,
  },
  submitButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
    textAlign: 'center',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
  },
  nextButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
    marginRight: Spacing.sm,
  },
  scoreCard: {
    alignItems: 'center',
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    margin: Spacing.lg,
  },
  scoreIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  scoreNumber: {
    ...Typography.display,
    fontSize: 64,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  scoreLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    marginTop: Spacing.sm,
  },
  scoreSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  reviewCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.lg,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  reviewBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  reviewBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
  },
  reviewQuestionNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  reviewQuestion: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '500',
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.large * 1.3,
    marginBottom: Spacing.md,
  },
  reviewAnswerSection: {
    marginBottom: Spacing.md,
  },
  reviewAnswerLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  reviewAnswer: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.4,
    marginLeft: Spacing.xs,
  },
  reviewAnswerWrong: {
    color: Colors.warning,
  },
  correctAnswer: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.secondary,
    marginLeft: Spacing.xs,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    marginRight: Spacing.sm,
  },
  retryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  continueButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
  },
  continueButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
    marginRight: Spacing.sm,
  },
  errorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});