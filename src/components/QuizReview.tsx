/**
 * QuizReview Component
 *
 * Comprehensive review component for displaying quiz results:
 * - All questions with correct/incorrect highlighting
 * - Explanations for each question
 * - Filter by correct/incorrect/skipped
 * - Learning insights and improvement tips
 * - Navigation and performance tracking
 */

import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Dimensions,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizAnswerResult } from '@/constants/quizData';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizReviewProps {
  visible: boolean;
  quizResults: QuizAnswerResult[];
  onClose: () => void;
  onQuestionPress?: (questionId: string, index: number) => void;
}

type FilterType = 'all' | 'correct' | 'incorrect' | 'skipped';

interface QuizReview extends QuizReviewProps {
  // Extended props for internal use
}

export function QuizReview({
  visible,
  quizResults,
  onClose,
  onQuestionPress,
}: QuizReviewProps) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<FilterType>('all');
  const [expandedExplanations, setExpandedExplanations] = useState<Set<string>>(new Set());
  const scrollViewRef = useRef<ScrollView>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Calculate stats
  const stats = useMemo(() => {
    const correct = quizResults.filter(r => r.isCorrect).length;
    const incorrect = quizResults.filter(r => !r.isCorrect && r.selectedAnswer !== undefined).length;
    const skipped = quizResults.filter(r => r.selectedAnswer === undefined).length;
    const totalTime = quizResults.reduce((sum, r) => sum + (r.timeTaken || 0), 0);
    const avgTime = quizResults.length > 0 ? Math.round(totalTime / quizResults.length) : 0;

    return { correct, incorrect, skipped, avgTime };
  }, [quizResults]);

  // Filter results based on selected filter
  const filteredResults = useMemo(() => {
    switch (filter) {
      case 'correct':
        return quizResults.filter(r => r.isCorrect);
      case 'incorrect':
        return quizResults.filter(r => !r.isCorrect && r.selectedAnswer !== undefined);
      case 'skipped':
        return quizResults.filter(r => r.selectedAnswer === undefined);
      default:
        return quizResults;
    }
  }, [quizResults, filter]);

  // Analyze weak topics
  const weakTopics = useMemo(() => {
    const incorrectByTopic = quizResults
      .filter(r => !r.isCorrect && (r as any).topic)
      .reduce((acc, r) => {
        const topic = (r as any).topic;
        acc[topic] = (acc[topic] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

    return Object.entries(incorrectByTopic)
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [quizResults]);

  // Animate modal visibility
  React.useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const handleFilterChange = (newFilter: FilterType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFilter(newFilter);
  };

  const toggleExplanation = (questionId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpandedExplanations(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  const handleQuestionPress = (questionId: string, index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onQuestionPress?.(questionId, index);
  };

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onClose();
  };

  const renderFilterButton = (filterType: FilterType, label: string, count: number) => {
    const isActive = filter === filterType;
    return (
      <TouchableOpacity
        testID={`filter-${filterType}`}
        style={[
          styles.filterButton,
          isActive && styles.filterButtonActive,
        ]}
        onPress={() => handleFilterChange(filterType)}
        accessibilityRole="button"
        accessibilityHint={`Show ${label} answers`}
        accessibilityState={{ selected: isActive }}
      >
        <Text style={[
          styles.filterButtonText,
          isActive && styles.filterButtonTextActive,
        ]}>
          {label} ({count})
        </Text>
      </TouchableOpacity>
    );
  };

  const renderQuestionCard = (result: QuizAnswerResult, index: number) => {
    const isExpanded = expandedExplanations.has(result.questionId);
    const showExplanation = result.explanation && isExpanded;
    const isLongExplanation = result.explanation && result.explanation.length > 150;

    return (
      <TouchableOpacity
        key={result.questionId}
        testID={`question-${result.questionId}`}
        style={styles.questionCard}
        onPress={() => handleQuestionPress(result.questionId, index)}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`Question ${index + 1}: ${result.question}`}
      >
        <View style={styles.questionHeader}>
          <View style={styles.questionNumberContainer}>
            <Text style={styles.questionNumber}>{index + 1}</Text>
          </View>

          <View style={styles.questionStatusContainer}>
            {result.isCorrect ? (
              <View style={styles.statusCorrect}>
                <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              </View>
            ) : result.selectedAnswer === undefined ? (
              <View style={styles.statusSkipped}>
                <Ionicons name="remove-circle" size={20} color={Colors.warning} />
              </View>
            ) : (
              <View style={styles.statusIncorrect}>
                <Ionicons name="close-circle" size={20} color={Colors.error} />
              </View>
            )}
          </View>

          {result.timeTaken !== undefined && (
            <Text style={styles.timeText}>{result.timeTaken}s</Text>
          )}
        </View>

        <Text style={styles.questionText}>{result.question}</Text>

        <View style={styles.answerContainer}>
          {!result.isCorrect && result.selectedAnswer !== undefined && (
            <View style={styles.incorrectAnswerContainer}>
              <Text style={styles.answerLabel}>Your Answer:</Text>
              <Text style={styles.incorrectAnswer}>{result.selectedAnswer}</Text>
            </View>
          )}

          <View style={styles.correctAnswerContainer}>
            <Text style={styles.answerLabel}>
              {result.isCorrect ? 'Correct Answer:' : 'Correct Answer:'}
            </Text>
            <Text style={styles.correctAnswer}>{result.correctAnswer}</Text>
          </View>
        </View>

        {result.explanation && (
          <View style={styles.explanationSection}>
            <TouchableOpacity
              testID={`toggle-explanation-${result.questionId}`}
              style={styles.explanationToggle}
              onPress={() => toggleExplanation(result.questionId)}
            >
              <Text style={styles.explanationToggleText}>
                {isExpanded ? 'Hide Explanation' : 'Show Explanation'}
              </Text>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={Colors.primary}
              />
            </TouchableOpacity>

            {showExplanation && (
              <View testID={`explanation-${result.questionId}`} style={styles.explanationContent}>
                <Text style={styles.explanationText}>
                  {isLongExplanation && !isExpanded
                    ? `${result.explanation.substring(0, 150)}...`
                    : result.explanation}
                </Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (quizResults.length === 0) {
    return (
      <Modal
        visible={visible}
        animationType="fade"
        transparent={true}
        testID="quiz-review-modal"
        accessibilityRole="modal"
      >
        <View style={[styles.modalOverlay, { paddingTop: insets.top }]}>
          <View style={styles.emptyStateContainer}>
            <Ionicons name="document-outline" size={64} color={Colors.textSecondary} />
            <Text style={styles.emptyStateText}>No quiz results available</Text>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  const isPerfectScore = stats.correct === quizResults.length;
  const allIncorrect = stats.correct === 0 && stats.skipped === 0;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      testID="quiz-review-modal"
      accessibilityRole="modal"
    >
      <Animated.View
        style={[
          styles.modalOverlay,
          { opacity: fadeAnim },
          { paddingTop: insets.top },
        ]}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Review Answers</Text>
            <TouchableOpacity
              testID="close-button"
              style={styles.closeIconButton}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Close review"
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Stats Section */}
          <View testID="stats-section" style={styles.statsSection}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.correct}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: Colors.error }]}>{stats.incorrect}</Text>
              <Text style={styles.statLabel}>Incorrect</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: Colors.warning }]}>{stats.skipped}</Text>
              <Text style={styles.statLabel}>Skipped</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.avgTime}s</Text>
              <Text style={styles.statLabel}>Avg Time</Text>
            </View>
          </View>

          {/* Message */}
          {isPerfectScore && (
            <View style={styles.messageContainer}>
              <Ionicons name="trophy" size={24} color={Colors.warning} />
              <Text style={styles.perfectScoreText}>Perfect Score!</Text>
            </View>
          )}
          {allIncorrect && (
            <View style={styles.messageContainer}>
              <Ionicons name="heart" size={24} color={Colors.error} />
              <Text style={styles.encouragementText}>Don't give up! Keep practicing.</Text>
            </View>
          )}

          {/* Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterContainer}
            contentContainerStyle={styles.filterContent}
          >
            {renderFilterButton('all', 'All', quizResults.length)}
            {renderFilterButton('correct', 'Correct Only', stats.correct)}
            {renderFilterButton('incorrect', 'Incorrect Only', stats.incorrect)}
            {renderFilterButton('skipped', 'Skipped Only', stats.skipped)}
          </ScrollView>

          {/* Learning Insights */}
          {weakTopics.length > 0 && (
            <View style={styles.insightsSection}>
              <Text style={styles.insightsTitle}>Learning Insights</Text>
              <Text style={styles.insightsSubtitle}>Focus on these topics:</Text>
              {weakTopics.map(({ topic, count }) => (
                <View key={topic} style={styles.topicItem}>
                  <Ionicons name="book-outline" size={16} color={Colors.textSecondary} />
                  <Text style={styles.topicText}>{topic}</Text>
                  <Text style={styles.topicCount}>({count} wrong)</Text>
                </View>
              ))}
            </View>
          )}

          {/* Questions List */}
          <ScrollView
            ref={scrollViewRef}
            testID="questions-list"
            style={styles.questionsContainer}
            nestedScrollEnabled
          >
            {filteredResults.length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>No questions match this filter</Text>
              </View>
            ) : (
              filteredResults.map((result, index) => renderQuestionCard(result, index))
            )}
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    ...Shadows.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  closeIconButton: {
    padding: Spacing.sm,
  },
  statsSection: {
    flexDirection: 'row',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  statValue: {
    ...Typography.h3,
    color: Colors.success,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  perfectScoreText: {
    ...Typography.body,
    color: Colors.warning,
    fontWeight: '600',
  },
  encouragementText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  filterContainer: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  filterContent: {
    gap: Spacing.sm,
  },
  filterButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterButtonText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  filterButtonTextActive: {
    color: Colors.background,
  },
  insightsSection: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surfaceSecondary,
    marginHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  insightsTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  insightsSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  topicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  topicText: {
    ...Typography.body,
    color: Colors.textPrimary,
  },
  topicCount: {
    ...Typography.caption,
    color: Colors.error,
  },
  questionsContainer: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  questionCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  questionNumberContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  questionNumber: {
    ...Typography.caption,
    color: Colors.background,
    fontWeight: '600',
  },
  questionStatusContainer: {
    flex: 1,
  },
  statusCorrect: {
    width: 24,
    height: 24,
  },
  statusIncorrect: {
    width: 24,
    height: 24,
  },
  statusSkipped: {
    width: 24,
    height: 24,
  },
  timeText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  questionText: {
    ...Typography.body,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  answerContainer: {
    gap: Spacing.xs,
  },
  incorrectAnswerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  answerLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  incorrectAnswer: {
    ...Typography.body,
    color: Colors.error,
    fontWeight: '600',
  },
  correctAnswerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  correctAnswer: {
    ...Typography.body,
    color: Colors.success,
    fontWeight: '600',
  },
  explanationSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  explanationToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  explanationToggleText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '500',
  },
  explanationContent: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.sm,
  },
  explanationText: {
    ...Typography.body,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyStateText: {
    ...Typography.h3,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  closeButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
  },
  closeButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  noResultsContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  noResultsText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
});
