/**
 * Quiz Gamification Bar Component
 *
 * Displays XP, level, progress, and streak information in a compact bar
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { QuizGamificationState } from '@/types/quizGamification';

interface QuizGamificationBarProps {
  state: QuizGamificationState;
  onPress?: () => void;
  showLevelUpAnimation?: boolean;
  style?: any;
}

export default function QuizGamificationBar({
  state,
  onPress,
  showLevelUpAnimation = false,
  style,
}: QuizGamificationBarProps) {
  const [levelAnimation] = useState(new Animated.Value(1));
  const [xpAnimation] = useState(new Animated.Value(0));

  useEffect(() => {
    if (showLevelUpAnimation) {
      // Level up animation
      Animated.sequence([
        Animated.timing(levelAnimation, {
          toValue: 1.2,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(levelAnimation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // XP counter animation
      Animated.timing(xpAnimation, {
        toValue: state.totalXP,
        duration: 1000,
        useNativeDriver: false,
      }).start();
    }
  }, [showLevelUpAnimation, state.totalXP]);

  const formatXP = (xp: number): string => {
    return xp.toLocaleString();
  };

  const getProgressBarColor = () => {
    if (state.levelProgress >= 100) return Colors.warning; // Gold
    if (state.levelProgress >= 75) return Colors.secondary; // Green
    if (state.levelProgress >= 50) return Colors.primary; // Blue
    return Colors.secondary; // Default
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      style={[styles.container, style]}
      testID="gamification-bar"
    >
      {/* Level Badge */}
      <Animated.View
        style={[
          styles.levelBadge,
          {
            transform: [{ scale: levelAnimation }],
          },
        ]}
      >
        <View style={styles.levelIconContainer}>
          <Ionicons name="trophy" size={16} color="#FFFFFF" />
        </View>
        <Text style={styles.levelText}>Level {state.currentLevel}</Text>
      </Animated.View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${Math.min(state.levelProgress, 100)}%`,
                backgroundColor: getProgressBarColor(),
              },
            ]}
          />
        </View>
        <Text style={styles.progressText}>{Math.round(state.levelProgress)}%</Text>
      </View>

      {/* XP Display */}
      <View style={styles.xpContainer}>
        <Ionicons name="diamond" size={16} color={Colors.warning} />
        <Text style={styles.xpText}>{formatXP(state.totalXP)} XP</Text>
      </View>

      {/* Streak Display */}
      {state.currentStreak > 0 && (
        <View style={styles.streakContainer}>
          <Ionicons name="flame" size={16} color="#FF6B35" />
          <Text style={styles.streakText}>{state.currentStreak}</Text>
        </View>
      )}

      {/* Expandable Indicator */}
      {onPress && (
        <View style={styles.expandIndicator}>
          <Ionicons name="chevron-forward" size={16} color={Colors.text.secondary} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.sm,
  },
  levelIconContainer: {
    marginRight: Spacing.xs,
  },
  levelText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  progressContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.ui.divider,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    marginLeft: Spacing.xs,
    minWidth: 35,
  },
  xpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  xpText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    marginLeft: Spacing.xs,
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  streakText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    marginLeft: Spacing.xs,
  },
  expandIndicator: {
    marginLeft: Spacing.xs,
  },
});
