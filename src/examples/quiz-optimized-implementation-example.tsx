/**
 * Quiz Screen Optimization Implementation Example
 *
 * This file shows how to migrate existing quiz components to use
 * the optimized state management system.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { QuizStateProvider } from '@/context/quiz/QuizStateContext';
import {
  useCurrentQuestion,
  useAnswerState,
  useQuizProgress,
  useQuizLoading,
  useOptimizedAnswerSubmission,
  useOptimizedQuestionNavigation,
  useStreakEffects,
} from '@/hooks/useOptimizedQuizState';
import { quizSelectors } from '@/utils/quizStateSelectors';

// ============================================================================
// MAIN QUIZ SCREEN (WRAPPER)
// ============================================================================

export default function OptimizedQuizScreen() {
  return (
    <QuizStateProvider>
      <QuizScreenContent />
    </QuizStateProvider>
  );
}

// ============================================================================
// QUIZ SCREEN CONTENT
// ============================================================================

function QuizScreenContent() {
  const { isLoading, error, hasError } = useQuizLoading();

  if (isLoading) {
    return <QuizLoadingScreen />;
  }

  if (hasError) {
    return <QuizErrorScreen />;
  }

  return (
    <View style={styles.container}>
      <QuizHeader />
      <QuizQuestionCard />
      <QuizProgressBar />
      <QuizNavigation />
    </View>
  );
}

// ============================================================================
// QUIZ HEADER COMPONENT
// ============================================================================

function QuizHeader() {
  // Only re-renders when score or streak changes
  const { selectors } = useQuizProgress();
  const streakEffects = useStreakEffects();

  return (
    <View style={styles.header}>
      <ScoreDisplay score={selectors.score} />
      <StreakDisplay
        streak={streakEffects.streak}
        level={streakEffects.level}
        showCelebration={streakEffects.showCelebration}
      />
    </View>
  );
}

function ScoreDisplay({ score }: { score: number }) {
  // Memoized to prevent re-renders from other state changes
  return React.useMemo(() => (
    <Text style={styles.score}>Score: {score}</Text>
  ), [score]);
}

function StreakDisplay({ streak, level, showCelebration }: {
  streak: number;
  level: string;
  showCelebration: boolean;
}) {
  // Only re-renders when streak changes
  return (
    <View style={styles.streakContainer}>
      {showCelebration && <Text style={styles.celebration}>🔥</Text>}
      <Text style={styles.streak}>
        Streak: {streak} ({level})
      </Text>
    </View>
  );
}

// ============================================================================
// QUIZ QUESTION CARD COMPONENT
// ============================================================================

function QuizQuestionCard() {
  // Only re-renders when current question changes
  const { question, index, total } = useCurrentQuestion();
  const { selectedAnswer, showFeedback, isCorrect } = useAnswerState();

  return (
    <View style={styles.questionCard}>
      <QuestionHeader index={index} total={total} />
      <QuestionText question={question?.question || ''} />
      <AnswerOptions
        options={question?.options || []}
        selectedAnswer={selectedAnswer}
        showFeedback={showFeedback}
        isCorrect={isCorrect}
      />
    </View>
  );
}

function QuestionHeader({ index, total }: { index: number; total: number }) {
  // Memoized - only re-renders when index/total changes
  return React.useMemo(() => (
    <Text style={styles.questionNumber}>
      Question {index + 1} of {total}
    </Text>
  ), [index, total]);
}

function QuestionText({ question }: { question: string }) {
  // Memoized - only re-renders when question text changes
  return React.useMemo(() => (
    <Text style={styles.question}>{question}</Text>
  ), [question]);
}

// ============================================================================
// ANSWER OPTIONS COMPONENT (OPTIMIZED)
// ============================================================================

const AnswerOptions = React.memo(({
  options,
  selectedAnswer,
  showFeedback,
  isCorrect,
}: {
  options: string[];
  selectedAnswer: number | null;
  showFeedback: boolean;
  isCorrect: boolean;
}) => {
  const { setSelectedAnswer } = useAnswerState();
  const { submitAnswer } = useOptimizedAnswerSubmission();

  // Memoized handler to prevent unnecessary re-renders
  const handleAnswerSelect = React.useCallback((index: number) => {
    setSelectedAnswer(index);

    // Auto-submit if feedback is shown
    if (showFeedback) {
      const correct = index === 0; // Simplified logic
      submitAnswer(index, correct);
    }
  }, [setSelectedAnswer, showFeedback, submitAnswer]);

  return (
    <View style={styles.optionsContainer}>
      {options.map((option, index) => (
        <AnswerOption
          key={index}
          option={option}
          index={index}
          isSelected={selectedAnswer === index}
          showCorrect={showFeedback && isCorrect && selectedAnswer === index}
          showIncorrect={showFeedback && !isCorrect && selectedAnswer === index}
          onPress={handleAnswerSelect}
        />
      ))}
    </View>
  );
});

// ============================================================================
// ANSWER OPTION COMPONENT (HEAVILY OPTIMIZED)
// ============================================================================

const AnswerOption = React.memo(({
  option,
  index,
  isSelected,
  showCorrect,
  showIncorrect,
  onPress,
}: {
  option: string;
  index: number;
  isSelected: boolean;
  showCorrect: boolean;
  showIncorrect: boolean;
  onPress: (index: number) => void;
}) => {
  // Memoized style calculations
  const buttonStyle = React.useMemo(() => [
    styles.option,
    isSelected && styles.selected,
    showCorrect && styles.correct,
    showIncorrect && styles.incorrect,
  ], [isSelected, showCorrect, showIncorrect]);

  // Memoized press handler
  const handlePress = React.useCallback(() => {
    onPress(index);
  }, [index, onPress]);

  return (
    <TouchableOpacity
      style={buttonStyle}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      <Text style={styles.optionText}>
        {String.fromCharCode(65 + index)}. {option}
      </Text>
    </TouchableOpacity>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for fine-grained control
  return (
    prevProps.option === nextProps.option &&
    prevProps.index === nextProps.index &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.showCorrect === nextProps.showCorrect &&
    prevProps.showIncorrect === nextProps.showIncorrect
  );
});

// ============================================================================
// QUIZ PROGRESS BAR COMPONENT
// ============================================================================

const QuizProgressBar = React.memo(() => {
  // Only re-renders when progress changes
  const { selectors } = useQuizProgress();

  const { progress, answered, total } = React.useMemo(() => ({
    progress: selectors.progress,
    answered: selectors.answered,
    total: selectors.total,
  }), [selectors]);

  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>
      <Text style={styles.progressText}>
        {answered} of {total} answered
      </Text>
    </View>
  );
});

// ============================================================================
// QUIZ NAVIGATION COMPONENT
// ============================================================================

const QuizNavigation = React.memo(() => {
  // Only re-renders when navigation state changes
  const { hasNext, hasPrevious } = useCurrentQuestion();
  const { goToNextQuestion, goToPreviousQuestion } = useOptimizedQuestionNavigation();
  const { canSubmit } = useAnswerState();

  return (
    <View style={styles.navigation}>
      {hasPrevious && (
        <TouchableOpacity
          style={styles.navButton}
          onPress={goToPreviousQuestion}
        >
          <Text>Previous</Text>
        </TouchableOpacity>
      )}

      {!hasNext && canSubmit && (
        <TouchableOpacity
          style={[styles.navButton, styles.submitButton]}
          onPress={() => {
            // Submit quiz logic
          }}
        >
          <Text>Submit Quiz</Text>
        </TouchableOpacity>
      )}

      {hasNext && (
        <TouchableOpacity
          style={styles.navButton}
          onPress={goToNextQuestion}
        >
          <Text>Next</Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

// ============================================================================
// LOADING AND ERROR COMPONENTS
// ============================================================================

const QuizLoadingScreen = React.memo(() => {
  const { loadingMessage, loadingProgress } = useQuizLoading();

  return (
    <View style={styles.centerContainer}>
      <Text>Loading Quiz...</Text>
      <Text>{loadingMessage}</Text>
      <Text>{loadingProgress}%</Text>
    </View>
  );
});

const QuizErrorScreen = React.memo(() => {
  const { error } = useQuizLoading();

  return (
    <View style={styles.centerContainer}>
      <Text style={styles.error}>Error: {error?.message}</Text>
    </View>
  );
});

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  score: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streak: {
    fontSize: 16,
  },
  celebration: {
    fontSize: 20,
    marginRight: 5,
  },
  questionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  questionNumber: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
  },
  optionsContainer: {
    gap: 12,
  },
  option: {
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 8,
  },
  selected: {
    backgroundColor: '#e3f2fd',
  },
  correct: {
    backgroundColor: '#c8e6c9',
  },
  incorrect: {
    backgroundColor: '#ffcdd2',
  },
  optionText: {
    fontSize: 16,
  },
  progressContainer: {
    marginBottom: 20,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4caf50',
  },
  progressText: {
    textAlign: 'center',
    marginTop: 8,
    fontSize: 14,
  },
  navigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  navButton: {
    padding: 12,
    backgroundColor: '#2196f3',
    borderRadius: 8,
    minWidth: 100,
  },
  submitButton: {
    backgroundColor: '#4caf50',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  error: {
    color: 'red',
    fontSize: 16,
  },
});

// ============================================================================
// MIGRATION CHECKLIST
// ============================================================================

/**
 * ✅ STEPS TO MIGRATE EXISTING QUIZ COMPONENTS:
 *
 * 1. Wrap main quiz screen with QuizStateProvider
 * 2. Replace useState hooks with specialized context hooks:
 *    - useCurrentQuestion() for question display
 *    - useAnswerState() for answer selection
 *    - useQuizProgress() for progress bars
 *    - useQuizLoading() for loading/error states
 * 3. Replace direct setState calls with optimized actions:
 *    - useOptimizedAnswerSubmission() for answer handling
 *    - useOptimizedQuestionNavigation() for navigation
 * 4. Add React.memo to functional components
 * 5. Use useCallback for event handlers
 * 6. Use useMemo for expensive calculations
 * 7. Replace direct state access with memoized selectors
 * 8. Test each component independently
 * 9. Monitor render counts with React DevTools
 * 10. Profile performance before and after
 */