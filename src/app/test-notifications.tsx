/**
 * Notification Test Screen
 *
 * A comprehensive test screen for OneSignal push notifications.
 * Access this screen at /test-notifications during development.
 *
 * Features:
 * - Test OneSignal initialization and status
 * - Request and check notification permissions
 * - Display device state and Player ID
 * - Test notification subscription management
 * - Simulate receiving notifications (via backend)
 *
 * IMPORTANT: This screen requires a development build (not Expo Go)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as OneSignal from 'react-native-onesignal';
import * as ExpoConstants from 'expo-constants';
import { useAuth } from '@/context/AuthContext';
import { useOneSignal } from '@/hooks/useOneSignal';
import { Colors } from '@/styles/theme';

// Test configuration
const TEST_NOTIFICATION_DELAY = 2000; // 2 seconds

type TestResult = {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'skipped';
  message: string;
  timestamp?: number;
};

type DeviceState = {
  playerId: string | null;
  pushToken: string | null;
  isSubscribed: boolean;
  isPushDisabled: boolean | null;
  hasPermission: boolean;
};

export default function NotificationTestScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const {
    isInitialized,
    playerId,
    notificationsEnabled,
    requestPermission,
    toggleNotifications,
    enableNotifications,
    disableNotifications,
  } = useOneSignal();

  const [deviceState, setDeviceState] = useState<DeviceState>({
    playerId: null,
    pushToken: null,
    isSubscribed: false,
    isPushDisabled: null,
    hasPermission: false,
  });

  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  // Load device state on mount and when OneSignal initializes
  useEffect(() => {
    loadDeviceState();
  }, [isInitialized]);

  const loadDeviceState = async () => {
    try {
      const OneSignalAny = OneSignal as any;
      if (!OneSignalAny.User) {
        addTestResult('SDK Check', 'failed', 'OneSignal SDK not available (expected in Expo Go)');
        return;
      }

      const subscription = await OneSignalAny.User.getSubscription();
      const pushToken = await OneSignalAny.User.pushSubscription.getTokenAsync();
      const optedIn = await OneSignalAny.User.pushSubscription.getOptedInAsync();
      const onesignalId = await OneSignalAny.User.getOnesignalId();

      setDeviceState({
        playerId: onesignalId || null,
        pushToken: pushToken || null,
        isSubscribed: subscription?.subscribed || false,
        isPushDisabled: !optedIn,
        hasPermission: optedIn,
      });

      console.log('[OneSignal Test] Device state loaded:', {
        playerId: onesignalId,
        isSubscribed: subscription?.subscribed,
        hasPermission: optedIn,
      });
    } catch (error: any) {
      console.error('[OneSignal Test] Error loading device state:', error);
      addTestResult('Device State', 'failed', error.message);
    }
  };

  const addTestResult = (
    name: string,
    status: TestResult['status'],
    message: string
  ) => {
    const result: TestResult = {
      id: Date.now().toString() + Math.random(),
      name,
      status,
      message,
      timestamp: Date.now(),
    };
    setTestResults(prev => [...prev, result]);
  };

  const clearResults = () => {
    setTestResults([]);
  };

  // Test Functions
  const testSDKAvailability = async () => {
    addTestResult('SDK Availability', 'running', 'Checking if OneSignal SDK is available...');

    try {
      if (typeof OneSignal === 'undefined') {
        addTestResult('SDK Availability', 'failed', 'OneSignal SDK is not installed');
        return false;
      }

      if ((ExpoConstants as any).appOwnership === 'expo') {
        addTestResult('SDK Availability', 'skipped', 'Running in Expo Go - native modules not available');
        return false;
      }

      addTestResult('SDK Availability', 'passed', 'OneSignal SDK is available');
      return true;
    } catch (error: any) {
      addTestResult('SDK Availability', 'failed', error.message);
      return false;
    }
  };

  const testInitialization = async () => {
    addTestResult('Initialization', 'running', 'Checking OneSignal initialization...');

    try {
      if (!isInitialized) {
        addTestResult('Initialization', 'failed', 'OneSignal not initialized');
        return false;
      }

      addTestResult('Initialization', 'passed', 'OneSignal is initialized');
      return true;
    } catch (error: any) {
      addTestResult('Initialization', 'failed', error.message);
      return false;
    }
  };

  const testPlayerId = async () => {
    addTestResult('Player ID', 'running', 'Retrieving Player ID...');

    try {
      const id = await (OneSignal as any).User.getOnesignalId();

      if (!id) {
        addTestResult('Player ID', 'failed', 'No Player ID available');
        return false;
      }

      addTestResult('Player ID', 'passed', `Player ID: ${id.substring(0, 8)}...${id.substring(id.length - 4)}`);
      return true;
    } catch (error: any) {
      addTestResult('Player ID', 'failed', error.message);
      return false;
    }
  };

  const testPushToken = async () => {
    addTestResult('Push Token', 'running', 'Retrieving push token...');

    try {
      const token = await (OneSignal as any).User.pushSubscription.getTokenAsync();

      if (!token) {
        addTestResult('Push Token', 'failed', 'No push token available (may need to request permission)');
        return false;
      }

      addTestResult('Push Token', 'passed', `Push token obtained (${token.substring(0, 20)}...)`);
      return true;
    } catch (error: any) {
      addTestResult('Push Token', 'failed', error.message);
      return false;
    }
  };

  const testPermissionStatus = async () => {
    addTestResult('Permission Status', 'running', 'Checking permission status...');

    try {
      const optedIn = await (OneSignal as any).User.pushSubscription.getOptedInAsync();

      if (optedIn) {
        addTestResult('Permission Status', 'passed', 'Notification permission granted');
      } else {
        addTestResult('Permission Status', 'failed', 'Notification permission not granted');
      }

      return optedIn;
    } catch (error: any) {
      addTestResult('Permission Status', 'failed', error.message);
      return false;
    }
  };

  const testSubscriptionStatus = async () => {
    addTestResult('Subscription Status', 'running', 'Checking subscription status...');

    try {
      const subscription = await (OneSignal as any).User.getSubscription();

      if (!subscription) {
        addTestResult('Subscription Status', 'failed', 'No subscription data available');
        return false;
      }

      const isSubscribed = subscription.subscribed;
      addTestResult(
        'Subscription Status',
        isSubscribed ? 'passed' : 'failed',
        isSubscribed ? 'User is subscribed to notifications' : 'User is not subscribed'
      );

      return isSubscribed;
    } catch (error: any) {
      addTestResult('Subscription Status', 'failed', error.message);
      return false;
    }
  };

  const testExternalUserId = async () => {
    if (!isAuthenticated || !user?.id) {
      addTestResult('External User ID', 'skipped', 'User not authenticated');
      return false;
    }

    addTestResult('External User ID', 'running', `Setting external user ID: ${user.id}...`);

    try {
      await (OneSignal as any).login(user.id);
      addTestResult('External User ID', 'passed', `External user ID set to: ${user.id}`);
      return true;
    } catch (error: any) {
      addTestResult('External User ID', 'failed', error.message);
      return false;
    }
  };

  const runAllTests = async () => {
    setIsRunningTests(true);
    clearResults();

    addTestResult('Test Suite', 'running', 'Starting OneSignal test suite...');

    // Run tests in sequence
    await testSDKAvailability();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testInitialization();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testPlayerId();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testPushToken();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testPermissionStatus();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testSubscriptionStatus();
    await new Promise(resolve => setTimeout(resolve, 500));

    await testExternalUserId();

    // Reload device state after tests
    await loadDeviceState();

    // Summary
    const passed = testResults.filter(r => r.status === 'passed').length;
    const failed = testResults.filter(r => r.status === 'failed').length;
    const skipped = testResults.filter(r => r.status === 'skipped').length;

    addTestResult(
      'Summary',
      passed > 0 ? 'passed' : 'failed',
      `Tests completed: ${passed} passed, ${failed} failed, ${skipped} skipped`
    );

    setIsRunningTests(false);
  };

  const handleRequestPermission = async () => {
    addTestResult('Request Permission', 'running', 'Requesting notification permission...');

    try {
      const result = await requestPermission();

      if (result.granted) {
        addTestResult('Request Permission', 'passed', 'Permission granted!');
        await loadDeviceState();
      } else {
        addTestResult('Request Permission', 'failed', 'Permission denied');
      }
    } catch (error: any) {
      addTestResult('Request Permission', 'failed', error.message);
    }
  };

  const handleToggleNotifications = async () => {
    addTestResult('Toggle Notifications', 'running', 'Toggling notification subscription...');

    try {
      await toggleNotifications();
      await loadDeviceState();
      addTestResult(
        'Toggle Notifications',
        'passed',
        `Notifications ${notificationsEnabled ? 'disabled' : 'enabled'}`
      );
    } catch (error: any) {
      addTestResult('Toggle Notifications', 'failed', error.message);
    }
  };

  const handleSendTestNotification = async () => {
    if (!deviceState.playerId) {
      Alert.alert(
        'No Player ID',
        'Cannot send test notification - no Player ID available. Make sure OneSignal is properly initialized.'
      );
      return;
    }

    setIsSendingTest(true);
    addTestResult('Send Test', 'running', 'Sending test notification via backend...');

    try {
      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/onesignal/test-notification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          playerId: deviceState.playerId,
          message: 'Test notification from Learnrithm',
          data: {
            type: 'test',
            timestamp: Date.now(),
          },
        }),
      });

      if (response.ok) {
        addTestResult('Send Test', 'passed', 'Test notification sent successfully!');
        Alert.alert(
          'Test Notification Sent',
          'You should receive a notification shortly. If not, check your device settings.'
        );
      } else {
        const error = await response.text();
        addTestResult('Send Test', 'failed', `Backend error: ${error}`);
      }
    } catch (error: any) {
      addTestResult('Send Test', 'failed', `Network error: ${error.message}`);
    } finally {
      setIsSendingTest(false);
    }
  };

  const getStatusColor = (status: TestResult['status']) => {
    switch (status) {
      case 'passed':
        return '#10b981';
      case 'failed':
        return '#ef4444';
      case 'running':
        return '#3b82f6';
      case 'skipped':
        return '#f59e0b';
      default:
        return '#6b7280';
    }
  };

  const passedTests = testResults.filter(r => r.status === 'passed').length;
  const failedTests = testResults.filter(r => r.status === 'failed').length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.title}>🔔 Notification Tests</Text>
          <Text style={styles.subtitle}>OneSignal Push Notification Testing</Text>
        </View>
      </View>

      <ScrollView style={styles.content}>
        {/* Device State Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Device State</Text>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Initialized:</Text>
            <Text style={[styles.stateValue, { color: isInitialized ? '#10b981' : '#ef4444' }]}>
              {isInitialized ? '✅ Yes' : '❌ No'}
            </Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Player ID:</Text>
            <Text style={styles.stateValue}>
              {deviceState.playerId ? `${deviceState.playerId.substring(0, 12)}...` : 'Not set'}
            </Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Push Token:</Text>
            <Text style={styles.stateValue}>
              {deviceState.pushToken ? '✅ Available' : '❌ Not set'}
            </Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Permission:</Text>
            <Text style={[styles.stateValue, { color: deviceState.hasPermission ? '#10b981' : '#ef4444' }]}>
              {deviceState.hasPermission ? '✅ Granted' : '❌ Not granted'}
            </Text>
          </View>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Subscribed:</Text>
            <Text style={[styles.stateValue, { color: deviceState.isSubscribed ? '#10b981' : '#ef4444' }]}>
              {deviceState.isSubscribed ? '✅ Yes' : '❌ No'}
            </Text>
          </View>
        </View>

        {/* Auth Status */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Authentication Status</Text>
          <View style={styles.stateRow}>
            <Text style={styles.stateLabel}>Authenticated:</Text>
            <Text style={[styles.stateValue, { color: isAuthenticated ? '#10b981' : '#ef4444' }]}>
              {isAuthenticated ? '✅ Yes' : '❌ No'}
            </Text>
          </View>
          {user && (
            <>
              <View style={styles.stateRow}>
                <Text style={styles.stateLabel}>User ID:</Text>
                <Text style={styles.stateValue}>{user.id}</Text>
              </View>
              <View style={styles.stateRow}>
                <Text style={styles.stateLabel}>Email:</Text>
                <Text style={styles.stateValue}>{user.email}</Text>
              </View>
            </>
          )}
        </View>

        {/* Test Controls */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Test Controls</Text>

          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={runAllTests}
            disabled={isRunningTests}
          >
            {isRunningTests ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>🧪 Run All Tests</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={handleRequestPermission}
            disabled={isRunningTests}
          >
            <Text style={styles.buttonText}>Request Permission</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.tertiaryButton]}
            onPress={handleToggleNotifications}
            disabled={isRunningTests}
          >
            <Text style={styles.buttonText}>
              {notificationsEnabled ? 'Disable' : 'Enable'} Notifications
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.quaternaryButton]}
            onPress={handleSendTestNotification}
            disabled={!deviceState.playerId || isSendingTest}
          >
            {isSendingTest ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <Text style={styles.buttonText}>Send Test Notification</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.refreshButton]}
            onPress={loadDeviceState}
          >
            <Text style={styles.buttonText}>🔄 Refresh Device State</Text>
          </TouchableOpacity>
        </View>

        {/* Test Results */}
        <View style={styles.card}>
          <View style={styles.resultsHeader}>
            <Text style={styles.cardTitle}>Test Results</Text>
            <View style={styles.summary}>
              <Text style={[styles.summaryText, { color: '#10b981' }]}>✓ {passedTests}</Text>
              <Text style={[styles.summaryText, { color: '#ef4444' }]}>✗ {failedTests}</Text>
            </View>
          </View>

          {testResults.length === 0 ? (
            <Text style={styles.placeholder}>Run tests to see results here</Text>
          ) : (
            testResults.map(result => (
              <View key={result.id} style={styles.testResult}>
                <View style={styles.testResultHeader}>
                  <View style={[styles.statusIndicator, { backgroundColor: getStatusColor(result.status) }]} />
                  <Text style={styles.testName}>{result.name}</Text>
                </View>
                <Text style={[styles.testMessage, { color: getStatusColor(result.status) }]}>
                  {result.message}
                </Text>
              </View>
            ))
          )}

          {testResults.length > 0 && (
            <TouchableOpacity style={styles.clearButton} onPress={clearResults}>
              <Text style={styles.clearButtonText}>Clear Results</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Info Section */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>ℹ️ Testing Notes</Text>
          <Text style={styles.infoText}>
            • OneSignal requires a development build (not Expo Go)
          </Text>
          <Text style={styles.infoText}>
            • Make sure EXPO_PUBLIC_ONESIGNAL_APP_ID is set
          </Text>
          <Text style={styles.infoText}>
            • Test notifications require backend endpoint
          </Text>
          <Text style={styles.infoText}>
            • Check system settings if notifications aren't received
          </Text>
          <Text style={styles.infoText}>
            • iOS: Settings → Notifications → Learnrithm
          </Text>
          <Text style={styles.infoText}>
            • Android: Settings → Apps → Learnrithm → Notifications
          </Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 60,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  backButtonText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '500',
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: 12,
  },
  stateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  stateLabel: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  stateValue: {
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '500',
  },
  button: {
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginBottom: 10,
    minHeight: 48,
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: Colors.primary,
  },
  secondaryButton: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  tertiaryButton: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  quaternaryButton: {
    backgroundColor: '#10b981',
  },
  refreshButton: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.inverse,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summary: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  placeholder: {
    fontSize: 14,
    color: Colors.text.tertiary,
    textAlign: 'center',
    fontStyle: 'italic',
    paddingVertical: 20,
  },
  testResult: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  testResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  testName: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  testMessage: {
    fontSize: 13,
    marginLeft: 16,
    lineHeight: 18,
  },
  clearButton: {
    marginTop: 12,
    padding: 8,
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
  },
  infoCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0369a1',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 13,
    color: '#0c4a6e',
    lineHeight: 20,
    marginBottom: 4,
  },
});
