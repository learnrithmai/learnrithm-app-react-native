/**
 * Quiz Shuffle Integration Component
 *
 * Simplified integration component for quiz shuffle functionality
 * that can be easily added to any quiz screen.
 */

import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { QuizQuestion } from '@/constants/quizData';
import { QuizShuffleControls } from './QuizShuffleControls';
import {
  getQuizShufflePreference,
  saveQuizShufflePreference,
  type QuizShuffleSettings,
} from '@/utils/quizSettingsStorage';
import {
  advancedShuffleQuizQuestions,
  type AdvancedShuffleConfig,
  type ShuffleResult,
} from '@/utils/quizShuffle';

interface QuizShuffleIntegrationProps {
  questions: QuizQuestion[];
  onShuffleApplied: (shuffledQuestions: QuizQuestion[], shuffleResult: ShuffleResult) => void;
}

export const QuizShuffleIntegration: React.FC<QuizShuffleIntegrationProps> = ({
  questions,
  onShuffleApplied,
}) => {
  const [shuffleSettings, setShuffleSettings] = useState<QuizShuffleSettings>({
    shuffleQuestions: true,
    shuffleOptions: true,
  });
  const [showShuffleControls, setShowShuffleControls] = useState(false);

  // Load saved settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const saved = await getQuizShufflePreference();
        setShuffleSettings(saved);
      } catch (error) {
        console.error('Failed to load shuffle settings:', error);
      }
    };
    loadSettings();
  }, []);

  const handleApplyShuffle = async (config: AdvancedShuffleConfig) => {
    try {
      // Save settings
      const newSettings: QuizShuffleSettings = {
        shuffleQuestions: config.shuffleQuestions || false,
        shuffleOptions: config.shuffleOptions || false,
        shuffleMode: 'advanced',
        groupByDifficulty: config.groupByDifficulty,
        groupByTopic: config.groupByTopic,
        maintainSpread: config.maintainSpread,
        ensureDistribution: config.ensureDistribution,
      };

      await saveQuizShufflePreference(newSettings);
      setShuffleSettings(newSettings);

      // Apply shuffle
      const shuffleResult = advancedShuffleQuizQuestions(questions, config);

      // Convert back to QuizQuestion format
      const shuffledQuestions = shuffleResult.questions.map(q => ({
        id: q.id,
        quizId: q.quizId,
        type: q.type,
        question: q.question,
        options: q.options,
        correctAnswer: q.shuffledCorrectAnswer,
        explanation: q.explanation,
        explanationVideo: q.explanationVideo,
        difficulty: q.difficulty,
        topic: q.topic,
        points: q.points,
      }));

      onShuffleApplied(shuffledQuestions, shuffleResult);
      setShowShuffleControls(false);
    } catch (error) {
      console.error('Failed to apply shuffle:', error);
    }
  };

  const isShuffleActive = shuffleSettings.shuffleQuestions || shuffleSettings.shuffleOptions;

  return (
    <>
      <TouchableOpacity
        style={[
          styles.shuffleButton,
          isShuffleActive && styles.shuffleButtonActive,
        ]}
        onPress={() => setShowShuffleControls(true)}
      >
        <Ionicons
          name="shuffle"
          size={20}
          color={isShuffleActive ? '#FFFFFF' : '#666666'}
        />
      </TouchableOpacity>

      <QuizShuffleControls
        visible={showShuffleControls}
        onClose={() => setShowShuffleControls(false)}
        questions={questions}
        currentSettings={shuffleSettings}
        onSettingsChange={setShuffleSettings}
        onApplyShuffle={handleApplyShuffle}
      />
    </>
  );
};

const styles = StyleSheet.create({
  shuffleButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  shuffleButtonActive: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
});

export default QuizShuffleIntegration;