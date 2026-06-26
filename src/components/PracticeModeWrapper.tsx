/**
 * Practice Mode Wrapper Component
 *
 * Wraps quiz content to provide practice mode functionality:
 * - No scoring
 * - Untimed option
 * - Immediate feedback
 * - Mistake tracking
 * - Review features
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Modal } from 'react-native';
import { PracticeModeToggle } from './PracticeModeToggle';
import { PracticeFeedback } from './PracticeFeedback';
import { usePracticeMode } from '@/hooks/usePracticeMode';
import { PracticeModeConfig, DEFAULT_PRACTICE_CONFIG } from '@/types/quizPractice';
import { QuizQuestion } from '@/constants/quizData';

interface PracticeModeWrapperProps {
  /** Quiz questions for practice */
  questions: QuizQuestion[];
  /** Quiz ID */
  quizId: string;
  /** Quiz title */
  quizTitle: string;
  /** Quiz topic */
  topic: string;
  /** Current question index from parent quiz state */
  currentQuestionIndex: number;
  /** Callback when question changes */
  onQuestionChange: (index: number) => void;
  /** Callback when answer is submitted */
  onAnswerSubmit: (questionId: string | number, selectedAnswer: number, timeSpent: number) => void;
  /** Children to wrap (quiz UI components) */
  children: React.ReactNode;
  /** Optional practice config */
  initialPracticeConfig?: Partial<PracticeModeConfig>;
  /** Metadata for the quiz */
  metadata?: any;
}

export const PracticeModeWrapper: React.FC<PracticeModeWrapperProps> = ({
  questions,
  quizId,
  quizTitle,
  topic,
  currentQuestionIndex,
  onQuestionChange,
  onAnswerSubmit,
  children,
  initialPracticeConfig,
  metadata,
}) => {
  const [practiceEnabled, setPracticeEnabled] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  const {
    session,
    isPracticeMode,
    isComplete,
    currentIndex,
    totalQuestions,
    progress,
    mistakes,
    masteredCount,
    startPractice,
    endPractice,
    goToQuestion,
    nextQuestion,
    previousQuestion,
    submitAnswer,
    updateConfig,
    getCurrentQuestion,
    generateFeedback,
    getPracticeResult,
  } = usePracticeMode();

  // Initialize practice mode when enabled
  useEffect(() => {
    if (practiceEnabled && !isPracticeMode) {
      startPractice({
        quizId,
        quizTitle,
        topic,
        questions,
        practiceConfig: initialPracticeConfig,
        metadata,
      });
    } else if (!practiceEnabled && isPracticeMode) {
      endPractice();
    }
  }, [practiceEnabled, isPracticeMode, startPractice, endPractice]);

  // Sync question index with parent
  useEffect(() => {
    if (isPracticeMode && currentIndex !== currentQuestionIndex) {
      onQuestionChange(currentIndex);
    }
  }, [currentIndex, currentQuestionIndex, isPracticeMode, onQuestionChange]);

  // Handle answer submission
  const handleAnswerSubmit = (questionId: string | number, selectedAnswer: number, timeSpent: number) => {
    if (isPracticeMode) {
      submitAnswer(questionId, selectedAnswer, timeSpent);

      // Show feedback after a short delay
      if (session?.config.immediateFeedback) {
        setShowFeedback(true);
      }

      // Auto-advance if configured
      if (session?.config.immediateFeedback && session?.config.trackMistakes) {
        const currentQ = getCurrentQuestion();
        if (currentQ && selectedAnswer === currentQ.correctAnswer) {
          setTimeout(() => {
            nextQuestion();
            setShowFeedback(false);
          }, 2000);
        }
      }
    }

    // Always call parent handler
    onAnswerSubmit(questionId, selectedAnswer, timeSpent);
  };

  // Handle practice mode toggle
  const handlePracticeToggle = (enabled: boolean) => {
    setPracticeEnabled(enabled);
  };

  // Handle feedback dismissal
  const handleFeedbackDismiss = () => {
    setShowFeedback(false);
  };

  const currentFeedback = generateFeedback();

  return (
    <View style={styles.container}>
      {/* Practice Mode Toggle */}
      <PracticeModeToggle
        isEnabled={practiceEnabled}
        onToggle={handlePracticeToggle}
        showDescription
        size="medium"
      />

      {/* Practice Mode Status */}
      {isPracticeMode && (
        <View style={styles.statusBar}>
          <View style={styles.statusItem}>
            <View style={styles.statusDot} />
            <View style={styles.statusTextContainer}>
              <View style={styles.statusLabel}>Mastered</View>
              <View style={styles.statusValue}>{masteredCount}/{totalQuestions}</View>
            </View>
          </View>
          <View style={styles.statusItem}>
            <View style={[styles.statusDot, { backgroundColor: '#FF6B6B' }]} />
            <View style={styles.statusTextContainer}>
              <View style={styles.statusLabel}>Review</View>
              <View style={styles.statusValue}>{mistakes.length}</View>
            </View>
          </View>
        </View>
      )}

      {/* Quiz Content */}
      <View style={styles.content}>
        {React.Children.map(children, (child) => {
          if (React.isValidElement(child)) {
            return React.cloneElement(child, {
              ...child.props,
              practiceMode: isPracticeMode,
              onAnswerSubmit: handleAnswerSubmit,
            });
          }
          return child;
        })}
      </View>

      {/* Practice Feedback Modal */}
      <Modal
        visible={showFeedback && !!currentFeedback}
        animationType="slide"
        transparent
        onRequestClose={handleFeedbackDismiss}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {currentFeedback && (
              <PracticeFeedback
                feedback={currentFeedback}
                onDismiss={handleFeedbackDismiss}
                showVideo
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  statusBar: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 12,
  },
  statusItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#51CF66',
    marginRight: 8,
  },
  statusTextContainer: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#868E96',
  },
  statusValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212529',
  },
  content: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    maxWidth: 400,
    width: '100%',
    maxHeight: '80%',
  },
});

export default PracticeModeWrapper;
