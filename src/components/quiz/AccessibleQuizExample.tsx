/**
 * Enhanced Accessibility Quiz Example Implementation
 *
 * This file demonstrates how to implement comprehensive accessibility features
 * in quiz screens using the enhanced accessible components.
 *
 * Features demonstrated:
 * - Screen reader support
 * - Keyboard navigation
 * - Focus management
 * - High contrast mode
 * - Reduced motion support
 * - WCAG 2.1 AA compliance
 */

import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuizAccessibility } from '@/hooks/useQuizAccessibility';
import { AccessibleQuizScreen } from './AccessibleQuizScreen';
import { AccessibleQuizQuestionEnhanced } from './AccessibleQuizQuestionEnhanced';
import { AccessibleQuizAnswerEnhanced } from './AccessibleQuizAnswerEnhanced';
import { AccessibleQuizTimerEnhanced } from './AccessibleQuizTimerEnhanced';
import { AccessibleQuizButtonEnhanced } from './AccessibleQuizButtonEnhanced';
import { AccessibleQuizFeedbackEnhanced } from './AccessibleQuizFeedbackEnhanced';
import { QuizAccessibilityLabels, QuizScreenReaderAnnouncer } from '@/utils/accessibility/quizAccessibility';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  difficulty: 'easy' | 'medium' | 'hard';
  explanation?: string;
}

interface QuizExampleProps {
  quizId: string;
  questions: QuizQuestion[];
  timeLimit?: number; // in seconds
}

export const AccessibleQuizExample: React.FC<QuizExampleProps> = ({
  quizId,
  questions,
  timeLimit = 300, // 5 minutes default
}) => {
  const insets = useSafeAreaInsets();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(timeLimit);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [correctAnswers, setCorrectAnswers] = useState(0);

  const {
    screenReaderEnabled,
    announceProgressUpdate,
    getAccessibilityProps,
  } = useQuizAccessibility();

  const currentQuestion = questions[currentQuestionIndex];

  // Handle timer
  useEffect(() => {
    if (!showFeedback && !quizCompleted && timeRemaining > 0) {
      const timer = setInterval(() => {
        setTimeRemaining((prev) => prev - 1);
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [showFeedback, quizCompleted, timeRemaining]);

  // Handle answer selection
  const handleAnswerSelect = (answerIndex: number) => {
    if (showFeedback) return;

    setSelectedAnswer(answerIndex);

    if (screenReaderEnabled) {
      const announcement = QuizAccessibilityLabels.answerOption(
        currentQuestion.options[answerIndex],
        answerIndex,
        true,
        false
      );

      QuizScreenReaderAnnouncer.announce({
        message: `Selected: ${announcement}`,
        timing: 'immediate',
        priority: 'medium',
      });
    }
  };

  // Handle answer submission
  const handleSubmitAnswer = () => {
    if (selectedAnswer === null) return;

    const correct = selectedAnswer === currentQuestion.correctAnswer;
    setIsCorrect(correct);
    setShowFeedback(true);

    if (correct) {
      const points = 10 + streak * 2; // Bonus for streak
      setScore((prev) => prev + points);
      setStreak((prev) => prev + 1);
      setCorrectAnswers((prev) => prev + 1);
    } else {
      setStreak(0);
    }

    // Announce result to screen readers
    if (screenReaderEnabled) {
      QuizScreenReaderAnnouncer.announceAnswerSubmission(isCorrect, streak);
    }
  };

  // Handle next question
  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowFeedback(false);

      if (screenReaderEnabled) {
        announceProgressUpdate({
          currentQuestion: currentQuestionIndex + 2,
          totalQuestions: questions.length,
          quizId,
        });
      }
    } else {
      // Quiz completed
      setQuizCompleted(true);
      const percentage = Math.round((correctAnswers / questions.length) * 100);

      if (screenReaderEnabled) {
        QuizScreenReaderAnnouncer.announceQuizCompletion(correctAnswers, questions.length);
      }

      Alert.alert(
        'Quiz Completed!',
        `You scored ${correctAnswers} out of ${questions.length} (${percentage}%)`,
        [{ text: 'OK', onPress: () => {} }]
      );
    }
  };

  // Handle keyboard navigation
  const handleQuestionChange = (questionIndex: number) => {
    if (questionIndex >= 0 && questionIndex < questions.length) {
      setCurrentQuestionIndex(questionIndex);
      setSelectedAnswer(null);
      setShowFeedback(false);
    }
  };

  // Accessibility context for announcements
  const accessibilityContext = {
    totalQuestions: questions.length,
    currentQuestion: currentQuestionIndex + 1,
    timerEnabled: timeLimit > 0,
    timeRemaining,
    hintsEnabled: false,
    bookmarksEnabled: false,
  };

  if (quizCompleted) {
    return (
      <View style={[styles.container, { paddingBottom: insets.bottom }]}>
        {/* Results screen could go here */}
        <AccessibleQuizButtonEnhanced
          title="Restart Quiz"
          onPress={() => {
            setCurrentQuestionIndex(0);
            setSelectedAnswer(null);
            setShowFeedback(false);
            setIsCorrect(false);
            setScore(0);
            setStreak(0);
            setTimeRemaining(timeLimit);
            setQuizCompleted(false);
            setCorrectAnswers(0);
          }}
          variant="primary"
          size="large"
          icon="refresh"
          announcement="Quiz restarted"
        />
      </View>
    );
  }

  return (
    <AccessibleQuizScreen
      quizId={quizId}
      totalQuestions={questions.length}
      currentQuestion={currentQuestionIndex + 1}
      onQuestionChange={handleQuestionChange}
      onAnswerSelect={handleAnswerSelect}
      style={[styles.container, { paddingBottom: insets.bottom }]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Timer */}
        {timeLimit > 0 && (
          <AccessibleQuizTimerEnhanced
            timeRemaining={timeRemaining}
            totalTime={timeLimit}
            warningThreshold={60}
            criticalThreshold={10}
            showLabel={true}
          />
        )}

        {/* Question */}
        <AccessibleQuizQuestionEnhanced
          questionText={currentQuestion.question}
          questionNumber={currentQuestionIndex + 1}
          totalQuestions={questions.length}
          difficulty={currentQuestion.difficulty}
          showQuestionNumber={true}
        />

        {/* Answer Options */}
        <View style={styles.answersContainer}>
          {currentQuestion.options.map((option, index) => (
            <AccessibleQuizAnswerEnhanced
              key={index}
              optionText={option}
              optionIndex={index}
              totalOptions={currentQuestion.options.length}
              isSelected={selectedAnswer === index}
              isCorrect={index === currentQuestion.correctAnswer}
              showCorrectness={showFeedback}
              onSelect={handleAnswerSelect}
              disabled={showFeedback}
              keyboardShortcut={`${index + 1}`}
            />
          ))}
        </View>

        {/* Feedback */}
        {showFeedback && (
          <AccessibleQuizFeedbackEnhanced
            isCorrect={isCorrect}
            score={isCorrect ? 10 + streak * 2 : 0}
            explanation={currentQuestion.explanation}
            streak={streak}
            showIcon={true}
          />
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        {!showFeedback ? (
          <AccessibleQuizButtonEnhanced
            title="Submit Answer"
            onPress={handleSubmitAnswer}
            disabled={selectedAnswer === null}
            variant="primary"
            size="large"
            icon="checkmark"
            iconPosition="right"
            accessibilityLabel="Submit your answer"
            accessibilityHint="Only available when an answer is selected"
            announcement="Answer submitted"
            keyboardShortcut="Enter"
            style={styles.button}
          />
        ) : (
          <AccessibleQuizButtonEnhanced
            title={
              currentQuestionIndex < questions.length - 1
                ? 'Next Question'
                : 'See Results'
            }
            onPress={handleNextQuestion}
            variant="primary"
            size="large"
            icon="chevron-forward"
            iconPosition="right"
            accessibilityLabel="Proceed to next question"
            accessibilityHint="Move to the next question or see results"
            announcement="Moving to next question"
            keyboardShortcut="Enter"
            style={styles.button}
          />
        )}
      </View>
    </AccessibleQuizScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  answersContainer: {
    padding: 16,
    gap: 8,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  button: {
    width: '100%',
  },
});

// Example usage:
/*
import { AccessibleQuizExample } from '@/components/quiz/AccessibleQuizExample';

const sampleQuestions = [
  {
    id: 'q1',
    question: 'What is the capital of France?',
    options: ['London', 'Berlin', 'Paris', 'Madrid'],
    correctAnswer: 2,
    difficulty: 'easy',
    explanation: 'Paris is the capital and largest city of France.',
  },
  {
    id: 'q2',
    question: 'Which planet is known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    correctAnswer: 1,
    difficulty: 'medium',
    explanation: 'Mars is called the Red Planet due to its reddish appearance.',
  },
];

<AccessibleQuizExample
  quizId="example-quiz"
  questions={sampleQuestions}
  timeLimit={300}
/>
*/