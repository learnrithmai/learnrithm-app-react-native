/**
 * Notification Test Page
 *
 * Debug page to test expo-notifications module and force permission dialog
 * Accessible from Settings → Test Notifications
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
import StreakCompletionAnimation from '@/components/StreakCompletionAnimation';
import { openZohoSalesIQChat } from '@/services/zohoSalesIQ';
import { useUserProgress } from '@/hooks/useUserProgress';

// Dynamic imports for testing
let Notifications: any = null;
let Device: any = null;
let Constants: any = null;

try {
  Notifications = require('expo-notifications');
  console.log('[TestPage] expo-notifications loaded:', !!Notifications);
} catch (error) {
  console.log('[TestPage] expo-notifications NOT available:', error);
}

try {
  Device = require('expo-device');
  console.log('[TestPage] expo-device loaded:', !!Device);
} catch (error) {
  console.log('[TestPage] expo-device NOT available:', error);
}

try {
  Constants = require('expo-constants');
  console.log('[TestPage] expo-constants loaded:', !!Constants);
  if (Constants && Constants.expoConfig) {
    console.log('[TestPage] Constants.expoConfig exists:', !!Constants.expoConfig);
    console.log('[TestPage] Constants.expoConfig.extra:', Constants.expoConfig?.extra);
  }
} catch (error) {
  console.log('[TestPage] expo-constants NOT available:', error);
}

export default function TestNotificationsPage() {
  const router = useRouter();
  const [permissionStatus, setPermissionStatus] = useState<string>('Unknown');
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>({});
  const { currentStreak } = useUserProgress();

  // Streak celebration preview (dev-only): replay the streak-earned overlay
  // on demand — either the canonical 4 → 5 demo or your real N-1 → N.
  const [streakPreview, setStreakPreview] = useState<{
    prev: number;
    next: number;
  } | null>(null);

  // Gate the entire dev-only test screen out of production builds.
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  const checkModuleAvailability = () => {
    const info = {
      Notifications: !!Notifications,
      Device: !!Device,
      Constants: !!Constants,
      'Notifications.getPermissionsAsync': Notifications ? typeof Notifications.getPermissionsAsync : 'N/A',
      'Notifications.requestPermissionsAsync': Notifications ? typeof Notifications.requestPermissionsAsync : 'N/A',
      'Notifications.getExpoPushTokenAsync': Notifications ? typeof Notifications.getExpoPushTokenAsync : 'N/A',
      'Device.isDevice': Device ? Device.isDevice : 'N/A',
      'Constants.expoConfig': Constants ? !!Constants.expoConfig : 'N/A',
      'Constants.expoConfig.extra': Constants?.expoConfig ? !!Constants.expoConfig.extra : 'N/A',
      'Constants.expoConfig.extra.eas': Constants?.expoConfig?.extra ? !!Constants.expoConfig.extra.eas : 'N/A',
      'Constants.expoConfig.extra.eas.projectId': Constants?.expoConfig?.extra?.eas?.projectId || 'N/A',
    };
    setDebugInfo(info);
    console.log('[TestPage] Module availability:', info);
    Alert.alert('Module Info', JSON.stringify(info, null, 2));
  };

  const checkCurrentPermission = async () => {
    if (!Notifications) {
      Alert.alert('Error', 'expo-notifications is NOT available');
      return;
    }

    try {
      setLoading(true);
      const status = await Notifications.getPermissionsAsync();
      setPermissionStatus(JSON.stringify(status, null, 2));
      console.log('[TestPage] Current permission status:', status);
      Alert.alert('Permission Status', JSON.stringify(status, null, 2));
    } catch (error: any) {
      console.error('[TestPage] Error checking permission:', error);
      Alert.alert('Error', error.message || 'Failed to check permission');
    } finally {
      setLoading(false);
    }
  };

  const requestPermission = async () => {
    if (!Notifications) {
      Alert.alert('Error', 'expo-notifications is NOT available. Cannot request permissions.');
      return;
    }

    // Skip Device.isDevice check since it's not loading properly in this build
    // User confirmed they're on a physical device, so proceed anyway
    console.log('[TestPage] Requesting permissions (Device check skipped)...');

    try {
      setLoading(true);
      const result = await Notifications.requestPermissionsAsync();
      console.log('[TestPage] Permission result:', result);
      setPermissionStatus(JSON.stringify(result, null, 2));

      if (result.granted) {
        Alert.alert('✅ Success!', 'Permission granted! Now getting token...');
        await getExpoToken();
      } else {
        Alert.alert('❌ Denied', 'Permission was denied. Status: ' + result.status);
      }
    } catch (error: any) {
      console.error('[TestPage] Error requesting permission:', error);
      Alert.alert('Error', error.message || 'Failed to request permission');
    } finally {
      setLoading(false);
    }
  };

  const getExpoToken = async () => {
    if (!Notifications || !Constants) {
      Alert.alert('Error', 'Required modules not available');
      return;
    }

    try {
      setLoading(true);

      // Debug: Log Constants.expoConfig structure
      console.log('[TestPage] Constants.expoConfig:', Constants.expoConfig);
      console.log('[TestPage] Constants.expoConfig?.extra:', Constants.expoConfig?.extra);
      console.log('[TestPage] Constants.expoConfig?.extra?.eas:', Constants.expoConfig?.extra?.eas);

      // Try to get project ID from Constants
      let projectId = Constants.expoConfig?.extra?.eas?.projectId;

      // Fallback to hardcoded project ID if not found
      if (!projectId) {
        console.log('[TestPage] Project ID not found in Constants, using fallback');
        projectId = '43c06f5d-8c86-447c-ba6e-d2f30a5a387e'; // Fallback from app.json
      }

      console.log('[TestPage] Using Project ID:', projectId);

      if (!projectId) {
        Alert.alert('Error', 'EAS Project ID not found');
        return;
      }

      console.log('[TestPage] Getting Expo token with projectId:', projectId);
      const { data: expoToken } = await Notifications.getExpoPushTokenAsync({ projectId });

      if (expoToken) {
        setToken(expoToken);
        console.log('[TestPage] Expo token:', expoToken);
        Alert.alert('✅ Token Received!', `Token: ${expoToken}`);
      } else {
        Alert.alert('Error', 'Failed to get Expo token');
      }
    } catch (error: any) {
      console.error('[TestPage] Error getting token:', error);
      Alert.alert('Error', error.message || 'Failed to get token');
    } finally {
      setLoading(false);
    }
  };

  const sendTestNotification = async () => {
    if (!Notifications) {
      Alert.alert('Error', 'expo-notifications is NOT available');
      return;
    }

    try {
      setLoading(true);
      console.log('[TestPage] Scheduling test notification...');

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "🎉 Test Notification!",
          body: "This is a test notification from Learnrithm",
          data: { test: true },
          sound: 'default',
        },
        trigger: { seconds: 1, channelId: 'default' }, // Fixed trigger object
      });

      Alert.alert('✅ Scheduled', 'Test notification will appear in 1 second');
    } catch (error: any) {
      console.error('[TestPage] Error scheduling notification:', error);
      Alert.alert('Error', error.message || 'Failed to schedule notification');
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
        <Text style={styles.headerTitle}>Notification Test</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔍 Module Availability</Text>
          <Text style={styles.infoText}>
            Notifications: {Notifications ? '✅ Available' : '❌ NOT Available'}
          </Text>
          <Text style={styles.infoText}>
            Device: {Device ? '✅ Available' : '❌ NOT Available'}
          </Text>
          <Text style={styles.infoText}>
            Constants: {Constants ? '✅ Available' : '❌ NOT Available'}
          </Text>
          <TouchableOpacity style={styles.button} onPress={checkModuleAvailability}>
            <Text style={styles.buttonText}>Check Details</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📋 Current Permission</Text>
          {permissionStatus ? (
            <Text style={styles.debugText}>{permissionStatus}</Text>
          ) : (
            <Text style={styles.infoText}>Not checked yet</Text>
          )}
          <TouchableOpacity style={styles.button} onPress={checkCurrentPermission}>
            <Text style={styles.buttonText}>Check Status</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔔 Request Permission</Text>
          <Text style={styles.infoText}>
            This will trigger the native iOS/Android permission dialog
          </Text>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={requestPermission}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Request Permission</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🎟️ Expo Token</Text>
          {token ? (
            <Text style={styles.tokenText}>{token}</Text>
          ) : (
            <Text style={styles.infoText}>No token yet</Text>
          )}
          <TouchableOpacity style={styles.button} onPress={getExpoToken} disabled={loading}>
            <Text style={styles.buttonText}>Get Token</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📱 Test Notification</Text>
          <Text style={styles.infoText}>
            Send a local test notification (appears in 1 second)
          </Text>
          <TouchableOpacity
            style={[styles.button, styles.successButton]}
            onPress={sendTestNotification}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Send Test</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* --- Streak celebration preview (dev-only) --- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔥 Streak Celebration</Text>
          <Text style={styles.sectionDescription}>
            Replay the streak-earned overlay — watch the number transition.
          </Text>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => setStreakPreview({ prev: 4, next: 5 })}
          >
            <Text style={styles.buttonText}>Play 4 → 5 demo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              const streak = Math.max(1, Math.floor(currentStreak || 1));
              setStreakPreview({ prev: streak - 1, next: streak });
            }}
          >
            <Text style={styles.buttonText}>
              Play my streak ({Math.max(0, Math.floor(currentStreak || 1) - 1)} →{' '}
              {Math.max(1, Math.floor(currentStreak || 1))})
            </Text>
          </TouchableOpacity>
        </View>

        {/* --- Zoho SalesIQ chat (dev-only probe) --- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💬 Zoho SalesIQ Chat</Text>
          <Text style={styles.sectionDescription}>
            Opens the Mobilisten chat window (requires a dev build with the
            native SDK — no-op otherwise).
          </Text>
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => {
              openZohoSalesIQChat();
            }}
          >
            <Text style={styles.buttonText}>Open Zoho Chat</Text>
          </TouchableOpacity>
        </View>

        {streakPreview && (
          <StreakCompletionAnimation
            previousCount={streakPreview.prev}
            newCount={streakPreview.next}
            visible={!!streakPreview}
            onContinue={() => setStreakPreview(null)}
          />
        )}

        {debugInfo && Object.keys(debugInfo).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🐛 Debug Info</Text>
            <Text style={styles.debugText}>{JSON.stringify(debugInfo, null, 2)}</Text>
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
  sectionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: 8,
  },
  debugText: {
    fontSize: 12,
    color: Colors.text.tertiary,
    fontFamily: 'monospace',
    marginBottom: 8,
  },
  tokenText: {
    fontSize: 10,
    color: Colors.text.tertiary,
    fontFamily: 'monospace',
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
    backgroundColor: Colors.primary,
  },
  successButton: {
    backgroundColor: '#10B981',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
