/**
 * Notification Preferences Settings Component
 *
 * Comprehensive notification settings UI for enhanced OneSignal integration:
 * - Global notification toggle
 * - Individual notification category controls
 * - Quiet hours configuration
 * - Time zone selection
 * - Notification statistics
 * - User preference management
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Spacing, Colors } from '@/styles/theme';
import {
  getEnhancedPreferences,
  updateEnhancedPreferences,
  getNotificationStatistics,
  EnhancedNotificationPreferences,
} from '@/services/oneSignalIntegration';
import { getNotificationPreferences, isInQuietHours } from '@/services/notificationPreferencesService';

/**
 * Time zone options
 */
const TIME_ZONE_OPTIONS = [
  { label: 'Pacific Time (PT)', zone: 'America/Los_Angeles' },
  { label: 'Mountain Time (MT)', zone: 'America/Denver' },
  { label: 'Central Time (CT)', zone: 'America/Chicago' },
  { label: 'Eastern Time (ET)', zone: 'America/New_York' },
  { label: 'UTC', zone: 'UTC' },
  { label: 'Auto-detect', zone: 'auto' },
];

/**
 * Component props
 */
interface NotificationPreferencesSettingsProps {
  visible: boolean;
  onClose: () => void;
}

export const NotificationPreferencesSettings: React.FC<NotificationPreferencesSettingsProps> = ({
  visible,
  onClose,
}) => {
  const [preferences, setPreferences] = useState<EnhancedNotificationPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statistics, setStatistics] = useState<any>(null);
  const [showTimeZonePicker, setShowTimeZonePicker] = useState(false);
  const [showQuietHoursConfig, setShowQuietHoursConfig] = useState(false);

  useEffect(() => {
    if (visible) {
      loadPreferences();
    }
  }, [visible]);

  const loadPreferences = async () => {
    try {
      setIsLoading(true);
      const prefs = await getEnhancedPreferences();
      const stats = getNotificationStatistics();
      setPreferences(prefs);
      setStatistics(stats);
    } catch (error) {
      console.error('Failed to load notification preferences:', error);
      Alert.alert('Error', 'Failed to load notification preferences');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!preferences) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const newEnabled = !preferences.enabled;
      await updateEnhancedPreferences({ enabled: newEnabled });
      setPreferences({ ...preferences, enabled: newEnabled });

      if (newEnabled) {
        Alert.alert(
          'Notifications Enabled',
          'You will now receive quiz notifications, leaderboard updates, and other learning reminders.'
        );
      } else {
        Alert.alert(
          'Notifications Disabled',
          'You will no longer receive learning notifications. You can enable them anytime in settings.'
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update notification preferences');
    }
  };

  const handleToggleCategory = async (category: keyof EnhancedNotificationPreferences) => {
    if (!preferences) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const currentValue = preferences[category] as boolean;
      const newValue = !currentValue;

      await updateEnhancedPreferences({ [category]: newValue });
      setPreferences({ ...preferences, [category]: newValue });
    } catch (error) {
      Alert.alert('Error', `Failed to update ${category}`);
    }
  };

  const handleTimeZoneSelect = async (zone: string) => {
    if (!preferences) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const selectedZone = zone === 'auto'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : zone;

      await updateEnhancedPreferences({ timeZone: selectedZone });
      setPreferences({ ...preferences, timeZone: selectedZone });
      setShowTimeZonePicker(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to update time zone');
    }
  };

  const handleQuietHoursUpdate = async (enabled: boolean, start: number, end: number) => {
    if (!preferences) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      await updateEnhancedPreferences({
        quietHoursEnabled: enabled,
        quietHoursStart: start,
        quietHoursEnd: end,
      });

      setPreferences({
        ...preferences,
        quietHoursEnabled: enabled,
        quietHoursStart: start,
        quietHoursEnd: end,
      });

      setShowQuietHoursConfig(false);

      Alert.alert(
        'Quiet Hours Updated',
        enabled
          ? `You won't receive notifications from ${start}:00 to ${end}:00`
          : 'Quiet hours disabled'
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to update quiet hours');
    }
  };

  const handleResetPreferences = async () => {
    Alert.alert(
      'Reset Notification Preferences',
      'This will reset all your notification preferences to default settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

              // Reset to defaults
              await updateEnhancedPreferences({
                enabled: true,
                leaderboardUpdates: true,
                weeklyChallenges: true,
                friendActivities: true,
                studyReminders: true,
                inactivityWarnings: true,
                milestoneAchievements: true,
                quietHoursEnabled: true,
                quietHoursStart: 22,
                quietHoursEnd: 8,
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              });

              await loadPreferences();
              Alert.alert('Success', 'Notification preferences reset to defaults');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset preferences');
            }
          },
        },
      ]
    );
  };

  const formatHour = (hour: number) => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:00 ${period}`;
  };

  if (isLoading || !preferences) {
    return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading preferences...</Text>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={24} color={Colors.text.primary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Notification Settings</Text>
            <View style={styles.placeholder} />
          </View>

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {/* Global Toggle */}
            <View style={styles.section}>
              <View style={styles.globalToggleContainer}>
                <View style={styles.globalToggleInfo}>
                  <Ionicons name="notifications" size={28} color={Colors.primary} />
                  <View style={styles.globalToggleText}>
                    <Text style={styles.globalToggleTitle}>Enable Notifications</Text>
                    <Text style={styles.globalToggleSubtitle}>
                      {preferences.enabled ? 'Enabled' : 'Disabled'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    preferences.enabled ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                  ]}
                  onPress={handleToggleEnabled}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      preferences.enabled ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                    ]}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Notification Categories */}
            {preferences.enabled && (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Learning Notifications</Text>

                  {/* Study Reminders */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="book-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Study Reminders</Text>
                        <Text style={styles.settingSubtitle}>Daily quiz reminders</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.studyReminders ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('studyReminders')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.studyReminders ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Inactivity Warnings */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="warning-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Inactivity Warnings</Text>
                        <Text style={styles.settingSubtitle}>Alerts when you haven't studied</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.inactivityWarnings ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('inactivityWarnings')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.inactivityWarnings ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Milestone Achievements */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="trophy-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Achievements</Text>
                        <Text style={styles.settingSubtitle}>Milestone celebrations</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.milestoneAchievements ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('milestoneAchievements')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.milestoneAchievements ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Social & Challenges</Text>

                  {/* Leaderboard Updates */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="podium-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Leaderboard Updates</Text>
                        <Text style={styles.settingSubtitle}>Position change notifications</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.leaderboardUpdates ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('leaderboardUpdates')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.leaderboardUpdates ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Weekly Challenges */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="calendar-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Weekly Challenges</Text>
                        <Text style={styles.settingSubtitle}>New challenge alerts</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.weeklyChallenges ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('weeklyChallenges')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.weeklyChallenges ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Friend Activities */}
                  <View style={styles.settingItem}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="people-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Friend Activities</Text>
                        <Text style={styles.settingSubtitle}>When friends complete quizzes</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        preferences.friendActivities ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                      ]}
                      onPress={() => handleToggleCategory('friendActivities')}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          preferences.friendActivities ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Scheduling</Text>

                  {/* Time Zone */}
                  <TouchableOpacity
                    style={styles.settingItem}
                    onPress={() => setShowTimeZonePicker(true)}
                  >
                    <View style={styles.settingInfo}>
                      <Ionicons name="globe-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Time Zone</Text>
                        <Text style={styles.settingSubtitle}>{preferences.timeZone}</Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
                  </TouchableOpacity>

                  {/* Quiet Hours */}
                  <TouchableOpacity
                    style={styles.settingItem}
                    onPress={() => setShowQuietHoursConfig(true)}
                  >
                    <View style={styles.settingInfo}>
                      <Ionicons name="moon-outline" size={22} color={Colors.text.secondary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingTitle}>Quiet Hours</Text>
                        <Text style={styles.settingSubtitle}>
                          {preferences.quietHoursEnabled
                            ? `${formatHour(preferences.quietHoursStart)} - ${formatHour(preferences.quietHoursEnd)}`
                            : 'Disabled'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
                  </TouchableOpacity>
                </View>

                {/* Statistics */}
                {statistics && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Notification Statistics</Text>
                    <View style={styles.statsContainer}>
                      <View style={styles.statItem}>
                        <Text style={styles.statValue}>{statistics.totalSent}</Text>
                        <Text style={styles.statLabel}>Total Sent</Text>
                      </View>
                      <View style={styles.statItem}>
                        <Text style={styles.statValue}>{statistics.recentActivity}</Text>
                        <Text style={styles.statLabel}>Quizzes Completed</Text>
                      </View>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Reset Button */}
            <View style={styles.section}>
              <TouchableOpacity
                style={styles.resetButton}
                onPress={handleResetPreferences}
              >
                <Ionicons name="refresh-outline" size={20} color={Colors.text.secondary} />
                <Text style={styles.resetButtonText}>Reset to Defaults</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>

        {/* Time Zone Picker Modal */}
        <Modal
          visible={showTimeZonePicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowTimeZonePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.pickerModal}>
              <View style={styles.pickerHeader}>
                <TouchableOpacity onPress={() => setShowTimeZonePicker(false)}>
                  <Text style={styles.pickerCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.pickerTitle}>Select Time Zone</Text>
                <View style={styles.placeholder} />
              </View>
              {TIME_ZONE_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.zone}
                  style={styles.pickerOption}
                  onPress={() => handleTimeZoneSelect(option.zone)}
                >
                  <Text style={styles.pickerOptionText}>{option.label}</Text>
                  {preferences.timeZone === option.zone && (
                    <Ionicons name="checkmark" size={24} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Modal>

        {/* Quiet Hours Configuration Modal */}
        <QuietHoursConfigModal
          visible={showQuietHoursConfig}
          onClose={() => setShowQuietHoursConfig(false)}
          onSave={handleQuietHoursUpdate}
          currentConfig={{
            enabled: preferences.quietHoursEnabled,
            start: preferences.quietHoursStart,
            end: preferences.quietHoursEnd,
          }}
        />
      </View>
    </Modal>
  );
};

/**
 * Quiet Hours Configuration Modal
 */
interface QuietHoursConfigModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (enabled: boolean, start: number, end: number) => void;
  currentConfig: {
    enabled: boolean;
    start: number;
    end: number;
  };
}

const QuietHoursConfigModal: React.FC<QuietHoursConfigModalProps> = ({
  visible,
  onClose,
  onSave,
  currentConfig,
}) => {
  const [enabled, setEnabled] = useState(currentConfig.enabled);
  const [startTime, setStartTime] = useState(currentConfig.start);
  const [endTime, setEndTime] = useState(currentConfig.end);

  useEffect(() => {
    setEnabled(currentConfig.enabled);
    setStartTime(currentConfig.start);
    setEndTime(currentConfig.end);
  }, [currentConfig, visible]);

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onSave(enabled, startTime, endTime);
  };

  const formatHour = (hour: number) => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:00 ${period}`;
  };

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.pickerModal}>
          <View style={styles.pickerHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.pickerCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.pickerTitle}>Quiet Hours</Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.pickerSave}>Save</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.quietHoursContent}>
            <View style={styles.enableContainer}>
              <Text style={styles.enableLabel}>Enable Quiet Hours</Text>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  enabled ? styles.toggleButtonEnabled : styles.toggleButtonDisabled,
                ]}
                onPress={() => setEnabled(!enabled)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.toggleKnob,
                    enabled ? styles.toggleKnobEnabled : styles.toggleKnobDisabled,
                  ]}
                />
              </TouchableOpacity>
            </View>

            {enabled && (
              <>
                <View style={styles.timePickerSection}>
                  <Text style={styles.timePickerLabel}>Start Time</Text>
                  <View style={styles.timePickerContainer}>
                    {hours.map((hour) => (
                      <TouchableOpacity
                        key={hour}
                        style={[
                          styles.timeOption,
                          startTime === hour && styles.timeOptionSelected,
                        ]}
                        onPress={() => setStartTime(hour)}
                      >
                        <Text
                          style={[
                            styles.timeOptionText,
                            startTime === hour && styles.timeOptionTextSelected,
                          ]}
                        >
                          {formatHour(hour)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.timePickerSection}>
                  <Text style={styles.timePickerLabel}>End Time</Text>
                  <View style={styles.timePickerContainer}>
                    {hours.map((hour) => (
                      <TouchableOpacity
                        key={hour}
                        style={[
                          styles.timeOption,
                          endTime === hour && styles.timeOptionSelected,
                        ]}
                        onPress={() => setEndTime(hour)}
                      >
                        <Text
                          style={[
                            styles.timeOptionText,
                            endTime === hour && styles.timeOptionTextSelected,
                          ]}
                        >
                          {formatHour(hour)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.previewContainer}>
                  <Text style={styles.previewText}>
                    Quiet hours: {formatHour(startTime)} - {formatHour(endTime)}
                  </Text>
                  <Text style={styles.previewSubtext}>
                    You won't receive notifications during this time
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: Colors.background.primary,
    borderRadius: 20,
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  loadingContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.ui.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
  },
  placeholder: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  sectionTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  globalToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
  },
  globalToggleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  globalToggleText: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  globalToggleTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: 4,
  },
  globalToggleSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  settingTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: Colors.text.primary,
    marginBottom: 2,
  },
  settingSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  toggleButton: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.ui.divider,
    padding: 2,
  },
  toggleButtonEnabled: {
    backgroundColor: Colors.primary,
  },
  toggleButtonDisabled: {
    backgroundColor: Colors.ui.divider,
  },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.background.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleKnobEnabled: {
    transform: [{ translateX: 20 }],
  },
  toggleKnobDisabled: {
    transform: [{ translateX: 0 }],
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 24,
    color: Colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  resetButtonText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: Colors.text.secondary,
    marginLeft: Spacing.sm,
  },
  pickerModal: {
    backgroundColor: Colors.background.primary,
    borderRadius: 20,
    width: '90%',
    maxWidth: 400,
    maxHeight: '70%',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  pickerTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  pickerCancel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: Colors.text.secondary,
  },
  pickerSave: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: Colors.primary,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  pickerOptionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
  },
  quietHoursContent: {
    padding: Spacing.md,
  },
  enableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  enableLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  timePickerSection: {
    marginBottom: Spacing.lg,
  },
  timePickerLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  timePickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  timeOption: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    margin: 4,
    borderRadius: 8,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  timeOptionSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  timeOptionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
  },
  timeOptionTextSelected: {
    color: Colors.background.secondary,
    fontWeight: '600',
  },
  previewContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: 'center',
  },
  previewText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: 4,
  },
  previewSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
});