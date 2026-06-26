/**
 * Quiz Analytics Demo Component
 *
 * This demonstrates how to use the Quiz Analytics component
 * with sample data for testing and development purposes.
 */

import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { QuizAnalytics } from '@/components/QuizAnalytics';
import { QuizResult } from '@/constants/quizData';
import { QuizAnalyticsButton } from '@/components/QuizAnalyticsIntegration';

/**
 * Sample quiz results data for demonstration
 */
const sampleQuizResults: QuizResult[] = [
  {
    quizId: 'math-quiz-1',
    score: 8,
    percentage: 80,
    correctAnswers: 8,
    incorrectAnswers: 2,
    skippedAnswers: 0,
    timeTaken: 300,
    maxStreak: 5,
    totalPoints: 80,
    completedAt: '2026-06-20T10:00:00Z',
    answers: [
      {
        questionId: 'q1',
        question: 'What is 2+2?',
        selectedAnswer: '4',
        correctAnswer: '4',
        isCorrect: true,
        options: ['3', '4', '5', '6'],
        explanation: '2+2=4',
        timeTaken: 10,
      },
      {
        questionId: 'q2',
        question: 'What is 5*3?',
        selectedAnswer: '15',
        correctAnswer: '15',
        isCorrect: true,
        options: ['10', '15', '20', '25'],
        explanation: '5*3=15',
        timeTaken: 15,
      },
      {
        questionId: 'q3',
        question: 'Solve x+2=5',
        selectedAnswer: '3',
        correctAnswer: '3',
        isCorrect: true,
        options: ['2', '3', '4', '5'],
        explanation: 'Subtract 2 from both sides: x=3',
        timeTaken: 20,
      },
      {
        questionId: 'q4',
        question: 'What is 10/2?',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['4', '5', '6', '8'],
        explanation: '10 divided by 2 equals 5',
        timeTaken: 12,
      },
      {
        questionId: 'q5',
        question: 'Solve 2x=10',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['3', '4', '5', '6'],
        explanation: 'Divide both sides by 2: x=5',
        timeTaken: 25,
      },
      {
        questionId: 'q6',
        question: 'What is 3+4?',
        selectedAnswer: '7',
        correctAnswer: '7',
        isCorrect: true,
        options: ['6', '7', '8', '9'],
        explanation: '3+4=7',
        timeTaken: 8,
      },
      {
        questionId: 'q7',
        question: 'Solve x-3=7',
        selectedAnswer: '10',
        correctAnswer: '10',
        isCorrect: true,
        options: ['9', '10', '11', '12'],
        explanation: 'Add 3 to both sides: x=10',
        timeTaken: 22,
      },
      {
        questionId: 'q8',
        question: 'What is 6*2?',
        selectedAnswer: '12',
        correctAnswer: '12',
        isCorrect: true,
        options: ['10', '12', '14', '16'],
        explanation: '6*2=12',
        timeTaken: 14,
      },
      {
        questionId: 'q9',
        question: 'Solve 3x=9',
        selectedAnswer: '2',
        correctAnswer: '3',
        isCorrect: false,
        options: ['2', '3', '4', '5'],
        explanation: 'Divide both sides by 3: x=3',
        timeTaken: 28,
      },
      {
        questionId: 'q10',
        question: 'What is 8+4?',
        selectedAnswer: '11',
        correctAnswer: '12',
        isCorrect: false,
        options: ['10', '11', '12', '13'],
        explanation: '8+4=12',
        timeTaken: 16,
      },
    ],
  },
  {
    quizId: 'math-quiz-2',
    score: 9,
    percentage: 90,
    correctAnswers: 9,
    incorrectAnswers: 1,
    skippedAnswers: 0,
    timeTaken: 250,
    maxStreak: 7,
    totalPoints: 90,
    completedAt: '2026-06-22T14:00:00Z',
    answers: [
      {
        questionId: 'q1',
        question: 'What is 7+5?',
        selectedAnswer: '12',
        correctAnswer: '12',
        isCorrect: true,
        options: ['10', '12', '14', '16'],
        explanation: '7+5=12',
        timeTaken: 9,
      },
      {
        questionId: 'q2',
        question: 'What is 4*4?',
        selectedAnswer: '16',
        correctAnswer: '16',
        isCorrect: true,
        options: ['12', '16', '20', '24'],
        explanation: '4*4=16',
        timeTaken: 11,
      },
      {
        questionId: 'q3',
        question: 'Solve x+5=12',
        selectedAnswer: '7',
        correctAnswer: '7',
        isCorrect: true,
        options: ['5', '6', '7', '8'],
        explanation: 'Subtract 5 from both sides: x=7',
        timeTaken: 18,
      },
      {
        questionId: 'q4',
        question: 'What is 15/3?',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['3', '5', '7', '9'],
        explanation: '15 divided by 3 equals 5',
        timeTaken: 13,
      },
      {
        questionId: 'q5',
        question: 'Solve 4x=20',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['4', '5', '6', '7'],
        explanation: 'Divide both sides by 4: x=5',
        timeTaken: 24,
      },
      {
        questionId: 'q6',
        question: 'What is 9+6?',
        selectedAnswer: '15',
        correctAnswer: '15',
        isCorrect: true,
        options: ['13', '15', '17', '19'],
        explanation: '9+6=15',
        timeTaken: 10,
      },
      {
        questionId: 'q7',
        question: 'Solve 2x+3=11',
        selectedAnswer: '4',
        correctAnswer: '4',
        isCorrect: true,
        options: ['3', '4', '5', '6'],
        explanation: 'Subtract 3 then divide by 2: x=4',
        timeTaken: 30,
      },
      {
        questionId: 'q8',
        question: 'What is 7*3?',
        selectedAnswer: '21',
        correctAnswer: '21',
        isCorrect: true,
        options: ['18', '21', '24', '27'],
        explanation: '7*3=21',
        timeTaken: 16,
      },
      {
        questionId: 'q9',
        question: 'Solve x/2=8',
        selectedAnswer: '16',
        correctAnswer: '16',
        isCorrect: true,
        options: ['12', '16', '20', '24'],
        explanation: 'Multiply both sides by 2: x=16',
        timeTaken: 28,
      },
      {
        questionId: 'q10',
        question: 'What is 11+3?',
        selectedAnswer: '13',
        correctAnswer: '14',
        isCorrect: false,
        options: ['12', '13', '14', '15'],
        explanation: '11+3=14',
        timeTaken: 14,
      },
    ],
  },
  {
    quizId: 'math-quiz-3',
    score: 7,
    percentage: 70,
    correctAnswers: 7,
    incorrectAnswers: 3,
    skippedAnswers: 0,
    timeTaken: 350,
    maxStreak: 4,
    totalPoints: 70,
    completedAt: '2026-06-24T16:00:00Z',
    answers: [
      {
        questionId: 'q1',
        question: 'What is 12+8?',
        selectedAnswer: '20',
        correctAnswer: '20',
        isCorrect: true,
        options: ['18', '20', '22', '24'],
        explanation: '12+8=20',
        timeTaken: 11,
      },
      {
        questionId: 'q2',
        question: 'What is 9*2?',
        selectedAnswer: '18',
        correctAnswer: '18',
        isCorrect: true,
        options: ['16', '18', '20', '22'],
        explanation: '9*2=18',
        timeTaken: 14,
      },
      {
        questionId: 'q3',
        question: 'Solve 3x+4=13',
        selectedAnswer: '3',
        correctAnswer: '3',
        isCorrect: true,
        options: ['2', '3', '4', '5'],
        explanation: 'Subtract 4 then divide by 3: x=3',
        timeTaken: 26,
      },
      {
        questionId: 'q4',
        question: 'What is 20/4?',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['4', '5', '6', '7'],
        explanation: '20 divided by 4 equals 5',
        timeTaken: 15,
      },
      {
        questionId: 'q5',
        question: 'Solve 5x=25',
        selectedAnswer: '5',
        correctAnswer: '5',
        isCorrect: true,
        options: ['4', '5', '6', '7'],
        explanation: 'Divide both sides by 5: x=5',
        timeTaken: 22,
      },
      {
        questionId: 'q6',
        question: 'What is 14+6?',
        selectedAnswer: '19',
        correctAnswer: '20',
        isCorrect: false,
        options: ['18', '19', '20', '21'],
        explanation: '14+6=20',
        timeTaken: 17,
      },
      {
        questionId: 'q7',
        question: 'Solve 2x-5=9',
        selectedAnswer: '6',
        correctAnswer: '7',
        isCorrect: false,
        options: ['5', '6', '7', '8'],
        explanation: 'Add 5 then divide by 2: x=7',
        timeTaken: 32,
      },
      {
        questionId: 'q8',
        question: 'What is 8*4?',
        selectedAnswer: '32',
        correctAnswer: '32',
        isCorrect: true,
        options: ['28', '32', '36', '40'],
        explanation: '8*4=32',
        timeTaken: 18,
      },
      {
        questionId: 'q9',
        question: 'Solve x/3=12',
        selectedAnswer: '34',
        correctAnswer: '36',
        isCorrect: false,
        options: ['33', '34', '36', '38'],
        explanation: 'Multiply both sides by 3: x=36',
        timeTaken: 35,
      },
      {
        questionId: 'q10',
        question: 'What is 17+3?',
        selectedAnswer: '20',
        correctAnswer: '20',
        isCorrect: true,
        options: ['18', '20', '22', '24'],
        explanation: '17+3=20',
        timeTaken: 19,
      },
    ],
  },
];

/**
 * Quiz Analytics Demo Component
 *
 * This component demonstrates different ways to integrate
 * the Quiz Analytics feature into your application.
 */
export const QuizAnalyticsDemo: React.FC = () => {
  const [demoType, setDemoType] = useState<'full' | 'modal' | 'widget' | 'tabs'>('full');

  return (
    <View style={styles.container}>
      {/* Demo Selector */}
      <View style={styles.selectorContainer}>
        <Text style={styles.selectorTitle}>Select Demo Type:</Text>
        <View style={styles.selectorButtons}>
          <TouchableOpacity
            style={[styles.selectorButton, demoType === 'full' && styles.selectorButtonActive]}
            onPress={() => setDemoType('full')}
          >
            <Text style={styles.selectorButtonText}>Full Analytics</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectorButton, demoType === 'modal' && styles.selectorButtonActive]}
            onPress={() => setDemoType('modal')}
          >
            <Text style={styles.selectorButtonText}>Modal Button</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectorButton, demoType === 'widget' && styles.selectorButtonActive]}
            onPress={() => setDemoType('widget')}
          >
            <Text style={styles.selectorButtonText}>Dashboard Widget</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectorButton, demoType === 'tabs' && styles.selectorButtonActive]}
            onPress={() => setDemoType('tabs')}
          >
            <Text style={styles.selectorButtonText}>Profile Tab</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Demo Content */}
      <ScrollView style={styles.content}>
        {demoType === 'full' && (
          <View>
            <Text style={styles.sectionTitle}>Full Analytics Component</Text>
            <QuizAnalytics
              quizResults={sampleQuizResults}
              userId="demo-user"
              timeRange={{
                start: '2026-06-01T00:00:00Z',
                end: '2026-06-30T23:59:59Z',
                type: 'month',
              }}
            />
          </View>
        )}

        {demoType === 'modal' && (
          <View style={styles.modalDemo}>
            <Text style={styles.sectionTitle}>Modal Integration Demo</Text>
            <Text style={styles.description}>
              Click the button below to view analytics in a modal:
            </Text>
            <QuizAnalyticsButton quizResults={sampleQuizResults} userId="demo-user" />
          </View>
        )}

        {demoType === 'widget' && (
          <View>
            <Text style={styles.sectionTitle}>Dashboard Widget Demo</Text>
            <Text style={styles.description}>
              A compact widget showing performance summary with expand option:
            </Text>
            {/* Import DashboardAnalyticsWidget from QuizAnalyticsIntegration */}
            <Text style={styles.infoText}>
              (Use DashboardAnalyticsWidget from QuizAnalyticsIntegration)
            </Text>
          </View>
        )}

        {demoType === 'tabs' && (
          <View>
            <Text style={styles.sectionTitle}>Profile Tab Integration</Text>
            <Text style={styles.description}>
              Analytics integrated as a tab in profile screen:
            </Text>
            <Text style={styles.infoText}>
              (Use ProfileAnalyticsTab from QuizAnalyticsIntegration)
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  selectorContainer: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  selectorTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#1A1A1A',
  },
  selectorButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectorButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectorButtonActive: {
    backgroundColor: '#1A5FBA',
    borderColor: '#1A5FBA',
  },
  selectorButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  content: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    color: '#1A1A1A',
  },
  description: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 16,
  },
  infoText: {
    fontSize: 12,
    color: '#999999',
    fontStyle: 'italic',
  },
  modalDemo: {
    padding: 16,
  },
});
