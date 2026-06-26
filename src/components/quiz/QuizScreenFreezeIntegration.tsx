/**
 * Quiz Screen Freeze Integration Example
 *
 * This file demonstrates how to integrate the streak freeze UI components
 * into the main quiz screen with proper state management and flow.
 *
 * INTEGRATION POINTS:
 * 1. Quiz header - Show active freeze status
 * 2. Answer feedback - Show freeze prompt after wrong answer
 * 3. Quiz timer/results - Post-quiz freeze opportunities
 * 4. Settings/profile - View freeze inventory
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useStreakTracker } from '@/hooks/useStreakTracker';
import StreakFreezeButton from './StreakFreezeButton';
import StreakFreezeActiveIndicator from './StreakFreezeActiveIndicator';
import StreakFreezeActivationModal from './StreakFreezeActivationModal';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

// ============================================================================
// EXAMPLE QUIZ SCREEN WITH FREEZE INTEGRATION
// ============================================================================

interface QuizScreenFreezeExampleProps {
  quizId: string;
  questions: Array<{
    id: string;
    question: string;
    options: string[];
    correctAnswer: string;
    difficulty: string;
  }>;
}

const QuizScreenFreezeExample: React.FC<QuizScreenFreezeExampleProps> = ({
  quizId,
  questions,
}) => {
  // Quiz state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showFreezePrompt, setShowFreezePrompt] = useState(false);
  const [showActivationModal, setShowActivationModal] = useState(false);
  const [selectedFreezeId, setSelectedFreezeId] = useState<string | null>(null);

  // Streak tracker integration
  const {
    streakState,
    freezeInventory,
    processAnswer,
    activateFreeze,
    getCurrentStreak,
    getStreakTier,
    getBonusMultiplier,
    isFreezeActive,
    hasAvailableFreezes,
    isLoading: streakLoading,
    calculateTotalPoints,
  } = useStreakTracker(true);

  const currentQuestion = questions[currentQuestionIndex];
  const streakProtected = streakState.freezeActive && streakState.freezeRemainingTurns > 0;

  // Handle answer selection with streak tracking
  const handleAnswerSelect = useCallback(async (answerIndex: number) => {
    if (showFeedback) return;

    const answerText = currentQuestion.options[answerIndex];
    const correct = answerText === currentQuestion.correctAnswer;

    setSelectedAnswer(answerIndex);
    setIsCorrect(correct);
    setShowFeedback(true);

    // Haptic feedback
    if (correct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    // Calculate base points
    const basePoints = calculatePoints(currentQuestion.difficulty, false);

    // Process through streak tracker
    try {
      const result = await processAnswer(correct, basePoints);

      // Show streak info
      const currentStreak = getCurrentStreak();
      const bonusMultiplier = getBonusMultiplier();
      const totalPoints = calculateTotalPoints(basePoints);

      console.log(`📊 Streak: ${currentStreak} | Bonus: ${bonusMultiplier}x | Points: ${basePoints} → ${totalPoints}`);

      // Handle wrong answer with freeze prompt
      if (!correct && !isFreezeActive() && hasAvailableFreezes()) {
        // Show freeze prompt after delay
        setTimeout(() => {
          if (!isFreezeActive()) {
            setShowFreezePrompt(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          }
        }, 1000);
      }

      // Auto-advance after delay
      setTimeout(() => {
        if (currentQuestionIndex < questions.length - 1) {
          handleNextQuestion();
        } else {
          // Quiz complete
          handleQuizComplete();
        }
      }, 2000);
    } catch (error) {
      console.error('Error processing answer:', error);
    }
  }, [currentQuestion, currentQuestionIndex, processAnswer, isFreezeActive, hasAvailableFreezes]);

  // Handle freeze activation
  const handleActivateFreeze = useCallback((freezeId?: string) => {
    if (isFreezeActive() || !hasAvailableFreezes()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (!freezeId) {
      // Show activation modal for selection
      const availableFreezes = freezeInventory.availableFreezes.filter(
        (f) => f.quantity > 0
      );

      if (availableFreezes.length > 1) {
        setSelectedFreezeId(null);
        setShowActivationModal(true);
      } else if (availableFreezes.length === 1) {
        setSelectedFreezeId(availableFreezes[0].freezeId);
        setShowActivationModal(true);
      }
    } else {
      setSelectedFreezeId(freezeId);
      setShowActivationModal(true);
    }
  }, [freezeInventory, isFreezeActive, hasAvailableFreezes]);

  // Confirm freeze activation
  const handleConfirmActivation = useCallback(async () => {
    if (!selectedFreezeId) return;

    try {
      const result = await activateFreeze(selectedFreezeId);

      if (result.success) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setShowActivationModal(false);
        setShowFreezePrompt(false);
        setSelectedFreezeId(null);

        Alert.alert(
          'Freeze Activated!',
          `Your streak is protected for ${result.remainingTurns} ${result.remainingTurns === 1 ? 'turn' : 'turns'}!`,
          [{ text: 'Continue', onPress: () => {} }]
        );
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Activation Failed', result.message);
      }
    } catch (error) {
      console.error('Error activating freeze:', error);
      Alert.alert('Error', 'Failed to activate freeze. Please try again.');
    }
  }, [selectedFreezeId, activateFreeze]);

  // Cancel activation
  const handleCancelActivation = () => {
    setShowActivationModal(false);
    setShowFreezePrompt(false);
    setSelectedFreezeId(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Next question
  const handleNextQuestion = () => {
    setCurrentQuestionIndex((prev) => prev + 1);
    setSelectedAnswer(null);
    setShowFeedback(false);
    setIsCorrect(false);
    setShowFreezePrompt(false);
  };

  // Quiz complete
  const handleQuizComplete = () => {
    // Navigate to results
    console.log('Quiz complete! Final streak:', getCurrentStreak());
    // router.push(`/quiz/${quizId}/results`);
  };

  // Get selected freeze for modal
  const getSelectedFreeze = () => {
    if (!selectedFreezeId) {
      return freezeInventory.availableFreezes[0] || null;
    }

    return freezeInventory.availableFreezes.find(
      (f) => f.freezeId === selectedFreezeId
    ) || freezeInventory.availableFreezes[0] || null;
  };

  if (streakLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading quiz...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Quiz Header with Streak Info */}
      <View style={styles.header}>
        <View style={styles.progressInfo}>
          <Text style={styles.progressText}>
            Question {currentQuestionIndex + 1} of {questions.length}
          </Text>
        </View>

        {/* Active Freeze Indicator */}
        {streakState.freezeActive && (
          <StreakFreezeActiveIndicator
            isActive={streakState.freezeActive}
            activeFreeze={freezeInventory.activeFreeze}
            remainingTurns={streakState.freezeRemainingTurns}
            currentStreak={streakState.currentStreak}
            compact={true}
            showWarning={true}
          />
        )}

        {/* Freeze Activation Button (when not active) */}
        {!streakState.freezeActive && hasAvailableFreezes() && (
          <StreakFreezeButton
            inventory={freezeInventory}
            onActivate={handleActivateFreeze}
            isLoading={false}
            compact={true}
            style={styles.headerFreezeButton}
          />
        )}
      </View>

      {/* Question Section */}
      <View style={styles.questionSection}>
        <View style={styles.streakInfo}>
          <View style={styles.streakBadge}>
            <Text style={styles.streakText}>
              🔥 {getCurrentStreak()} Streak ({getStreakTier().toUpperCase()})
            </Text>
          </View>
          <Text style={styles.bonusText}>
            Bonus: {getBonusMultiplier()}x
          </Text>
        </View>

        <Text style={styles.question}>{currentQuestion.question}</Text>

        {/* Answer Options */}
        <View style={styles.optionsContainer}>
          {currentQuestion.options.map((option, index) => {
            const isSelected = selectedAnswer === index;
            const isCorrectOption = option === currentQuestion.correctAnswer;

            let optionStyle = styles.option;
            if (showFeedback && isSelected) {
              optionStyle = isCorrect ? styles.correctOption : styles.wrongOption;
            } else if (showFeedback && isCorrectOption && !isCorrect) {
              optionStyle = styles.correctOption;
            }

            return (
              <TouchableOpacity
                key={index}
                style={optionStyle}
                onPress={() => handleAnswerSelect(index)}
                disabled={showFeedback}
              >
                <Text style={styles.optionText}>{option}</Text>
                {showFeedback && isSelected && (
                  <Ionicons
                    name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                    size={24}
                    color={isCorrect ? Colors.secondary : Colors.error}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Feedback Section */}
      {showFeedback && (
        <View style={styles.feedbackSection}>
          <Text style={[
            styles.feedbackText,
            { color: isCorrect ? Colors.secondary : Colors.error }
          ]}>
            {isCorrect ? '✅ Correct!' : streakProtected ? '🛡️ Protected!' : '❌ Wrong!'}
          </Text>

          <Text style={styles.pointsText}>
            Points: {calculatePoints(currentQuestion.difficulty, false)}
            {getCurrentStreak() > 0 && ` → ${calculateTotalPoints(calculatePoints(currentQuestion.difficulty, false))} (with bonus)`}
          </Text>

          {!isCorrect && !streakProtected && (
            <Text style={styles.streakLostText}>
              Streak reset to 0
            </Text>
          )}

          {!isCorrect && streakProtected && (
            <Text style={styles.freezeProtectedText}>
              Streak protected! {streakState.freezeRemainingTurns - 1} turns remaining
            </Text>
          )}
        </View>
      )}

      {/* Freeze Activation Modal */}
      <StreakFreezeActivationModal
        visible={showActivationModal}
        freeze={getSelectedFreeze()}
        inventory={freezeInventory}
        onConfirm={handleConfirmActivation}
        onCancel={handleCancelActivation}
        currentStreak={streakState.currentStreak}
        streakTier={streakState.streakTier}
      />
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
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  progressInfo: {
    flex: 1,
  },
  progressText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.secondary,
  },
  headerFreezeButton: {
    marginLeft: Spacing.sm,
  },
  questionSection: {
    flex: 1,
    padding: Spacing.lg,
  },
  streakInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  streakBadge: {
    backgroundColor: Colors.warning + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  streakText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.warningDark,
  },
  bonusText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.primary,
  },
  question: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.lg,
    lineHeight: 28,
  },
  optionsContainer: {
    gap: Spacing.sm,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  correctOption: {
    backgroundColor: Colors.secondaryLight + '30',
    borderColor: Colors.secondary,
  },
  wrongOption: {
    backgroundColor: Colors.error + '10',
    borderColor: Colors.error,
  },
  optionText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
    flex: 1,
  },
  feedbackSection: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  feedbackText: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    marginBottom: Spacing.sm,
  },
  pointsText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  streakLostText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.error,
    fontStyle: 'italic',
  },
  freezeProtectedText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.primary,
    fontWeight: Typography.fontWeight.semibold,
  },
});

export default QuizScreenFreezeExample;