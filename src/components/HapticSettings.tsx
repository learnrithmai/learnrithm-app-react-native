/**
 * Haptic Settings Component
 *
 * UI component for configuring haptic feedback:
 * - Enable/disable toggle
 * - Intensity selection (light, medium, heavy)
 * - Reduce motion (accessibility)
 * - Test different haptic patterns
 * - Preset demonstrations
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import { useHapticFeedback, HapticIntensity } from '@/hooks/useHapticFeedback';

interface HapticSettingsProps {
  visible?: boolean;
  onClose?: () => void;
  onSettingsChange?: (settings: any) => void;
}

export const HapticSettings: React.FC<HapticSettingsProps> = ({
  visible = true,
  onClose,
  onSettingsChange,
}) => {
  const insets = useSafeAreaInsets();
  const {
    settings,
    isLoading,
    triggerImpact,
    triggerNotification,
    triggerPattern,
    triggerButtonPress,
    triggerCardPress,
    triggerSuccess,
    triggerError,
    triggerAchievement,
    setEnabled,
    setIntensity,
    setReduceMotion,
    resetSettings,
  } = useHapticFeedback();

  const [localSettings, setLocalSettings] = useState(settings);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  // Handle toggle change
  const handleToggleChange = async (key: string, value: boolean) => {
    const newSettings = { ...localSettings, [key]: value };
    setLocalSettings(newSettings);

    if (key === 'enabled') {
      await setEnabled(value);
    } else if (key === 'reduceMotion') {
      await setReduceMotion(value);
    }

    onSettingsChange?.(newSettings);
  };

  // Handle intensity change
  const handleIntensityChange = async (intensity: HapticIntensity) => {
    const newSettings = { ...localSettings, intensity };
    setLocalSettings(newSettings);
    await setIntensity(intensity);
    onSettingsChange?.(newSettings);
  };

  // Test individual haptic patterns
  const testImpact = async (intensity: HapticIntensity) => {
    await triggerImpact(intensity);
  };

  const testNotification = async (type: 'success' | 'warning' | 'error') => {
    if (type === 'success') {
      await triggerSuccess();
    } else if (type === 'warning') {
      await triggerNotification('warning');
    } else {
      await triggerError();
    }
  };

  const testPattern = async (pattern: 'single' | 'double' | 'triple') => {
    await triggerPattern(pattern);
  };

  // Test preset interactions
  const testPreset = async (preset: string) => {
    switch (preset) {
      case 'button':
        await triggerButtonPress();
        break;
      case 'card':
        await triggerCardPress();
        break;
      case 'success':
        await triggerSuccess();
        break;
      case 'error':
        await triggerError();
        break;
      case 'achievement':
        await triggerAchievement();
        break;
    }
  };

  // Reset to defaults
  const handleReset = async () => {
    Alert.alert(
      'Reset Haptic Settings',
      'Are you sure you want to reset haptic settings to default?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetSettings();
            Alert.alert('Settings Reset', 'Haptic settings have been reset to defaults.');
          },
        },
      ]
    );
  };

  if (!visible) return null;

  const intensityOptions: { value: HapticIntensity; label: string; description: string }[] = [
    { value: 'light', label: 'Light', description: 'Subtle feedback for common interactions' },
    { value: 'medium', label: 'Medium', description: 'Moderate feedback for important actions' },
    { value: 'heavy', label: 'Heavy', description: 'Strong feedback for significant events' },
  ];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Haptic Feedback</Text>
        {onClose && (
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Enable/Disable */}
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name={localSettings.enabled ? 'phone-portrait' : 'phone-portrait-outline'}
                size={24}
                color={Colors.primary.main}
              />
              <View style={styles.textContainer}>
                <Text style={styles.label}>Enable Haptic Feedback</Text>
                <Text style={styles.description}>Vibrate on interactions</Text>
              </View>
            </View>
            <Switch
              value={localSettings.enabled}
              onValueChange={(value) => handleToggleChange('enabled', value)}
              trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
              thumbColor={localSettings.enabled ? Colors.primary.main : Colors.gray.medium}
              disabled={isLoading}
            />
          </View>
        </View>

        {/* Intensity Selection */}
        {localSettings.enabled && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Feedback Intensity</Text>
            {intensityOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.intensityOption,
                  localSettings.intensity === option.value && styles.intensityOptionSelected,
                ]}
                onPress={() => handleIntensityChange(option.value)}
                disabled={isLoading}
              >
                <View style={styles.rowLeft}>
                  <Ionicons
                    name={
                      localSettings.intensity === option.value
                        ? 'radio-button-on'
                        : 'radio-button-off'
                    }
                    size={24}
                    color={
                      localSettings.intensity === option.value
                        ? Colors.primary.main
                        : Colors.gray.medium
                    }
                  />
                  <View style={styles.textContainer}>
                    <Text
                      style={[
                        styles.intensityLabel,
                        localSettings.intensity === option.value && styles.intensityLabelSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text style={styles.description}>{option.description}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Accessibility */}
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name={localSettings.reduceMotion ? ' accessibility' : 'body-outline'}
                size={24}
                color={Colors.primary.main}
              />
              <View style={styles.textContainer}>
                <Text style={styles.label}>Reduce Motion</Text>
                <Text style={styles.description}>Minimize haptic patterns</Text>
              </View>
            </View>
            <Switch
              value={localSettings.reduceMotion}
              onValueChange={(value) => handleToggleChange('reduceMotion', value)}
              trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
              thumbColor={localSettings.reduceMotion ? Colors.primary.main : Colors.gray.medium}
              disabled={isLoading}
            />
          </View>
        </View>

        {/* Test Section */}
        {localSettings.enabled && !localSettings.reduceMotion && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Test Haptic Patterns</Text>

            {/* Impact Tests */}
            <View style={styles.testGroup}>
              <Text style={styles.testGroupTitle}>Impact Feedback</Text>
              <View style={styles.testButtonRow}>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testImpact('light')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Light</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testImpact('medium')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Medium</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testImpact('heavy')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Heavy</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Notification Tests */}
            <View style={styles.testGroup}>
              <Text style={styles.testGroupTitle}>Notification Feedback</Text>
              <View style={styles.testButtonRow}>
                <TouchableOpacity
                  style={[styles.testButton, styles.successButton]}
                  onPress={() => testNotification('success')}
                  disabled={isLoading}
                >
                  <Ionicons name="checkmark-circle" size={16} color={Colors.white} />
                  <Text style={styles.testButtonText}>Success</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.testButton, styles.warningButton]}
                  onPress={() => testNotification('warning')}
                  disabled={isLoading}
                >
                  <Ionicons name="warning" size={16} color={Colors.white} />
                  <Text style={styles.testButtonText}>Warning</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.testButton, styles.errorButton]}
                  onPress={() => testNotification('error')}
                  disabled={isLoading}
                >
                  <Ionicons name="close-circle" size={16} color={Colors.white} />
                  <Text style={styles.testButtonText}>Error</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Pattern Tests */}
            <View style={styles.testGroup}>
              <Text style={styles.testGroupTitle}>Pattern Feedback</Text>
              <View style={styles.testButtonRow}>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testPattern('single')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Single</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testPattern('double')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Double</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testPattern('triple')}
                  disabled={isLoading}
                >
                  <Text style={styles.testButtonText}>Triple</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Preset Demonstrations */}
        {localSettings.enabled && !localSettings.reduceMotion && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Interactive Presets</Text>

            <View style={styles.presetGrid}>
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => testPreset('button')}
                disabled={isLoading}
              >
                <Ionicons name="hand-left" size={24} color={Colors.primary.main} />
                <Text style={styles.presetLabel}>Button</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => testPreset('card')}
                disabled={isLoading}
              >
                <Ionicons name="card" size={24} color={Colors.primary.main} />
                <Text style={styles.presetLabel}>Card</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => testPreset('success')}
                disabled={isLoading}
              >
                <Ionicons name="checkmark-circle" size={24} color={Colors.success.main} />
                <Text style={styles.presetLabel}>Success</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => testPreset('error')}
                disabled={isLoading}
              >
                <Ionicons name="close-circle" size={24} color={Colors.error.main} />
                <Text style={styles.presetLabel}>Error</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => testPreset('achievement')}
                disabled={isLoading}
              >
                <Ionicons name="trophy" size={24} color={Colors.warning.main} />
                <Text style={styles.presetLabel}>Achievement</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Reset Button */}
      <TouchableOpacity
        style={styles.resetButton}
        onPress={handleReset}
        disabled={isLoading}
      >
        <Text style={styles.resetButtonText}>Reset to Defaults</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray.light,
  },
  title: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.primary,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  section: {
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray.light,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  textContainer: {
    marginLeft: Spacing.sm,
    flex: 1,
  },
  label: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
  },
  description: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  intensityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.xs,
  },
  intensityOptionSelected: {
    backgroundColor: Colors.primary.light,
  },
  intensityLabel: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
  },
  intensityLabelSelected: {
    color: Colors.primary.main,
  },
  testGroup: {
    marginBottom: Spacing.md,
  },
  testGroupTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  testButtonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary.light,
    gap: Spacing.xs,
  },
  successButton: {
    backgroundColor: Colors.success.main,
  },
  warningButton: {
    backgroundColor: Colors.warning.main,
  },
  errorButton: {
    backgroundColor: Colors.error.main,
  },
  testButtonText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.primary.main,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  presetButton: {
    width: (Spacing.screenWidth - Spacing.md * 2 - Spacing.sm * 2) / 3,
    aspectRatio: 1,
    backgroundColor: Colors.gray.light,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  presetLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
  },
  resetButton: {
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.gray.light,
    alignItems: 'center',
  },
  resetButtonText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.primary,
  },
});