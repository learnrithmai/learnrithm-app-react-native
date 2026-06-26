/**
 * ShuffleToggle Component
 *
 * Toggle switches for quiz shuffle preferences:
 * - Shuffle questions on/off
 * - Shuffle answer options on/off
 * - Persists to AsyncStorage
 * - Haptic feedback
 * - Clean, editorial design
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Shadows, Typography } from '@/styles/theme';
import {
  saveQuizShufflePreference,
  getQuizShufflePreference,
  type QuizShuffleSettings,
} from '@/utils/quizSettingsStorage';
import * as Haptics from 'expo-haptics';

interface ShuffleToggleProps {
  onSettingsChange?: (settings: QuizShuffleSettings) => void;
  showLabel?: boolean;
  inline?: boolean;
}

const ShuffleToggle: React.FC<ShuffleToggleProps> = ({
  onSettingsChange,
  showLabel = true,
  inline = false,
}) => {
  const [settings, setSettings] = useState<QuizShuffleSettings>({
    shuffleQuestions: true,
    shuffleOptions: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setIsLoading(true);
      const savedSettings = await getQuizShufflePreference();
      setSettings(savedSettings);
    } catch (error) {
      console.error('Failed to load shuffle settings:', error);
      // Keep defaults on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleQuestions = async (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const newSettings = {
      ...settings,
      shuffleQuestions: value,
    };

    setSettings(newSettings);
    await saveSettings(newSettings);
  };

  const handleToggleOptions = async (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const newSettings = {
      ...settings,
      shuffleOptions: value,
    };

    setSettings(newSettings);
    await saveSettings(newSettings);
  };

  const saveSettings = async (newSettings: QuizShuffleSettings) => {
    try {
      setIsSaving(true);
      await saveQuizShufflePreference(newSettings);
      onSettingsChange?.(newSettings);
    } catch (error) {
      console.error('Failed to save shuffle settings:', error);
      // Revert on error
      setSettings(settings);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, inline && styles.containerInline]}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, inline && styles.containerInline]}>
      {showLabel && !inline && (
        <>
          <View style={styles.header}>
            <Ionicons name="shuffle-outline" size={24} color={Colors.primary} />
            <Text style={styles.title}>Quiz Preferences</Text>
          </View>
          <Text style={styles.description}>
            Customize how questions and answers are displayed
          </Text>
        </>
      )}

      <View style={styles.togglesContainer}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <Text style={styles.toggleLabel}>Shuffle Questions</Text>
            <Text style={styles.toggleDescription}>
              Randomize question order each time
            </Text>
          </View>
          <Switch
            testID="shuffle-questions-toggle"
            value={settings.shuffleQuestions}
            onValueChange={handleToggleQuestions}
            disabled={isSaving}
            trackColor={{
              false: Colors.ui.border,
              true: Colors.primary,
            }}
            thumbColor={Colors.background.secondary}
            ios_backgroundColor={Colors.ui.border}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <Text style={styles.toggleLabel}>Shuffle Options</Text>
            <Text style={styles.toggleDescription}>
              Randomize answer options within questions
            </Text>
          </View>
          <Switch
            testID="shuffle-options-toggle"
            value={settings.shuffleOptions}
            onValueChange={handleToggleOptions}
            disabled={isSaving}
            trackColor={{
              false: Colors.ui.border,
              true: Colors.primary,
            }}
            thumbColor={Colors.background.secondary}
            ios_backgroundColor={Colors.ui.border}
          />
        </View>
      </View>

      {isSaving && (
        <View style={styles.savingIndicator}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.savingText}>Saving...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    ...Shadows.sm,
  },
  containerInline: {
    padding: Spacing.md,
    backgroundColor: 'transparent',
    borderWidth: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
  description: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.lg,
    lineHeight: 20,
  },
  togglesContainer: {
    gap: Spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  toggleInfo: {
    flex: 1,
    marginRight: Spacing.md,
  },
  toggleLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
    marginBottom: Spacing.xs / 2,
  },
  toggleDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    lineHeight: 16,
  },
  savingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  savingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
});

export default ShuffleToggle;
