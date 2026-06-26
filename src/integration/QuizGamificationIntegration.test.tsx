/**
 * Quiz Gamification Integration Test
 *
 * Manual integration test to verify gamification features work correctly
 * with quiz completion flow.
 */

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useQuizGamification } from '@/hooks/useQuizGamification';
import { XPCalculationParams, QuizResult } from '@/types/quizGamification';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

export default function QuizGamificationIntegrationTest() {
  const {
    state,
    loading,
    service,
    xpReward,
    levelUp,
    achievements,
    dailyChallengeCompleted,
    dailyChallenge,
    showGamificationPanel,
    processingGamification,
    processQuizGamification,
    showGamification,
    hideGamificationPanel,
    dismissLevelUp,
    dismissAchievements,
  } = useQuizGamification();

  const [testResults, setTestResults] = useState<string[]>([]);
  const [runningTests, setRunningTests] = useState(false);

  const addTestResult = (message: string, passed: boolean) => {
    setTestResults(prev => [...prev, `${passed ? '✅' : '❌'} ${message}`]);
  };

  const runIntegrationTests = async () => {
    setRunningTests(true);
    setTestResults([]);

    try {
      // Test 1: Service initialization
      addTestResult('Service initialized', state !== null);

      // Test 2: XP Calculation
      const xpParams: XPCalculationParams = {
        quizId: 'test-quiz-1',
        totalQuestions: 10,
        correctAnswers: 8,
        timeSpent: 120,
        difficulty: 'medium',
        currentStreak: 3,
        isPerfectScore: false,
        previousAttempts: 0,
      };

      const quizResult: QuizResult = {
        quizId: 'test-quiz-1',
        score: 80,
        accuracy: 80,
        timeSpent: 120,
        correctAnswers: 8,
        totalQuestions: 10,
        difficulty: 'medium',
        isPerfectScore: false,
        completedAt: new Date().toISOString(),
      };

      await processQuizGamification(xpParams, quizResult);
      addTestResult('Quiz gamification processed', true);

      // Test 3: XP Reward
      setTimeout(() => {
        addTestResult('XP reward awarded', xpReward !== null);
        addTestResult('XP amount calculated', xpReward?.totalXP > 0);
        setRunningTests(false);
      }, 1000);

    } catch (error) {
      addTestResult(`Integration test failed: ${error}`, false);
      setRunningTests(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading gamification service...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Gamification Integration Test</Text>
        <Text style={styles.subtitle}>Manual testing interface</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* State Display */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Current State</Text>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Total XP:</Text>
            <Text style={styles.stateValue}>{state?.totalXP.toLocaleString() || 0}</Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Level:</Text>
            <Text style={styles.stateValue}>{state?.currentLevel || 1}</Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Progress:</Text>
            <Text style={styles.stateValue}>{state?.levelProgress.toFixed(1) || 0}%</Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Streak:</Text>
            <Text style={styles.stateValue}>{state?.currentStreak || 0}</Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Achievements:</Text>
            <Text style={styles.stateValue}>
              {state?.achievements.filter(a => a.unlocked).length || 0} / {state?.achievements.length || 0}
            </Text>
          </View>
        </View>

        {/* Daily Challenge */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Challenge</Text>
          {dailyChallenge ? (
            <View style={styles.challengeCard}>
              <Text style={styles.challengeTitle}>{dailyChallenge.title}</Text>
              <Text style={styles.challengeDescription}>{dailyChallenge.description}</Text>
              <View style={styles.challengeStatus}>
                <Text style={styles.challengeStatusText}>
                  Status: {dailyChallenge.status.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.challengeReward}>+{dailyChallenge.rewards.xp} XP</Text>
            </View>
          ) : (
            <Text style={styles.noData}>No daily challenge available</Text>
          )}
        </View>

        {/* Recent Rewards */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Rewards</Text>
          {xpReward && (
            <View style={styles.rewardCard}>
              <Text style={styles.rewardTitle}>XP Earned</Text>
              <Text style={styles.rewardValue}>+{xpReward.totalXP} XP</Text>
              <Text style={styles.rewardBreakdown}>
                Base: {xpReward.baseXP} + Difficulty: {xpReward.difficultyBonus} + Speed: {xpReward.speedBonus}
              </Text>
            </View>
          )}
          {levelUp && (
            <View style={styles.rewardCard}>
              <Text style={styles.rewardTitle}>Level Up!</Text>
              <Text style={styles.rewardValue}>
                Level {levelUp.previousLevel} → {levelUp.newLevel}
              </Text>
            </View>
          )}
          {achievements.length > 0 && (
            <View style={styles.rewardCard}>
              <Text style={styles.rewardTitle}>Achievements Unlocked</Text>
              {achievements.map((achievement, index) => (
                <Text key={index} style={styles.achievementText}>
                  {achievement.achievement.icon} {achievement.achievement.title}
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* Test Controls */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Integration Tests</Text>
          <TouchableOpacity
            style={[styles.testButton, runningTests && styles.testButtonDisabled]}
            onPress={runIntegrationTests}
            disabled={runningTests}
          >
            <Text style={styles.testButtonText}>
              {runningTests ? 'Running Tests...' : 'Run Integration Tests'}
            </Text>
          </TouchableOpacity>

          <View style={styles.testResults}>
            {testResults.map((result, index) => (
              <Text key={index} style={styles.testResult}>{result}</Text>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    padding: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: Spacing.md,
  },
  section: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  stateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  stateLabel: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  stateValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  challengeCard: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
  },
  challengeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  challengeDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  challengeStatus: {
    backgroundColor: Colors.primaryLight,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  challengeStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  challengeReward: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.warning,
  },
  noData: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontStyle: 'italic',
  },
  rewardCard: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  rewardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  rewardValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  rewardBreakdown: {
    fontSize: 12,
    color: Colors.text.secondary,
  },
  achievementText: {
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  testButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  testButtonDisabled: {
    backgroundColor: Colors.ui.border,
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  testResults: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
  },
  testResult: {
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    fontFamily: 'Courier',
  },
});