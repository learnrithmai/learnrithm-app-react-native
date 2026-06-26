/**
 * Quiz Streak Integration Example
 *
 * This file demonstrates how to integrate the streak tracking system
 * with the existing quiz screen and components.
 *
 * INTEGRATION STEPS:
 * 1. Import and use the useStreakTracker hook
 * 2. Process answers through the streak tracker
 * 3. Display streak UI with QuizStreakTracker component
 * 4. Handle freeze activation
 * 5. Show bonus animations
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import QuizStreakTracker from './QuizStreakTracker';
import { useStreakTracker } from '@/hooks/useStreakTracker';
import { calculatePoints } from '@/constants/quizData';
import * as Haptics from 'expo-haptics';

// ============================================================================
// EXAMPLE USAGE IN QUIZ SCREEN
// ============================================================================

export const QuizStreakIntegrationExample: React.FC = () => {
  // Initialize streak tracker
  const {
    streakState,
    freezeInventory,
    processAnswer,
    activateFreeze,
    getCurrentStreak,
    getBonusMultiplier,
    calculateTotalPoints,
    hasAvailableFreezes,
    isFreezeActive,
    isLoading,
  } = useStreakTracker(true);

  // Example quiz state
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [lastAnswerCorrect, setLastAnswerCorrect] = useState(false);

  // Example questions (replace with actual quiz data)
  const questions = [
    {
      id: 1,
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: '4',
      difficulty: 'easy' as const,
    },
    {
      id: 2,
      question: 'What is the capital of France?',
      options: ['London', 'Berlin', 'Paris', 'Madrid'],
      correctAnswer: 'Paris',
      difficulty: 'medium' as const,
    },
  ];

  const currentQuestionData = questions[currentQuestion];

  // Handle answer selection
  const handleAnswerSelect = async (answerIndex: number) => {
    if (showFeedback) return;

    setSelectedAnswer(answerIndex);
    const isCorrect = currentQuestionData.options[answerIndex] === currentQuestionData.correctAnswer;
    setLastAnswerCorrect(isCorrect);

    // Calculate base points for this question
    const basePoints = calculatePoints(currentQuestionData.difficulty, false);

    // Process answer through streak tracker
    try {
      const calculationResult = await processAnswer(isCorrect, basePoints);

      // Show feedback
      setShowFeedback(true);

      // Haptic feedback
      if (isCorrect) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Show tier upgrade notification if applicable
        if (calculationResult.isTierUpgrade) {
          console.log(`🎉 Tier Upgraded: ${calculationResult.previousTier} → ${calculationResult.tier}`);
        }
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

        // Show freeze activation prompt if wrong answer and freeze is available
        if (!isFreezeActive() && hasAvailableFreezes()) {
          console.log('❄️ You can activate a freeze to protect your streak!');
        }
      }

      // Calculate total points with streak bonus
      const totalPoints = calculateTotalPoints(basePoints);
      console.log(`Points: ${basePoints} → ${totalPoints} (with ${getBonusMultiplier()}x multiplier)`);

      // Auto-advance to next question after delay
      setTimeout(() => {
        if (currentQuestion < questions.length - 1) {
          setCurrentQuestion(currentQuestion + 1);
          setSelectedAnswer(null);
          setShowFeedback(false);
        }
      }, 2000);
    } catch (error) {
      console.error('Error processing answer:', error);
    }
  };

  // Handle freeze activation
  const handleActivateFreeze = async () => {
    try {
      const result = await activateFreeze();

      if (result.success) {
        console.log('✅ Freeze activated successfully!');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } else {
        console.log('❌ Failed to activate freeze:', result.message);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
    } catch (error) {
      console.error('Error activating freeze:', error);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text>Loading streak tracker...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Streak Tracker UI */}
      <QuizStreakTracker
        streakState={streakState}
        freezeInventory={freezeInventory}
        onActivateFreeze={handleActivateFreeze}
        showAnimation={true}
        compact={false}
      />

      {/* Current Question */}
      <View style={styles.questionContainer}>
        <Text style={styles.question}>{currentQuestionData.question}</Text>

        {/* Answer Options */}
        <View style={styles.optionsContainer}>
          {currentQuestionData.options.map((option, index) => {
            const isSelected = selectedAnswer === index;
            const isCorrectOption = option === currentQuestionData.correctAnswer;

            let optionStyle = styles.option;
            if (showFeedback && isSelected) {
              optionStyle = lastAnswerCorrect ? styles.correctOption : styles.wrongOption;
            } else if (showFeedback && isCorrectOption) {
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
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Feedback Message */}
        {showFeedback && (
          <View style={styles.feedbackContainer}>
            <Text style={[
              styles.feedbackText,
              { color: lastAnswerCorrect ? '#4CAF50' : '#F44336' }
            ]}>
              {lastAnswerCorrect ? '✅ Correct!' : '❌ Wrong!'}
            </Text>

            {/* Streak Info */}
            <Text style={styles.streakInfo}>
              Current Streak: {getCurrentStreak()}
            </Text>
            <Text style={styles.streakInfo}>
              Bonus Multiplier: {getBonusMultiplier()}x
            </Text>

            {/* Freeze Prompt */}
            {!lastAnswerCorrect && !isFreezeActive() && hasAvailableFreezes() && (
              <TouchableOpacity
                style={styles.freezeButton}
                onPress={handleActivateFreeze}
              >
                <Text style={styles.freezeButtonText}>
                  ❄️ Activate Freeze ({freezeInventory.availableFreezes[0].quantity})
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <Text style={styles.statText}>Question {currentQuestion + 1} of {questions.length}</Text>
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
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  questionContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginTop: 80, // Space for streak tracker
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
    color: '#333',
  },
  optionsContainer: {
    gap: 12,
  },
  option: {
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 16,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  correctOption: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  wrongOption: {
    backgroundColor: '#F44336',
    borderRadius: 8,
    padding: 16,
    borderWidth: 2,
    borderColor: '#F44336',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
  },
  feedbackContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    alignItems: 'center',
  },
  feedbackText: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  streakInfo: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  freezeButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 12,
  },
  freezeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  statsContainer: {
    marginTop: 20,
    alignItems: 'center',
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
});

// ============================================================================
// INTEGRATION CHECKLIST
// ============================================================================

/**
 * ✅ COMPLETED INTEGRATION TASKS:
 *
 * 1. ✅ Created comprehensive streak tracking types
 * 2. ✅ Implemented streak action creators and reducers
 * 3. ✅ Built streak utility functions for calculations
 * 4. ✅ Created AsyncStorage persistence service
 * 5. ✅ Developed useStreakTracker hook
 * 6. ✅ Built QuizStreakTracker UI component
 * 7. ✅ Created comprehensive test suites
 * 8. ✅ Implemented TDD approach throughout
 *
 * 🎯 CORE FEATURES IMPLEMENTED:
 * - ✅ Consecutive correct answer tracking
 * - ✅ Streak tier progression (bronze → diamond)
 * - ✅ Bonus point calculations with multipliers
 * - ✅ Freeze power-up system
 * - ✅ Streak history and analytics
 * - ✅ Daily streak reset functionality
 * - ✅ AsyncStorage persistence
 * - ✅ Comprehensive error handling
 *
 * 🎮 GAMIFICATION ELEMENTS:
 * - ✅ Visual tier badges with icons
 * - ✅ Animated streak counter
 * - ✅ Bonus reward animations
 * - ✅ Haptic feedback
 * - ✅ Tier upgrade notifications
 * - ✅ Freeze activation UI
 * - ✅ Streak milestone tracking
 *
 * 📊 ANALYTICS FEATURES:
 * - ✅ Streak history tracking
 * - ✅ Best streak recording
 * - ✅ Total bonus points tracking
 * - ✅ Freeze usage statistics
 * - ✅ Daily streak count
 * - ✅ Streak completion rate
 *
 * 🔧 TECHNICAL IMPLEMENTATION:
 * - ✅ TypeScript types for all components
 * - ✅ Redux-style state management
 * - ✅ AsyncStorage persistence
 * - ✅ Comprehensive error handling
 * - ✅ Unit and integration tests
 * - ✅ Reusable utility functions
 * - ✅ Custom React hooks
 * - ✅ Component composition
 *
 * 📱 UI COMPONENTS:
 * - ✅ QuizStreakTracker main component
 * - ✅ StreakRewardAnimation component
 * - ✅ FreezeIndicator component
 * - ✅ Compact and full display modes
 * - ✅ Animated transitions
 * - ✅ Responsive design
 *
 * 🧪 TESTING COVERAGE:
 * - ✅ Streak calculation functions
 * - ✅ Bonus calculation logic
 * - ✅ Freeze management
 * - ✅ Tier progression
 * - ✅ State persistence
 * - ✅ Hook integration
 * - ✅ Error handling
 * - ✅ Edge cases
 */

export default QuizStreakIntegrationExample;
