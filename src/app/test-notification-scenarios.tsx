/**
 * Notification Test Scenarios Page
 *
 * Comprehensive testing page for all quiz notification scenarios:
 * - Quiz available notifications
 * - Pending quiz reminders
 * - Deadline approaching warnings
 * - Achievement celebrations
 * - Streak milestones
 * - Permission handling
 *
 * Access via: Navigate to /test-notification-scenarios
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Colors } from '@/styles/theme';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleQuizNotifications,
  scheduleAchievementNotification,
  cancelQuizNotifications,
  getNotificationStats,
} from '@/services/quizNotificationService';
import {
  scheduleSmartReminders,
  cancelQuizReminders,
} from '@/services/reminderScheduler';
import {
  onQuizStarted,
  onQuizCompleted,
  onQuizAbandoned,
  onQuizPaused,
} from '@/services/quizNotificationIntegration';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/services/notificationPreferencesService';
import {
  markFirstActionCompleted,
  shouldShowPermissionRequest,
} from '@/services/notificationPermissionManager';

export default function TestNotificationScenariosPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const [testQuizId] = useState('test-quiz-' + Date.now());

  const addResult = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setResults(prev => [`[${timestamp}] ${message}`, ...prev]);
  };

  const clearResults = () => {
    setResults([]);
  };

  // Test 1: Quiz Available Notification
  const testQuizAvailableNotification = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 1: Quiz Available Notification');

      const result = await scheduleQuizNotifications({
        quizId: testQuizId,
        quizTitle: 'Test Quiz - Math Chapter 1',
        quizType: 'topic',
        topicsCovered: ['Algebra', 'Geometry'],
      });

      addResult(`✅ Quiz available: ${result.successful} scheduled, ${result.failed} failed`);
      Alert.alert('Success', `Scheduled ${result.successful} quiz available notifications`);
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 2: Pending Quiz Reminders
  const testPendingReminders = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 2: Pending Quiz Reminders');

      await scheduleSmartReminders(
        testQuizId,
        'Test Quiz - Science',
        'comprehensive',
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
      );

      addResult('✅ Smart reminders scheduled');
      Alert.alert('Success', 'Smart reminders scheduled successfully');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 3: Deadline Approaching Warning
  const testDeadlineWarning = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 3: Deadline Approaching Warning');

      const deadline = new Date(Date.now() + 25 * 60 * 60 * 1000); // 25 hours from now
      const result = await scheduleQuizNotifications({
        quizId: testQuizId,
        quizTitle: 'Test Quiz - History',
        quizType: 'solo',
        deadline,
        remindBeforeDeadline: [24, 6, 1],
      });

      addResult(`✅ Deadline warnings: ${result.successful} scheduled`);
      Alert.alert('Success', `Scheduled ${result.successful} deadline warnings`);
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 4: Achievement Celebration
  const testAchievementCelebration = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 4: Achievement Celebration');

      const result = await scheduleAchievementNotification({
        quizId: testQuizId,
        quizTitle: 'Test Quiz - English',
        quizType: 'solo',
        achievementData: {
          score: 85,
          accuracy: 90,
          streak: 5,
          achievement: 'Great Performance!',
        },
        topicsCovered: ['Literature', 'Writing'],
      });

      if (result.success) {
        addResult('✅ Achievement celebration scheduled');
        Alert.alert('Success', 'Achievement celebration scheduled');
      } else {
        addResult(`❌ Failed: ${result.error}`);
        Alert.alert('Failed', result.error);
      }
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 5: Streak Milestone
  const testStreakMilestone = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 5: Streak Milestone');

      const result = await scheduleAchievementNotification({
        quizId: testQuizId,
        quizTitle: 'Test Quiz - Geography',
        quizType: 'solo',
        achievementData: {
          score: 95,
          accuracy: 100,
          streak: 10, // 10 quizzes in a row!
          achievement: '10 Quiz Streak!',
        },
        topicsCovered: ['Maps', 'Capitals'],
      });

      if (result.success) {
        addResult('✅ Streak milestone scheduled');
        Alert.alert('Success', 'Streak milestone notification scheduled');
      } else {
        addResult(`❌ Failed: ${result.error}`);
        Alert.alert('Failed', result.error);
      }
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 6: Quiz Integration Flow
  const testQuizIntegrationFlow = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 6: Full Quiz Integration Flow');

      // Simulate quiz started
      await onQuizStarted(
        testQuizId,
        'Integration Test Quiz',
        'solo',
        new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
      );
      addResult('✅ Quiz started notification sent');

      // Wait a bit
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Simulate quiz completed
      await onQuizCompleted({
        quizId: testQuizId,
        quizTitle: 'Integration Test Quiz',
        quizType: 'solo',
        score: 88,
        accuracy: 92,
        streak: 3,
        achievement: 'Perfect Score!',
        topicsCovered: ['Math', 'Science'],
      });
      addResult('✅ Quiz completed notification sent');

      Alert.alert('Success', 'Full quiz integration flow completed');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 7: Permission Handling
  const testPermissionHandling = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 7: Permission Handling');

      // Check if should show permission request
      const shouldShow = await shouldShowPermissionRequest();
      addResult(`📋 Should show permission: ${shouldShow}`);

      // Mark first action as completed
      await markFirstActionCompleted('quiz', testQuizId);
      addResult('✅ First action marked as completed');

      // Check again
      const shouldShowAfter = await shouldShowPermissionRequest();
      addResult(`📋 Should show after marking: ${shouldShowAfter}`);

      Alert.alert('Success', `Permission handling test completed. Should show: ${shouldShowAfter}`);
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 8: Notification Preferences
  const testNotificationPreferences = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 8: Notification Preferences');

      // Get current preferences
      const currentPrefs = await getNotificationPreferences();
      addResult(`📋 Current prefs: ${JSON.stringify(currentPrefs, null, 2)}`);

      // Update preferences
      await updateNotificationPreferences({
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
      });
      addResult('✅ Preferences updated');

      // Get updated preferences
      const updatedPrefs = await getNotificationPreferences();
      addResult(`📋 Updated prefs: ${JSON.stringify(updatedPrefs, null, 2)}`);

      Alert.alert('Success', 'Notification preferences test completed');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 9: Cancel Notifications
  const testCancelNotifications = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 9: Cancel Notifications');

      await cancelQuizNotifications(testQuizId);
      await cancelQuizReminders(testQuizId);

      addResult('✅ All notifications cancelled');
      Alert.alert('Success', 'All notifications cancelled successfully');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 10: Notification Stats
  const testNotificationStats = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 10: Notification Statistics');

      const stats = getNotificationStats();
      addResult(`📊 Total notifications: ${stats.total}`);
      addResult(`📊 By type: ${JSON.stringify(stats.byType)}`);
      addResult(`📊 By quiz: ${JSON.stringify(stats.byQuiz)}`);

      Alert.alert('Stats', `Total: ${stats.total} notifications`);
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 11: Direct Local Notification
  const testDirectLocalNotification = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 11: Direct Local Notification');

      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🧪 Test Notification',
          body: 'This is a direct test notification',
          data: { test: true },
          sound: 'default',
        },
        trigger: { seconds: 1, channelId: 'default' },
      });

      addResult('✅ Direct notification scheduled (will appear in 1 second)');
      Alert.alert('Success', 'Direct notification scheduled');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 12: Reset All Data
  const testResetAllData = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 12: Reset All Test Data');

      // Cancel notifications
      await cancelQuizNotifications(testQuizId);
      await cancelQuizReminders(testQuizId);

      // Clear storage
      await AsyncStorage.removeItem('@notification_permissions');
      await AsyncStorage.removeItem('@notification_preferences');
      await AsyncStorage.removeItem('@quiz_scheduled_notifications');
      await AsyncStorage.removeItem('@has_completed_quiz_before');

      addResult('✅ All test data reset');
      Alert.alert('Success', 'All test data has been reset');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notification Test Scenarios</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🧪 Notification Tests</Text>
          <Text style={styles.infoText}>Test Quiz ID: {testQuizId}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📚 Quiz Notifications</Text>
          <TouchableOpacity style={styles.button} onPress={testQuizAvailableNotification} disabled={loading}>
            <Text style={styles.buttonText}>Test Quiz Available</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testPendingReminders} disabled={loading}>
            <Text style={styles.buttonText}>Test Pending Reminders</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testDeadlineWarning} disabled={loading}>
            <Text style={styles.buttonText}>Test Deadline Warning</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎉 Achievement Notifications</Text>
          <TouchableOpacity style={[styles.button, styles.successButton]} onPress={testAchievementCelebration} disabled={loading}>
            <Text style={styles.buttonText}>Test Achievement</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.successButton]} onPress={testStreakMilestone} disabled={loading}>
            <Text style={styles.buttonText}>Test Streak Milestone</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔄 Integration Flow</Text>
          <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={testQuizIntegrationFlow} disabled={loading}>
            <Text style={styles.buttonText}>Test Full Flow</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testPermissionHandling} disabled={loading}>
            <Text style={styles.buttonText}>Test Permissions</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Settings & Management</Text>
          <TouchableOpacity style={styles.button} onPress={testNotificationPreferences} disabled={loading}>
            <Text style={styles.buttonText}>Test Preferences</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testNotificationStats} disabled={loading}>
            <Text style={styles.buttonText}>Test Statistics</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testDirectLocalNotification} disabled={loading}>
            <Text style={styles.buttonText}>Test Direct Notification</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.warningButton]} onPress={testCancelNotifications} disabled={loading}>
            <Text style={styles.buttonText}>Cancel Notifications</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.dangerButton]} onPress={testResetAllData} disabled={loading}>
            <Text style={styles.buttonText}>Reset All Data</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.resultsHeader}>
            <Text style={styles.sectionTitle}>📋 Test Results</Text>
            <TouchableOpacity onPress={clearResults}>
              <Text style={styles.clearButton}>Clear</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.resultsContainer} nestedScrollEnabled>
            {results.length === 0 ? (
              <Text style={styles.noResults}>No tests run yet</Text>
            ) : (
              results.map((result, index) => (
                <Text key={index} style={styles.resultText}>
                  {result}
                </Text>
              ))
            )}
          </ScrollView>
        </View>

        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Running test...</Text>
          </View>
        )}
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
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    marginRight: 16,
  },
  backButtonText: {
    fontSize: 16,
    color: Colors.primary,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: Colors.background.secondary,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: 8,
  },
  button: {
    backgroundColor: Colors.primary,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
  },
  successButton: {
    backgroundColor: '#10B981',
  },
  warningButton: {
    backgroundColor: '#F59E0B',
  },
  dangerButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clearButton: {
    fontSize: 14,
    color: Colors.primary,
  },
  resultsContainer: {
    maxHeight: 300,
    backgroundColor: Colors.background.primary,
    borderRadius: 8,
    padding: 12,
  },
  noResults: {
    fontSize: 14,
    color: Colors.text.tertiary,
    fontStyle: 'italic',
  },
  resultText: {
    fontSize: 12,
    color: Colors.text.secondary,
    fontFamily: 'monospace',
    marginBottom: 4,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
});