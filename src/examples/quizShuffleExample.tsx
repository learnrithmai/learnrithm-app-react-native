/**
 * Quiz Shuffle Usage Example
 *
 * This example demonstrates how to use the enhanced quiz shuffle functionality
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { QuizQuestion } from '@/constants/quizData';
import {
  enhancedFisherYatesShuffle,
  validateShuffleQuality,
  trackOriginalOrder,
  advancedShuffleQuizQuestions,
  type AdvancedShuffleConfig,
} from '@/utils/quizShuffle';
import { QuizShuffleIntegration } from '@/components/quiz/QuizShuffleIntegration';

// Sample quiz questions
const sampleQuestions: QuizQuestion[] = [
  {
    id: 'q1',
    quizId: 'example-quiz',
    type: 'multiple-choice',
    question: 'What is 2 + 2?',
    options: ['3', '4', '5', '6'],
    correctAnswer: 1,
    explanation: '2 + 2 = 4',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q2',
    quizId: 'example-quiz',
    type: 'multiple-choice',
    question: 'What is the capital of France?',
    options: ['London', 'Berlin', 'Paris', 'Madrid'],
    correctAnswer: 2,
    explanation: 'Paris is the capital of France',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q3',
    quizId: 'example-quiz',
    type: 'multiple-choice',
    question: 'Solve: 3x + 5 = 20',
    options: ['x = 3', 'x = 4', 'x = 5', 'x = 6'],
    correctAnswer: 2,
    explanation: '3x + 5 = 20, so 3x = 15, x = 5',
    difficulty: 'medium',
    points: 15,
  },
  {
    id: 'q4',
    quizId: 'example-quiz',
    type: 'true-false',
    question: 'The Earth is flat',
    options: ['True', 'False'],
    correctAnswer: 1,
    explanation: 'The Earth is spherical, not flat',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q5',
    quizId: 'example-quiz',
    type: 'multiple-choice',
    question: 'What is the derivative of x²?',
    options: ['x', '2x', 'x²', '2'],
    correctAnswer: 1,
    explanation: 'The derivative of x² is 2x',
    difficulty: 'hard',
    points: 20,
  },
];

export const QuizShuffleExample: React.FC = () => {
  const [questions, setQuestions] = useState<QuizQuestion[]>(sampleQuestions);
  const [shuffleInfo, setShuffleInfo] = useState<string>('');

  // Example 1: Basic enhanced shuffle
  const exampleBasicShuffle = () => {
    const seed = Date.now();
    const shuffled = enhancedFisherYatesShuffle(questions, seed);

    Alert.alert(
      'Basic Shuffle Complete',
      `Original order: ${questions.map(q => q.id).join(', ')}\n` +
      `Shuffled order: ${shuffled.map(q => q.id).join(', ')}`
    );
  };

  // Example 2: Quality validation
  const exampleQualityValidation = () => {
    const shuffleFn = (arr: QuizQuestion[]) =>
      enhancedFisherYatesShuffle(arr, 12345);

    const metrics = validateShuffleQuality(
      shuffleFn,
      questions,
      100 // Test iterations
    );

    Alert.alert(
      'Shuffle Quality Metrics',
      `Quality: ${metrics.quality.toUpperCase()}\n` +
      `Uniform: ${metrics.isUniform ? 'Yes' : 'No'}\n` +
      `Entropy: ${(metrics.entropy * 100).toFixed(1)}%\n` +
      `Items: ${Object.keys(metrics.distribution).length}`
    );
  };

  // Example 3: Order tracking
  const exampleOrderTracking = () => {
    const shuffled = enhancedFisherYatesShuffle(questions, 54321);
    const orderMapping = trackOriginalOrder(questions, shuffled);

    const trackingInfo = shuffled.map((q, i) =>
      `Position ${i}: ${q.id} (originally at ${orderMapping[i]})`
    ).join('\n');

    Alert.alert('Order Tracking', trackingInfo);
  };

  // Example 4: Advanced shuffle
  const exampleAdvancedShuffle = () => {
    const config: AdvancedShuffleConfig = {
      shuffleQuestions: true,
      shuffleOptions: true,
      groupByDifficulty: true,
      maintainSpread: true,
    };

    const result = advancedShuffleQuizQuestions(questions, config);

    const infoText =
      `Seed: ${result.seed}\n` +
      `Quality: ${result.shuffleQuality.quality.toUpperCase()}\n` +
      `Entropy: ${(result.shuffleQuality.entropy * 100).toFixed(1)}%\n` +
      `Groups: ${Object.keys(result.groupingInfo?.difficultyGroups || {}).join(', ')}\n` +
      `Order Mapping: ${result.originalOrderMapping.join(' -> ')}`;

    setShuffleInfo(infoText);

    Alert.alert(
      'Advanced Shuffle Complete',
      'Questions shuffled with advanced grouping and quality validation'
    );
  };

  // Example 5: Using the integration component
  const exampleIntegration = () => {
    return (
      <QuizShuffleIntegration
        questions={questions}
        onShuffleApplied={(shuffledQuestions, shuffleResult) => {
          setQuestions(shuffledQuestions);
          Alert.alert(
            'Shuffle Applied',
            `Used advanced shuffle with ${shuffleResult.questions.length} questions`
          );
        }}
      />
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quiz Shuffle Examples</Text>

      {/* Display current questions */}
      <View style={styles.questionList}>
        <Text style={styles.sectionTitle}>Current Questions:</Text>
        {questions.map((q, index) => (
          <Text key={q.id} style={styles.questionText}>
            {index + 1}. {q.question} ({q.difficulty})
          </Text>
        ))}
      </View>

      {/* Example buttons */}
      <View style={styles.examples}>
        <TouchableOpacity
          style={styles.exampleButton}
          onPress={exampleBasicShuffle}
        >
          <Ionicons name="shuffle" size={20} color="#4CAF50" />
          <Text style={styles.buttonText}>Basic Shuffle</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exampleButton}
          onPress={exampleQualityValidation}
        >
          <Ionicons name="stats-chart" size={20} color="#2196F3" />
          <Text style={styles.buttonText}>Quality Test</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exampleButton}
          onPress={exampleOrderTracking}
        >
          <Ionicons name="list" size={20} color="#FF9800" />
          <Text style={styles.buttonText}>Order Tracking</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exampleButton}
          onPress={exampleAdvancedShuffle}
        >
          <Ionicons name="layers" size={20} color="#9C27B0" />
          <Text style={styles.buttonText}>Advanced Shuffle</Text>
        </TouchableOpacity>
      </View>

      {/* Shuffle integration */}
      <View style={styles.integration}>
        <Text style={styles.sectionTitle}>Quick Integration:</Text>
        <View style={styles.integrationContainer}>
          <QuizShuffleIntegration
            questions={sampleQuestions}
            onShuffleApplied={(shuffledQuestions, result) => {
              setQuestions(shuffledQuestions);
              setShuffleInfo(
                `Seed: ${result.seed}, Quality: ${result.shuffleQuality.quality}`
              );
            }}
          />
        </View>
      </View>

      {/* Shuffle info display */}
      {shuffleInfo ? (
        <View style={styles.infoDisplay}>
          <Text style={styles.infoTitle}>Last Shuffle Info:</Text>
          <Text style={styles.infoText}>{shuffleInfo}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  questionList: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  questionText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
  },
  examples: {
    gap: 10,
    marginBottom: 20,
  },
  exampleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 8,
    gap: 10,
  },
  buttonText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  integration: {
    marginBottom: 20,
  },
  integrationContainer: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  infoDisplay: {
    backgroundColor: '#E3F2FD',
    padding: 15,
    borderRadius: 8,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
    marginBottom: 5,
  },
  infoText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
});

export default QuizShuffleExample;