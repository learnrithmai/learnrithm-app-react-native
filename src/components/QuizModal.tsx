import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  I18nManager,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { QuizTimer } from './QuizTimer';
import {
  validateSkipPermission,
  checkQuizRequirements,
  validateSkipConfirmation,
  generateSkipWarning,
  calculateProjectedScore,
  SkipValidationContext,
} from '@/utils/quizSkipValidation';
import { formatPercentage, formatTimeRemaining, formatNumberPerTotal } from '@/utils/i18n/quizFormatters';
import { QuizQuestionExperience } from './quiz/QuizQuestionExperience';
import { calculatePoints } from '@/constants/quizData';

// correctAnswer arrives in several shapes depending on the generator:
// number index, option TEXT, or a LETTER ("B"). Resolve to an index that
// works for all three so the comparison is shape-proof.
const resolveCorrectIndex = (q: any): number => {
  const opts = q.options || [];
  const ca = q.correctAnswer;
  if (typeof ca === 'number') return ca;
  if (typeof ca !== 'string') return 0;
  const textIdx = opts.indexOf(ca);
  if (textIdx >= 0) return textIdx;
  const letterIdx = 'ABCDEFGH'.indexOf(ca.trim().toUpperCase());
  if (letterIdx >= 0 && letterIdx < opts.length) return letterIdx;
  return 0;
};

interface QuizModalProps {
  visible: boolean;
  quizConfig: {
    quizType: 'topic' | 'comprehensive';
    topicId: string | null;
    topicsCovered: string[];
    theoryContent?: string;
  } | null;
  /** `quizFailedToLoad` lets the host screen allow an exit when the checkpoint
   *  never loaded — blocking close then is a hard trap (BUG-006).
   *  `skipped` marks exits driven by the Skip Quiz control (BUG-026): the
   *  host must close but grant NO completion for them. */
  onClose: (info?: { quizFailedToLoad?: boolean; skipped?: boolean }) => void;
  onComplete: (results: any) => void;
  canSkip?: boolean;
}

type QuizState = {
  quiz: any;
  loading: boolean;
  /** Quiz generation failed — there is nothing to complete, so the learner
   *  must be allowed to leave instead of being trapped (BUG-006). */
  loadFailed: boolean;
  completing: boolean;
  currentQuestion: number;
  answers: any[];
  showResults: boolean;
  showSkipWarning: boolean;
  showSkipConfirmation: boolean;
  skipValidationErrors: string[];
  skipValidationWarnings: string[];
  timeLimit: number | null;
  isTimerPaused: boolean;
  quizTimeout: boolean;
  /** Answer feedback: selection + tap lock for the shared question experience */
  selectedAnswerIndex: number | null;
  isAnswerLocked: boolean;
  showFeedback: boolean;
  isCorrect: boolean;
  /** Points/streak shown by the shared feedback overlay (checkpoint-local) */
  score: number;
  streak: number;
};

export const QuizModal: React.FC<QuizModalProps> = ({
  visible,
  quizConfig,
  onClose,
  onComplete,
  canSkip: initialCanSkip = false,
}) => {
  const { t } = useTranslation();
  const [state, setState] = useState<QuizState>({
    quiz: null,
    loading: false,
    loadFailed: false,
    completing: false,
    currentQuestion: 0,
    answers: [],
    showResults: false,
    showSkipWarning: false,
    showSkipConfirmation: false,
    skipValidationErrors: [],
    skipValidationWarnings: [],
    timeLimit: null,
    isTimerPaused: false,
    quizTimeout: false,
    selectedAnswerIndex: null,
    isAnswerLocked: false,
    showFeedback: false,
    isCorrect: false,
    score: 0,
    streak: 0,
  });

  const updateState = useCallback((updates: Partial<QuizState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);
  // When the current question was first shown — drives the answer speed bonus
  // in calculatePoints. Kept in a ref (not state) because it never renders.
  const questionStartRef = useRef<number>(0);

  // Start the clock when the modal opens and again on every question change.
  useEffect(() => {
    if (visible) {
      questionStartRef.current = Date.now();
    }
  }, [visible, state.currentQuestion]);

  useEffect(() => {
    if (visible && quizConfig) {
      loadQuiz();
    } else {
      // Reset state when modal closes
      setState({
        quiz: null,
        loading: false,
        loadFailed: false,
        completing: false,
        currentQuestion: 0,
        answers: [],
        showResults: false,
        showSkipWarning: false,
        showSkipConfirmation: false,
        skipValidationErrors: [],
        skipValidationWarnings: [],
        timeLimit: null,
        isTimerPaused: false,
        quizTimeout: false,
        selectedAnswerIndex: null,
        isAnswerLocked: false,
        showFeedback: false,
        isCorrect: false,
        score: 0,
        streak: 0,
      });
    }
  }, [visible, quizConfig]);

  const loadQuiz = async () => {
    updateState({ loading: true, loadFailed: false });
    try {
      let quizData;
      if (quizConfig?.quizType === 'topic') {
        quizData = await quizApi.generateTopicQuiz(
          quizConfig.topicId!,
          quizConfig.theoryContent
        );
      } else {
        quizData = await quizApi.generateComprehensiveQuiz(quizConfig.topicsCovered);
      }

      // Extract time limit if available
      const timeLimit = quizData?.timeLimit || quizData?.metadata?.timeLimit || null;
      updateState({ quiz: quizData, timeLimit });
    } catch (error) {
      console.error('Failed to load quiz:', error);
      // Surface the failure in-screen (not just an alert) so the learner gets
      // Retry / Back-to-lesson escapes instead of a bare "No quiz available".
      updateState({ quiz: null, loadFailed: true });
      Alert.alert(t('errors.error'), t('errors.failedToLoad'));
    } finally {
      updateState({ loading: false });
    }
  };

  // Handle timer timeout
  const handleTimerTimeout = useCallback(() => {
    console.log('[QuizModal] Timer timeout - forcing quiz completion');
    updateState({ quizTimeout: true, isTimerPaused: true });
    handleComplete();
  }, []);

  // Handle timer warning
  const handleTimerWarning = useCallback((percentage: number, remainingSeconds: number) => {
    console.log(`[QuizModal] Timer warning: ${percentage}% remaining (${remainingSeconds}s)`);
  }, []);

  const handleAnswer = (answerIndex: number) => {
    if (state.selectedAnswerIndex !== null && state.isAnswerLocked) return; // ignore double-taps
    const currentQ = state.quiz?.questions[state.currentQuestion];
    if (!currentQ) return;

    const correctIndex = resolveCorrectIndex(currentQ);
    const isCorrect = answerIndex === correctIndex;
    const timeSpent = (Date.now() - questionStartRef.current) / 1000;
    const pointsEarned = calculatePoints(state.streak, currentQ.points || 10, timeSpent);

    const newAnswers = [
      ...state.answers,
      {
        question: currentQ,
        selectedAnswer: answerIndex,
        correctAnswer: currentQ.correctAnswer,
        isCorrect,
        timeSpent,
      },
    ];

    // Lock in the choice and show the shared feedback overlay. Explanations
    // render inline in the overlay (for correct answers too) and the quiz
    // advances through its explicit Next button — same as the /quiz screen.
    updateState({
      answers: newAnswers,
      selectedAnswerIndex: answerIndex,
      isAnswerLocked: true,
      showFeedback: true,
      isCorrect,
      streak: isCorrect ? state.streak + 1 : 0,
      score: isCorrect ? state.score + pointsEarned : state.score,
    });
  };

  // Closure-safe: functional setState so it works from the shared overlay's
  // Next button and the timer timeout, regardless of when this was created.
  const advanceQuestion = () => {
    setState((prev) => {
      if (!prev.quiz?.questions?.length) return prev;
      if (prev.currentQuestion < prev.quiz.questions.length - 1) {
        return {
          ...prev,
          currentQuestion: prev.currentQuestion + 1,
          selectedAnswerIndex: null,
          isAnswerLocked: false,
          showFeedback: false,
          isCorrect: false,
        };
      }
      return { ...prev, showResults: true };
    });
  };

  const handleComplete = async () => {
    // No quiz loaded (generation failed) — computing a score would crash on
    // `state.quiz.questions` (unhandled rejection) and leave this full-screen
    // modal open forever. Bail out with the escape hatch instead (BUG-006).
    if (!state.quiz) {
      Alert.alert(t('errors.error'), t('errors.failedToLoad'));
      onClose({ quizFailedToLoad: true });
      return;
    }
    updateState({ completing: true });
    try {
      const correctCount = state.answers.filter((a) => a.isCorrect).length;
      const score = Math.round((correctCount / state.quiz.questions.length) * 100);
      const results = {
        totalQuestions: state.quiz.questions.length,
        correctAnswers: correctCount,
        score: score,
        passed: score >= 70,
        answers: state.answers,
        timeLimit: state.timeLimit,
        timeout: state.quizTimeout,
      };
      await onComplete(results);
    } finally {
      updateState({ completing: false });
    }
  };

  // Calculate current statistics
  const getCurrentStats = useCallback(() => {
    const correctCount = state.answers.filter((a) => a.isCorrect).length;
    const currentScore = Math.round((correctCount / state.answers.length) * 100) || 0;
    return {
      answeredQuestions: state.answers.length,
      totalQuestions: state.quiz?.questions?.length || 0,
      currentScore,
      correctCount,
    };
  }, [state.answers, state.quiz]);

  // Validate skip permission. Returns the FRESH result so the deny dialog can
  // quote this attempt's actual reason (the old code wrote errors into state
  // and read them straight back — always the previous attempt's values).
  const validateSkip = useCallback(() => {
    const stats = getCurrentStats();

    const validationContext: SkipValidationContext = {
      currentScore: stats.currentScore,
      answeredQuestions: stats.answeredQuestions,
      totalQuestions: stats.totalQuestions,
      timeRemaining: state.quiz?.timeLimit
        ? Math.max(0, state.quiz.timeLimit - (Date.now() - (state.quiz.startTime || Date.now())))
        : undefined,
    };

    const metadata = state.quiz?.metadata || {
      allowSkip: initialCanSkip,
      passingScore: 70,
      numberOfQuestions: stats.totalQuestions,
    };

    return validateSkipPermission(metadata, validationContext);
  }, [state.quiz, initialCanSkip, getCurrentStats]);

  // Check quiz requirements before allowing skip (fresh result, same as above)
  const checkRequirements = useCallback(() => {
    const stats = getCurrentStats();

    const requirements = {
      session: {
        quizId: state.quiz?.quizId || 'unknown',
        currentIndex: state.currentQuestion,
        answers: state.answers,
        startTime: state.quiz?.startTime || Date.now(),
        timeLimit: state.quiz?.timeLimit,
        isActive: true,
        isCompleted: false,
      },
      metadata: state.quiz?.metadata || {
        title: 'Quiz',
        topic: 'General',
        difficulty: 'medium',
        numberOfQuestions: stats.totalQuestions,
        allowSkip: initialCanSkip,
        passingScore: 70,
        isActive: true,
      },
      topicProgress: state.quiz?.topicProgress,
    };

    return checkQuizRequirements(requirements);
  }, [state.quiz, state.currentQuestion, initialCanSkip, getCurrentStats]);

  // Handle skip request
  const handleSkipRequest = useCallback(() => {
    // A denied skip must never dead-end on the modal (BUG-026: "Skip quiz
    // does not respond … stuck"). The old code alert-blocked here, and with
    // the host also blocking Close for a required checkpoint, the learner
    // had no way out at all. Keep the explanation, but ALWAYS pair it with
    // an exit: "Exit Quiz" closes the modal WITHOUT completing — the host
    // grants nothing, and Next re-offers the checkpoint.
    const offerSkipDeniedExit = (reason: string) => {
      Alert.alert(t('skipValidation.cannotSkip'), reason, [
        { text: t('skipValidation.continueQuiz'), style: 'cancel' },
        {
          text: 'Exit Quiz',
          style: 'destructive',
          onPress: () => onClose({ quizFailedToLoad: state.loadFailed, skipped: true }),
        },
      ]);
    };

    // First check quiz requirements
    const requirementsResult = checkRequirements();
    if (!requirementsResult.meetsRequirements) {
      offerSkipDeniedExit(requirementsResult.errors[0] || t('skipValidation.skipQuizRequirements'));
      return;
    }

    // Then validate skip permission
    const permissionResult = validateSkip();
    if (!permissionResult.canSkip) {
      offerSkipDeniedExit(permissionResult.errors[0] || t('skipValidation.noSkipPermission'));
      return;
    }

    // Validation passed — record the warnings for the confirm dialogs, then
    // run the existing skip flow: confirming submits the answers answered so
    // far via handleComplete (the host counts that as completion).
    updateState({
      skipValidationErrors: [],
      skipValidationWarnings: permissionResult.warnings,
      showSkipWarning: permissionResult.warnings.length > 0,
      showSkipConfirmation: permissionResult.warnings.length === 0,
    });
  }, [validateSkip, checkRequirements, onClose, state.loadFailed, updateState, t]);

  // Confirm skip action
  const handleSkipConfirm = useCallback(() => {
    const stats = getCurrentStats();
    const questionsSkipped = stats.totalQuestions - stats.answeredQuestions;

    const confirmationData = {
      confirmed: true,
      understandImpact: true,
      currentScore: stats.currentScore,
      questionsSkipped,
      context: {
        reason: state.skipValidationWarnings.length > 0
          ? ('time_pressure' as const)
          : undefined,
      },
    };

    const confirmationResult = validateSkipConfirmation(confirmationData);

    if (!confirmationResult.isValid) {
      Alert.alert(t('skipValidation.cannotSkip'), confirmationResult.errors[0] || t('skipValidation.skipConfirmationFailed'));
      return;
    }

    // Skip confirmed - complete with current results
    updateState({ showSkipConfirmation: false, showSkipWarning: false });
    handleComplete();
  }, [getCurrentStats, state.skipValidationWarnings]);

  // Calculate projected score
  const getProjectedScore = useCallback(() => {
    const stats = getCurrentStats();
    return calculateProjectedScore(
      stats.currentScore,
      stats.answeredQuestions,
      stats.totalQuestions,
      true
    );
  }, [getCurrentStats]);

  const renderSkipWarningModal = () => (
    <Modal visible={state.showSkipWarning} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.warningModal}>
          <Text style={styles.warningTitle}>{t('skipValidation.skipWarning')}</Text>
          <ScrollView style={styles.warningContent}>
            {state.skipValidationWarnings.map((warning, index) => (
              <Text key={index} style={styles.warningText}>
                • {warning}
              </Text>
            ))}
            <Text style={styles.projectedScoreText}>
              {t('skipValidation.projectedScore', { score: getProjectedScore() })}
            </Text>
          </ScrollView>
          <View style={styles.warningButtons}>
            <TouchableOpacity
              style={[styles.warningButton, styles.cancelButton]}
              onPress={() => updateState({ showSkipWarning: false })}
            >
              <Text style={styles.cancelButtonText}>{t('skipValidation.continueQuiz')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.warningButton, styles.warningConfirmButton]}
              onPress={() => {
                updateState({ showSkipWarning: false, showSkipConfirmation: true });
              }}
            >
              <Text style={styles.warningConfirmButtonText}>{t('skipValidation.proceedToSkip')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderSkipConfirmationModal = () => (
    <Modal visible={state.showSkipConfirmation} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.confirmModal}>
          <Text style={styles.confirmTitle}>{t('skipValidation.confirmSkip')}</Text>
          <Text style={styles.confirmText}>
            {t('skipValidation.skipConfirmMessage')}
          </Text>
          <View style={styles.confirmStats}>
            <Text style={styles.confirmStat}>
              {t('skipValidation.questionsAnswered', {
                answered: getCurrentStats().answeredQuestions,
                total: getCurrentStats().totalQuestions
              })}
            </Text>
            <Text style={styles.confirmStat}>
              {t('skipValidation.currentScoreLabel', { score: getCurrentStats().currentScore })}
            </Text>
            <Text style={styles.confirmStat}>
              {t('skipValidation.projectedScoreLabel', { score: getProjectedScore() })}
            </Text>
          </View>
          <View style={styles.confirmButtons}>
            <TouchableOpacity
              style={[styles.confirmButton, styles.cancelConfirmButton]}
              onPress={() => updateState({ showSkipConfirmation: false })}
            >
              <Text style={styles.cancelConfirmButtonText}>{t('skipValidation.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, styles.skipConfirmButton]}
              onPress={handleSkipConfirm}
            >
              <Text style={styles.skipConfirmButtonText}>{t('skipValidation.confirmSkipButton')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Resolve the current question into the shape the shared experience expects:
  // correctAnswer normalized to a numeric option index up front (the /quiz
  // screen does the same normalization as it loads its questions).
  const currentQ = state.quiz?.questions?.[state.currentQuestion];
  const experienceQuestion = currentQ
    ? {
        question: String(currentQ.question ?? ''),
        options: Array.isArray(currentQ.options) ? currentQ.options : [],
        correctAnswer: resolveCorrectIndex(currentQ),
        explanation: currentQ.explanation || '',
        explanationVideo: currentQ.explanationVideo,
        points: currentQ.points || 10,
      }
    : null;

  // Results-screen derived values (mirrors /quiz results computations)
  const resultsCorrect = state.answers.filter((a) => a.isCorrect).length;
  const resultsPercentage =
    state.answers.length > 0 ? Math.round((resultsCorrect / state.answers.length) * 100) : 0;
  const getResultsMessage = (): string => {
    if (resultsPercentage >= 90) return 'Outstanding!';
    if (resultsPercentage >= 70) return 'Great work!';
    if (resultsPercentage >= 60) return 'Good effort!';
    if (resultsPercentage >= 40) return 'Keep practicing!';
    return 'Room for improvement';
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        // Android hardware back must always be able to leave the quiz — a
        // full-screen Modal with no onRequestClose is an inescapable trap
        // when generation fails (BUG-006: "cannot go back").
        onRequestClose={() => onClose({ quizFailedToLoad: state.loadFailed })}
      >
        <View style={styles.container}>
          <View
            style={styles.header}
            accessible={true}
            accessibilityLabel="Quiz header"
            accessibilityRole={'region' as any}
          >
            <TouchableOpacity
              onPress={() => onClose({ quizFailedToLoad: state.loadFailed })}
              style={styles.closeButton}
              accessible={true}
              accessibilityLabel="Close quiz"
              accessibilityHint="Exit the quiz and return to previous screen"
              accessibilityRole="button"
            >
              <Text style={styles.closeText}>✕ Close</Text>
            </TouchableOpacity>

            {/* Timer - shows when time limit is set */}
            {state.timeLimit && !state.quizTimeout && (
              <QuizTimer
                duration={state.timeLimit}
                onTimeout={handleTimerTimeout}
                onWarning={handleTimerWarning}
                isPaused={state.isTimerPaused || state.showFeedback}
                enableHaptics={true}
              />
            )}
          </View>

          {state.loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2196F3" />
              <Text style={styles.loadingText}>Loading quiz...</Text>
            </View>
          ) : state.showResults ? (
            <View style={styles.resultsLayout}>
            <ScrollView style={styles.resultsScroll} contentContainerStyle={styles.resultsScrollContent} showsVerticalScrollIndicator={false}>
              {/* Score Card — mirrors /quiz results design */}
              <View style={styles.scoreCard}>
                <View style={styles.circularProgress}>
                  <Text style={styles.circularProgressText}>{resultsPercentage}%</Text>
                </View>
                <View style={styles.performanceSection}>
                  <Text style={styles.performanceMessage}>{getResultsMessage()}</Text>
                  <Text style={styles.pointsEarned}>+{state.score} points</Text>
                </View>
                {state.quizTimeout && (
                  <View style={styles.resultsTimeoutMessage}>
                    <Text style={styles.resultsTimeoutText}>
                      ⏰ Time's up! You had {Math.floor((state.timeLimit ?? 0) / 60)} minutes
                    </Text>
                  </View>
                )}
              </View>

              {/* Stats Grid */}
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
                  <Text style={styles.statValue}>{resultsCorrect}</Text>
                  <Text style={styles.statLabel}>Correct</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="close-circle" size={24} color={Colors.warning} />
                  <Text style={styles.statValue}>{state.answers.length - resultsCorrect}</Text>
                  <Text style={styles.statLabel}>Incorrect</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="flame" size={24} color={Colors.warning} />
                  <Text style={styles.statValue}>{state.streak}</Text>
                  <Text style={styles.statLabel}>Best Streak</Text>
                </View>
                <View style={styles.statCard}>
                  <Ionicons name="school" size={24} color={Colors.primary} />
                  <Text style={styles.statValue}>{resultsPercentage >= 70 ? '✓' : '—'}</Text>
                  <Text style={styles.statLabel}>{resultsPercentage >= 70 ? 'Passed' : 'Retake'}</Text>
                </View>
              </View>

              {/* Question Review with explanations — mirrors /quiz results */}
              <Text style={styles.reviewSectionTitle}>Review</Text>
              {state.answers.map((a, index) => {
                const q = a.question || {};
                const correctText =
                  typeof q.correctAnswer === 'number'
                    ? (q.options || [])[q.correctAnswer] ?? String(q.correctAnswer)
                    : String(q.correctAnswer ?? '');
                const yourText =
                  typeof a.selectedAnswer === 'number'
                    ? (q.options || [])[a.selectedAnswer] ?? String(a.selectedAnswer)
                    : String(a.selectedAnswer ?? '');
                return (
                  <View key={index} style={styles.questionReviewItem}>
                    <View
                      style={[
                        styles.questionReviewHeader,
                        a.isCorrect
                          ? styles.questionReviewHeaderCorrect
                          : styles.questionReviewHeaderIncorrect,
                      ]}
                    >
                      <Ionicons
                        name={a.isCorrect ? 'checkmark-circle' : 'close-circle'}
                        size={20}
                        color={a.isCorrect ? Colors.secondary : Colors.warning}
                      />
                      <Text style={styles.questionNumber}>Question {index + 1}</Text>
                    </View>
                    <Text style={styles.reviewQuestionText}>{q.question}</Text>
                    <View style={styles.answerReview}>
                      <View style={styles.answerRow}>
                        <Text style={styles.answerLabel}>Your Answer:</Text>
                        <Text style={[styles.answerValue, !a.isCorrect && styles.answerValueIncorrect]}>
                          {yourText || 'Not answered'}
                        </Text>
                      </View>
                      {!a.isCorrect && (
                        <View style={styles.correctAnswerRow}>
                          <Text style={styles.answerLabel}>Correct Answer:</Text>
                          <Text style={styles.answerValueCorrect}>{correctText}</Text>
                        </View>
                      )}
                      {q.explanation ? (
                        <View style={styles.explanationContainer}>
                          <Text style={styles.explanationLabel}>Explanation:</Text>
                          <Text style={styles.explanationText}>{q.explanation}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* Continue button — pinned OUTSIDE the scroll so it is always
                visible without scrolling to the end of the review list. */}
            <TouchableOpacity
              onPress={handleComplete}
              disabled={state.completing}
              style={[styles.continueButton, state.completing && styles.continueButtonDisabled]}
            >
              {state.completing && <ActivityIndicator size="small" color="white" />}
              <Text style={styles.continueButtonText}>
                {state.completing ? 'Saving Progress...' : 'Continue to Next Lesson'}
              </Text>
            </TouchableOpacity>
          </View>
          ) : state.loadFailed ? (
            // Generation failed — give explicit escapes (BUG-006). Retry
            // re-runs loadQuiz; Back returns to the lesson via the host's
            // onClose({quizFailedToLoad:true}), which allows the close.
            <View style={styles.loadingContainer}>
              <Text style={styles.noQuizText}>Quiz failed to load</Text>
              <TouchableOpacity
                style={styles.failedActionButton}
                onPress={loadQuiz}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Try Again"
              >
                <Text style={styles.failedActionText}>Try Again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.failedActionButtonSecondary}
                onPress={() => onClose({ quizFailedToLoad: true })}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Back to Lesson"
              >
                <Text style={styles.failedActionTextSecondary}>Back to Lesson</Text>
              </TouchableOpacity>
            </View>
          ) : experienceQuestion ? (
            <View style={styles.questionContainer}>
              <QuizQuestionExperience
                question={experienceQuestion}
                questionIndex={state.currentQuestion}
                totalQuestions={state.quiz.questions.length}
                selectedAnswer={state.selectedAnswerIndex}
                showFeedback={state.showFeedback}
                isCorrect={state.isCorrect}
                streak={state.streak}
                onSelectAnswer={handleAnswer}
                onNext={advanceQuestion}
                isLastQuestion={state.currentQuestion >= state.quiz.questions.length - 1}
              />
            </View>
          ) : (
            <Text style={styles.noQuizText}>No quiz available</Text>
          )}

          {/* Skip Quiz — bottom bar (below the question area, like /quiz).
              Hidden when the quiz never loaded: there is nothing to skip, and
              skipping into a null quiz used to crash (BUG-006). */}
          {!state.loading && !state.loadFailed && !state.showResults && (initialCanSkip || state.quiz?.metadata?.allowSkip) && (
            <TouchableOpacity
              onPress={handleSkipRequest}
              style={styles.skipBar}
              accessible={true}
              accessibilityLabel="Skip quiz"
              accessibilityHint="Exit the quiz without completing it"
              accessibilityRole="button"
            >
              <Text style={styles.skipBarText}>Skip Quiz</Text>
            </TouchableOpacity>
          )}
        </View>
      </Modal>

      {renderSkipWarningModal()}
      {renderSkipConfirmationModal()}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  closeButton: {
    padding: 10,
  },
  closeText: {
    fontSize: 16,
    color: '#666',
  },
  // Skip bar — bottom position (was a cramped third item in the header row)
  skipBar: {
    marginTop: Spacing.lg,
    paddingVertical: Spacing.sm,
    alignSelf: 'center',
  },
  skipBarText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  // ── Results screen — mirrors /quiz/[quizId]/results.tsx design ──────────
  // Column layout: the review list scrolls, the Continue button stays pinned.
  resultsLayout: {
    flex: 1,
  },
  resultsScroll: {
    flex: 1,
  },
  resultsScrollContent: {
    paddingVertical: Spacing.md,
  },
  scoreCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.15)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
  },
  circularProgress: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  circularProgressText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 36,
    fontWeight: '700',
    color: Colors.primary,
  },
  performanceSection: {
    alignItems: 'center',
  },
  performanceMessage: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  pointsEarned: {
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
  resultsTimeoutMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: '#FEE2E2',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  resultsTimeoutText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.error,
    fontWeight: '600',
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  statCard: {
    width: '48%',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  statValue: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    fontWeight: '700',
    marginVertical: Spacing.xs,
  },
  statLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  reviewSectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  questionReviewItem: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  questionReviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  questionReviewHeaderCorrect: {
    backgroundColor: Colors.secondary + '10',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  questionReviewHeaderIncorrect: {
    backgroundColor: Colors.warning + '10',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  questionNumber: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  reviewQuestionText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    lineHeight: 22,
  },
  answerReview: {
    gap: Spacing.sm,
  },
  answerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  correctAnswerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  answerLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  answerValue: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: Spacing.sm,
  },
  answerValueIncorrect: {
    color: Colors.warning,
  },
  answerValueCorrect: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: Spacing.sm,
  },
  explanationContainer: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  explanationLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  explanationText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  // Pinned primary action — /quiz button language (primary fill, pill, shadow)
  continueButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    ...Shadows.medium,
  },
  continueButtonDisabled: {
    backgroundColor: '#BDBDBD',
  },
  continueButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  questionContainer: {
    flex: 1,
  },
  noQuizText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  // Quiz-failed-to-load escape actions (BUG-006)
  failedActionButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.pill,
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  failedActionText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  failedActionButtonSecondary: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.pill,
    marginTop: Spacing.md,
    alignItems: 'center',
  },
  failedActionTextSecondary: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  warningModal: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  warningTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  warningContent: {
    marginBottom: 20,
  },
  warningText: {
    fontSize: 16,
    marginBottom: 10,
    lineHeight: 22,
  },
  projectedScoreText: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 15,
    textAlign: 'center',
  },
  warningButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  warningButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  warningConfirmButton: {
    backgroundColor: '#FF9800',
  },
  warningConfirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  confirmModal: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    width: '90%',
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  confirmText: {
    fontSize: 16,
    marginBottom: 15,
    textAlign: 'center',
  },
  confirmStats: {
    marginBottom: 20,
    gap: 8,
  },
  confirmStat: {
    fontSize: 14,
    color: '#666',
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelConfirmButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cancelConfirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  skipConfirmButton: {
    backgroundColor: '#FF9800',
  },
  skipConfirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});
