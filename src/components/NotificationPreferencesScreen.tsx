/**
 * Notification Preferences Screen
 *
 * Allows users to manage their notification preferences:
 * - Enable/disable all notifications
 * - Quiz notification preferences
 * - Daily challenge preferences
 * - Streak warning preferences
 * - Quiet hours settings
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '@/styles/theme';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  setQuietHours,
  disableQuietHours,
  resetNotificationPreferences,
  NotificationPreferences,
} from '@/services/notificationPreferencesService';
import * as Haptics from 'expo-haptics';

export default function NotificationPreferencesScreen() {
  const router = useRouter();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const prefs = await getNotificationPreferences();
      setPreferences(prefs);
    } catch (error) {
      console.error('Failed to load preferences:', error);
      Alert.alert('Error', 'Failed to load notification preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleToggleEnabled = async (value: boolean) => {
    if (!preferences) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      setSaving(true);
      await updateNotificationPreferences({ enabled: value });
      setPreferences({ ...preferences, enabled: value });
    } catch (error) {
      console.error('Failed to update preferences:', error);
      Alert.alert('Error', 'Failed to update preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleQuizNotifications = async (key: keyof NotificationPreferences['quizNotifications'], value: boolean) => {
    if (!preferences) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      setSaving(true);
      const updatedQuizNotifications = {
        ...preferences.quizNotifications,
        [key]: value,
      };
      await updateNotificationPreferences({ quizNotifications: updatedQuizNotifications });
      setPreferences({ ...preferences, quizNotifications: updatedQuizNotifications });
    } catch (error) {
      console.error('Failed to update quiz preferences:', error);
      Alert.alert('Error', 'Failed to update quiz notification preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleChallengeNotifications = async (key: keyof NotificationPreferences['dailyChallengeNotifications'], value: boolean) => {
    if (!preferences) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      setSaving(true);
      const updatedChallengeNotifications = {
        ...preferences.dailyChallengeNotifications,
        [key]: value,
      };
      await updateNotificationPreferences({ dailyChallengeNotifications: updatedChallengeNotifications });
      setPreferences({ ...preferences, dailyChallengeNotifications: updatedChallengeNotifications });
    } catch (error) {
      console.error('Failed to update challenge preferences:', error);
      Alert.alert('Error', 'Failed to update challenge notification preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStreakNotifications = async (key: keyof NotificationPreferences['streakNotifications'], value: boolean) => {
    if (!preferences) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      setSaving(true);
      const updatedStreakNotifications = {
        ...preferences.streakNotifications,
        [key]: value,
      };
      await updateNotificationPreferences({ streakNotifications: updatedStreakNotifications });
      setPreferences({ ...preferences, streakNotifications: updatedStreakNotifications });
    } catch (error) {
      console.error('Failed to update streak preferences:', error);
      Alert.alert('Error', 'Failed to update streak notification preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleQuietHours = async (value: boolean) => {
    if (!preferences) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      setSaving(true);
      if (value) {
        // Enable quiet hours with default values
        await setQuietHours(22, 8);
        setPreferences({
          ...preferences,
          quietHours: { enabled: true, start: 22, end: 8 },
        });
      } else {
        await disableQuietHours();
        setPreferences({
          ...preferences,
          quietHours: { enabled: false, start: 22, end: 8 },
        });
      }
    } catch (error) {
      console.error('Failed to update quiet hours:', error);
      Alert.alert('Error', 'Failed to update quiet hours');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPreferences = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    Alert.alert(
      'Reset Preferences',
      'Are you sure you want to reset all notification preferences to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetNotificationPreferences();
              await loadPreferences();
              Alert.alert('Success', 'Notification preferences reset to defaults');
            } catch (error) {
              console.error('Failed to reset preferences:', error);
              Alert.alert('Error', 'Failed to reset preferences');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notification Preferences</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (!preferences) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notification Preferences</Text>
        </View>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load preferences</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notification Preferences</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Global Enable/Disable */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Enable Notifications</Text>
            <Switch
              value={preferences.enabled}
              onValueChange={handleToggleEnabled}
              disabled={saving}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={preferences.enabled ? Colors.primary : Colors.text.secondary}
            />
          </View>
          <Text style={styles.sectionDescription}>
            Enable or disable all notifications from Learnrithm
          </Text>
        </View>

        {/* Quiz Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quiz Notifications</Text>
          <Text style={styles.sectionDescription}>
            Manage notifications for quizzes and assessments
          </Text>

          <PreferenceRow
            label="Quiz Available"
            description="Get notified when new quizzes are available"
            value={preferences.quizNotifications.quizAvailable}
            onValueChange={(value) => handleToggleQuizNotifications('quizAvailable', value)}
            disabled={!preferences.enabled || saving}
          />
          <PreferenceRow
            label="Pending Reminders"
            description="Reminders about incomplete quizzes"
            value={preferences.quizNotifications.pendingReminders}
            onValueChange={(value) => handleToggleQuizNotifications('pendingReminders', value)}
            disabled={!preferences.enabled || saving}
          />
          <PreferenceRow
            label="Deadline Warnings"
            description="Alerts when quiz deadlines are approaching"
            value={preferences.quizNotifications.deadlineWarnings}
            onValueChange={(value) => handleToggleQuizNotifications('deadlineWarnings', value)}
            disabled={!preferences.enabled || saving}
          />
          <PreferenceRow
            label="Achievement Celebrations"
            description="Celebrate when you complete quizzes with high scores"
            value={preferences.quizNotifications.achievementCelebrations}
            onValueChange={(value) => handleToggleQuizNotifications('achievementCelebrations', value)}
            disabled={!preferences.enabled || saving}
          />
        </View>

        {/* Daily Challenge Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Challenge Notifications</Text>
          <Text style={styles.sectionDescription}>
            Manage notifications for daily challenges
          </Text>

          <PreferenceRow
            label="Challenge Available"
            description="Get notified when new daily challenges are available"
            value={preferences.dailyChallengeNotifications.challengeAvailable}
            onValueChange={(value) => handleToggleChallengeNotifications('challengeAvailable', value)}
            disabled={!preferences.enabled || saving}
          />
          <PreferenceRow
            label="Completion Celebrations"
            description="Celebrate when you complete daily challenges"
            value={preferences.dailyChallengeNotifications.completionCelebrations}
            onValueChange={(value) => handleToggleChallengeNotifications('completionCelebrations', value)}
            disabled={!preferences.enabled || saving}
          />
        </View>

        {/* Streak Notifications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Streak Notifications</Text>
          <Text style={styles.sectionDescription}>
            Manage notifications about your learning streak
          </Text>

          <PreferenceRow
            label="Streak Expiry Warnings"
            description="Get warned before your streak expires"
            value={preferences.streakNotifications.streakExpiryWarnings}
            onValueChange={(value) => handleToggleStreakNotifications('streakExpiryWarnings', value)}
            disabled={!preferences.enabled || saving}
          />
          <PreferenceRow
            label="Streak Milestones"
            description="Celebrate when you reach streak milestones"
            value={preferences.streakNotifications.streakMilestones}
            onValueChange={(value) => handleToggleStreakNotifications('streakMilestones', value)}
            disabled={!preferences.enabled || saving}
          />
        </View>

        {/* Quiet Hours */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderLeft}>
              <Text style={styles.sectionTitle}>Quiet Hours</Text>
              <Text style={styles.sectionDescription}>
                {preferences.quietHours.enabled
                  ? `${preferences.quietHours.start}:00 - ${preferences.quietHours.end}:00`
                  : 'Disabled'}
              </Text>
            </View>
            <Switch
              value={preferences.quietHours.enabled}
              onValueChange={handleToggleQuietHours}
              disabled={!preferences.enabled || saving}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={preferences.quietHours.enabled ? Colors.primary : Colors.text.secondary}
            />
          </View>
          <Text style={styles.sectionDescription}>
            Temporarily disable notifications during specific hours
          </Text>
        </View>

        {/* Reset Button */}
        <TouchableOpacity
          style={styles.resetButton}
          onPress={handleResetPreferences}
          disabled={saving}
        >
          <Text style={styles.resetButtonText}>Reset to Defaults</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

/**
 * Preference Row Component
 */
interface PreferenceRowProps {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

function PreferenceRow({ label, description, value, onValueChange, disabled }: PreferenceRowProps) {
  return (
    <View style={styles.preferenceRow}>
      <View style={styles.preferenceLeft}>
        <Text style={styles.preferenceLabel}>{label}</Text>
        <Text style={styles.preferenceDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: Colors.border, true: Colors.primary }}
        thumbColor={value ? Colors.primary : Colors.text.secondary}
      />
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
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    marginRight: Spacing.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: Spacing.md,
  },
  section: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sectionHeaderLeft: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  sectionDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  preferenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  preferenceLeft: {
    flex: 1,
    marginRight: Spacing.md,
  },
  preferenceLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  preferenceDescription: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  resetButton: {
    backgroundColor: Colors.error,
    borderRadius: 8,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
