/**
 * Gamification Display
 *
 * Shows XP, level, streak, and achievements like Duolingo.
 */

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useGamification, ALL_ACHIEVEMENTS } from '@/context/GamificationContext';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

export default function GamificationDisplay() {
  const { state, addXP } = useGamification();
  const { totalXP, currentLevel, levelProgress, dailyStreak } = state;

  const unlockedAchievements = state.achievements.filter((a) => a.unlocked);

  return (
    <View style={styles.container}>
      {/* XP Bar - Main progress indicator */}
      <View style={styles.xpContainer}>
        <View style={styles.xpLabel}>
          <Text style={styles.xpText}>XP</Text>
          <Text style={styles.xpCount}>{totalXP}</Text>
        </View>

        {/* Level indicator */}
        <View style={styles.levelContainer}>
          <Text style={styles.levelText}>Level {currentLevel}</Text>
          <View style={styles.xpBarBackground}>
            <View style={[styles.xpBar, { width: `${levelProgress}%` }]} />
          </View>
        </View>

        {/* XP to next level */}
        <Text style={styles.nextLevelText}>
          {(500 - (totalXP % 500))} XP to Level {currentLevel + 1}
        </Text>
      </View>

      {/* Streak Display with Fire Animation */}
      {dailyStreak > 0 && (
        <View style={[styles.streakCard, dailyStreak >= 3 && styles.streakCardBurning]}>
          <TouchableOpacity
            style={styles.streakContent}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            activeOpacity={0.9}
          >
            <Text style={[styles.streakIcon, dailyStreak >= 3 && styles.streakIconBurning]}>🔥</Text>
            <View style={styles.streakInfo}>
              <Text style={styles.streakNumber}>{dailyStreak}</Text>
              <Text style={styles.streakLabel}>day streak</Text>
            </View>
            <Text style={styles.streakEmoji}>
              {dailyStreak >= 7 ? '💪' : dailyStreak >= 3 ? '🌟' : ''}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Achievements */}
      {unlockedAchievements.length > 0 && (
        <View style={styles.achievementsSection}>
          <Text style={styles.achievementsTitle}>Achievements</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.achievementsScroll}
            contentContainerStyle={{ paddingHorizontal: Spacing.md }}
          >
            {unlockedAchievements.map((achievement) => (
              <View key={achievement.id} style={styles.achievementBadge}>
                <Text style={styles.achievementIcon}>{achievement.icon}</Text>
                <Text style={styles.achievementTitle}>{achievement.title}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
  },
  xpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
  },
  xpLabel: {
    alignItems: 'center',
  },
  xpText: {
    ...Typography.display,
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  xpCount: {
    ...Typography.display,
    fontSize: 24,
    color: Colors.primary,
    fontWeight: '700',
  },
  levelContainer: {
    flex: 1,
    alignItems: 'center',
    marginLeft: Spacing.lg,
  },
  levelText: {
    ...Typography.body,
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    fontWeight: '600',
  },
  xpBarBackground: {
    width: '100%',
    height: 8,
    backgroundColor: Colors.ui.border,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  xpBar: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
  },
  nextLevelText: {
    ...Typography.body,
    fontSize: 11,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginLeft: Spacing.md,
  },
  streakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
    backgroundColor: '#1A1A1A' + '10',
    marginHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    shadowColor: Colors.ui.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  streakCardBurning: {
    backgroundColor: '#FF6B35',
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  streakContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  streakIcon: {
    fontSize: 24,
  },
  streakIconBurning: {
    fontSize: 28,
    textShadowColor: '#FF6B35',
    textShadowOffset: { width: 0, height: 2 },
  },
  streakInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  streakNumber: {
    ...Typography.display,
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  streakLabel: {
    ...Typography.body,
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  streakEmoji: {
    fontSize: 20,
    marginLeft: Spacing.xs,
  },
  achievementsSection: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  achievementsTitle: {
    ...Typography.body,
    fontSize: 13,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  achievementsScroll: {
    flexDirection: 'row',
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginRight: Spacing.sm,
    gap: Spacing.xs,
  },
  achievementIcon: {
    fontSize: 18,
  },
  achievementTitle: {
    ...Typography.body,
    fontSize: 13,
    color: Colors.text.primary,
    fontWeight: '600',
  },
});
