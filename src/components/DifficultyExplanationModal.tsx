/**
 * DifficultyExplanationModal Component
 *
 * Modal component that explains quiz difficulty levels with:
 * - Detailed difficulty descriptions
 * - Points multiplier information
 * - Skill level recommendations
 * - Progress requirements
 * - Visual difficulty indicators
 * - Accessibility support
 */

import React from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { DifficultyBadge, DifficultyLevel } from './DifficultyBadge';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface DifficultyExplanationModalProps {
  /**
   * Whether the modal is visible
   */
  visible: boolean;

  /**
   * Callback when modal is closed
   */
  onClose: () => void;

  /**
   * Pre-selected difficulty to highlight (optional)
   */
  selectedDifficulty?: DifficultyLevel;

  /**
   * Test ID for testing
   */
  testID?: string;
}

// ============================================================================
// DIFFICULTY CONFIGURATION
// ============================================================================

const DIFFICULTY_DETAILS = {
  easy: {
    label: 'Easy',
    color: '#4CAF50',
    icon: 'checkmark-circle',
    gradientColors: ['#4CAF50', '#66BB6A'] as const,
    description: 'Build confidence with fundamental concepts',
    requirements: ['Basic understanding of the topic', 'Simple problem-solving', 'Direct application of formulas'],
    pointsMultiplier: '1x',
    timeBonus: '0 seconds',
    recommendedFor: ['Beginners', 'Building foundational knowledge', 'Quick practice sessions'],
    skillLevel: 'Beginner',
    examples: ['Basic definitions', 'Simple calculations', 'Direct concept applications'],
  },
  medium: {
    label: 'Medium',
    color: '#FF9800',
    icon: 'alert-circle',
    gradientColors: ['#FF9800', '#FFA726'] as const,
    description: 'Challenge yourself with intermediate problems',
    requirements: ['Solid understanding of fundamentals', 'Multi-step problem solving', 'Concept integration'],
    pointsMultiplier: '1.5x',
    timeBonus: '+10 seconds',
    recommendedFor: ['Intermediate learners', 'Skill development', 'Exam preparation'],
    skillLevel: 'Intermediate',
    examples: ['Multi-step calculations', 'Concept combination', 'Applied problem-solving'],
  },
  hard: {
    label: 'Hard',
    color: '#F44336',
    icon: 'warning',
    gradientColors: ['#F44336', '#EF5350'] as const,
    description: 'Push your limits with advanced challenges',
    requirements: ['Deep conceptual understanding', 'Complex problem-solving', 'Creative thinking'],
    pointsMultiplier: '2x',
    timeBonus: '+20 seconds',
    recommendedFor: ['Advanced learners', 'Mastery demonstration', 'Competitive preparation'],
    skillLevel: 'Advanced',
    examples: ['Complex scenarios', 'Advanced concepts', 'Novel problem-solving'],
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export const DifficultyExplanationModal: React.FC<DifficultyExplanationModalProps> = ({
  visible,
  onClose,
  selectedDifficulty,
  testID = 'difficulty-explanation-modal',
}) => {
  return (
    <Modal
      testID={testID}
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      accessibilityViewIsModal={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Understanding Difficulty Levels</Text>
            <TouchableOpacity
              testID="close-button"
              style={styles.closeButton}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Close difficulty explanation"
              accessibilityRole="button"
              accessibilityHint="Closes the difficulty explanation modal"
            >
              <Ionicons name="close" size={24} color="#1A1A1A" />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.contentContainer}
          >
            {/* Introduction */}
            <View style={styles.introduction}>
              <Ionicons name="information-circle" size={24} color="#0E5F9F" />
              <View style={styles.introductionText}>
                <Text style={styles.introductionTitle}>About Difficulty Levels</Text>
                <Text style={styles.introductionDescription}>
                  Difficulty levels help you choose quizzes that match your skill level and learning goals.
                  Higher difficulties offer more points but require deeper understanding.
                </Text>
              </View>
            </View>

            {/* Difficulty Levels */}
            {(Object.keys(DIFFICULTY_DETAILS) as DifficultyLevel[]).map((difficulty) => {
              const details = DIFFICULTY_DETAILS[difficulty];
              const isSelected = selectedDifficulty === difficulty;

              return (
                <View
                  key={difficulty}
                  testID={`difficulty-${difficulty}`}
                  style={[
                    styles.difficultySection,
                    isSelected && styles.selectedDifficulty,
                  ]}
                  accessibilityLabel={`${details.label} difficulty details`}
                >
                  {/* Difficulty Header */}
                  <LinearGradient
                    colors={details.gradientColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.difficultyHeader}
                  >
                    <View style={styles.difficultyHeaderContent}>
                      <Ionicons
                        name={details.icon as any}
                        size={32}
                        color="#FFFFFF"
                      />
                      <View style={styles.difficultyTitleContainer}>
                        <Text style={styles.difficultyTitle}>{details.label}</Text>
                        <View style={styles.skillLevelBadge}>
                          <Text style={styles.skillLevelText}>{details.skillLevel}</Text>
                        </View>
                      </View>
                      <View style={styles.multiplierBadge}>
                        <Text style={styles.multiplierText}>{details.pointsMultiplier}</Text>
                      </View>
                    </View>
                  </LinearGradient>

                  {/* Description */}
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Description</Text>
                    <Text style={styles.description}>{details.description}</Text>
                  </View>

                  {/* Requirements */}
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>What You Need</Text>
                    {details.requirements.map((requirement, index) => (
                      <View key={index} style={styles.listItem}>
                        <Ionicons name="checkmark" size={16} color={details.color} />
                        <Text style={styles.listItemText}>{requirement}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Points & Time */}
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Rewards</Text>
                    <View style={styles.rewardsGrid}>
                      <View style={styles.rewardItem}>
                        <Ionicons name="trophy" size={20} color="#FFC107" />
                        <Text style={styles.rewardLabel}>Points Multiplier</Text>
                        <Text style={styles.rewardValue}>{details.pointsMultiplier}</Text>
                      </View>
                      <View style={styles.rewardItem}>
                        <Ionicons name="time" size={20} color="#0E5F9F" />
                        <Text style={styles.rewardLabel}>Time Bonus</Text>
                        <Text style={styles.rewardValue}>{details.timeBonus}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Recommended For */}
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Recommended For</Text>
                    {details.recommendedFor.map((recommendation, index) => (
                      <View key={index} style={styles.listItem}>
                        <Ionicons name="person" size={16} color="#6B7280" />
                        <Text style={styles.listItemText}>{recommendation}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Examples */}
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Example Questions</Text>
                    {details.examples.map((example, index) => (
                      <View key={index} style={styles.exampleItem}>
                        <View style={[styles.exampleBullet, { backgroundColor: details.color }]} />
                        <Text style={styles.exampleText}>{example}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}

            {/* Tips Section */}
            <View style={styles.tipsSection}>
              <Text style={styles.tipsTitle}>Tips for Choosing Difficulty</Text>
              <View style={styles.tipItem}>
                <Ionicons name="arrow-up-circle" size={20} color="#4CAF50" />
                <Text style={styles.tipText}>
                  Start with easier levels to build confidence and foundation
                </Text>
              </View>
              <View style={styles.tipItem}>
                <Ionicons name="arrow-forward-circle" size={20} color="#FF9800" />
                <Text style={styles.tipText}>
                  Progress to medium difficulty when you consistently score 80%+
                </Text>
              </View>
              <View style={styles.tipItem}>
                <Ionicons name="arrow-down-circle" size={20} color="#F44336" />
                <Text style={styles.tipText}>
                  Challenge yourself with hard difficulty to master advanced concepts
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              testID="got-it-button"
              style={styles.gotItButton}
              onPress={onClose}
              accessibilityLabel="Got it, close explanation"
              accessibilityRole="button"
              accessibilityHint="Closes the modal and returns to quiz"
            >
              <Text style={styles.gotItButtonText}>Got it!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: SCREEN_WIDTH - 32,
    maxHeight: SCREEN_WIDTH * 1.4,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: '#1A1A1A',
    flex: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    gap: 20,
  },
  introduction: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#E8F2FF',
    padding: 16,
    borderRadius: 12,
  },
  introductionText: {
    flex: 1,
    gap: 4,
  },
  introductionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: '#0E5F9F',
  },
  introductionDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 18,
  },
  difficultySection: {
    gap: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
  },
  selectedDifficulty: {
    borderColor: '#0E5F9F',
    backgroundColor: '#F0F9FF',
  },
  difficultyHeader: {
    padding: 16,
    borderRadius: 8,
  },
  difficultyHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  difficultyTitleContainer: {
    flex: 1,
    gap: 4,
  },
  difficultyTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
  },
  skillLevelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  skillLevelText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  multiplierBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  multiplierText: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: '#1A1A1A',
  },
  description: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 18,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listItemText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: '#4B5563',
    flex: 1,
  },
  rewardsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  rewardItem: {
    flex: 1,
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    gap: 4,
  },
  rewardLabel: {
    fontFamily: 'Syne_500Medium',
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'center',
  },
  rewardValue: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: '#92400E',
  },
  exampleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exampleBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  exampleText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: '#4B5563',
    flex: 1,
  },
  tipsSection: {
    backgroundColor: '#FFFBEB',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  tipsTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: '#92400E',
    marginBottom: 4,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tipText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: '#78350F',
    flex: 1,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  gotItButton: {
    backgroundColor: '#0E5F9F',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  gotItButtonText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
});
