/**
 * StreakFreezeButton Component
 *
 * Interactive button for activating streak freeze power-ups during quizzes.
 * Features:
 * - Visual feedback for available freezes
 * - Active freeze status display
 * - Cooldown timers
 * - Rarity indicators
 * - Haptic feedback
 * - Accessibility support
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Modal,
  ActivityIndicator,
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
import {
  FreezeInventory,
  StreakFreeze,
  FreezeRarity,
} from '@/types/quizStreak';

// ============================================================================
// TYPES
// ============================================================================

interface StreakFreezeButtonProps {
  inventory: FreezeInventory;
  onActivate: (freezeId?: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  showStats?: boolean;
  showFreezeSelector?: boolean;
  compact?: boolean;
  style?: any;
}

// ============================================================================
// RARITY CONFIGURATION
// ============================================================================

const RARITY_CONFIG: Record<FreezeRarity, {
  color: string;
  backgroundColor: string;
  borderColor: string;
  glowColor: string;
}> = {
  common: {
    color: Colors.text.secondary,
    backgroundColor: '#F3F4F6',
    borderColor: '#D1D5DB',
    glowColor: 'transparent',
  },
  rare: {
    color: '#3B82F6',
    backgroundColor: '#DBEAFE',
    borderColor: '#3B82F6',
    glowColor: 'rgba(59, 130, 246, 0.3)',
  },
  epic: {
    color: '#8B5CF6',
    backgroundColor: '#EDE9FE',
    borderColor: '#8B5CF6',
    glowColor: 'rgba(139, 92, 246, 0.3)',
  },
  legendary: {
    color: '#F59E0B',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.3)',
  },
};

// ============================================================================
// FREEZE SELECTOR MODAL
// ============================================================================

interface FreezeSelectorModalProps {
  visible: boolean;
  freezes: StreakFreeze[];
  onSelect: (freezeId: string) => void;
  onClose: () => void;
}

const FreezeSelectorModal: React.FC<FreezeSelectorModalProps> = ({
  visible,
  freezes,
  onSelect,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Freeze Power-up</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseButton}>
              <Ionicons name="close" size={24} color={Colors.text.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.freezeList}>
            {freezes.map((freeze) => {
              const rarityConfig = RARITY_CONFIG[freeze.rarity];
              const onCooldown = freeze.cooldown > 0 && freeze.lastUsed;
              const cooldownRemaining = onCooldown
                ? Math.max(0, freeze.cooldown - (Date.now() - (freeze.lastUsed || 0)))
                : 0;

              return (
                <TouchableOpacity
                  key={freeze.freezeId}
                  style={[
                    styles.freezeCard,
                    {
                      borderColor: rarityConfig.borderColor,
                      backgroundColor: rarityConfig.backgroundColor,
                      opacity: onCooldown || freeze.quantity === 0 ? 0.5 : 1,
                    },
                  ]}
                  onPress={() => {
                    if (!onCooldown && freeze.quantity > 0) {
                      onSelect(freeze.freezeId);
                      onClose();
                    }
                  }}
                  disabled={onCooldown || freeze.quantity === 0}
                  accessible={true}
                  accessibilityLabel={`${freeze.name} freeze power-up, ${freeze.quantity} available`}
                  accessibilityHint={onCooldown ? `On cooldown for ${Math.ceil(cooldownRemaining / 1000)} seconds` : 'Double tap to activate'}
                >
                  <View style={styles.freezeCardHeader}>
                    <View style={styles.freezeIconContainer}>
                      <Text style={styles.freezeEmoji}>{freeze.icon}</Text>
                    </View>
                    <View style={styles.freezeInfo}>
                      <Text style={styles.freezeName}>{freeze.name}</Text>
                      <Text style={styles.freezeDescription}>{freeze.description}</Text>
                    </View>
                  </View>

                  <View style={styles.freezeCardFooter}>
                    <View style={styles.freezeStats}>
                      <View style={styles.freezeStat}>
                        <Ionicons name="snow" size={14} color={rarityConfig.color} />
                        <Text style={[styles.freezeStatText, { color: rarityConfig.color }]}>
                          Duration: {freeze.duration} {freeze.duration === 1 ? 'turn' : 'turns'}
                        </Text>
                      </View>
                      <View style={styles.freezeStat}>
                        <Ionicons name="cube" size={14} color={rarityConfig.color} />
                        <Text style={[styles.freezeStatText, { color: rarityConfig.color }]}>
                          Quantity: {freeze.quantity}
                        </Text>
                      </View>
                    </View>

                    {onCooldown && (
                      <View style={styles.cooldownBadge}>
                        <Text style={styles.cooldownText}>
                          {Math.ceil(cooldownRemaining / 1000)}s
                        </Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={[
                      styles.rarityBadge,
                      { backgroundColor: rarityConfig.borderColor },
                    ]}
                  >
                    <Text style={styles.rarityText}>{freeze.rarity.toUpperCase()}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const StreakFreezeButton: React.FC<StreakFreezeButtonProps> = ({
  inventory,
  onActivate,
  isLoading = false,
  disabled = false,
  showStats = false,
  showFreezeSelector = false,
  compact = false,
  style,
}) => {
  const [showSelector, setShowSelector] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);
  const [pulseAnimation] = useState(new Animated.Value(1));

  const activeFreeze = inventory.activeFreeze;
  const availableFreezes = inventory.availableFreezes.filter(
    (f) => f.quantity > 0 && !isOnCooldown(f)
  );
  const hasFreezes = availableFreezes.length > 0;
  const canActivate = hasFreezes && !activeFreeze && !disabled;

  // Cooldown timer
  useEffect(() => {
    const interval = setInterval(() => {
      if (inventory.availableFreezes.some((f) => isOnCooldown(f))) {
        const lowestCooldown = Math.min(
          ...inventory.availableFreezes
            .filter((f) => isOnCooldown(f))
            .map((f) => {
              const remaining = f.cooldown - (Date.now() - (f.lastUsed || 0));
              return Math.max(0, Math.ceil(remaining / 1000));
            })
        );
        setCooldownTime(lowestCooldown);
      } else {
        setCooldownTime(0);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [inventory.availableFreezes]);

  // Pulse animation for available freezes
  useEffect(() => {
    if (canActivate && !compact) {
      const pulse = Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]);
      const loop = Animated.loop(pulse);
      loop.start();
      return () => loop.stop();
    }
  }, [canActivate, compact]);

  const isOnCooldown = (freeze: StreakFreeze): boolean => {
    if (!freeze.cooldown || !freeze.lastUsed) return false;
    return Date.now() - freeze.lastUsed < freeze.cooldown;
  };

  const handlePress = async () => {
    if (!canActivate || isLoading) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (showFreezeSelector && availableFreezes.length > 1) {
      setShowSelector(true);
    } else {
      onActivate(availableFreezes[0]?.freezeId);
    }
  };

  const handleSelectFreeze = (freezeId: string) => {
    onActivate(freezeId);
    setShowSelector(false);
  };

  // Active freeze state
  if (activeFreeze) {
    return (
      <View style={[styles.container, style]}>
        <Animated.View
          style={[
            styles.activeFreezeContainer,
            {
              transform: [{ scale: pulseAnimation }],
            },
          ]}
        >
          <View style={styles.activeFreezeContent}>
            <Ionicons name="snow" size={compact ? 16 : 20} color={Colors.primary} />
            <View style={styles.activeFreezeTextContainer}>
              <Text style={styles.activeFreezeTitle}>Freeze Active</Text>
              {!compact && (
                <Text style={styles.activeFreezeSubtitle}>
                  {inventory.activeFreeze?.duration || 0} {inventory.activeFreeze?.duration === 1 ? 'turn' : 'turns'} remaining
                </Text>
              )}
            </View>
          </View>

          {showStats && (
            <View style={styles.statsBadge}>
              <Text style={styles.statsText}>
                {inventory.totalFreezesUsed} used
              </Text>
            </View>
          )}
        </Animated.View>
      </View>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <View style={[styles.container, style]}>
        <View style={[styles.button, styles.buttonDisabled]}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={[styles.buttonText, styles.buttonTextDisabled]}>
            Loading...
          </Text>
        </View>
      </View>
    );
  }

  // No freezes available
  if (!hasFreezes) {
    return (
      <View style={[styles.container, style]}>
        <View style={[styles.button, styles.buttonDisabled]}>
          <Ionicons name="snow-outline" size={compact ? 16 : 20} color={Colors.text.secondary} />
          <Text style={[styles.buttonText, styles.buttonTextDisabled]}>
            No Freezes
          </Text>
        </View>

        {showStats && inventory.totalFreezesEarned > 0 && (
          <View style={styles.statsBadge}>
            <Text style={styles.statsText}>
              {inventory.totalFreezesEarned} earned
            </Text>
          </View>
        )}
      </View>
    );
  }

  // On cooldown
  if (cooldownTime > 0) {
    return (
      <View style={[styles.container, style]}>
        <View style={[styles.button, styles.buttonCooldown]}>
          <Ionicons name="time-outline" size={compact ? 16 : 20} color={Colors.warning} />
          <View style={styles.buttonTextContainer}>
            <Text style={[styles.buttonText, styles.buttonTextCooldown]}>
              {cooldownTime}s
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Available freeze button
  const primaryFreeze = availableFreezes[0];
  const rarityConfig = RARITY_CONFIG[primaryFreeze.rarity];

  return (
    <View style={[styles.container, style]}>
      <Animated.View style={{ transform: [{ scale: pulseAnimation }] }}>
        <TouchableOpacity
          style={[
            styles.button,
            styles.buttonActive,
            {
              borderColor: rarityConfig.borderColor,
              backgroundColor: rarityConfig.backgroundColor,
            },
            disabled && styles.buttonDisabled,
          ]}
          onPress={handlePress}
          disabled={disabled || !canActivate}
          accessible={true}
          accessibilityLabel={`Activate freeze power-up, ${primaryFreeze.quantity} available`}
          accessibilityHint="Double tap to protect your streak from wrong answers"
          accessibilityRole="button"
          testID="streak-freeze-button"
        >
          <View style={styles.buttonContent}>
            <Text style={styles.freezeEmoji}>{primaryFreeze.icon}</Text>
            <View style={styles.buttonTextContainer}>
              <Text
                style={[
                  styles.buttonText,
                  { color: rarityConfig.color },
                  disabled && styles.buttonTextDisabled,
                ]}
              >
                {compact ? `${primaryFreeze.quantity}` : `Activate Freeze`}
              </Text>
              {!compact && primaryFreeze.quantity > 1 && (
                <Text style={[styles.buttonSubtext, { color: rarityConfig.color }]}>
                  ×{primaryFreeze.quantity}
                </Text>
              )}
            </View>
          </View>

          {showFreezeSelector && availableFreezes.length > 1 && (
            <Ionicons name="chevron-down" size={16} color={rarityConfig.color} />
          )}
        </TouchableOpacity>
      </Animated.View>

      {showStats && (
        <View style={styles.statsBadge}>
          <Text style={styles.statsText}>
            {inventory.totalFreezesEarned} earned
          </Text>
        </View>
      )}

      <FreezeSelectorModal
        visible={showSelector}
        freezes={inventory.availableFreezes}
        onSelect={handleSelectFreeze}
        onClose={() => setShowSelector(false)}
      />
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },

  // Button styles
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    minHeight: 44,
    ...Shadows.sm,
  },

  buttonActive: {
    // Dynamic styling based on rarity
  },

  buttonDisabled: {
    backgroundColor: Colors.ui.divider,
    borderColor: Colors.ui.border,
    opacity: 0.6,
  },

  buttonCooldown: {
    backgroundColor: '#FEF3C7',
    borderColor: Colors.warning,
  },

  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  buttonTextContainer: {
    marginLeft: Spacing.sm,
    flex: 1,
  },

  buttonText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },

  buttonTextDisabled: {
    color: Colors.text.secondary,
  },

  buttonTextCooldown: {
    color: Colors.warning,
  },

  buttonSubtext: {
    fontSize: Typography.fontSize.xs,
    marginTop: 2,
  },

  freezeEmoji: {
    fontSize: 20,
  },

  // Active freeze styles
  activeFreezeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.primary,
    ...Shadows.md,
  },

  activeFreezeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  activeFreezeTextContainer: {
    marginLeft: Spacing.sm,
  },

  activeFreezeTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary,
  },

  activeFreezeSubtitle: {
    fontSize: Typography.fontSize.xs,
    color: Colors.primaryDark,
    marginTop: 2,
  },

  // Stats badge
  statsBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.xs,
  },

  statsText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.secondary,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },

  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    width: '100%',
    maxHeight: '80%',
    ...Shadows.lg,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },

  modalTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
  },

  modalCloseButton: {
    padding: Spacing.xs,
  },

  freezeList: {
    gap: Spacing.sm,
  },

  freezeCard: {
    flexDirection: 'column',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 2,
    position: 'relative',
    ...Shadows.sm,
  },

  freezeCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },

  freezeIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
    marginRight: Spacing.sm,
  },

  freezeInfo: {
    flex: 1,
  },

  freezeName: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  freezeDescription: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  freezeCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  freezeStats: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },

  freezeStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },

  freezeStatText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
  },

  cooldownBadge: {
    backgroundColor: Colors.warning,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },

  cooldownText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
  },

  rarityBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },

  rarityText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
  },
});

export default StreakFreezeButton;