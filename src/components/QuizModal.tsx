import React, { useState, useEffect, useCallback } from 'react';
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
import { quizApi } from '@/lib/api/client';
import { QuestionExplanationModal } from './QuestionExplanationModal';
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

interface QuizModalProps {
  visible: boolean;
  quizConfig: {
    quizType: 'topic' | 'comprehensive';
    topicId: string | null;
    topicsCovered: string[];
    theoryContent?: string;
  } | null;
  onClose: () => void;
  onComplete: (results: any) => void;
  canSkip?: boolean;
}

type QuizState = {
  quiz: any;
  loading: boolean;
  completing: boolean;
  currentQuestion: number;
  answers: any[];
  showResults: boolean;
  showSkipWarning: boolean;
  showSkipConfirmation: boolean;
  skipValidationErrors: string[];
  skipValidationWarnings: string[];
  showExplanation: boolean;
  selectedAnswerForExplanation: any;
  timeLimit: number | null;
  isTimerPaused: boolean;
  quizTimeout: boolean;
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
    completing: false,
    currentQuestion: 0,
    answers: [],
    showResults: false,
    showSkipWarning: false,
    showSkipConfirmation: false,
    skipValidationErrors: [],
    skipValidationWarnings: [],
    showExplanation: false,
    selectedAnswerForExplanation: null,
    timeLimit: null,
    isTimerPaused: false,
    quizTimeout: false,
  });

  const updateState = useCallback((updates: Partial<QuizState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  useEffect(() => {
    if (visible && quizConfig) {
      loadQuiz();
    } else {
      // Reset state when modal closes
      setState({
        quiz: null,
        loading: false,
        completing: false,
        currentQuestion: 0,
        answers: [],
        showResults: false,
        showSkipWarning: false,
        showSkipConfirmation: false,
        skipValidationErrors: [],
        skipValidationWarnings: [],
        showExplanation: false,
        selectedAnswerForExplanation: null,
        timeLimit: null,
        isTimerPaused: false,
        quizTimeout: false,
      });
    }
  }, [visible, quizConfig]);

  const loadQuiz = async () => {
    updateState({ loading: true });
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
    const currentQ = state.quiz?.questions[state.currentQuestion];
    const isCorrect = answerIndex === currentQ.correctAnswer;
    const selectedAnswer = currentQ.options[answerIndex];

    const newAnswers = [
      ...state.answers,
      {
        question: currentQ,
        selectedAnswer: answerIndex,
        correctAnswer: currentQ.correctAnswer,
        isCorrect,
        timeSpent: 0,
      },
    ];

    updateState({ answers: newAnswers });

    // Show explanation for incorrect answers
    if (!isCorrect && (currentQ.explanation || currentQ.explanationVideo)) {
      updateState({
        showExplanation: true,
        selectedAnswerForExplanation: {
          question: currentQ,
          userAnswer: selectedAnswer,
          isCorrect,
        },
      });
      return;
    }

    // Move to next question or show results
    if (state.currentQuestion < state.quiz.questions.length - 1) {
      updateState({ currentQuestion: state.currentQuestion + 1 });
    } else {
      updateState({ showResults: true });
    }
  };

  const handleCloseExplanation = () => {
    updateState({ showExplanation: false, selectedAnswerForExplanation: null });

    // Move to next question or show results after closing explanation
    if (state.currentQuestion < state.quiz.questions.length - 1) {
      updateState({ currentQuestion: state.currentQuestion + 1 });
    } else {
      updateState({ showResults: true });
    }
  };

  const handleComplete = async () => {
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
      totalQuestions: state.quiz?.questions.length || 0,
      currentScore,
      correctCount,
    };
  }, [state.answers, state.quiz]);

  // Validate skip permission
  const validateSkip = useCallback((): boolean => {
    const stats = getCurrentStats();
    const remainingQuestions = stats.totalQuestions - stats.answeredQuestions;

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

    const permissionResult = validateSkipPermission(metadata, validationContext);

    updateState({
      skipValidationErrors: permissionResult.errors,
      skipValidationWarnings: permissionResult.warnings,
    });

    return permissionResult.canSkip;
  }, [state.answers, state.quiz, initialCanSkip, getCurrentStats]);

  // Check quiz requirements before allowing skip
  const checkRequirements = useCallback((): boolean => {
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

    const requirementsResult = checkQuizRequirements(requirements);

    if (!requirementsResult.meetsRequirements) {
      updateState({ skipValidationErrors: requirementsResult.errors });
      return false;
    }

    return true;
  }, [state.answers, state.quiz, state.currentQuestion, initialCanSkip, getCurrentStats]);

  // Handle skip request
  const handleSkipRequest = useCallback(() => {
    // First check quiz requirements
    if (!checkRequirements()) {
      Alert.alert(t('skipValidation.cannotSkip'), state.skipValidationErrors[0] || t('skipValidation.skipQuizRequirements'));
      return;
    }

    // Then validate skip permission
    if (!validateSkip()) {
      Alert.alert(
        t('skipValidation.cannotSkip'),
        state.skipValidationErrors[0] || t('skipValidation.noSkipPermission')
      );
      return;
    }

    // If validation passes, show confirmation
    if (state.skipValidationWarnings.length > 0) {
      updateState({ showSkipWarning: true });
    } else {
      updateState({ showSkipConfirmation: true });
    }
  }, [validateSkip, checkRequirements, state.skipValidationErrors, state.skipValidationWarnings]);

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
        reason: state.skipValidationWarnings.length > 0 ? 'time_pressure' : undefined,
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

  return (
    <>
      <Modal visible={visible} animationType="slide">
        <View style={styles.container}>
          <View
            style={styles.header}
            accessible={true}
            accessibilityLabel="Quiz header"
            accessibilityRole="region"
          >
            <TouchableOpacity
              onPress={onClose}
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
                isPaused={state.isTimerPaused || state.showExplanation}
                enableHaptics={true}
              />
            )}

            {(initialCanSkip || state.quiz?.metadata?.allowSkip) && (
              <TouchableOpacity
                onPress={handleSkipRequest}
                style={styles.skipButton}
                accessible={true}
                accessibilityLabel="Skip quiz"
                accessibilityHint="Exit the quiz without completing it"
                accessibilityRole="button"
              >
                <Text style={styles.skipText}>Skip Quiz</Text>
              </TouchableOpacity>
            )}
          </View>

          {state.loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2196F3" />
              <Text style={styles.loadingText}>Loading quiz...</Text>
            </View>
          ) : state.showResults ? (
            <View style={styles.resultsContainer}>
              <Text style={styles.resultsTitle}>Quiz Complete!</Text>

              {/* Timeout message */}
              {state.quizTimeout && (
                <View style={styles.timeoutMessage}>
                  <Text style={styles.timeoutMessageText}>
                    ⏰ Time's up! You had {Math.floor(state.timeLimit / 60)} minutes
                  </Text>
                </View>
              )}

              <View
                style={[
                  styles.scoreBox,
                  state.answers.filter((a) => a.isCorrect).length / state.answers.length >= 0.7
                    ? styles.passedBox
                    : styles.failedBox,
                ]}
              >
                <Text style={styles.scoreText}>
                  Score:{' '}
                  {Math.round((state.answers.filter((a) => a.isCorrect).length / state.answers.length) * 100)}%
                </Text>
                <Text style={styles.scoreDetails}>
                  {state.answers.filter((a) => a.isCorrect).length} / {state.answers.length} Correct
                </Text>
              </View>
              {state.answers.filter((a) => a.isCorrect).length / state.answers.length >= 0.7 ? (
                <Text style={styles.passedText}>✓ Passed! Lesson completed.</Text>
              ) : (
                <Text style={styles.failedText}>! Keep practicing - you can retake this quiz.</Text>
              )}
              <TouchableOpacity
                onPress={handleComplete}
                disabled={state.completing}
                style={[
                  styles.continueButton,
                  state.completing && styles.continueButtonDisabled,
                ]}
              >
                {state.completing && <ActivityIndicator size="small" color="white" />}
                <Text style={styles.continueButtonText}>
                  {state.completing ? 'Saving Progress...' : 'Continue to Next Lesson'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : state.quiz && state.quiz.questions[state.currentQuestion] ? (
            <View style={styles.questionContainer}>
              <Text style={styles.questionProgress}>
                Question {state.currentQuestion + 1}/{state.quiz.questions.length}
              </Text>
              <Text style={styles.questionText}>
                {state.quiz.questions[state.currentQuestion].question}
              </Text>
              <View style={styles.optionsContainer}>
                {state.quiz.questions[state.currentQuestion].options.map(
                  (option: string, index: number) => (
                    <TouchableOpacity
                      key={index}
                      onPress={() => handleAnswer(index)}
                      style={styles.optionButton}
                    >
                      <Text style={styles.optionText}>{option}</Text>
                    </TouchableOpacity>
                  )
                )}
              </View>
            </View>
          ) : (
            <Text style={styles.noQuizText}>No quiz available</Text>
          )}
        </View>
      </Modal>

      {renderSkipWarningModal()}
      {renderSkipConfirmationModal()}

      {/* Question Explanation Modal */}
      {state.showExplanation && state.selectedAnswerForExplanation && (
        <QuestionExplanationModal
          visible={state.showExplanation}
          question={state.selectedAnswerForExplanation.question}
          userAnswer={state.selectedAnswerForExplanation.userAnswer}
          onClose={handleCloseExplanation}
        />
      )}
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
  skipButton: {
    padding: 10,
  },
  skipText: {
    fontSize: 16,
    color: '#2196F3',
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
  resultsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  timeoutMessage: {
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  timeoutMessageText: {
    fontSize: 14,
    color: '#DC2626',
    fontWeight: '600',
    textAlign: 'center',
  },
  scoreBox: {
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    minWidth: 200,
    alignItems: 'center',
  },
  passedBox: {
    backgroundColor: '#4CAF50',
  },
  failedBox: {
    backgroundColor: '#FF9800',
  },
  scoreText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  scoreDetails: {
    color: 'white',
    fontSize: 14,
  },
  passedText: {
    color: '#4CAF50',
    fontSize: 16,
    marginBottom: 20,
  },
  failedText: {
    color: '#FF9800',
    fontSize: 16,
    marginBottom: 20,
  },
  continueButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    minWidth: 200,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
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
  questionProgress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  questionText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
  },
  optionsContainer: {
    gap: 10,
  },
  optionButton: {
    padding: 15,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  optionText: {
    fontSize: 16,
  },
  noQuizText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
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
