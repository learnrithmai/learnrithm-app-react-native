/**
 * QuizCard Component
 *
 * Displays quiz information with difficulty indicators:
 * - Quiz title and type
 * - Difficulty badge with color coding
 * - Question count and time limit
 * - Progress indicator
 * - User interaction buttons
 * - Accessibility support
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Quiz } from '@/constants/quizData';
import { DifficultyBadge } from './DifficultyBadge';

// ============================================================================
// TYPES
// ============================================================================

interface QuizProgress {
  completed: number;
  total: number;
  percentage: number;
}

interface QuizCardProps {
  /**
   * Quiz data to display
   */
  quiz: Quiz;

  /**
   * Callback when card is pressed
   */
  onPress: (quizId: string) => void;

  /**
   * Quiz progress (optional)
   */
  progress?: QuizProgress;

  /**
   * Whether quiz is completed
   */
  isCompleted?: boolean;

  /**
   * Whether quiz is bookmarked
   */
  isBookmarked?: boolean;

  /**
   * Callback when bookmark button is pressed
   */
  onBookmark?: (quizId: string) => void;

  /**
   * Callback when share button is pressed
   */
  onShare?: (quiz: Quiz) => void;

  /**
   * Custom styles for the container
   */
  style?: ViewStyle;

  /**
   * Test ID for testing
   */
  testID?: string;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DIFFICULTY_COLORS = {
  easy: '#4CAF50',
  medium: '#FF9800',
  hard: '#F44336',
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatTimeLimit(seconds?: number): string {
  if (!seconds) return '';
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getQuizTypeLabel(quiz: Quiz): string {
  if (quiz.type === 'exam') {
    return quiz.subject ? `${quiz.subject} Quiz` : 'Exam Quiz';
  }
  if (quiz.type === 'pdf') return 'PDF Quiz';
  return 'Topic Quiz';
}

// ============================================================================
// COMPONENT
// ============================================================================

export const QuizCard: React.FC<QuizCardProps> = ({
  quiz,
  onPress,
  progress,
  isCompleted = false,
  isBookmarked = false,
  onBookmark,
  onShare,
  style,
  testID = 'quiz-card',
}) => {
  const difficultyColor = quiz.difficulty
    ? DIFFICULTY_COLORS[quiz.difficulty as keyof typeof DIFFICULTY_COLORS]
    : DIFFICULTY_COLORS.easy;

  const quizTypeLabel = getQuizTypeLabel(quiz);
  const timeLimitText = formatTimeLimit(quiz.timeLimit);
  const dateText = formatDate(quiz.createdAt);

  return (
    <TouchableOpacity
      testID={testID}
      style={[
        styles.container,
        isCompleted && styles.completedContainer,
        { borderLeftColor: difficultyColor },
        style,
      ]}
      onPress={() => onPress(quiz.id)}
      activeOpacity={0.7}
      accessibilityLabel={`${quiz.title}, ${quiz.difficulty || 'medium'} difficulty`}
      accessibilityRole="button"
      accessibilityHint={`Tap to start ${quizTypeLabel.toLowerCase()}`}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title} numberOfLines={2}>
            {quiz.title}
          </Text>
          <View style={styles.metadataRow}>
            <Text style={styles.quizType}>{quizTypeLabel}</Text>
            <Text style={styles.separator}>•</Text>
            <Text style={styles.date}>{dateText}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {onBookmark && (
            <TouchableOpacity
              testID="bookmark-button"
              style={styles.iconButton}
              onPress={(e) => {
                e.stopPropagation();
                onBookmark(quiz.id);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={isBookmarked ? '#FFC107' : '#6B7280'}
              />
            </TouchableOpacity>
          )}
          {onShare && (
            <TouchableOpacity
              testID="share-button"
              style={styles.iconButton}
              onPress={(e) => {
                e.stopPropagation();
                onShare(quiz);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="share-outline" size={20} color="#6B7280" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Difficulty Badge */}
      {quiz.difficulty && (
        <View style={styles.difficultyRow}>
          <DifficultyBadge
            difficulty={quiz.difficulty}
            size="small"
            showLabel={true}
            showIcon={true}
          />
          {isCompleted && (
            <View style={styles.completedBadge}>
              <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
              <Text style={styles.completedText}>Completed</Text>
            </View>
          )}
        </View>
      )}

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Ionicons name="help-circle-outline" size={16} color="#6B7280" />
          <Text style={styles.statText}>
            {quiz.questionCount} {quiz.questionCount === 1 ? 'question' : 'questions'}
          </Text>
        </View>

        {timeLimitText && (
          <View style={styles.stat}>
            <Ionicons name="time-outline" size={16} color="#6B7280" />
            <Text style={styles.statText}>{timeLimitText}</Text>
          </View>
        )}

        {progress && (
          <View style={styles.stat}>
            <Ionicons name="flag-outline" size={16} color="#6B7280" />
            <Text style={styles.statText}>
              {progress.completed}/{progress.total}
            </Text>
          </View>
        )}
      </View>

      {/* Progress Bar */}
      {progress && progress.percentage > 0 && (
        <View style={styles.progressContainer}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${progress.percentage}%`,
                backgroundColor: difficultyColor,
              },
            ]}
          />
          <Text style={styles.progressText}>{progress.percentage}%</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  completedContainer: {
    backgroundColor: '#F0FDF4',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: '#1A1A1A',
    marginBottom: 4,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quizType: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#6B7280',
  },
  separator: {
    color: '#D1D5DB',
    fontSize: 12,
  },
  date: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#9CA3AF',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  completedText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#166534',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#6B7280',
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8,
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    position: 'absolute',
    right: 0,
    top: -20,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 11,
    color: '#6B7280',
  },
});
