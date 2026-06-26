/**
 * Quiz Gamification Panel Component
 *
 * Full-screen panel showing detailed gamification stats including:
 * - XP history and transactions
 * - Achievements and progress
 * - Daily challenges
 * - Stats overview
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { QuizGamificationState, QuizAchievement, DailyChallenge, XPTransaction } from '@/types/quizGamification';
import { formatTimeRemaining } from '@/utils/quizGamification';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface QuizGamificationPanelProps {
  visible: boolean;
  state: QuizGamificationState;
  onClose: () => void;
  onStartChallenge?: (challengeId: string) => void;
  onViewAchievement?: (achievementId: string) => void;
}

export default function QuizGamificationPanel({
  visible,
  state,
  onClose,
  onStartChallenge,
  onViewAchievement,
}: QuizGamificationPanelProps) {
  const [selectedTab, setSelectedTab] = useState<'overview' | 'achievements' | 'challenges' | 'history'>('overview');

  const renderOverviewTab = () => (
    <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
      {/* Level Progress */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Level Progress</Text>
        <View style={styles.levelProgressContainer}>
          <View style={styles.levelNumberContainer}>
            <Text style={styles.levelNumber}>{state.currentLevel}</Text>
            <Text style={styles.levelLabel}>Current Level</Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${state.levelProgress}%` },
                ]}
              />
            </View>
            <Text style={styles.progressText}>{Math.round(state.levelProgress)}%</Text>
          </View>
        </View>
        <View style={styles.xpSummary}>
          <View style={styles.xpSummaryItem}>
            <Text style={styles.xpSummaryLabel}>Total XP</Text>
            <Text style={styles.xpSummaryValue}>{state.totalXP.toLocaleString()}</Text>
          </View>
          <View style={styles.xpSummaryItem}>
            <Text style={styles.xpSummaryLabel}>Next Level</Text>
            <Text style={styles.xpSummaryValue}>{((state.currentLevel + 1) * 500 - state.totalXP).toLocaleString()} XP</Text>
          </View>
        </View>
      </View>

      {/* Stats Overview */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Ionicons name="trophy" size={24} color={Colors.primary} />
            <Text style={styles.statValue}>{state.totalQuizzesCompleted}</Text>
            <Text style={styles.statLabel}>Quizzes</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
            <Text style={styles.statValue}>{Math.round(state.averageAccuracy)}%</Text>
            <Text style={styles.statLabel}>Accuracy</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="flame" size={24} color="#FF6B35" />
            <Text style={styles.statValue}>{state.currentStreak}</Text>
            <Text style={styles.statLabel}>Streak</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="time" size={24} color={Colors.warning} />
            <Text style={styles.statValue}>{Math.round(state.totalTimeSpent / 60)}m</Text>
            <Text style={styles.statLabel}>Time</Text>
          </View>
        </View>
      </View>

      {/* Recent Achievements */}
      {state.recentlyUnlocked.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recently Unlocked</Text>
          {state.recentlyUnlocked.map((unlock) => (
            <View key={unlock.achievement.id} style={styles.achievementItem}>
              <Text style={styles.achievementIcon}>{unlock.achievement.icon}</Text>
              <View style={styles.achievementInfo}>
                <Text style={styles.achievementTitle}>{unlock.achievement.title}</Text>
                <Text style={styles.achievementDescription}>{unlock.achievement.description}</Text>
              </View>
              <View style={styles.achievementReward}>
                <Text style={styles.xpRewardText}>+{unlock.xpEarned} XP</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );

  const renderAchievementsTab = () => (
    <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
      <View style={styles.achievementsHeader}>
        <Text style={styles.achievementsTitle}>
          {state.achievements.filter((a) => a.unlocked).length} / {state.achievements.length} Unlocked
        </Text>
      </View>

      {state.achievements.map((achievement) => (
        <TouchableOpacity
          key={achievement.id}
          style={[
            styles.achievementCard,
            !achievement.unlocked && styles.achievementCardLocked,
          ]}
          onPress={() => onViewAchievement?.(achievement.id)}
          disabled={!achievement.unlocked}
        >
          <View style={styles.achievementIconContainer}>
            <Text style={styles.achievementIconLarge}>{achievement.icon}</Text>
            {!achievement.unlocked && (
              <View style={styles.lockOverlay}>
                <Ionicons name="lock-closed" size={20} color={Colors.text.secondary} />
              </View>
            )}
          </View>

          <View style={styles.achievementDetails}>
            <Text style={[
              styles.achievementTitleLarge,
              !achievement.unlocked && styles.achievementTitleLocked,
            ]}>
              {achievement.title}
            </Text>
            <Text style={styles.achievementDescription}>{achievement.description}</Text>

            {!achievement.unlocked && achievement.progress.required > 1 && (
              <View style={styles.progressContainer}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${achievement.progress.percentage}%` },
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>
                  {achievement.progress.current}/{achievement.progress.required}
                </Text>
              </View>
            )}

            <View style={styles.achievementRewards}>
              {achievement.rewards.map((reward, index) => (
                <View key={index} style={styles.rewardBadge}>
                  <Text style={styles.rewardText}>
                    {reward.type === 'xp' && `+${reward.amount} XP`}
                    {reward.type === 'badge' && reward.name}
                    {reward.type === 'title' && `Title: ${reward.name}`}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {achievement.unlocked && (
            <View style={styles.rarityBadge}>
              <Text style={[
                styles.rarityText,
                achievement.rarity === 'legendary' && styles.rarityLegendary,
                achievement.rarity === 'epic' && styles.rarityEpic,
                achievement.rarity === 'rare' && styles.rarityRare,
              ]}>
                {achievement.rarity.toUpperCase()}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderChallengesTab = () => (
    <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
      {/* Daily Challenge */}
      {state.dailyChallenge ? (
        <View style={styles.card}>
          <View style={styles.challengeHeader}>
            <Text style={styles.cardTitle}>Daily Challenge</Text>
            <Text style={styles.challengeTimer}>
              {formatTimeRemaining(getChallengeTimeRemaining(state.dailyChallenge))}
            </Text>
          </View>

          <View style={styles.challengeCard}>
            <View style={[
              styles.challengeBadge,
              state.dailyChallenge.difficulty === 'easy' && styles.challengeBadgeEasy,
              state.dailyChallenge.difficulty === 'medium' && styles.challengeBadgeMedium,
              state.dailyChallenge.difficulty === 'hard' && styles.challengeBadgeHard,
            ]}>
              <Text style={styles.challengeDifficulty}>
                {state.dailyChallenge.difficulty.toUpperCase()}
              </Text>
            </View>

            <Text style={styles.challengeTitle}>{state.dailyChallenge.title}</Text>
            <Text style={styles.challengeDescription}>{state.dailyChallenge.description}</Text>

            {state.dailyChallenge.status === 'completed' ? (
              <View style={styles.challengeCompleted}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
                <Text style={styles.challengeCompletedText}>Completed!</Text>
              </View>
            ) : state.dailyChallenge.status === 'expired' ? (
              <View style={styles.challengeExpired}>
                <Ionicons name="close-circle" size={24} color={Colors.warning} />
                <Text style={styles.challengeExpiredText}>Expired</Text>
              </View>
            ) : (
              <View style={styles.challengeAction}>
                {state.dailyChallenge.status === 'available' ? (
                  <TouchableOpacity
                    style={styles.startButton}
                    onPress={() => onStartChallenge?.(state.dailyChallenge!.id)}
                  >
                    <Text style={styles.startButtonText}>Start Challenge</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.inProgressBadge}>
                    <Text style={styles.inProgressText}>In Progress</Text>
                  </View>
                )}

                <View style={styles.challengeRewards}>
                  <Text style={styles.challengeRewardText}>+{state.dailyChallenge.rewards.xp} XP</Text>
                  {state.dailyChallenge.rewards.achievements && state.dailyChallenge.rewards.achievements.length > 0 && (
                    <Text style={styles.challengeRewardText}>
                      +{state.dailyChallenge.rewards.achievements.length} Achievement
                      {state.dailyChallenge.rewards.achievements.length > 1 ? 's' : ''}
                    </Text>
                  )}
                </View>
              </View>
            )}

            {state.dailyChallenge.status === 'in_progress' && (
              <View style={styles.challengeProgress}>
                <Text style={styles.challengeProgressLabel}>Progress</Text>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(
                          (state.dailyChallenge.progress.completedQuizzes / state.dailyChallenge.progress.requiredQuizzes) * 100,
                          100
                        )}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.challengeProgressText}>
                  {state.dailyChallenge.progress.completedQuizzes} / {state.dailyChallenge.progress.requiredQuizzes}
                </Text>
              </View>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No Daily Challenge</Text>
          <Text style={styles.cardDescription}>Check back tomorrow for a new challenge!</Text>
        </View>
      )}

      {/* Challenge History */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Challenge History</Text>
        <View style={styles.historyStats}>
          <View style={styles.historyStatItem}>
            <Text style={styles.historyStatValue}>{state.challengeHistory.totalCompleted}</Text>
            <Text style={styles.historyStatLabel}>Total Completed</Text>
          </View>
          <View style={styles.historyStatItem}>
            <Text style={styles.historyStatValue}>{state.challengeHistory.streak}</Text>
            <Text style={styles.historyStatLabel}>Current Streak</Text>
          </View>
          <View style={styles.historyStatItem}>
            <Text style={styles.historyStatValue}>{state.challengeHistory.bestStreak}</Text>
            <Text style={styles.historyStatLabel}>Best Streak</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  const renderHistoryTab = () => (
    <ScrollView style={styles.tabContent} contentContainerStyle={{ paddingBottom: Spacing.xl }}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>XP History</Text>
        {state.xpHistory.length > 0 ? (
          state.xpHistory.slice().reverse().map((transaction) => (
            <View key={transaction.id} style={styles.transactionItem}>
              <View style={styles.transactionIcon}>
                <Ionicons
                  name={
                    transaction.source === 'quiz'
                      ? 'book'
                      : transaction.source === 'achievement'
                      ? 'trophy'
                      : transaction.source === 'challenge'
                      ? 'star'
                      : 'gift'
                  }
                  size={20}
                  color={Colors.primary}
                />
              </View>
              <View style={styles.transactionDetails}>
                <Text style={styles.transactionDescription}>{transaction.description}</Text>
                <Text style={styles.transactionDate}>
                  {new Date(transaction.timestamp).toLocaleDateString()}
                </Text>
              </View>
              <View style={styles.transactionAmount}>
                <Text style={[
                  styles.transactionAmountText,
                  transaction.amount > 0 && styles.transactionAmountPositive,
                ]}>
                  {transaction.amount > 0 ? '+' : ''}{transaction.amount} XP
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No XP transactions yet</Text>
        )}
      </View>
    </ScrollView>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Gamification</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'overview' && styles.tabActive]}
            onPress={() => setSelectedTab('overview')}
          >
            <Text style={[styles.tabText, selectedTab === 'overview' && styles.tabTextActive]}>
              Overview
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'achievements' && styles.tabActive]}
            onPress={() => setSelectedTab('achievements')}
          >
            <Text style={[styles.tabText, selectedTab === 'achievements' && styles.tabTextActive]}>
              Achievements
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'challenges' && styles.tabActive]}
            onPress={() => setSelectedTab('challenges')}
          >
            <Text style={[styles.tabText, selectedTab === 'challenges' && styles.tabTextActive]}>
              Challenges
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'history' && styles.tabActive]}
            onPress={() => setSelectedTab('history')}
          >
            <Text style={[styles.tabText, selectedTab === 'history' && styles.tabTextActive]}>
              History
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        {selectedTab === 'overview' && renderOverviewTab()}
        {selectedTab === 'achievements' && renderAchievementsTab()}
        {selectedTab === 'challenges' && renderChallengesTab()}
        {selectedTab === 'history' && renderHistoryTab()}
      </View>
    </Modal>
  );
}

const getChallengeTimeRemaining = (challenge: DailyChallenge): number => {
  const now = new Date().getTime();
  const expiresAt = new Date(challenge.expiresAt).getTime();
  return Math.max(0, Math.floor((expiresAt - now) / 1000));
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  headerSpacer: {
    width: 40,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '500',
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  tabContent: {
    flex: 1,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  cardTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  cardDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  levelProgressContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  levelNumberContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  levelNumber: {
    ...Typography.display,
    fontSize: 48,
    fontWeight: '700',
    color: Colors.primary,
  },
  levelLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: Spacing.lg,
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
    backgroundColor: Colors.primary,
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
  xpSummary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  xpSummaryItem: {
    alignItems: 'center',
  },
  xpSummaryLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  xpSummaryValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.warning,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  statValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },
  statLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  achievementsHeader: {
    padding: Spacing.md,
  },
  achievementsTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  achievementCard: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.small,
  },
  achievementCardLocked: {
    opacity: 0.6,
    backgroundColor: Colors.background.primary,
  },
  achievementIconContainer: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    marginRight: Spacing.md,
    position: 'relative',
  },
  achievementIconLarge: {
    fontSize: 32,
  },
  lockOverlay: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: BorderRadius.md,
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementDetails: {
    flex: 1,
  },
  achievementTitleLarge: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  achievementTitleLocked: {
    color: Colors.text.secondary,
  },
  achievementDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  achievementRewards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: Spacing.sm,
  },
  rewardBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.xs,
  },
  rewardText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '500',
    color: Colors.primary,
  },
  rarityBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
  },
  rarityText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
  },
  rarityLegendary: {
    color: Colors.warning,
  },
  rarityEpic: {
    color: '#9B59B6',
  },
  rarityRare: {
    color: '#3498DB',
  },
  challengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  challengeTimer: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '500',
  },
  challengeCard: {
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  challengeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  challengeBadgeEasy: {
    backgroundColor: '#D1FAE5',
  },
  challengeBadgeMedium: {
    backgroundColor: '#FEF3C7',
  },
  challengeBadgeHard: {
    backgroundColor: '#FEE2E2',
  },
  challengeDifficulty: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
  },
  challengeTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  challengeDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
  },
  challengeCompleted: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    backgroundColor: '#D1FAE5',
    borderRadius: BorderRadius.md,
  },
  challengeCompletedText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.secondary,
    marginLeft: Spacing.sm,
  },
  challengeExpired: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    backgroundColor: '#FEE2E2',
    borderRadius: BorderRadius.md,
  },
  challengeExpiredText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.warning,
    marginLeft: Spacing.sm,
  },
  challengeAction: {
    marginTop: Spacing.sm,
  },
  startButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  startButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  inProgressBadge: {
    backgroundColor: Colors.primaryLight,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  inProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  challengeRewards: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  challengeRewardText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '500',
    color: Colors.warning,
    marginHorizontal: Spacing.sm,
  },
  challengeProgress: {
    marginTop: Spacing.md,
  },
  challengeProgressLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  challengeProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
  historyStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  historyStatItem: {
    alignItems: 'center',
  },
  historyStatValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.primary,
  },
  historyStatLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.sm,
  },
  transactionDetails: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  transactionDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  transactionDate: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  transactionAmount: {
    marginLeft: Spacing.sm,
  },
  transactionAmountText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  transactionAmountPositive: {
    color: Colors.secondary,
  },
  emptyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    padding: Spacing.xl,
  },
  achievementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  achievementIcon: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  achievementDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  achievementReward: {
    marginLeft: Spacing.sm,
  },
  xpRewardText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.warning,
  },
});
