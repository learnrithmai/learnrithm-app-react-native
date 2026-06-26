/**
 * Achievement Unlock Modal Component
 *
 * Celebratory modal shown when achievements are unlocked
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Animated,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { AchievementUnlockEvent } from '@/types/quizGamification';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AchievementUnlockModalProps {
  visible: boolean;
  achievement: AchievementUnlockEvent;
  onClose: () => void;
  achievementsQueue?: AchievementUnlockEvent[];
  autoClose?: boolean;
  autoCloseDelay?: number;
}

export default function AchievementUnlockModal({
  visible,
  achievement,
  onClose,
  achievementsQueue = [],
  autoClose = true,
  autoCloseDelay = 3000,
}: AchievementUnlockModalProps) {
  const [animationProgress] = useState(new Animated.Value(0));
  const [scaleAnimation] = useState(new Animated.Value(0));
  const [particleAnimation] = useState(new Animated.Value(0));
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (visible) {
      // Reset animations
      animationProgress.setValue(0);
      scaleAnimation.setValue(0);
      particleAnimation.setValue(0);

      // Start entrance animations
      Animated.sequence([
        Animated.timing(scaleAnimation, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(animationProgress, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();

      // Particle effects
      Animated.loop(
        Animated.timing(particleAnimation, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        })
      ).start();

      // Auto-close timer
      if (autoClose) {
        timerRef.current = setTimeout(() => {
          handleClose();
        }, autoCloseDelay);
      }

      return () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
      };
    }
  }, [visible, autoClose, autoCloseDelay]);

  const handleClose = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    // Exit animation
    Animated.sequence([
      Animated.timing(scaleAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const getRarityColor = () => {
    switch (achievement.achievement.rarity) {
      case 'legendary':
        return '#F59E0B'; // Gold
      case 'epic':
        return '#9B59B6'; // Purple
      case 'rare':
        return '#3498DB'; // Blue
      default:
        return '#95A5A6'; // Gray
    }
  };

  const getRarityGradient = () => {
    switch (achievement.achievement.rarity) {
      case 'legendary':
        return ['#F59E0B', '#F59E0B'];
      case 'epic':
        return ['#9B59B6', '#8E44AD'];
      case 'rare':
        return ['#3498DB', '#2980B9'];
      default:
        return ['#95A5A6', '#7F8C8D'];
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      testID="achievement-modal"
    >
      {/* Backdrop */}
      <View style={styles.backdrop}>
        {/* Confetti particles */}
        {[...Array(20)].map((_, index) => (
          <Animated.View
            key={index}
            style={[
              styles.particle,
              {
                left: Math.random() * SCREEN_WIDTH,
                top: Math.random() * SCREEN_HEIGHT * 0.5,
                transform: [
                  {
                    translateY: particleAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, SCREEN_HEIGHT * 0.3],
                    }),
                  },
                  {
                    translateX: particleAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, (Math.random() - 0.5) * 100],
                    }),
                  },
                ],
                opacity: particleAnimation.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [1, 1, 0],
                }),
              },
            ]}
          >
            <View style={[
              styles.particleShape,
              { backgroundColor: getRarityColor() },
            ]} />
          </Animated.View>
        ))}

        {/* Achievement Card */}
        <Animated.View
          style={[
            styles.cardContainer,
            {
              transform: [{ scale: scaleAnimation }],
            },
          ]}
        >
          <View
            style={[
              styles.achievementCard,
              { borderColor: getRarityColor() },
            ]}
          >
            {/* Queue Indicator */}
            {achievementsQueue.length > 1 && (
              <View style={styles.queueIndicator}>
                <Text style={styles.queueText}>
                  {achievementsQueue.length} achievements unlocked!
                </Text>
              </View>
            )}

            {/* Close Button */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}
              testID="close-modal"
            >
              <Ionicons name="close" size={24} color={Colors.text.secondary} />
            </TouchableOpacity>

            {/* Icon Animation */}
            <Animated.View
              style={[
                styles.iconContainer,
                {
                  opacity: animationProgress,
                  transform: [
                    {
                      scale: animationProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.5, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={[styles.iconRing, { borderColor: getRarityColor() }]}>
                <Text style={styles.iconText}>{achievement.achievement.icon}</Text>
              </View>
            </Animated.View>

            {/* Achievement Info */}
            <Animated.View
              style={[
                styles.infoContainer,
                { opacity: animationProgress },
              ]}
            >
              {/* Title */}
              <Text style={styles.title}>{achievement.achievement.title}</Text>

              {/* Description */}
              <Text style={styles.description}>
                {achievement.achievement.description}
              </Text>

              {/* Rarity Badge */}
              <View
                style={[
                  styles.rarityBadge,
                  { backgroundColor: getRarityColor() },
                ]}
                testID="rarity-badge"
              >
                <Text style={styles.rarityText}>
                  {achievement.achievement.rarity.toUpperCase()}
                </Text>
              </View>

              {/* Rewards */}
              <View style={styles.rewardsContainer}>
                {achievement.achievement.rewards.map((reward, index) => (
                  <View key={index} style={styles.rewardItem}>
                    {reward.type === 'xp' && (
                      <>
                        <Ionicons name="diamond" size={16} color={Colors.warning} />
                        <Text style={styles.rewardText}>+{reward.amount} XP</Text>
                      </>
                    )}
                    {reward.type === 'badge' && (
                      <>
                        <Ionicons name="ribbon" size={16} color={Colors.primary} />
                        <Text style={styles.rewardText}>{reward.name}</Text>
                      </>
                    )}
                    {reward.type === 'title' && (
                      <>
                        <Ionicons name="medal" size={16} color={Colors.secondary} />
                        <Text style={styles.rewardText}>{reward.name}</Text>
                      </>
                    )}
                  </View>
                ))}
              </View>

              {/* XP Earned */}
              {achievement.xpEarned > 0 && (
                <View style={styles.xpBonus}>
                  <Text style={styles.xpBonusText}>+{achievement.xpEarned} XP</Text>
                </View>
              )}
            </Animated.View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.actionButton, styles.shareButton]}
                onPress={() => {
                  // Share functionality
                }}
              >
                <Ionicons name="share-social" size={20} color={Colors.primary} />
                <Text style={styles.shareButtonText}>Share</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.continueButton]}
                onPress={handleClose}
              >
                <Text style={styles.continueButtonText}>Continue</Text>
                <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  particle: {
    position: 'absolute',
    width: 8,
    height: 8,
  },
  particleShape: {
    width: '100%',
    height: '100%',
    borderRadius: 4,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 400,
  },
  achievementCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 3,
    ...Shadows.large,
  },
  queueIndicator: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
    marginBottom: Spacing.sm,
  },
  queueText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 16,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  iconRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
  },
  iconText: {
    fontSize: 48,
  },
  infoContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  description: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  rarityBadge: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
  },
  rarityText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  rewardsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },
  rewardText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '500',
    color: Colors.primary,
  },
  xpBonus: {
    backgroundColor: Colors.warning,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
  },
  xpBonusText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  shareButton: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  shareButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
  },
  continueButton: {
    backgroundColor: Colors.primary,
  },
  continueButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
