/**
 * OneSignal Test Component
 *
 * A React Native component to test OneSignal integration in the app.
 * Add this to your app for manual testing.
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
import * as Haptics from 'expo-haptics';
import {
  quickOneSignalTest,
  OneSignalTestSuite,
} from '@/tests/oneSignalTests';
import { useAuth } from '@/context/AuthContext';
import { useOneSignal } from '@/hooks/useOneSignal';

export const OneSignalTestComponent: React.FC = () => {
  const { user } = useAuth();
  const { showPermissionRequest, handlePermissionGranted } = useOneSignal();
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const addResult = (message: string) => {
    setTestResults(prev => [...prev, message]);
    console.log('[OneSignal Test]', message);
  };

  const runQuickTest = async () => {
    setIsRunning(true);
    setTestResults([]);

    addResult('🚀 Starting quick OneSignal test...');

    try {
      const result = await quickOneSignalTest();

      if (result) {
        addResult('✅ Quick test PASSED');
        addResult('💡 OneSignal is working correctly!');
      } else {
        addResult('❌ Quick test FAILED');
        addResult('💡 OneSignal may not be available (expected in Expo Go)');
      }
    } catch (error: any) {
      addResult(`❌ Quick test error: ${error.message}`);
    }

    setIsRunning(false);
  };

  const runFullTestSuite = async () => {
    setIsRunning(true);
    setTestResults([]);

    addResult('🧪 Starting full OneSignal test suite...');

    try {
      const results = await OneSignalTestSuite.runAllTests(user?.id);

      addResult(`📊 Test Summary:`);
      addResult(`  ✅ Passed: ${results.passed}/${results.total}`);
      addResult(`  ❌ Failed: ${results.failed}/${results.total}`);
      addResult(`  ⏭️ Skipped: ${results.skipped}/${results.total}`);

      if (results.passed === results.total) {
        addResult('🎉 All tests passed!');
      }
    } catch (error: any) {
      addResult(`❌ Test suite error: ${error.message}`);
    }

    setIsRunning(false);
  };

  const testPermissionRequest = async () => {
    addResult('🔔 Testing permission request...');

    try {
      const shown = await showPermissionRequest();
      if (shown) {
        addResult('✅ Permission request shown');
      } else {
        addResult('⚠️ Permission request not shown (user may have already responded)');
      }
    } catch (error: any) {
      addResult(`❌ Permission request error: ${error.message}`);
    }
  };

  const testSendNotification = async () => {
    addResult('📱 Testing notification send...');

    // This would require backend integration
    addResult('⚠️ Backend notification test requires backend test script');
    addResult('💡 Run: npx tsx tests/oneSignalTests.ts in the backend directory');
  };

  const clearResults = () => {
    setTestResults([]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🧪 OneSignal Test Suite</Text>
        <Text style={styles.subtitle}>Test push notification integration</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Tests</Text>

        <TouchableOpacity
          style={[styles.button, styles.primaryButton]}
          onPress={runQuickTest}
          disabled={isRunning}
        >
          {isRunning ? (
            <ActivityIndicator color={Colors.text.inverse} />
          ) : (
            <Text style={styles.buttonText}>Run Quick Test</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.secondaryButton]}
          onPress={runFullTestSuite}
          disabled={isRunning}
        >
          {isRunning ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <Text style={[styles.buttonText, styles.secondaryButtonText]}>Run Full Test Suite</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permission Tests</Text>

        <TouchableOpacity
          style={[styles.button, styles.tertiaryButton]}
          onPress={testPermissionRequest}
          disabled={isRunning}
        >
          <Text style={[styles.buttonText, styles.tertiaryButtonText]}>Test Permission Request</Text>
        </TouchableOpacity>

        {user?.id && (
          <Text style={styles.userInfo}>
            👤 User ID: {user.id}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Backend Tests</Text>

        <TouchableOpacity
          style={[styles.button, styles.quaternaryButton]}
          onPress={testSendNotification}
          disabled={isRunning}
        >
          <Text style={[styles.buttonText, styles.quaternaryButtonText]}>
            Test Backend Notifications
          </Text>
        </TouchableOpacity>

        <Text style={styles.info}>
          💡 Backend tests require running the backend test script:
          npx tsx tests/oneSignalTests.ts
        </Text>
      </View>

      <View style={styles.section}>
        <View style={styles.resultsHeader}>
          <Text style={styles.sectionTitle}>Test Results</Text>
          <TouchableOpacity onPress={clearResults} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>

        {testResults.length === 0 ? (
          <Text style={styles.placeholder}>No test results yet. Run a test above!</Text>
        ) : (
          <View style={styles.resultsContainer}>
            {testResults.map((result, index) => (
              <Text key={index} style={styles.resultText}>
                {result}
              </Text>
            ))}
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          📝 Notes:
        </Text>
        <Text style={styles.footerText}>
          • OneSignal requires a development build (not Expo Go)
        </Text>
        <Text style={styles.footerText}>
          • Make sure environment variables are set
        </Text>
        <Text style={styles.footerText}>
          • Backend tests require a running backend server
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: Colors.text.secondary,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: 12,
  },
  button: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    minHeight: 50,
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
  },
  quaternaryButton: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.text.secondary,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.inverse,
  },
  secondaryButtonText: {
    color: Colors.primary,
  },
  tertiaryButtonText: {
    color: Colors.text.primary,
  },
  quaternaryButtonText: {
    color: Colors.text.secondary,
  },
  userInfo: {
    fontSize: 14,
    color: Colors.text.tertiary,
    marginTop: 8,
    fontStyle: 'italic',
  },
  info: {
    fontSize: 14,
    color: Colors.text.tertiary,
    marginTop: 8,
    lineHeight: 20,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearButton: {
    padding: 8,
  },
  clearButtonText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
  },
  resultsContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 16,
  },
  resultText: {
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: 4,
    lineHeight: 20,
  },
  placeholder: {
    fontSize: 14,
    color: Colors.text.tertiary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  footer: {
    marginTop: 16,
    marginBottom: 32,
  },
  footerText: {
    fontSize: 13,
    color: Colors.text.tertiary,
    marginBottom: 4,
    lineHeight: 18,
  },
});