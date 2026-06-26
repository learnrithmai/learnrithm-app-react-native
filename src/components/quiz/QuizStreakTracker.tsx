/**
 * QuizStreakTracker Component
 *
 * Displays current streak information with animated UI elements including:
 * - Current streak count
 * - Streak tier badge
 * - Freeze indicators
 * - Bonus animations
 * - Streak milestones
 */

import React, { useEffect, useState, memo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Dimensions,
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
import {
  QuizStreakState,
  StreakTier,
  FreezeInventory,
  StreakReward,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';

const { width } = Dimensions.get('window');

// ============================================================================
// TIER CONFIGURATION
// ============================================================================

const TIER_CONFIG: Record<
  StreakTier,
  { color: string; icon: string; gradient: [string, string] }
> = {
  bronze: {
    color: '#CD7F32',
    icon: 'medal-outline',
    gradient: ['#CD7F32', '#8B4513'],
  },
  silver: {
    color: '#C0C0C0',
    icon: 'medal',
    gradient: ['#C0C0C0', '#808080'],
  },
  gold: {
    color: '#FFD700',
    icon: 'trophy',
    gradient: ['#FFD700', '#FFA500'],
  },
  platinum: {
    color: '#E5E4E2',
    icon: 'diamond',
    gradient: ['#E5E4E2', '#A0A0A0'],
  },
  diamond: {
    color: '#B9F2FF',
    icon: 'sparkles',
    gradient: ['#B9F2FF', '#00BFFF'],
  },
};

// ============================================================================
// INTERFACE
// ============================================================================

interface QuizStreakTrackerProps {
  streakState: QuizStreakState;
  freezeInventory?: FreezeInventory;
  onActivateFreeze?: () => void;
  showAnimation?: boolean;
  compact?: boolean;
}

interface StreakRewardProps {
  reward: StreakReward;
  onAnimationComplete?: () => void;
}

// ============================================================================
// STREAK REWARD ANIMATION COMPONENT
// ============================================================================

const StreakRewardAnimationComponent: React.FC<StreakRewardProps> = ({
  reward,
  onAnimationComplete,
}) => {
  const [opacity] = useState(new Animated.Value(1));
  const [scale] = useState(new Animated.Value(0.5));

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss after 2 seconds
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        onAnimationComplete?.();
      });
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const tierConfig = TIER_CONFIG[reward.tier];

  return (
    <Animated.View
      style={[
        styles.rewardContainer,
        {
          opacity,
          transform: [{ scale }],
          backgroundColor: tierConfig.color,
        },
      ]}
      accessible={true}
      accessibilityLabel={`Streak reward: ${reward.message}. ${reward.points} points earned with ${reward.multiplier}x multiplier. ${reward.tier} tier achieved.`}
      accessibilityHint="Reward animation for achieving a streak milestone"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons
        name={tierConfig.icon as any}
        size={40}
        color="#fff"
        accessible={true}
        accessibilityLabel={`${reward.tier} tier icon`}
      />
      <View style={styles.rewardContent} accessible={true}>
        <Text
          style={styles.rewardMessage}
          accessible={false}
        >
          {reward.message}
        </Text>
        <Text
          style={styles.rewardPoints}
          accessible={false}
        >
          +{reward.points} points
        </Text>
        <Text
          style={styles.rewardMultiplier}
          accessible={false}
        >
          {reward.multiplier}x multiplier
        </Text>
      </View>
    </Animated.View>
  );
};

const StreakRewardAnimation = memo(StreakRewardAnimationComponent, (prevProps, nextProps) => {
  // Compare reward properties deeply
  return (
    prevProps.reward.points === nextProps.reward.points &&
    prevProps.reward.multiplier === nextProps.reward.multiplier &&
    prevProps.reward.tier === nextProps.reward.tier &&
    prevProps.reward.message === nextProps.reward.message
    // Note: we exclude onAnimationComplete as it should be a stable callback
  );
});

// ============================================================================
// FREEZE INDICATOR COMPONENT
// ============================================================================

interface FreezeIndicatorProps {
  isActive: boolean;
  remainingTurns: number;
  inventory?: FreezeInventory;
  onActivate?: () => void;
}

const FreezeIndicatorComponent: React.FC<FreezeIndicatorProps> = ({
  isActive,
  remainingTurns,
  inventory,
  onActivate,
}) => {
  const hasFreezes = inventory && inventory.availableFreezes.length > 0;

  if (isActive) {
    return (
      <View
        style={styles.activeFreezeContainer}
        accessible={true}
        accessibilityLabel={`Freeze active. ${remainingTurns} ${remainingTurns === 1 ? 'turn' : 'turns'} remaining before streak protection ends.`}
        accessibilityHint="Streak freeze is currently protecting your streak from incorrect answers"
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <View style={styles.freezeActiveIndicator}>
          <Ionicons
            name="snow"
            size={16}
            color={Colors.primary}
            accessible={true}
            accessibilityLabel="Freeze active icon"
          />
          <Text
            style={styles.freezeActiveText}
            accessible={false}
          >
            {remainingTurns} {remainingTurns === 1 ? 'turn' : 'turns'} left
          </Text>
        </View>
      </View>
    );
  }

  if (hasFreezes && onActivate) {
    const availableCount = inventory.availableFreezes[0].quantity;

    return (
      <TouchableOpacity
        style={styles.activateFreezeButton}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onActivate();
        }}
        accessible={true}
        accessibilityLabel={`Activate freeze streak protection. ${availableCount} ${availableCount === 1 ? 'freeze' : 'freezes'} available.`}
        accessibilityHint="Protect your current streak from being reset by an incorrect answer. Double tap to activate."
        accessibilityRole="button"
        accessibilityState={{ disabled: false }}
      >
        <Ionicons
          name="shield-checkmark"
          size={16}
          color={Colors.primary}
          accessible={true}
          accessibilityLabel="Shield checkmark icon"
        />
        <Text
          style={styles.activateFreezeText}
          accessible={false}
        >
          Activate Freeze ({availableCount})
        </Text>
      </TouchableOpacity>
    );
  }

  return null;
};

const FreezeIndicator = memo(FreezeIndicatorComponent, (prevProps, nextProps) => {
  const activeEqual = prevProps.isActive === nextProps.isActive;
  const turnsEqual = prevProps.remainingTurns === nextProps.remainingTurns;

  // Compare inventory arrays
  let inventoryEqual = true;
  if (prevProps.inventory && nextProps.inventory) {
    inventoryEqual =
      prevProps.inventory.availableFreezes.length === nextProps.inventory.availableFreezes.length &&
      prevProps.inventory.availableFreezes.every((freeze, index) =>
        freeze.quantity === nextProps.inventory.availableFreezes[index].quantity
      );
  } else if (prevProps.inventory !== nextProps.inventory) {
    inventoryEqual = false;
  }

  return activeEqual && turnsEqual && inventoryEqual;
  // Note: we exclude onActivate as it should be a stable callback
});

// ============================================================================
// MAIN STREAK TRACKER COMPONENT
// ============================================================================

const QuizStreakTrackerComponent: React.FC<QuizStreakTrackerProps> = ({
  streakState,
  freezeInventory,
  onActivateFreeze,
  showAnimation = true,
  compact = false,
}) => {
  const [reward, setReward] = useState<StreakReward | null>(null);
  const [pulseAnimation] = useState(new Animated.Value(1));

  const insets = useSafeAreaInsets();
  const { currentStreak, streakTier, freezeActive, freezeRemainingTurns } = streakState;
  const tierConfig = TIER_CONFIG[streakTier];

  // Pulse animation for active streak
  useEffect(() => {
    let pulseLoop: Animated.CompositeAnimation | null = null;

    if (currentStreak > 0) {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimation, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();
    }

    return () => {
      pulseLoop?.stop();
    };
  }, [currentStreak, pulseAnimation]);

  const showRewardAnimation = (newReward: StreakReward) => {
    if (!showAnimation) return;

    Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    );
    setReward(newReward);
  };

  if (compact) {
    return (
      <View
        style={[styles.compactContainer, { top: insets.top + 10 }]}
        accessible={true}
        accessibilityLabel={`Current quiz streak: ${currentStreak} correct answers in a row. ${streakTier} tier.${freezeActive ? ' Freeze protection active.' : ''}`}
        accessibilityHint="Your current streak of correct answers. Higher streaks earn bonus points and rewards."
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <Animated.View
          style={[
            styles.compactStreakBadge,
            {
              transform: [{ scale: pulseAnimation }],
              backgroundColor: tierConfig.color,
            },
          ]}
        >
          <Ionicons
            name={tierConfig.icon as any}
            size={20}
            color="#fff"
            accessible={true}
            accessibilityLabel={`${streakTier} tier streak icon`}
          />
          <Text style={styles.compactStreakCount} accessible={false}>
            {currentStreak}
          </Text>
        </Animated.View>

        {freezeActive && (
          <View
            style={styles.compactFreeze}
            accessible={true}
            accessibilityLabel="Freeze protection active"
            accessibilityRole="text"
            accessibilityLiveRegion="polite"
          >
            <Ionicons
              name="snow"
              size={16}
              color={Colors.primary}
              accessible={true}
              accessibilityLabel="Freeze active icon"
            />
          </View>
        )}
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { top: insets.top + 10 }]}
      accessible={true}
      accessibilityLabel={`Quiz streak tracker. Current streak: ${currentStreak} correct answers. ${streakTier.toUpperCase()} tier.${freezeActive ? ` Freeze active with ${freezeRemainingTurns} turns remaining.` : ''}`}
      accessibilityHint="Track your streak of correct answers. Higher streaks unlock better rewards and bonus multipliers."
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      {/* Streak Badge */}
      <Animated.View
        style={[
          styles.streakBadge,
          {
            transform: [{ scale: pulseAnimation }],
          },
        ]}
        accessible={true}
        accessibilityLabel={`${currentStreak} correct answer streak in ${streakTier} tier`}
        accessibilityHint={`${currentStreak > 0 ? 'Your streak is active. Keep it going for bonus rewards!' : 'Start a streak by answering correctly.'}`}
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <View
          style={[
            styles.streakBadgeInner,
            { backgroundColor: tierConfig.color },
          ]}
        >
          <Ionicons
            name={tierConfig.icon as any}
            size={24}
            color="#fff"
            accessible={true}
            accessibilityLabel={`${streakTier} tier badge icon`}
          />
          <Text style={styles.streakCount} accessible={false}>
            {currentStreak}
          </Text>
        </View>

        {/* Tier Badge */}
        <View
          style={styles.tierBadge}
          accessible={true}
          accessibilityLabel={`${streakTier.toUpperCase()} tier`}
          accessibilityHint={`Current streak tier. ${streakTier === 'diamond' ? 'Highest tier achieved!' : streakTier === 'platinum' ? 'Excellent progress!' : streakTier === 'gold' ? 'Great performance!' : 'Keep building your streak!'}`}
          accessibilityRole="text"
        >
          <Text style={styles.tierText} accessible={false}>
            {streakTier.toUpperCase()}
          </Text>
        </View>
      </Animated.View>

      {/* Freeze Indicator */}
      <FreezeIndicator
        isActive={freezeActive}
        remainingTurns={freezeRemainingTurns}
        inventory={freezeInventory}
        onActivate={onActivateFreeze}
      />

      {/* Reward Animation */}
      {reward && (
        <StreakRewardAnimation
          reward={reward}
          onAnimationComplete={() => setReward(null)}
        />
      )}
    </View>
  );
};

// Memoized QuizStreakTracker with deep comparison for streak state
export default memo(QuizStreakTrackerComponent, (prevProps, nextProps) => {
  // Compare streak state deeply as it's the main driver of re-renders
  const streakStateEqual =
    prevProps.streakState.currentStreak === nextProps.streakState.currentStreak &&
    prevProps.streakState.streakTier === nextProps.streakState.streakTier &&
    prevProps.streakState.freezeActive === nextProps.streakState.freezeActive &&
    prevProps.streakState.freezeRemainingTurns === nextProps.streakState.freezeRemainingTurns;

  // Compare freeze inventory (only if it exists)
  let freezeInventoryEqual = true;
  if (prevProps.freezeInventory && nextProps.freezeInventory) {
    freezeInventoryEqual =
      prevProps.freezeInventory.availableFreezes.length === nextProps.freezeInventory.availableFreezes.length &&
      prevProps.freezeInventory.availableFreezes.every((freeze, index) =>
        freeze.quantity === nextProps.freezeInventory.availableFreezes[index].quantity
      );
  } else if (prevProps.freezeInventory !== nextProps.freezeInventory) {
    freezeInventoryEqual = false;
  }

  // Compare other props
  const otherPropsEqual =
    prevProps.showAnimation === nextProps.showAnimation &&
    prevProps.compact === nextProps.compact;

  return streakStateEqual && freezeInventoryEqual && otherPropsEqual;
  // Note: we intentionally exclude onActivateFreeze as it should be a stable callback
});

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 15,
    alignItems: 'flex-end',
    zIndex: 100,
  },

  compactContainer: {
    position: 'absolute',
    right: 15,
    alignItems: 'flex-end',
    zIndex: 100,
  },

  streakBadge: {
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },

  streakBadgeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
  },

  streakCount: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
    marginLeft: Spacing.xs,
  },

  tierBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },

  tierText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: '#fff',
    letterSpacing: 1,
  },

  compactStreakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    ...Shadows.sm,
  },

  compactStreakCount: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
    marginLeft: Spacing.xs,
  },

  compactFreeze: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },

  activeFreezeContainer: {
    marginTop: Spacing.sm,
  },

  freezeActiveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },

  freezeActiveText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },

  activateFreezeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
  },

  activateFreezeText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },

  rewardContainer: {
    position: 'absolute',
    top: 60,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
    minWidth: width * 0.5,
  },

  rewardContent: {
    marginLeft: Spacing.md,
    flex: 1,
  },

  rewardMessage: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
    marginBottom: Spacing.xs,
  },

  rewardPoints: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: '#fff',
  },

  rewardMultiplier: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: '#fff',
    opacity: 0.9,
  },
});

export default QuizStreakTracker;
export { StreakRewardAnimation, FreezeIndicator };
