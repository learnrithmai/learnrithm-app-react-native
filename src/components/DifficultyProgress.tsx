/**
 * DifficultyProgress Component
 *
 * Displays user progress by difficulty level with:
 * - Progress bars for easy, medium, and hard levels
 * - Completion percentages
 * - Next difficulty milestone
 * - Difficulty-based achievements
 * - Interactive progress tracking
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// ============================================================================
// TYPES
// ============================================================================

interface DifficultyProgressProps {
  /**
   * Progress percentage for easy difficulty (0-100)
   */
  easyProgress: number;

  /**
   * Progress percentage for medium difficulty (0-100)
   */
  mediumProgress: number;

  /**
   * Progress percentage for hard difficulty (0-100)
   */
  hardProgress: number;

  /**
   * Total number of quizzes completed
   */
  totalQuizzes: number;

  /**
   * Number of easy quizzes completed
   */
  easyQuizzes: number;

  /**
   * Number of medium quizzes completed
   */
  mediumQuizzes: number;

  /**
   * Number of hard quizzes completed
   */
  hardQuizzes: number;

  /**
   * Achievement badges earned for difficulty milestones
   */
  achievements?: string[];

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

const DIFFICULTY_CONFIG = {
  easy: {
    label: 'Easy',
    color: '#4CAF50',
    icon: 'checkmark-circle',
    masteryThreshold: 20,
  },
  medium: {
    label: 'Medium',
    color: '#FF9800',
    icon: 'alert-circle',
    masteryThreshold: 15,
  },
  hard: {
    label: 'Hard',
    color: '#F44336',
    icon: 'warning',
    masteryThreshold: 10,
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getNextMilestone(
  easyProgress: number,
  mediumProgress: number,
  hardProgress: number
): string {
  if (easyProgress < 100) return 'Complete Easy quizzes to unlock Medium';
  if (mediumProgress < 100) return 'Master Medium to unlock Hard challenges';
  if (hardProgress < 100) return 'Become a Hard quiz master';
  return 'All difficulties mastered!';
}

// ============================================================================
// COMPONENT
// ============================================================================

export const DifficultyProgress: React.FC<DifficultyProgressProps> = ({
  easyProgress,
  mediumProgress,
  hardProgress,
  totalQuizzes,
  easyQuizzes,
  mediumQuizzes,
  hardQuizzes,
  achievements = [],
  style,
  testID = 'difficulty-progress-container',
}) => {
  const nextMilestone = getNextMilestone(
    easyProgress,
    mediumProgress,
    hardProgress
  );

  return (
    <View testID={testID} style={[styles.container, style]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Difficulty Progress</Text>
        <Text style={styles.subtitle}>
          {totalQuizzes > 0 ? `Total: ${totalQuizzes} quizzes` : 'Start your journey'}
        </Text>
      </View>

      {/* Progress Bars */}
      <View style={styles.progressSection}>
        {/* Easy Progress */}
        <View style={styles.difficultyRow}>
          <View style={styles.difficultyInfo}>
            <Ionicons
              name={DIFFICULTY_CONFIG.easy.icon as any}
              size={20}
              color={DIFFICULTY_CONFIG.easy.color}
            />
            <Text style={styles.difficultyLabel}>{DIFFICULTY_CONFIG.easy.label}</Text>
            <Text style={styles.difficultyCount}>
              {easyQuizzes} quizzes
            </Text>
          </View>
          <View style={styles.progressContainer}>
            <View
              testID="easy-progress-bar"
              style={[
                styles.progressBar,
                {
                  width: `${easyProgress}%`,
                  backgroundColor: DIFFICULTY_CONFIG.easy.color,
                },
              ]}
              accessibilityLabel={`Easy progress: ${easyProgress}%`}
              accessibilityRole="progressbar"
            />
          </View>
          <Text style={styles.progressText}>{easyProgress}%</Text>
        </View>

        {/* Medium Progress */}
        <View style={styles.difficultyRow}>
          <View style={styles.difficultyInfo}>
            <Ionicons
              name={DIFFICULTY_CONFIG.medium.icon as any}
              size={20}
              color={DIFFICULTY_CONFIG.medium.color}
            />
            <Text style={styles.difficultyLabel}>{DIFFICULTY_CONFIG.medium.label}</Text>
            <Text style={styles.difficultyCount}>
              {mediumQuizzes} quizzes
            </Text>
          </View>
          <View style={styles.progressContainer}>
            <View
              testID="medium-progress-bar"
              style={[
                styles.progressBar,
                {
                  width: `${mediumProgress}%`,
                  backgroundColor: DIFFICULTY_CONFIG.medium.color,
                },
              ]}
              accessibilityLabel={`Medium progress: ${mediumProgress}%`}
              accessibilityRole="progressbar"
            />
          </View>
          <Text style={styles.progressText}>{mediumProgress}%</Text>
        </View>

        {/* Hard Progress */}
        <View style={styles.difficultyRow}>
          <View style={styles.difficultyInfo}>
            <Ionicons
              name={DIFFICULTY_CONFIG.hard.icon as any}
              size={20}
              color={DIFFICULTY_CONFIG.hard.color}
            />
            <Text style={styles.difficultyLabel}>{DIFFICULTY_CONFIG.hard.label}</Text>
            <Text style={styles.difficultyCount}>
              {hardQuizzes} quizzes
            </Text>
          </View>
          <View style={styles.progressContainer}>
            <View
              testID="hard-progress-bar"
              style={[
                styles.progressBar,
                {
                  width: `${hardProgress}%`,
                  backgroundColor: DIFFICULTY_CONFIG.hard.color,
                },
              ]}
              accessibilityLabel={`Hard progress: ${hardProgress}%`}
              accessibilityRole="progressbar"
            />
          </View>
          <Text style={styles.progressText}>{hardProgress}%</Text>
        </View>
      </View>

      {/* Next Milestone */}
      <View style={styles.milestoneSection}>
        <Ionicons name="flag" size={18} color="#0E5F9F" />
        <Text style={styles.milestoneLabel}>Next milestone</Text>
        <Text style={styles.milestoneText}>{nextMilestone}</Text>
      </View>

      {/* Achievements */}
      {achievements.length > 0 && (
        <View style={styles.achievementsSection}>
          <Text style={styles.achievementsTitle}>Achievements</Text>
          <View style={styles.achievementsList}>
            {achievements.map((achievement, index) => (
              <View key={index} style={styles.achievementBadge}>
                <Ionicons name="trophy" size={16} color="#FFC107" />
                <Text style={styles.achievementText}>{achievement}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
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
    gap: 16,
  },
  header: {
    gap: 4,
  },
  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: '#1A1A1A',
  },
  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: '#6B7280',
  },
  progressSection: {
    gap: 12,
  },
  difficultyRow: {
    gap: 8,
  },
  difficultyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  difficultyLabel: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: '#1A1A1A',
    flex: 1,
  },
  difficultyCount: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: '#6B7280',
  },
  progressContainer: {
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
  },
  milestoneSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8F2FF',
    padding: 12,
    borderRadius: 8,
  },
  milestoneLabel: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 12,
    color: '#0E5F9F',
    flex: 1,
  },
  milestoneText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: '#0E5F9F',
    flex: 2,
  },
  achievementsSection: {
    gap: 8,
  },
  achievementsTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: '#1A1A1A',
  },
  achievementsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  achievementText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 11,
    color: '#92400E',
  },
});
