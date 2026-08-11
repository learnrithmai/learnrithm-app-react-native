/**
 * Quiz Screen
 *
 * Interactive quiz with enhanced explanations, video explanations
 * for wrong answers, comprehensive feedback, and gamification features.
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, AccessibilityInfo } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getQuiz } from '@/constants/courseData';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { progressTracking, QuizCompletionRecord } from '@/services/progressTracking';
import { quizErrorHandler, QuizError } from '@/utils/quizErrorHandler';
import { useQuizProgressSync } from '@/hooks/useQuizErrorHandling';
import { useQuizGamification } from '@/hooks/useQuizGamification';
import { useUserProgress } from '@/hooks/useUserProgress';
import QuizErrorModal from '@/components/QuizErrorModal';
import QuizGamificationBar from '@/components/QuizGamificationBar';
import QuizGamificationPanel from '@/components/QuizGamificationPanel';
import LevelUpCelebrationModal from '@/components/LevelUpCelebrationModal';
import AchievementUnlockModal from '@/components/AchievementUnlockModal';
import { XPCalculationParams, QuizResult } from '@/types/quizGamification';
import { useLanguage } from '@/context/LanguageContext';
import {
  announceAnswer,
  announceProgress,
  announceTimerWarning,
  getHighContrastColors,
  shouldReduceMotion,
  accessibilityProperties,
  generateAccessibleLabels,
  type WCAGLevel
} from '@/utils/quizAccessibility';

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
  const { t, isRTL } = useLanguage();
  const { quizId } = useLocalSearchParams();

  const quiz = useMemo(() => {
    const quizData = getQuiz(quizId as string);
    return quizData ?? null;
  }, [quizId]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [quizMetadata, setQuizMetadata] = useState<any>(null);
  const [quizError, setQuizError] = useState<QuizError | null>(null);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [quizStartTime] = useState(Date.now());

  // Accessibility state
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);
  const [accessibilityLevel, setAccessibilityLevel] = useState<WCAGLevel>('AA');

  const currentQuestion = quiz?.questions?.[currentQuestionIndex];

  // Gamification hook
  const {
    xpReward,
    levelUp,
    achievements,
    dailyChallengeCompleted,
    dailyChallenge,
    showGamificationPanel,
    processingGamification,
    processQuizGamification,
    showGamification,
    hideGamificationPanel,
    dismissLevelUp,
    dismissAchievements,
    startDailyChallenge,
  } = useQuizGamification();

  // Unified XP read — replaces the previously-hardcoded zeros (totalXP:0,
  // currentLevel:1, levelProgress:0, currentStreak:0, ...) fed to
  // QuizGamificationPanel. Single XP source app-wide.
  const userProgress = useUserProgress();

  // Use progress sync hook
  const { syncProgress, error: progressError } = useQuizProgressSync(
    quizId as string,
    quizMetadata?.lessonId || '',
    quizMetadata?.courseId || ''
  );

  // Load quiz metadata on mount
  useEffect(() => {
    const loadQuizMetadata = async () => {
      try {
        const quizData = await AsyncStorage.getItem(`solo-quiz-${quizId}`);
        if (quizData) {
          const metadata = JSON.parse(quizData);
          setQuizMetadata(metadata);
        }
      } catch (error) {
        const parsedError = quizErrorHandler.parseError(error, {
          operation: 'loadQuizMetadata',
          quizId,
        });
        console.error('Error loading quiz metadata:', parsedError);
      }
    };

    loadQuizMetadata();
  }, [quizId]);

  // Initialize accessibility settings
  useEffect(() => {
    const initAccessibility = async () => {
      try {
        const [screenReader, reduceMotion] = await Promise.all([
          AccessibilityInfo.isScreenReaderEnabled(),
          AccessibilityInfo.isReduceMotionEnabled(),
        ]);

        setScreenReaderEnabled(screenReader);
        setReduceMotionEnabled(reduceMotion);

        // Set up accessibility change listeners
        const screenReaderSubscription = AccessibilityInfo.addEventListener(
          'screenReaderChanged',
          (enabled) => {
            setScreenReaderEnabled(enabled);
          }
        );

        const reduceMotionSubscription = AccessibilityInfo.addEventListener(
          'reduceMotionChanged',
          (enabled) => {
            setReduceMotionEnabled(enabled);
          }
        );

        return () => {
          screenReaderSubscription?.remove();
          reduceMotionSubscription?.remove();
        };
      } catch (error) {
        console.warn('Failed to initialize accessibility:', error);
      }
    };

    const cleanup = initAccessibility();
    return () => {
      cleanup.then(cleanupFn => cleanupFn?.()).catch(console.error);
    };
  }, []);

  // Track quiz completion when results are shown
  useEffect(() => {
    const trackQuizCompletion = async () => {
      if (!showResults || !quiz || !quizMetadata) return;

      try {
        const correctAnswers = userAnswers.filter((a) => a.isCorrect).length;
        const score = Math.round((correctAnswers / quiz.questions.length) * 100);
        const passed = score >= quiz.passingScore;
        const timeSpent = Math.round((Date.now() - quizStartTime) / 1000);

        // Track quiz completion if we have lesson/course info
        if (quizMetadata.lessonId && quizMetadata.courseId) {
          await syncProgress(
            score,
            passed,
            new Date().toISOString()
          );

          // Save quiz completion record
          const record: QuizCompletionRecord = {
            quizId: quizId as string,
            topicId: quizMetadata.lessonId,
            courseId: quizMetadata.courseId,
            score,
            passed,
            completedAt: new Date().toISOString(),
            attempts: 1,
          };

          await progressTracking.saveQuizRecord(record);
        }

        // Process gamification
        const gamificationParams: XPCalculationParams = {
          quizId: quizId as string,
          totalQuestions: quiz.questions.length,
          correctAnswers,
          timeSpent,
          difficulty: quiz.difficulty || 'medium',
          currentStreak: 0, // This would come from gamification state
          isPerfectScore: score === 100,
          previousAttempts: 0,
        };

        const quizResult: QuizResult = {
          quizId: quizId as string,
          score,
          accuracy: score,
          timeSpent,
          correctAnswers,
          totalQuestions: quiz.questions.length,
          difficulty: quiz.difficulty || 'medium',
          isPerfectScore: score === 100,
          completedAt: new Date().toISOString(),
        };

        await processQuizGamification(gamificationParams, quizResult);

        // Accessibility announcement for quiz completion
        if (screenReaderEnabled) {
          const announcement = announceProgress({
            currentQuestion: quiz.questions.length,
            totalQuestions: quiz.questions.length,
            score,
            correctAnswers,
            completed: true,
          });
          AccessibilityInfo.announceForAccessibility(announcement);
        }

      } catch (error) {
        const parsedError = quizErrorHandler.parseError(error, {
          operation: 'trackQuizCompletion',
          quizId,
          lessonId: quizMetadata?.lessonId,
          courseId: quizMetadata?.courseId,
        });

        // For progress sync errors, show warning but don't block
        if (parsedError.errorType === 'PROGRESS_SYNC_FAILED') {
          console.warn('Progress sync failed (non-critical):', parsedError.userMessage);
        } else {
          setQuizError(parsedError);
          setShowErrorModal(true);
        }
      }
    };

    trackQuizCompletion();
  }, [showResults, quiz, quizMetadata, userAnswers]);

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
    if (selectedAnswer === null || !currentQuestion?.options) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const isCorrect = selectedAnswer === (currentQuestion?.correctAnswer ?? -1);

    // Accessibility announcement for answer feedback
    if (screenReaderEnabled) {
      const announcement = announceAnswer({
        isCorrect,
        optionText: currentQuestion.options[selectedAnswer],
        optionIndex: selectedAnswer,
        correctAnswer: currentQuestion.options[currentQuestion.correctAnswer],
        hasExplanation: !!currentQuestion.explanation
      });
      AccessibilityInfo.announceForAccessibility(announcement);
    }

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
    if (currentQuestionIndex < (quiz?.questions?.length ?? 0) - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      setSelectedAnswer(null);
      setShowExplanation(false);

      // Accessibility announcement for navigation
      if (screenReaderEnabled) {
        const announcement = announceProgress({
          currentQuestion: nextIndex + 1,
          totalQuestions: quiz?.questions?.length ?? 0,
        });
        AccessibilityInfo.announceForAccessibility(announcement);
      }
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

    const accessibilityLabel = `Option ${index + 1}: ${option}${isSelected ? '. Selected' : ''}${showResult && isCorrectOption ? '. Correct answer' : ''}${showResult && isWrongSelection ? '. Incorrect answer' : ''}`;
    const accessibilityState = {
      selected: isSelected,
      disabled: showExplanation || showResults,
    };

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
        accessible={true}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Double tap to select this answer"
        accessibilityRole="radio"
        accessibilityState={accessibilityState}
        accessibilityLiveRegion={showResult ? 'polite' : 'none'}
        accessibilityValue={{ text: option }}
        testID={`course-quiz-option-${index}`}
      >
        <View
          style={[
          styles.optionDot,
          isSelected && !showResult && styles.optionDotSelected,
          showResult && isCorrectOption && styles.optionDotCorrect,
          showResult && isWrongSelection && styles.optionDotWrong,
        ]}
          accessible={false}
        >
          {showResult && isCorrectOption && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
          {showResult && isWrongSelection && <Ionicons name="close" size={16} color="#FFFFFF" />}
        </View>
        <Text
          style={[
          styles.optionText,
          isSelected && !showResult && styles.optionTextSelected,
          showResult && isCorrectOption && styles.optionTextCorrect,
          showResult && isWrongSelection && styles.optionTextWrong,
        ]}
          accessible={false}
        >
          {option}
        </Text>
        {showResult && isCorrectOption && (
          <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} accessible={true} accessibilityLabel="Correct answer indicator" />
        )}
        {showResult && isWrongSelection && (
          <Ionicons name="close-circle" size={20} color={Colors.warning} accessible={true} accessibilityLabel="Incorrect answer indicator" />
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
  const correctAnswers = userAnswers.filter((a) => a?.isCorrect === true).length;
  const score = Math.round((correctAnswers / (quiz?.questions?.length ?? 1)) * 100);
  const passed = score >= (quiz?.passingScore ?? 70);

  if (showResults) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBackToLesson}
            activeOpacity={0.7}
            accessible={true}
            accessibilityLabel="Back to lesson"
            accessibilityHint="Return to the lesson"
            accessibilityRole="button"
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

            {/* Gamification Rewards Display */}
            {xpReward && (
              <View style={styles.gamificationRewards}>
                <Text style={styles.gamificationRewardsTitle}>Rewards Earned</Text>
                <View style={styles.xpRewardDisplay}>
                  <Ionicons name="diamond" size={20} color={Colors.warning} />
                  <Text style={styles.xpRewardText}>+{xpReward.totalXP} XP</Text>
                </View>
                {dailyChallengeCompleted && (
                  <View style={styles.challengeCompletedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                    <Text style={styles.challengeCompletedText}>Daily Challenge Completed!</Text>
                  </View>
                )}
              </View>
            )}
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
        <View
          style={[styles.bottomBar, { paddingBottom: insets.bottom }]}
          accessible={true}
          accessibilityLabel="Quiz result actions"
          accessibilityRole="region"
        >
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRetry}
            activeOpacity={0.8}
            accessible={true}
            accessibilityLabel="Retry quiz"
            accessibilityHint="Restart the quiz to improve your score"
            accessibilityRole="button"
          >
            <Ionicons name="refresh" size={20} color={Colors.primary} />
            <Text style={styles.retryButtonText}>Retry Quiz</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.continueButton, { backgroundColor: Colors.primary }]}
            onPress={handleBackToLesson}
            activeOpacity={0.8}
            accessible={true}
            accessibilityLabel="Continue to lesson"
            accessibilityHint="Return to the lesson content"
            accessibilityRole="button"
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
          accessible={true}
          accessibilityLabel="Back to lesson"
          accessibilityHint="Return to the lesson content"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text
          style={styles.headerTitle}
          accessible={true}
          accessibilityLabel={`Quiz: ${quiz.title}`}
          accessibilityRole="header"
        >
          {quiz.title}
        </Text>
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
                  <View
                    style={[styles.answerStatus, {
                    backgroundColor: currentAnswer?.isCorrect ? '#D1FAE5' : '#FEE2E2'
                  }]}
                    accessible={true}
                    accessibilityLabel={currentAnswer?.isCorrect ? 'Your answer is correct!' : 'Your answer is incorrect'}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive"
                  >
                    <Ionicons
                      name={currentAnswer?.isCorrect ? 'checkmark-circle' : 'close-circle'}
                      size={24}
                      color={currentAnswer?.isCorrect ? Colors.secondary : Colors.warning}
                      accessible={false}
                    />
                    <Text
                      style={[styles.answerStatusText, {
                      color: currentAnswer?.isCorrect ? Colors.secondary : Colors.warning
                    }]}
                      accessible={false}
                    >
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
      <View
        style={[styles.bottomBar, { paddingBottom: insets.bottom }]}
        accessible={true}
        accessibilityLabel="Quiz action buttons"
        accessibilityRole="region"
      >
        {!showExplanation ? (
          <TouchableOpacity
            style={[styles.submitButton, !selectedAnswer && styles.submitButtonDisabled]}
            onPress={handleSubmitAnswer}
            activeOpacity={0.8}
            disabled={!selectedAnswer}
            accessible={true}
            accessibilityLabel="Submit answer"
            accessibilityHint="Submit your answer and see the explanation"
            accessibilityRole="button"
            accessibilityState={{ disabled: !selectedAnswer }}
          >
            <Text style={styles.submitButtonText}>Submit Answer</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.nextButton, { backgroundColor: Colors.primary }]}
            onPress={handleNextQuestion}
            activeOpacity={0.8}
            accessible={true}
            accessibilityLabel={currentQuestionIndex < quiz.questions.length - 1 ? 'Next question' : 'See results'}
            accessibilityHint={currentQuestionIndex < quiz.questions.length - 1 ? 'Continue to the next question' : 'View your quiz results'}
            accessibilityRole="button"
          >
            <Text style={styles.nextButtonText}>
              {currentQuestionIndex < quiz.questions.length - 1 ? 'Next Question' : 'See Results'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Quiz Error Modal */}
      <QuizErrorModal
        visible={showErrorModal}
        error={quizError}
        onNavigateBack={() => {
          setShowErrorModal(false);
          router.back();
        }}
        onClearCache={async () => {
          setShowErrorModal(false);
          await quizErrorHandler.clearQuizCache();
        }}
        onDismiss={() => {
          setShowErrorModal(false);
          setQuizError(null);
        }}
      />

      {/* Level Up Celebration Modal */}
      <LevelUpCelebrationModal
        visible={!!levelUp}
        levelUp={levelUp!}
        onClose={dismissLevelUp}
      />

      {/* Achievement Unlock Modal */}
      {achievements.length > 0 && (
        <AchievementUnlockModal
          visible={achievements.length > 0}
          achievement={achievements[0]}
          achievementsQueue={achievements}
          onClose={() => {
            dismissAchievements();
            // Show next achievement if there are more
            if (achievements.length > 1) {
              // Logic to show next achievement
            }
          }}
        />
      )}

      {/* Gamification Panel */}
      <QuizGamificationPanel
        visible={showGamificationPanel}
        state={{
          // XP/level/streak now come from the unified useUserProgress() read
          // (GET /user/progress) instead of the previous hardcoded zeros.
          totalXP: userProgress.currentXp,
          currentLevel: userProgress.currentLevel,
          levelProgress: userProgress.levelProgressPct,
          currentStreak: userProgress.currentStreak,
          bestStreak: userProgress.bestStreak ?? userProgress.currentStreak,
          totalQuizzesCompleted: userProgress.totalQuizzesCompleted ?? 0,
          xpHistory: [],
          achievements: [],
          recentlyUnlocked: achievements.map(a => a.achievement),
          dailyChallenge: dailyChallenge,
          challengeHistory: {
            completed: [],
            streak: 0,
            totalCompleted: 0,
            bestStreak: 0,
          },
          leaderboardPosition: null,
          leaderboardComparison: null,
          lastQuizDate: null,
          totalCorrectAnswers: 0,
          totalQuestionsAnswered: 0,
          averageAccuracy: 0,
          totalTimeSpent: 0,
        }}
        onClose={hideGamificationPanel}
        onStartChallenge={startDailyChallenge}
      />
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
  gamificationRewards: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    width: '100%',
  },
  gamificationRewardsTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  xpRewardDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  xpRewardText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.warning,
    marginLeft: Spacing.sm,
  },
  challengeCompletedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
  },
  challengeCompletedText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.secondary,
    marginLeft: Spacing.xs,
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
