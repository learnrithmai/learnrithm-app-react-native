/**
 * Quiz Sound Controls Component
 *
 * UI component for controlling quiz sound effects:
 * - Mute/unmute toggle
 * - Volume slider
 * - Individual sound toggles
 * - Haptic feedback toggle
 * - Settings persistence
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Slider,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import { quizSoundManager } from '@/utils/quizSoundManager';
import type { SoundSettings } from '@/types/quizSoundEffects';

interface QuizSoundControlsProps {
  visible?: boolean;
  onClose?: () => void;
  onSettingsChange?: (settings: SoundSettings) => void;
}

export const QuizSoundControls: React.FC<QuizSoundControlsProps> = ({
  visible = true,
  onClose,
  onSettingsChange,
}) => {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<SoundSettings>(quizSoundManager.getSettings());
  const [isLoading, setIsLoading] = useState(false);

  // Load settings on mount
  useEffect(() => {
    const loadInitialSettings = async () => {
      setIsLoading(true);
      await quizSoundManager.loadSettings();
      setSettings(quizSoundManager.getSettings());
      setIsLoading(false);
    };

    loadInitialSettings();
  }, []);

  // Handle settings update
  const handleSettingChange = async (key: keyof SoundSettings, value: boolean | number) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    quizSoundManager.updateSettings(newSettings);
    await quizSoundManager.saveSettings();

    onSettingsChange?.(newSettings);
  };

  // Toggle mute
  const handleMuteToggle = async () => {
    const newSettings = { ...settings, soundsEnabled: !settings.soundsEnabled };
    setSettings(newSettings);
    quizSoundManager.updateSettings(newSettings);
    await quizSoundManager.saveSettings();

    onSettingsChange?.(newSettings);
  };

  // Handle volume change
  const handleVolumeChange = async (value: number) => {
    const newSettings = { ...settings, masterVolume: value };
    setSettings(newSettings);
    quizSoundManager.updateSettings(newSettings);
    await quizSoundManager.saveSettings();

    onSettingsChange?.(newSettings);
  };

  // Test sound
  const handleTestSound = async (type: 'correct' | 'incorrect' | 'completion') => {
    await quizSoundManager.playSound(type);
  };

  if (!visible) return null;

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Sound Settings</Text>
        {onClose && (
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={Colors.text.primary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Master Controls */}
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name={settings.soundsEnabled ? 'volume-high' : 'volume-mute'}
                size={24}
                color={Colors.primary.main}
              />
              <Text style={styles.label}>Master Mute</Text>
            </View>
            <Switch
              value={settings.soundsEnabled}
              onValueChange={handleMuteToggle}
              trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
              thumbColor={settings.soundsEnabled ? Colors.primary.main : Colors.gray.medium}
              disabled={isLoading}
            />
          </View>

          {/* Volume Slider */}
          {settings.soundsEnabled && (
            <View style={styles.volumeSection}>
              <View style={styles.row}>
                <Ionicons name="volume-low" size={20} color={Colors.text.secondary} />
                <Text style={styles.volumeLabel}>Volume</Text>
                <Text style={styles.volumeValue}>{Math.round(settings.masterVolume * 100)}%</Text>
                <Ionicons name="volume-high" size={20} color={Colors.text.secondary} />
              </View>
              <Slider
                style={styles.slider}
                value={settings.masterVolume}
                onValueChange={handleVolumeChange}
                minimumValue={0}
                maximumValue={1}
                step={0.1}
                minimumTrackTintColor={Colors.primary.main}
                maximumTrackTintColor={Colors.gray.light}
                thumbTintColor={Colors.primary.main}
                disabled={isLoading}
              />
            </View>
          )}
        </View>

        {/* Haptic Feedback */}
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons
                name={settings.hapticsEnabled ? 'phone-portrait' : 'phone-portrait-outline'}
                size={24}
                color={Colors.primary.main}
              />
              <Text style={styles.label}>Haptic Feedback</Text>
            </View>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(value) => handleSettingChange('hapticsEnabled', value)}
              trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
              thumbColor={settings.hapticsEnabled ? Colors.primary.main : Colors.gray.medium}
              disabled={isLoading}
            />
          </View>
        </View>

        {/* Individual Sound Controls */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sound Effects</Text>

          {/* Correct Sound */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.success.main} />
              <Text style={styles.label}>Correct Answer</Text>
            </View>
            <View style={styles.rowRight}>
              <TouchableOpacity
                onPress={() => handleTestSound('correct')}
                style={styles.testButton}
                disabled={isLoading || !settings.soundsEnabled || !settings.correctSoundEnabled}
              >
                <Ionicons name="play" size={20} color={Colors.primary.main} />
              </TouchableOpacity>
              <Switch
                value={settings.correctSoundEnabled}
                onValueChange={(value) => handleSettingChange('correctSoundEnabled', value)}
                trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
                thumbColor={settings.correctSoundEnabled ? Colors.primary.main : Colors.gray.medium}
                disabled={isLoading}
              />
            </View>
          </View>

          {/* Incorrect Sound */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="close-circle" size={24} color={Colors.error.main} />
              <Text style={styles.label}>Incorrect Answer</Text>
            </View>
            <View style={styles.rowRight}>
              <TouchableOpacity
                onPress={() => handleTestSound('incorrect')}
                style={styles.testButton}
                disabled={isLoading || !settings.soundsEnabled || !settings.incorrectSoundEnabled}
              >
                <Ionicons name="play" size={20} color={Colors.primary.main} />
              </TouchableOpacity>
              <Switch
                value={settings.incorrectSoundEnabled}
                onValueChange={(value) => handleSettingChange('incorrectSoundEnabled', value)}
                trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
                thumbColor={settings.incorrectSoundEnabled ? Colors.primary.main : Colors.gray.medium}
                disabled={isLoading}
              />
            </View>
          </View>

          {/* Completion Sound */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="trophy" size={24} color={Colors.warning.main} />
              <Text style={styles.label}>Quiz Completion</Text>
            </View>
            <View style={styles.rowRight}>
              <TouchableOpacity
                onPress={() => handleTestSound('completion')}
                style={styles.testButton}
                disabled={isLoading || !settings.soundsEnabled || !settings.completionSoundEnabled}
              >
                <Ionicons name="play" size={20} color={Colors.primary.main} />
              </TouchableOpacity>
              <Switch
                value={settings.completionSoundEnabled}
                onValueChange={(value) => handleSettingChange('completionSoundEnabled', value)}
                trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
                thumbColor={settings.completionSoundEnabled ? Colors.primary.main : Colors.gray.medium}
                disabled={isLoading}
              />
            </View>
          </View>

          {/* Streak Sound */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="flash" size={24} color={Colors.primary.main} />
              <Text style={styles.label}>Streak Bonus</Text>
            </View>
            <View style={styles.rowRight}>
              <Switch
                value={settings.streakSoundEnabled}
                onValueChange={(value) => handleSettingChange('streakSoundEnabled', value)}
                trackColor={{ false: Colors.gray.light, true: Colors.primary.light }}
                thumbColor={settings.streakSoundEnabled ? Colors.primary.main : Colors.gray.medium}
                disabled={isLoading}
              />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Reset Button */}
      <TouchableOpacity
        style={styles.resetButton}
        onPress={() => {
          quizSoundManager.resetSettings();
          const resetSettings = quizSoundManager.getSettings();
          setSettings(resetSettings);
          onSettingsChange?.(resetSettings);
        }}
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
    borderBottomColor: Colors.ui.border,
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
    borderBottomColor: Colors.ui.border,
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
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  label: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
  volumeSection: {
    marginTop: Spacing.sm,
    marginLeft: 32,
  },
  volumeLabel: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    flex: 1,
    marginLeft: Spacing.sm,
  },
  volumeValue: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    marginRight: Spacing.sm,
  },
  slider: {
    height: 40,
    marginTop: Spacing.xs,
  },
  testButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary.light,
    justifyContent: 'center',
    alignItems: 'center',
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
