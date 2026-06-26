/**
 * Quiz Persistence Integration Example
 *
 * This file demonstrates how to use the enhanced quiz progress persistence hooks
 * together in a real application scenario.
 */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import {
  useEnhancedQuizProgressPersistence,
  ResumePromptContext,
} from './useEnhancedQuizProgressPersistence';
import { useQuizResumePrompts } from './useQuizResumePrompts';
import { usePredictiveQuizPersistence } from './usePredictiveQuizPersistence';

// ============================================================================
// EXAMPLE COMPONENT
// ============================================================================

export function QuizComponentExample({ quizId }: { quizId: string }) {
  // ============================================================================
  // HOOK SETUP
  // ============================================================================

  // Enhanced persistence hook
  const enhancedPersistence = useEnhancedQuizProgressPersistence(quizId, {
    autoSaveConfig: {
      baseInterval: 30000, // 30 seconds
      criticalActions: true,
      networkAware: true,
      batteryAware: true,
    },
    onProgressExpired: () => {
      Alert.alert('Progress Expired', 'Your quiz progress has expired. Please start over.');
    },
  });

  // Resume prompts hook
  const resumePrompts = useQuizResumePrompts(
    quizId,
    enhancedPersistence,
    {
      initialOptions: {
        showProgress: true,
        showTimeRemaining: true,
        showScore: true,
        showRecommendation: true,
        allowManualChoice: true,
        showExplanation: true,
      },
      initialStrategy: 'smart-recommendation',
      onPromptShown: (context) => {
        console.log('Resume prompt shown:', context);
      },
      onDecisionMade: (decision) => {
        console.log('User decision:', decision);
      },
    }
  );

  // Predictive persistence hook
  const predictivePersistence = usePredictiveQuizPersistence('user-123', {
    enablePrediction: true,
    learningRate: 0.1,
    maxPredictionHistory: 100,
    onPatternDetected: (pattern) => {
      console.log('User pattern detected:', pattern);
      // Optimize persistence strategy based on patterns
      enhancedPersistence.configureAutoSave({
        baseInterval: pattern.abandonmentRate > 50 ? 10000 : 30000,
      });
    },
    onAbandonmentPredicted: (probability) => {
      if (probability > 0.7) {
        Alert.alert(
          'Abandonment Risk',
          'You may not finish this quiz. Consider saving your progress.',
          [{ text: 'OK', onPress: () => enhancedPersistence.saveProgress(enhancedPersistence.quizState!) }]
        );
      }
    },
  });

  // ============================================================================
  // LOCAL STATE
  // ============================================================================

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);

  // ============================================================================
  // EFFECTS
  // ============================================================================

  // Handle loading state
  useEffect(() => {
    if (!enhancedPersistence.isLoading) {
      if (enhancedPersistence.hasSavedProgress && enhancedPersistence.resumeContext) {
        // Show resume prompt automatically
        resumePrompts.showPrompt();
      }
    }
  }, [enhancedPersistence.isLoading, enhancedPersistence.hasSavedProgress]);

  // Update local state when persistence state changes
  useEffect(() => {
    if (enhancedPersistence.quizState) {
      setCurrentQuestion(enhancedPersistence.quizState.currentQuestionIndex);
      setScore(enhancedPersistence.quizState.score);
    }
  }, [enhancedPersistence.quizState]);

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  const handleAnswerSelect = async (answerIndex: number, isCorrect: boolean) => {
    const points = isCorrect ? 100 : 0;

    // Update answer using enhanced persistence
    await enhancedPersistence.updateAnswer(currentQuestion, answerIndex, isCorrect, points);

    // Move to next question
    if (currentQuestion < 9) { // Assuming 10 questions
      await enhancedPersistence.navigateToQuestion(currentQuestion + 1);
    } else {
      // Complete quiz
      await enhancedPersistence.completeQuiz(score + points, 10);
    }
  };

  const handleResumeDecision = async (decision: 'resume' | 'restart' | 'discard') => {
    await resumePrompts.makeDecision(decision);

    if (decision === 'resume') {
      // Resume from saved state
      if (enhancedPersistence.quizState) {
        setCurrentQuestion(enhancedPersistence.quizState.currentQuestionIndex);
        setScore(enhancedPersistence.quizState.score);
      }
    } else if (decision === 'restart') {
      // Reset quiz
      setCurrentQuestion(0);
      setScore(0);
    } else {
      // Discard - navigate away
      console.log('Discarding quiz progress');
    }
  };

  const handleSkipQuestion = async () => {
    await enhancedPersistence.skipQuestion(currentQuestion);
    setCurrentQuestion(currentQuestion + 1);
  };

  const handleResetQuiz = async () => {
    Alert.alert(
      'Reset Quiz',
      'Are you sure you want to reset the quiz? All progress will be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await enhancedPersistence.resetQuiz();
            setCurrentQuestion(0);
            setScore(0);
          },
        },
      ]
    );
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  if (enhancedPersistence.isLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading quiz progress...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Progress Information */}
      <View style={styles.progressInfo}>
        <Text style={styles.progressText}>
          Question: {currentQuestion + 1}/10
        </Text>
        <Text style={styles.progressText}>
          Score: {score}
        </Text>
        {enhancedPersistence.isAutoSaving && (
          <Text style={styles.autoSavingText}>Auto-saving...</Text>
        )}
      </View>

      {/* Resume Prompt */}
      {resumePrompts.shouldShowPrompt && resumePrompts.promptContext && (
        <View style={styles.resumePrompt}>
          <Text style={styles.promptTitle}>Resume Quiz?</Text>
          <Text style={styles.promptText}>
            {resumePrompts.getPromptText()}
          </Text>

          {/* Progress Details */}
          {resumePrompts.promptContext && (
            <View style={styles.promptDetails}>
              <Text>Progress: {resumePrompts.promptContext.completionPercentage}%</Text>
              <Text>Time: {Math.round(resumePrompts.promptContext.timeElapsed / 1000 / 60)} minutes</Text>
              {resumePrompts.promptContext.recommendedAction === 'resume' && (
                <Text style={styles.recommendation}>Recommended: Resume</Text>
              )}
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.promptButtons}>
            {resumePrompts.getPromptOptionsButtons().map((button, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.promptButton,
                  button.recommended && styles.recommendedButton,
                ]}
                onPress={() => handleResumeDecision(button.action as any)}
              >
                <Text style={styles.promptButtonText}>{button.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Quiz Content (simplified example) */}
      <View style={styles.quizContent}>
        <Text style={styles.questionText}>Question {currentQuestion + 1}</Text>
        <Text style={styles.questionSubtext}>Select your answer:</Text>

        {/* Answer Options */}
        {[0, 1, 2, 3].map((answerIndex) => (
          <TouchableOpacity
            key={answerIndex}
            style={styles.answerOption}
            onPress={() => handleAnswerSelect(answerIndex, answerIndex === 0)} // Assuming first answer is correct
          >
            <Text style={styles.answerText}>Option {answerIndex + 1}</Text>
          </TouchableOpacity>
        ))}

        {/* Skip Button */}
        <TouchableOpacity style={styles.skipButton} onPress={handleSkipQuestion}>
          <Text style={styles.skipButtonText}>Skip Question</Text>
        </TouchableOpacity>
      </View>

      {/* Debug/Controls */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={handleResetQuiz}>
          <Text style={styles.controlButtonText}>Reset Quiz</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => enhancedPersistence.optimizeStorage()}
        >
          <Text style={styles.controlButtonText}>Optimize Storage</Text>
        </TouchableOpacity>
      </View>

      {/* Predictive Information (Debug) */}
      {predictivePersistence.userPatterns && (
        <View style={styles.predictiveInfo}>
          <Text style={styles.predictiveTitle}>Predictive Insights:</Text>
          <Text>Completion Rate: {predictivePersistence.userPatterns.typicalCompletionRate}%</Text>
          <Text>Abandonment Rate: {predictivePersistence.userPatterns.abandonmentRate}%</Text>
          <Text>Return Probability: {(predictivePersistence.returnProbability * 100).toFixed(0)}%</Text>
          {predictivePersistence.predictedNextQuiz && (
            <Text>Predicted Next Quiz: {predictivePersistence.predictedNextQuiz}</Text>
          )}
        </View>
      )}
    </View>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 18,
    textAlign: 'center',
    marginTop: 50,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    padding: 10,
    backgroundColor: '#fff',
    borderRadius: 8,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
  },
  autoSavingText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  resumePrompt: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  promptTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  promptText: {
    fontSize: 16,
    marginBottom: 15,
  },
  promptDetails: {
    backgroundColor: '#f9f9f9',
    padding: 10,
    borderRadius: 8,
    marginBottom: 15,
  },
  recommendation: {
    color: '#4CAF50',
    fontWeight: '600',
    marginTop: 5,
  },
  promptButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  promptButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    backgroundColor: '#e0e0e0',
    alignItems: 'center',
  },
  recommendedButton: {
    backgroundColor: '#4CAF50',
  },
  promptButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  quizContent: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  questionText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  questionSubtext: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  answerOption: {
    padding: 15,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  answerText: {
    fontSize: 16,
  },
  skipButton: {
    marginTop: 10,
    padding: 12,
    backgroundColor: '#FF9800',
    borderRadius: 8,
    alignItems: 'center',
  },
  skipButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  controlButton: {
    flex: 1,
    padding: 12,
    backgroundColor: '#2196F3',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  controlButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  predictiveInfo: {
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
  },
  predictiveTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
});

export default QuizComponentExample;