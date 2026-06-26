/**
 * StreakFreezeActivationModal Component
 *
 * Modal dialog for confirming freeze activation with detailed information.
 * Features:
 * - Freeze details display
 * - Confirmation dialog
 * - Usage statistics
 * - Visual feedback
 * - Accessibility support
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { StreakFreeze, FreezeInventory } from '@/types/quizStreak';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface StreakFreezeActivationModalProps {
  visible: boolean;
  freeze: StreakFreeze | null;
  inventory: FreezeInventory;
  onConfirm: () => void;
  onCancel: () => void;
  currentStreak: number;
  streakTier: string;
}

// ============================================================================
// RARITY CONFIGURATION
// ============================================================================

const RARITY_CONFIG = {
  common: {
    color: '#6B7280',
    gradient: ['#9CA3AF', '#6B7280'],
    icon: 'leaf-outline',
  },
  rare: {
    color: '#3B82F6',
    gradient: ['#60A5FA', '#3B82F6'],
    icon: 'diamond-outline',
  },
  epic: {
    color: '#8B5CF6',
    gradient: ['#A78BFA', '#8B5CF6'],
    icon: 'sparkles-outline',
  },
  legendary: {
    color: '#F59E0B',
    gradient: ['#FBBF24', '#F59E0B'],
    icon: 'trophy-outline',
  },
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const StreakFreezeActivationModal: React.FC<StreakFreezeActivationModalProps> = ({
  visible,
  freeze,
  inventory,
  onConfirm,
  onCancel,
  currentStreak,
  streakTier,
}) => {
  const [fadeAnimation] = useState(new Animated.Value(0));
  const [scaleAnimation] = useState(new Animated.Value(0.8));

  useEffect(() => {
    if (visible) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      Animated.parallel([
        Animated.timing(fadeAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnimation, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      fadeAnimation.setValue(0);
      scaleAnimation.setValue(0.8);
    }
  }, [visible]);

  if (!freeze) return null;

  const rarityConfig = RARITY_CONFIG[freeze.rarity];
  const remainingUses = inventory.availableFreezes.find(
    (f) => f.freezeId === freeze.freezeId
  )?.quantity || 0;

  const handleConfirm = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onConfirm();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleCancel}
      accessible={true}
      accessibilityLabel="Freeze activation confirmation"
    >
      <View style={styles.modalOverlay}>
        <Animated.View
          style={[
            styles.modalContent,
            {
              opacity: fadeAnimation,
              transform: [{ scale: scaleAnimation }],
            },
          ]}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderContent}>
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: rarityConfig.gradient[0] },
                ]}
              >
                <Text style={styles.iconEmoji}>{freeze.icon}</Text>
              </View>
              <View style={styles.modalHeaderInfo}>
                <Text style={styles.modalTitle}>{freeze.name}</Text>
                <View style={styles.rarityBadge}>
                  <Ionicons
                    name={rarityConfig.icon as any}
                    size={12}
                    color="#fff"
                  />
                  <Text style={styles.rarityText}>
                    {freeze.rarity.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>
            <TouchableOpacity
              onPress={handleCancel}
              style={styles.closeButton}
              accessible={true}
              accessibilityLabel="Close modal"
            >
              <Ionicons name="close" size={24} color={Colors.text.secondary} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.modalBody}>
            {/* Description */}
            <Text style={styles.description}>{freeze.description}</Text>

            {/* Freeze Details */}
            <View style={styles.detailsContainer}>
              <View style={styles.detailItem}>
                <View style={styles.detailIconContainer}>
                  <Ionicons name="snow" size={20} color={Colors.primary} />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Duration</Text>
                  <Text style={styles.detailValue}>
                    {freeze.duration} {freeze.duration === 1 ? 'turn' : 'turns'}
                  </Text>
                </View>
              </View>

              <View style={styles.detailItem}>
                <View style={styles.detailIconContainer}>
                  <Ionicons name="cube-outline" size={20} color={Colors.primary} />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Remaining</Text>
                  <Text style={styles.detailValue}>{remainingUses} available</Text>
                </View>
              </View>

              {freeze.cooldown > 0 && (
                <View style={styles.detailItem}>
                  <View style={styles.detailIconContainer}>
                    <Ionicons name="time-outline" size={20} color={Colors.primary} />
                  </View>
                  <View style={styles.detailInfo}>
                    <Text style={styles.detailLabel}>Cooldown</Text>
                    <Text style={styles.detailValue}>
                      {Math.ceil(freeze.cooldown / 1000)}s
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Streak Protection Info */}
            <View style={styles.protectionInfo}>
              <View style={styles.protectionIconContainer}>
                <Ionicons name="shield-checkmark" size={24} color={Colors.secondary} />
              </View>
              <View style={styles.protectionTextContainer}>
                <Text style={styles.protectionTitle}>Streak Protection</Text>
                <Text style={styles.protectionDescription}>
                  Your current streak of {currentStreak} ({streakTier.toUpperCase()}) will be
                  protected from your next {freeze.duration} wrong answer{freeze.duration > 1 ? 's' : ''}.
                </Text>
              </View>
            </View>

            {/* Usage Statistics */}
            {inventory.totalFreezesUsed > 0 && (
              <View style={styles.statsContainer}>
                <Text style={styles.statsTitle}>Your Freeze Stats</Text>
                <View style={styles.statsGrid}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{inventory.totalFreezesEarned}</Text>
                    <Text style={styles.statLabel}>Earned</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{inventory.totalFreezesUsed}</Text>
                    <Text style={styles.statLabel}>Used</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                      {inventory.totalFreezesEarned > 0
                        ? Math.round((inventory.totalFreezesUsed / inventory.totalFreezesEarned) * 100)
                        : 0}%
                    </Text>
                    <Text style={styles.statLabel}>Used Rate</Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.button, styles.buttonCancel]}
              onPress={handleCancel}
              accessible={true}
              accessibilityLabel="Cancel freeze activation"
            >
              <Text style={styles.buttonCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.buttonConfirm]}
              onPress={handleConfirm}
              accessible={true}
              accessibilityLabel="Confirm freeze activation"
            >
              <Ionicons name="snow" size={20} color="#fff" />
              <Text style={styles.buttonConfirmText}>Activate Freeze</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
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
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },

  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    width: '100%',
    maxWidth: SCREEN_WIDTH * 0.9,
    maxHeight: '90%',
    ...Shadows.xl,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },

  modalHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    ...Shadows.md,
  },

  iconEmoji: {
    fontSize: 32,
  },

  modalHeaderInfo: {
    flex: 1,
  },

  modalTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  rarityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.text.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
    gap: Spacing.xs,
  },

  rarityText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
  },

  closeButton: {
    padding: Spacing.xs,
    marginLeft: Spacing.sm,
  },

  modalBody: {
    padding: Spacing.lg,
  },

  description: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    lineHeight: 24,
    marginBottom: Spacing.lg,
  },

  detailsContainer: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },

  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },

  detailIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  detailInfo: {
    flex: 1,
  },

  detailLabel: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.tertiary,
    marginBottom: 2,
  },

  detailValue: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },

  protectionInfo: {
    flexDirection: 'row',
    backgroundColor: Colors.secondaryLight + '20',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.secondary,
    marginBottom: Spacing.lg,
  },

  protectionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  protectionTextContainer: {
    flex: 1,
  },

  protectionTitle: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  protectionDescription: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  statsContainer: {
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },

  statsTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },

  statItem: {
    alignItems: 'center',
  },

  statValue: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },

  statLabel: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.tertiary,
  },

  modalFooter: {
    flexDirection: 'row',
    padding: Spacing.lg,
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },

  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    minHeight: 48,
  },

  buttonCancel: {
    backgroundColor: Colors.background.primary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  buttonCancelText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },

  buttonConfirm: {
    backgroundColor: Colors.primary,
    ...Shadows.md,
  },

  buttonConfirmText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
  },
});

export default StreakFreezeActivationModal;