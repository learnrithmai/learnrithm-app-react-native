/**
 * Quiz Performance Analytics Integration Example
 *
 * This file demonstrates how to integrate performance analytics into a quiz screen.
 * It shows a complete example with all the integration points and best practices.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '@/styles/theme';
import { QuizPerformanceTracker } from '@/components/quiz/QuizPerformanceTracker';
import { useQuizPerformanceTracker } from '@/components/quiz/QuizPerformanceTracker';

// ============================================================================
// TYPES
// ============================================================================

interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswer: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  explanation?: string;
}

interface Quiz {
  id: string;
  title: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questions: Question[];
}

// ============================================================================
// EXAMPLE QUIZ SCREEN COMPONENT
// ============================================================================

export const QuizScreenWithAnalytics: React.FC<{ quiz: Quiz }> = ({ quiz }) => {
  const router = useRouter();

  // State management
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  const [quizStartTime] = useState<number>(Date.now());
  const [answerAttempts, setAnswerAttempts] = useState<Record<string, number>>({});
  const [userConfidence, setUserConfidence] = useState<'high' | 'medium' | 'low'>('medium');
  const [isLoading, setIsLoading] = useState(false);

  // Analytics tracker
  const tracker = useQuizPerformanceTracker();

  // Refs for tracking answer changes
  const previousAnswerRef = useRef<string | null>(null);

  // ============================================================================
  // LIFECYCLE EFFECTS
  // ============================================================================

  // Initialize question timer when question changes
  useEffect(() => {
    const currentQuestion = quiz.questions[currentQuestionIndex];
    tracker.startQuestionTimer(currentQuestion.id);
    setQuestionStartTime(Date.now());
    setSelectedAnswer(null);
    previousAnswerRef.current = null;
    setUserConfidence('medium');
  }, [currentQuestionIndex, quiz.questions, tracker]);

  // ============================================================================
  // ANSWER HANDLING
  // ============================================================================

  const handleAnswerSelect = (answer: string) => {
    setSelectedAnswer(answer);

    // Track if user changed their answer
    if (previousAnswerRef.current && previousAnswerRef.current !== answer) {
      setAnswerAttempts(prev => ({
        ...prev,
        [quiz.questions[currentQuestionIndex].id]: (prev[quiz.questions[currentQuestionIndex].id] || 0) + 1,
      }));
    }

    previousAnswerRef.current = answer;
  };

  const handleAnswerSubmit = () => {
    if (!selectedAnswer) {
      Alert.alert('Please select an answer');
      return;
    }

    const currentQuestion = quiz.questions[currentQuestionIndex];
    const isCorrect = selectedAnswer === currentQuestion.correctAnswer;
    const timeTaken = Date.now() - questionStartTime;

    // Track the answer with comprehensive data
    tracker.recordAnswer({
      questionId: currentQuestion.id,
      question: currentQuestion.text,
      selectedAnswer: selectedAnswer,
      correctAnswer: currentQuestion.correctAnswer,
      isCorrect: isCorrect,
      timeToAnswer: timeTaken,
      questionTopic: currentQuestion.topic,
      questionDifficulty: currentQuestion.difficulty,
      additionalData: {
        wasChanged: previousAnswerRef.current !== null && previousAnswerRef.current !== selectedAnswer,
        confidenceLevel: userConfidence,
        attempts: answerAttempts[currentQuestion.id] || 1,
      },
    });

    // Show feedback
    if (isCorrect) {
      Alert.alert('Correct!', 'Great job!');
    } else {
      Alert.alert(
        'Incorrect',
        `The correct answer is ${currentQuestion.correctAnswer}. ${currentQuestion.explanation || ''}`
      );
    }

    // Move to next question or complete quiz
    setTimeout(() => {
      if (currentQuestionIndex < quiz.questions.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      } else {
        handleQuizCompletion();
      }
    }, 1500);
  };

  // ============================================================================
  // SKIP HANDLING
  // ============================================================================

  const handleSkip = () => {
    const currentQuestion = quiz.questions[currentQuestionIndex];

    tracker.recordSkip(
      currentQuestion.id,
      currentQuestion.text,
      currentQuestion.topic,
      currentQuestion.difficulty
    );

    // Move to next question or complete quiz
    if (currentQuestionIndex < quiz.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      handleQuizCompletion();
    }
  };

  // ============================================================================
  // QUIZ COMPLETION
  // ============================================================================

  const handleQuizCompletion = async () => {
    setIsLoading(true);

    try {
      const sessionAnalytics = tracker.getSessionAnalytics();
      const totalTime = Math.floor((Date.now() - quizStartTime) / 1000);

      if (!sessionAnalytics) {
        throw new Error('No session analytics available');
      }

      // Calculate score and percentage
      const score = sessionAnalytics.correctAnswers * 10;
      const percentage = sessionAnalytics.accuracy;

      // Track completion
      const analytics = await tracker.recordCompletion(
        sessionAnalytics.correctAnswers,
        sessionAnalytics.incorrectAnswers,
        sessionAnalytics.skipped_answers,
        totalTime,
        score,
        percentage
      );

      setIsLoading(false);

      // Navigate to results screen with analytics
      router.push({
        pathname: '/quiz-results/[quizId]',
        params: {
          quizId: quiz.id,
          analytics: JSON.stringify(analytics),
        },
      });
    } catch (error) {
      console.error('Failed to complete quiz:', error);
      setIsLoading(false);
      Alert.alert(
        'Error',
        'Failed to save quiz results. Please try again.'
      );
    }
  };

  // ============================================================================
  // QUIZ ABANDONMENT
  // ============================================================================

  const handleAbandonment = async () => {
    Alert.alert(
      'Leave Quiz?',
      'Your progress will be saved, but you won\'t be able to continue this quiz later.',
      [
        { text: 'Stay', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            await tracker.recordAbandonment();
            router.back();
          },
        },
      ]
    );
  };

  // ============================================================================
  // REAL-TIME ANALYTICS DISPLAY
  // ============================================================================

  const RealTimeAnalytics = () => {
    const sessionAnalytics = tracker.getSessionAnalytics();
    const progress = tracker.getProgress();

    if (!sessionAnalytics || !progress) return null;

    return (
      <View style={styles.analyticsContainer}>
        <View style={styles.analyticsRow}>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Progress</Text>
            <Text style={styles.analyticsValue}>
              {progress.answersTracked}/{progress.totalQuestions}
            </Text>
          </View>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Accuracy</Text>
            <Text style={styles.analyticsValue}>
              {sessionAnalytics.accuracy.toFixed(0)}%
            </Text>
          </View>
          <View style={styles.analyticsItem}>
            <Text style={styles.analyticsLabel}>Time</Text>
            <Text style={styles.analyticsValue}>
              {Math.floor(progress.sessionDuration / 60)}m
            </Text>
          </View>
        </View>
        {sessionAnalytics.topicBreakdown.length > 0 && (
          <View style={styles.topicBreakdown}>
            <Text style={styles.topicBreakdownTitle}>Topic Performance:</Text>
            {sessionAnalytics.topicBreakdown.map((topic, index) => (
              <View key={index} style={styles.topicItem}>
                <Text style={styles.topicName}>{topic.topic}:</Text>
                <Text style={styles.topicAccuracy}>
                  {topic.accuracy.toFixed(0)}% ({topic.correct}/{topic.total})
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // ============================================================================
  // CONFIDENCE SELECTOR
  // ============================================================================

  const ConfidenceSelector = () => (
    <View style={styles.confidenceContainer}>
      <Text style={styles.confidenceLabel}>How confident are you?</Text>
      <View style={styles.confidenceButtons}>
        {(['high', 'medium', 'low'] as const).map((level) => (
          <TouchableOpacity
            key={level}
            style={[
              styles.confidenceButton,
              userConfidence === level && styles.confidenceButtonActive,
            ]}
            onPress={() => setUserConfidence(level)}
          >
            <Text
              style={[
                styles.confidenceButtonText,
                userConfidence === level && styles.confidenceButtonTextActive,
              ]}
            >
              {level.charAt(0).toUpperCase() + level.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  // ============================================================================
  // RENDER
  // ============================================================================

  const currentQuestion = quiz.questions[currentQuestionIndex];
  const progress = tracker.getProgress();
  const isActive = tracker.getIsActive();

  if (!isActive && !isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Initializing quiz...</Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Saving results...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Performance Tracker (invisible) */}
      <QuizPerformanceTracker
        quizId={quiz.id}
        topic={quiz.topic}
        difficulty={quiz.difficulty}
        questionCount={quiz.questions.length}
        onAnswerTracked={(data) => {
          console.log('Answer tracked:', data);
          // You can update UI or trigger other actions here
        }}
        onCompletionTracked={(analytics) => {
          console.log('Quiz completed:', analytics);
          // Analytics are automatically passed to navigation
        }}
        onAbandonmentTracked={() => {
          console.log('Quiz abandoned');
          // Handle abandonment (e.g., show notification)
        }}
        onError={(error) => {
          console.error('Analytics error:', error);
          // Show user-friendly error message
        }}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleAbandonment}>
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{quiz.title}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Real-time Analytics */}
      <RealTimeAnalytics />

      {/* Question */}
      <View style={styles.questionContainer}>
        <View style={styles.questionHeader}>
          <Text style={styles.questionNumber}>
            Question {currentQuestionIndex + 1} of {quiz.questions.length}
          </Text>
          <View
            style={[
              styles.difficultyBadge,
              {
                backgroundColor:
                  currentQuestion.difficulty === 'easy'
                    ? Colors.success
                    : currentQuestion.difficulty === 'medium'
                    ? Colors.warning
                    : Colors.error,
              },
            ]}
          >
            <Text style={styles.difficultyText}>
              {currentQuestion.difficulty.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.questionText}>{currentQuestion.text}</Text>

        {/* Confidence Selector */}
        <ConfidenceSelector />

        {/* Answer Options */}
        <View style={styles.optionsContainer}>
          {currentQuestion.options.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.optionButton,
                selectedAnswer === option && styles.optionButtonSelected,
              ]}
              onPress={() => handleAnswerSelect(option)}
            >
              <View style={styles.optionRadio}>
                {selectedAnswer === option && (
                  <View style={styles.optionRadioSelected} />
                )}
              </View>
              <Text
                style={[
                  styles.optionText,
                  selectedAnswer === option && styles.optionTextSelected,
                ]}
              >
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
        >
          <Text style={styles.skipButtonText}>Skip</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.submitButton,
            !selectedAnswer && styles.submitButtonDisabled,
          ]}
          onPress={handleAnswerSubmit}
          disabled={!selectedAnswer}
        >
          <Text style={styles.submitButtonText}>
            {currentQuestionIndex < quiz.questions.length - 1
              ? 'Next Question'
              : 'Complete Quiz'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarContainer}>
        <View
          style={[
            styles.progressBar,
            {
              width: `${
                progress ? progress.progressPercentage : 0
              }%`,
            },
          ]}
        />
      </View>
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: Typography.sizes.md,
    color: Colors.text.secondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  headerTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.primary,
  },
  headerSpacer: {
    width: 24,
  },
  analyticsContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  analyticsItem: {
    alignItems: 'center',
  },
  analyticsLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  analyticsValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.primary,
  },
  topicBreakdown: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  topicBreakdownTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  topicItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  topicName: {
    fontSize: Typography.sizes.sm,
    color: Colors.text.secondary,
  },
  topicAccuracy: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.primary,
  },
  questionContainer: {
    flex: 1,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  questionNumber: {
    fontSize: Typography.sizes.md,
    color: Colors.text.secondary,
  },
  difficultyBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: 'white',
  },
  questionText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.primary,
    marginBottom: Spacing.lg,
    lineHeight: 24,
  },
  confidenceContainer: {
    marginBottom: Spacing.lg,
  },
  confidenceLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  confidenceButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  confidenceButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    marginHorizontal: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  confidenceButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  confidenceButtonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  confidenceButtonTextActive: {
    color: 'white',
    fontWeight: Typography.weights.semibold,
  },
  optionsContainer: {
    flex: 1,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionButtonSelected: {
    backgroundColor: `${Colors.primary}10`,
    borderColor: Colors.primary,
  },
  optionRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    marginRight: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionRadioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  optionText: {
    flex: 1,
    fontSize: Typography.sizes.md,
    color: Colors.text.primary,
  },
  optionTextSelected: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  actionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
  },
  skipButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    marginRight: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    alignItems: 'center',
  },
  skipButtonText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text.secondary,
  },
  submitButton: {
    flex: 2,
    paddingVertical: Spacing.md,
    marginLeft: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: Colors.border,
  },
  submitButtonText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: 'white',
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: Colors.background.secondary,
    borderRadius: 2,
    marginTop: Spacing.md,
  },
  progressBar: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
});

export default QuizScreenWithAnalytics;