/**
 * Notification Test Scenarios Page
 *
 * Comprehensive testing page for notification scenarios:
 * - Pending quiz reminders (reminder scheduler)
 * - Permission handling
 * - Notification preferences sync
 * - Direct local notifications
 *
 * DEV-ONLY: unreachable in production builds (guarded by __DEV__).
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
import { useRouter, Redirect } from 'expo-router';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleSmartReminders,
  cancelQuizReminders,
} from '@/services/reminderScheduler';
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

  // Gate the entire dev-only test screen out of production builds.
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  const addResult = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setResults(prev => [`[${timestamp}] ${message}`, ...prev]);
  };

  const clearResults = () => {
    setResults([]);
  };

  // Test 1: Pending Quiz Reminders
  const testPendingReminders = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 1: Pending Quiz Reminders');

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

  // Test 2: Permission Handling
  const testPermissionHandling = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 2: Permission Handling');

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

  // Test 3: Notification Preferences (exercises the backend sync path)
  const testNotificationPreferences = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 3: Notification Preferences');

      // Get current preferences
      const currentPrefs = await getNotificationPreferences();
      addResult(`📋 Current prefs: ${JSON.stringify(currentPrefs, null, 2)}`);

      // Update preferences (this also fires a best-effort PATCH to the backend)
      await updateNotificationPreferences({
        enabled: true,
        quizNotifications: {
          quizAvailable: true,
          pendingReminders: true,
          deadlineWarnings: true,
          achievementCelebrations: true,
        },
      });
      addResult('✅ Preferences updated (backend sync attempted)');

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

  // Test 4: Direct Local Notification
  const testDirectLocalNotification = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 4: Direct Local Notification');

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

  // Test 5: Cancel Notifications (uses the surviving reminderScheduler only)
  const testCancelNotifications = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 5: Cancel Notifications');

      await cancelQuizReminders(testQuizId);

      addResult('✅ Reminder notifications cancelled');
      Alert.alert('Success', 'Reminder notifications cancelled successfully');
    } catch (error: any) {
      addResult(`❌ Error: ${error.message}`);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test 6: Reset All Data
  const testResetAllData = async () => {
    try {
      setLoading(true);
      addResult('🧪 Test 6: Reset All Test Data');

      // Cancel reminders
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
          <Text style={styles.sectionTitle}>📚 Reminders</Text>
          <TouchableOpacity style={styles.button} onPress={testPendingReminders} disabled={loading}>
            <Text style={styles.buttonText}>Test Pending Reminders</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.warningButton]} onPress={testCancelNotifications} disabled={loading}>
            <Text style={styles.buttonText}>Cancel Reminders</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔄 Integration & Permissions</Text>
          <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={testPermissionHandling} disabled={loading}>
            <Text style={styles.buttonText}>Test Permissions</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={testDirectLocalNotification} disabled={loading}>
            <Text style={styles.buttonText}>Test Direct Notification</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚙️ Settings & Management</Text>
          <TouchableOpacity style={styles.button} onPress={testNotificationPreferences} disabled={loading}>
            <Text style={styles.buttonText}>Test Preferences (sync)</Text>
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
