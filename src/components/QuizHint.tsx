/**
 * QuizHint Component
 *
 * Displays hint button and modal for quiz questions.
 * Features:
 * - Hint button with remaining count indicator
 * - Hint modal showing available hints
 * - Used hint tracking
 * - Score penalty display
 * - Accessibility support
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  Dimensions,
  AccessibilityInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { QuizHint as QuizHintType, HintConfig, DEFAULT_HINT_CONFIG } from '@/types/quizHints';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizHintProps {
  questionId: string | number;
  hints: QuizHintType[];
  usedHintIds: string[];
  remainingHints: number;
  config?: HintConfig;
  onHintUsed: (hint: QuizHintType, penalty: number) => void;
  disabled?: boolean;
}

export const QuizHint: React.FC<QuizHintProps> = ({
  questionId,
  hints,
  usedHintIds,
  remainingHints,
  config = DEFAULT_HINT_CONFIG,
  onHintUsed,
  disabled = false,
}) => {
  const [modalVisible, setModalVisible] = useState(false);

  const availableHints = hints.filter((hint) => !usedHintIds.includes(hint.id));

  const handleHintPress = (hint: QuizHintType) => {
    if (disabled || remainingHints <= 0) return;

    const penalty = hint.penalty || config.defaultPenalty;
    onHintUsed(hint, penalty);
    setModalVisible(false);

    // Announce to screen readers
    AccessibilityInfo.announceForAccessibility(`Hint used. ${penalty}% penalty applied.`);
  };

  const handleButtonPress = () => {
    if (disabled || remainingHints <= 0) return;
    setModalVisible(true);
  };

  if (!config.showHintCount || availableHints.length === 0) {
    return null;
  }

  return (
    <>
      {/* Hint Button */}
      <TouchableOpacity
        style={[
          styles.hintButton,
          disabled && styles.hintButtonDisabled,
        ]}
        onPress={handleButtonPress}
        disabled={disabled || remainingHints <= 0}
        accessible={true}
        accessibilityLabel={`Show hints. ${remainingHints} hints remaining`}
        accessibilityHint="Double tap to view available hints for this question"
        accessibilityRole="button"
      >
        <Ionicons
          name="bulb-outline"
          size={20}
          color={disabled ? Colors.gray : Colors.warning}
        />
        <View style={styles.hintCount}>
          <Text style={styles.hintCountText}>{remainingHints}</Text>
        </View>
      </TouchableOpacity>

      {/* Hint Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
        accessible={true}
        accessibilityLabel="Available hints modal"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Available Hints</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeButton}
                accessible={true}
                accessibilityLabel="Close hints"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            {/* Remaining Hints Indicator */}
            <View style={styles.remainingIndicator}>
              <Ionicons name="bulb" size={16} color={Colors.warning} />
              <Text style={styles.remainingText}>
                {remainingHints} hint{remainingHints !== 1 ? 's' : ''} remaining
              </Text>
            </View>

            {/* Hints List */}
            <ScrollView
              style={styles.hintsList}
              contentContainerStyle={styles.hintsListContent}
            >
              {availableHints.map((hint, index) => (
                <TouchableOpacity
                  key={hint.id}
                  style={styles.hintItem}
                  onPress={() => handleHintPress(hint)}
                  disabled={disabled}
                  accessible={true}
                  accessibilityLabel={`Hint ${index + 1}: ${hint.text}. Penalty: ${hint.penalty || config.defaultPenalty}%`}
                  accessibilityHint="Double tap to use this hint"
                  accessibilityRole="button"
                >
                  <View style={styles.hintHeader}>
                    <View style={styles.hintIcon}>
                      <Ionicons name="bulb-outline" size={20} color={Colors.warning} />
                    </View>
                    <Text style={styles.hintNumber}>Hint {index + 1}</Text>
                    {hint.type && (
                      <View style={styles.hintTypeBadge}>
                        <Text style={styles.hintTypeText}>{hint.type}</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.hintText}>{hint.text}</Text>

                  <View style={styles.penaltyBanner}>
                    <Ionicons name="warning-outline" size={14} color={Colors.error} />
                    <Text style={styles.penaltyText}>
                      Penalty: {hint.penalty || config.defaultPenalty}%
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}

              {availableHints.length === 0 && (
                <View style={styles.noHintsContainer}>
                  <Ionicons name="checkmark-circle" size={48} color={Colors.success} />
                  <Text style={styles.noHintsText}>
                    You've used all available hints for this question
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  hintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.warning,
    ...Shadows.sm,
  },
  hintButtonDisabled: {
    opacity: 0.5,
    backgroundColor: Colors.grayLight,
    borderColor: Colors.gray,
  },
  hintCount: {
    backgroundColor: Colors.warning,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.xs,
  },
  hintCountText: {
    color: Colors.white,
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '80%',
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: Typography.xl,
    fontWeight: '700',
    color: Colors.text,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  remainingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.warningLight,
    gap: Spacing.xs,
  },
  remainingText: {
    fontSize: Typography.sm,
    color: Colors.warningDark,
    fontWeight: '600',
  },
  hintsList: {
    flex: 1,
  },
  hintsListContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  hintItem: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  hintHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  hintIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.warningLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintNumber: {
    fontSize: Typography.md,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  hintTypeBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  hintTypeText: {
    fontSize: Typography.xs,
    fontWeight: '600',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  hintText: {
    fontSize: Typography.md,
    color: Colors.text,
    lineHeight: 22,
  },
  penaltyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  penaltyText: {
    fontSize: Typography.sm,
    fontWeight: '600',
    color: Colors.errorDark,
  },
  noHintsContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  noHintsText: {
    fontSize: Typography.md,
    color: Colors.textLight,
    textAlign: 'center',
  },
});
