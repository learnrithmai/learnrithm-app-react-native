/**
 * Quiz Multi-Language Integration Example
 * Demonstrates how to integrate multi-language support into quiz components
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  I18nManager,
} from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';

/**
 * Example Quiz Component with Multi-Language Support
 */
export const QuizMultiLanguageExample: React.FC = () => {
  const { t, currentLanguage, isRTL } = useLanguage();
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [totalQuestions] = useState(10);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const handleNext = () => {
    if (currentQuestion < totalQuestions) {
      setCurrentQuestion(prev => prev + 1);
      setSelectedAnswer(null);
    }
  };

  const handleAnswerSelect = (answer: string) => {
    setSelectedAnswer(answer);
  };

  return (
    <View style={styles.container}>
      {/* Header with Language Switcher */}
      <View style={[
        styles.header,
        isRTL() && styles.rtlHeader
      ]}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>
            {t('screenTitles.quizTaking')}
          </Text>
        </View>
        <LanguageSwitcher />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Question Number */}
        <View style={[
          styles.questionNumberContainer,
          isRTL() && styles.rtlContainer
        ]}>
          <Text style={styles.questionNumber}>
            {t('quizTaking.question', {
              current: currentQuestion,
              total: totalQuestions,
            })}
          </Text>
        </View>

        {/* Question */}
        <View style={[
          styles.questionContainer,
          isRTL() && styles.rtlContainer
        ]}>
          <Text style={[
            styles.questionText,
            isRTL() && styles.rtlText
          ]}>
            {t('quizCreation.welcome')}
          </Text>
        </View>

        {/* Answer Options */}
        <View style={styles.answersContainer}>
          {['Option A', 'Option B', 'Option C', 'Option D'].map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.answerOption,
                selectedAnswer === option && styles.selectedAnswer,
                isRTL() && styles.rtlOption,
              ]}
              onPress={() => handleAnswerSelect(option)}
              accessibilityLabel={`Answer option ${index + 1}: ${option}`}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedAnswer === option }}
            >
              <Text style={[
                styles.answerText,
                selectedAnswer === option && styles.selectedAnswerText,
                isRTL() && styles.rtlText
              ]}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Feedback Message */}
        {selectedAnswer && (
          <View style={[
            styles.feedbackContainer,
            isRTL() && styles.rtlContainer
          ]}>
            <Text style={[
              styles.feedbackText,
              isRTL() && styles.rtlText
            ]}>
              {t('feedback.correct')[0]}
            </Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={[
          styles.buttonsContainer,
          isRTL() && styles.rtlButtons
        ]}>
          <TouchableOpacity
            style={[
              styles.button,
              styles.skipButton,
              isRTL() && styles.rtlButton
            ]}
            onPress={() => setCurrentQuestion(prev => prev + 1)}
            accessibilityLabel={t('quizTaking.skipButton')}
          >
            <Text style={[
              styles.buttonText,
              isRTL() && styles.rtlText
            ]}>
              {t('quizTaking.skipButton')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              styles.nextButton,
              !selectedAnswer && styles.disabledButton,
              isRTL() && styles.rtlButton
            ]}
            onPress={handleNext}
            disabled={!selectedAnswer}
            accessibilityLabel={t('quizTaking.nextButton')}
          >
            <Text style={[
              styles.buttonText,
              isRTL() && styles.rtlText
            ]}>
              {currentQuestion === totalQuestions
                ? t('quizTaking.finishButton')
                : t('quizTaking.nextButton')
              }
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

/**
 * Quiz Results Component with Multi-Language Support
 */
export const QuizResultsMultiLanguageExample: React.FC = () => {
  const { t, isRTL } = useLanguage();
  const [score] = useState(85);
  const [correctAnswers] = useState(8);
  const [incorrectAnswers] = useState(2);
  const [skippedAnswers] = useState(0);

  return (
    <View style={styles.container}>
      <View style={[styles.header, isRTL() && styles.rtlHeader]}>
        <Text style={styles.headerTitle}>
          {t('screenTitles.quizResults')}
        </Text>
        <LanguageSwitcher />
      </View>

      <ScrollView style={styles.content}>
        {/* Results Title */}
        <View style={[
          styles.resultsTitleContainer,
          isRTL() && styles.rtlContainer
        ]}>
          <Text style={[
            styles.resultsTitle,
            isRTL() && styles.rtlText
          ]}>
            {t('results.title')}
          </Text>
        </View>

        {/* Score Display */}
        <View style={[
          styles.scoreContainer,
          isRTL() && styles.rtlContainer
        ]}>
          <Text style={[
            styles.scoreLabel,
            isRTL() && styles.rtlText
          ]}>
            {t('results.score')}
          </Text>
          <Text style={[
            styles.scoreValue,
            isRTL() && styles.rtlText
          ]}>
            {t('results.percentage', { percent: score })}
          </Text>
        </View>

        {/* Statistics */}
        <View style={[
          styles.statsContainer,
          isRTL() && styles.rtlContainer
        ]}>
          <View style={styles.statItem}>
            <Text style={[
              styles.statValue,
              isRTL() && styles.rtlText
            ]}>
              {t('results.correct', { count: correctAnswers })}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[
              styles.statValue,
              isRTL() && styles.rtlText
            ]}>
              {t('results.incorrect', { count: incorrectAnswers })}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[
              styles.statValue,
              isRTL() && styles.rtlText
            ]}>
              {t('results.skipped', { count: skippedAnswers })}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={[
          styles.resultsButtonsContainer,
          isRTL() && styles.rtlButtons
        ]}>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton, isRTL() && styles.rtlButton]}
            accessibilityLabel={t('buttons.tryAgain')}
          >
            <Text style={[styles.buttonText, isRTL() && styles.rtlText]}>
              {t('buttons.tryAgain')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton, isRTL() && styles.rtlButton]}
            accessibilityLabel={t('buttons.createNew')}
          >
            <Text style={[styles.buttonText, isRTL() && styles.rtlText]}>
              {t('buttons.createNew')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rtlHeader: {
    flexDirection: 'row-reverse',
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  content: {
    flex: 1,
    padding: Spacing.md,
  },
  questionNumberContainer: {
    marginBottom: Spacing.sm,
  },
  rtlContainer: {
    flexDirection: 'row-reverse',
  },
  questionNumber: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  questionContainer: {
    marginBottom: Spacing.lg,
  },
  questionText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    lineHeight: 28,
  },
  rtlText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  answersContainer: {
    marginBottom: Spacing.lg,
  },
  answerOption: {
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  selectedAnswer: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  rtlOption: {
    flexDirection: 'row-reverse',
  },
  answerText: {
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  selectedAnswerText: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  feedbackContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.successLight,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  feedbackText: {
    fontSize: Typography.sizes.md,
    color: Colors.success,
    fontWeight: Typography.weights.medium,
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  rtlButtons: {
    flexDirection: 'row-reverse',
  },
  button: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  rtlButton: {
    flexDirection: 'row-reverse',
  },
  skipButton: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  nextButton: {
    backgroundColor: Colors.primary,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  resultsTitleContainer: {
    marginBottom: Spacing.lg,
  },
  resultsTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    textAlign: 'center',
  },
  scoreContainer: {
    backgroundColor: Colors.card,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: Typography.sizes.md,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  scoreValue: {
    fontSize: Typography.sizes['3xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
  },
  resultsButtonsContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
  },
  secondaryButton: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});