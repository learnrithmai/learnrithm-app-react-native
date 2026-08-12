/**
 * Level Up Celebration Modal Component
 *
 * Celebratory modal shown when user levels up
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
import { LevelUpCelebration } from '@/types/quizGamification';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface LevelUpCelebrationModalProps {
  visible: boolean;
  levelUp: LevelUpCelebration;
  onClose: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
}

export default function LevelUpCelebrationModal({
  visible,
  levelUp,
  onClose,
  autoClose = true,
  autoCloseDelay = 4000,
}: LevelUpCelebrationModalProps) {
  const [levelAnimation] = useState(new Animated.Value(0));
  const [xpAnimation] = useState(new Animated.Value(0));
  const [particleAnimation] = useState(new Animated.Value(0));
  const [glowAnimation] = useState(new Animated.Value(0));
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (visible) {
      // Reset animations
      levelAnimation.setValue(0);
      xpAnimation.setValue(0);
      particleAnimation.setValue(0);
      glowAnimation.setValue(0);

      // Start entrance animations
      Animated.sequence([
        Animated.timing(levelAnimation, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(xpAnimation, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]).start();

      // Particle effects
      const particleLoop = Animated.loop(
        Animated.timing(particleAnimation, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      );
      particleLoop.start();

      // Glow effect
      const glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      glowLoop.start();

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
        particleLoop.stop();
        glowLoop.stop();
      };
    }
  }, [visible, autoClose, autoCloseDelay, particleAnimation, glowAnimation]);

  const handleClose = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    // Exit animation
    Animated.sequence([
      Animated.timing(levelAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  const getAnimationTypeColor = () => {
    switch (levelUp.animationType) {
      case 'legendary':
        return '#F59E0B'; // Gold
      case 'epic':
        return '#9B59B6'; // Purple
      default:
        return '#3498DB'; // Blue
    }
  };

  if (!levelUp) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      testID="level-up-modal"
    >
      {/* Backdrop */}
      <View style={styles.backdrop}>
        {/* Enhanced particles for epic/legendary */}
        {levelUp.animationType !== 'standard' &&
          [...Array(levelUp.animationType === 'legendary' ? 40 : 25)].map((_, index) => (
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
                        outputRange: [0, SCREEN_HEIGHT * 0.4],
                      }),
                    },
                    {
                      translateX: particleAnimation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, (Math.random() - 0.5) * 150],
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
              <View
                style={[
                  styles.particleShape,
                  {
                    backgroundColor: getAnimationTypeColor(),
                  },
                ]}
              />
            </Animated.View>
          ))}

        {/* Level Up Card */}
        <Animated.View
          style={[
            styles.cardContainer,
            {
              transform: [{ scale: levelAnimation }],
            },
          ]}
        >
          <View
            style={[
              styles.levelUpCard,
              levelUp.animationType === 'epic' && styles.levelUpCardEpic,
              levelUp.animationType === 'legendary' && styles.levelUpCardLegendary,
            ]}
          >
            {/* Glow effect */}
            {levelUp.animationType !== 'standard' && (
              <Animated.View
                style={[
                  styles.glowEffect,
                  {
                    opacity: glowAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.3, 0.6],
                    }),
                    backgroundColor: getAnimationTypeColor(),
                  },
                ]}
              />
            )}

            {/* Close Button */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}
            >
              <Ionicons name="close" size={24} color={Colors.text.secondary} />
            </TouchableOpacity>

            {/* Animation Type Badge */}
            <View
              style={[
                styles.animationBadge,
                { backgroundColor: getAnimationTypeColor() },
              ]}
              testID={`animation-${levelUp.animationType}`}
            >
              <Text style={styles.animationBadgeText}>
                {levelUp.animationType.toUpperCase()}
              </Text>
            </View>

            {/* Level Display */}
            <View style={styles.levelDisplay}>
              <Animated.Text
                style={[
                  styles.previousLevel,
                  {
                    opacity: levelAnimation.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 0.5],
                    }),
                  },
                ]}
              >
                {levelUp.previousLevel}
              </Animated.Text>

              <View style={styles.levelArrow}>
                <Ionicons name="arrow-up" size={32} color={getAnimationTypeColor()} />
              </View>

              <Animated.Text
                style={[
                  styles.newLevel,
                  {
                    opacity: levelAnimation,
                    transform: [
                      {
                        scale: levelAnimation.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.5, 1.2],
                        }),
                      },
                    ],
                  },
                ]}
                testID="new-level-display"
              >
                {levelUp.newLevel}
              </Animated.Text>
            </View>

            {/* Title */}
            <Animated.Text
              style={[
                styles.title,
                { opacity: levelAnimation },
              ]}
            >
              LEVEL UP!
            </Animated.Text>

            {/* XP Information */}
            <Animated.View
              style={[
                styles.xpContainer,
                { opacity: xpAnimation },
              ]}
            >
              <View style={styles.xpItem}>
                <Text style={styles.xpLabel}>Total XP</Text>
                <Text style={styles.xpValue}>{levelUp.totalXP.toLocaleString()}</Text>
              </View>

              <View style={styles.xpDivider} />

              <View style={styles.xpItem}>
                <Text style={styles.xpLabel}>Next Level</Text>
                <Text style={styles.xpValue}>
                  {(levelUp.xpForNextLevel - levelUp.totalXP).toLocaleString()} XP
                </Text>
              </View>
            </Animated.View>

            {/* Progress Bar */}
            <Animated.View
              style={[
                styles.progressContainer,
                { opacity: xpAnimation },
              ]}
            >
              <View style={styles.progressBar}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${levelUp.progressPercentage}%`,
                      backgroundColor: getAnimationTypeColor(),
                    },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>{Math.round(levelUp.progressPercentage)}%</Text>
            </Animated.View>

            {/* Rewards Section */}
            {levelUp.rewards.length > 0 && (
              <Animated.View
                style={[
                  styles.rewardsSection,
                  { opacity: xpAnimation },
                ]}
              >
                <Text style={styles.rewardsTitle}>Rewards Unlocked</Text>

                {levelUp.rewards.map((reward, index) => (
                  <View key={index} style={styles.rewardItem}>
                    <View style={styles.rewardIcon}>
                      {reward.type === 'badge' && <Ionicons name="ribbon" size={24} color={getAnimationTypeColor()} />}
                      {reward.type === 'title' && <Ionicons name="medal" size={24} color={getAnimationTypeColor()} />}
                      {reward.type === 'color' && <Ionicons name="color-palette" size={24} color={getAnimationTypeColor()} />}
                      {reward.type === 'powerup' && <Ionicons name="flash" size={24} color={getAnimationTypeColor()} />}
                    </View>

                    <View style={styles.rewardDetails}>
                      <Text style={styles.rewardName}>{reward.name}</Text>
                      <Text style={styles.rewardDescription}>{reward.description}</Text>
                    </View>

                    <View
                      style={[
                        styles.rarityBadge,
                        {
                          backgroundColor:
                            reward.rarity === 'legendary'
                              ? '#F59E0B'
                              : reward.rarity === 'epic'
                              ? '#9B59B6'
                              : reward.rarity === 'rare'
                              ? '#3498DB'
                              : '#95A5A6',
                        },
                      ]}
                    >
                      <Text style={styles.rarityBadgeText}>{reward.rarity}</Text>
                    </View>
                  </View>
                ))}
              </Animated.View>
            )}

            {/* Continue Button */}
            <TouchableOpacity
              style={[styles.continueButton, { backgroundColor: getAnimationTypeColor() }]}
              onPress={handleClose}
              testID="continue-button"
            >
              <Text style={styles.continueButtonText}>Continue</Text>
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  particle: {
    position: 'absolute',
    width: 10,
    height: 10,
  },
  particleShape: {
    width: '100%',
    height: '100%',
    borderRadius: 5,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 450,
  },
  levelUpCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 2,
    borderColor: Colors.primary,
    ...Shadows.large,
    position: 'relative',
    overflow: 'hidden',
  },
  levelUpCardEpic: {
    borderWidth: 3,
    borderColor: '#9B59B6',
  },
  levelUpCardLegendary: {
    borderWidth: 4,
    borderColor: '#F59E0B',
  },
  glowEffect: {
    position: 'absolute',
    top: -50,
    left: -50,
    right: -50,
    bottom: -50,
    borderRadius: BorderRadius.xl,
    opacity: 0.3,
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
    zIndex: 1,
  },
  animationBadge: {
    alignSelf: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.lg,
  },
  animationBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  levelDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  previousLevel: {
    ...Typography.display,
    fontSize: 48,
    fontWeight: '300',
    color: Colors.text.secondary,
  },
  levelArrow: {
    marginHorizontal: Spacing.lg,
  },
  newLevel: {
    ...Typography.display,
    fontSize: 72,
    fontWeight: '700',
    color: Colors.primary,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.epic,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    letterSpacing: 2,
  },
  xpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.lg,
  },
  xpItem: {
    alignItems: 'center',
  },
  xpLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  xpValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.warning,
  },
  xpDivider: {
    width: 1,
    backgroundColor: Colors.ui.border,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    minWidth: 40,
  },
  rewardsSection: {
    marginBottom: Spacing.lg,
  },
  rewardsTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  rewardIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.md,
  },
  rewardDetails: {
    flex: 1,
  },
  rewardName: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  rewardDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  rarityBadge: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  rarityBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  continueButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: '#FFFFFF',
    marginRight: Spacing.xs,
  },
});
