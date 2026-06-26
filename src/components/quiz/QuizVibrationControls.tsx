/**
 * Quiz Vibration Controls Component
 *
 * Provides UI for managing vibration preferences:
 * - Enable/disable vibration
 * - Adjust vibration intensity
 * - Configure vibration patterns for different events
 * - Test vibration patterns
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuizVibration } from '@/hooks/useQuizVibration';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import type { VibrationPattern } from '@/types/quizVibration';

interface QuizVibrationControlsProps {
  visible: boolean;
  onClose: () => void;
}

const VIBRATION_PATTERNS: { label: string; value: VibrationPattern; description: string }[] = [
  { label: 'Light', value: 'light', description: 'Gentle tap for subtle feedback' },
  { label: 'Medium', value: 'medium', description: 'Standard vibration feedback' },
  { label: 'Heavy', value: 'heavy', description: 'Strong vibration for emphasis' },
  { label: 'Success', value: 'success', description: 'Success notification pattern' },
  { label: 'Error', value: 'error', description: 'Error notification pattern' },
  { label: 'Warning', value: 'warning', description: 'Warning notification pattern' },
  { label: 'Double Tap', value: 'double_tap', description: 'Two quick vibrations' },
  { label: 'Triple Tap', value: 'triple_tap', description: 'Three quick vibrations' },
];

const QuizVibrationControls: React.FC<QuizVibrationControlsProps> = ({ visible, onClose }) => {
  const {
    settings,
    isLoading,
    isEnabled,
    intensity,
    toggleEnabled,
    setIntensity,
    setPattern,
    resetSettings,
    testVibration,
  } = useQuizVibration();

  const [testingPattern, setTestingPattern] = useState<string | null>(null);

  if (!visible) return null;

  const handleTestVibration = async (pattern: VibrationPattern) => {
    setTestingPattern(pattern);
    await testVibration(pattern);
    setTimeout(() => setTestingPattern(null), 500);
  };

  const handlePatternChange = async (
    event: keyof typeof settings.patterns,
    pattern: VibrationPattern
  ) => {
    await setPattern(event, pattern);
    await handleTestVibration(pattern);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading vibration settings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Vibration Settings</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Enable/Disable Vibration */}
        <View style={styles.section}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="phone-portrait" size={24} color={Colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Enable Vibration</Text>
                <Text style={styles.settingDescription}>
                  Use haptic feedback during quizzes
                </Text>
              </View>
            </View>
            <Switch
              value={isEnabled}
              onValueChange={toggleEnabled}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.white}
            />
          </View>
        </View>

        {/* Vibration Intensity */}
        {isEnabled && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vibration Intensity</Text>
              <View style={styles.intensityOptions}>
                {(['light', 'medium', 'heavy'] as const).map((level) => (
                  <TouchableOpacity
                    key={level}
                    style={[
                      styles.intensityButton,
                      intensity === level && styles.intensityButtonActive,
                    ]}
                    onPress={() => setIntensity(level)}
                  >
                    <Text
                      style={[
                        styles.intensityButtonText,
                        intensity === level && styles.intensityButtonTextActive,
                      ]}
                    >
                      {level.charAt(0).toUpperCase() + level.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Vibration Patterns */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vibration Patterns</Text>

              {/* Correct Answer Pattern */}
              <View style={styles.patternSection}>
                <Text style={styles.patternLabel}>Correct Answer</Text>
                <View style={styles.patternOptions}>
                  {VIBRATION_PATTERNS.map((pattern) => (
                    <TouchableOpacity
                      key={pattern.value}
                      style={[
                        styles.patternButton,
                        settings.patterns.correctAnswer === pattern.value &&
                          styles.patternButtonActive,
                        testingPattern === pattern.value && styles.patternButtonTesting,
                      ]}
                      onPress={() => handlePatternChange('correctAnswer', pattern.value)}
                    >
                      <Text
                        style={[
                          styles.patternButtonText,
                          settings.patterns.correctAnswer === pattern.value &&
                            styles.patternButtonTextActive,
                        ]}
                      >
                        {pattern.label}
                      </Text>
                      <Ionicons
                        name={testingPattern === pattern.value ? 'flash' : 'play'}
                        size={16}
                        color={
                          settings.patterns.correctAnswer === pattern.value
                            ? Colors.white
                            : Colors.textSecondary
                        }
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Wrong Answer Pattern */}
              <View style={styles.patternSection}>
                <Text style={styles.patternLabel}>Wrong Answer</Text>
                <View style={styles.patternOptions}>
                  {VIBRATION_PATTERNS.map((pattern) => (
                    <TouchableOpacity
                      key={pattern.value}
                      style={[
                        styles.patternButton,
                        settings.patterns.wrongAnswer === pattern.value &&
                          styles.patternButtonActive,
                        testingPattern === pattern.value && styles.patternButtonTesting,
                      ]}
                      onPress={() => handlePatternChange('wrongAnswer', pattern.value)}
                    >
                      <Text
                        style={[
                          styles.patternButtonText,
                          settings.patterns.wrongAnswer === pattern.value &&
                            styles.patternButtonTextActive,
                        ]}
                      >
                        {pattern.label}
                      </Text>
                      <Ionicons
                        name={testingPattern === pattern.value ? 'flash' : 'play'}
                        size={16}
                        color={
                          settings.patterns.wrongAnswer === pattern.value
                            ? Colors.white
                            : Colors.textSecondary
                        }
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Streak Pattern */}
              <View style={styles.patternSection}>
                <Text style={styles.patternLabel}>Streak Achievement</Text>
                <View style={styles.patternOptions}>
                  {VIBRATION_PATTERNS.map((pattern) => (
                    <TouchableOpacity
                      key={pattern.value}
                      style={[
                        styles.patternButton,
                        settings.patterns.streak === pattern.value && styles.patternButtonActive,
                        testingPattern === pattern.value && styles.patternButtonTesting,
                      ]}
                      onPress={() => handlePatternChange('streak', pattern.value)}
                    >
                      <Text
                        style={[
                          styles.patternButtonText,
                          settings.patterns.streak === pattern.value &&
                            styles.patternButtonTextActive,
                        ]}
                      >
                        {pattern.label}
                      </Text>
                      <Ionicons
                        name={testingPattern === pattern.value ? 'flash' : 'play'}
                        size={16}
                        color={
                          settings.patterns.streak === pattern.value
                            ? Colors.white
                            : Colors.textSecondary
                        }
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Completion Pattern */}
              <View style={styles.patternSection}>
                <Text style={styles.patternLabel}>Quiz Completion</Text>
                <View style={styles.patternOptions}>
                  {VIBRATION_PATTERNS.map((pattern) => (
                    <TouchableOpacity
                      key={pattern.value}
                      style={[
                        styles.patternButton,
                        settings.patterns.completion === pattern.value &&
                          styles.patternButtonActive,
                        testingPattern === pattern.value && styles.patternButtonTesting,
                      ]}
                      onPress={() => handlePatternChange('completion', pattern.value)}
                    >
                      <Text
                        style={[
                          styles.patternButtonText,
                          settings.patterns.completion === pattern.value &&
                            styles.patternButtonTextActive,
                        ]}
                      >
                        {pattern.label}
                      </Text>
                      <Ionicons
                        name={testingPattern === pattern.value ? 'flash' : 'play'}
                        size={16}
                        color={
                          settings.patterns.completion === pattern.value
                            ? Colors.white
                            : Colors.textSecondary
                        }
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Test All Patterns */}
            <View style={styles.section}>
              <TouchableOpacity
                style={styles.testAllButton}
                onPress={async () => {
                  await testVibration('light');
                  await new Promise(resolve => setTimeout(resolve, 600));
                  await testVibration('success');
                  await new Promise(resolve => setTimeout(resolve, 600));
                  await testVibration('double_tap');
                  await new Promise(resolve => setTimeout(resolve, 600));
                  await testVibration('triple_tap');
                }}
              >
                <Ionicons name="pulse" size={20} color={Colors.primary} />
                <Text style={styles.testAllButtonText}>Test All Patterns</Text>
              </TouchableOpacity>
            </View>

            {/* Reset Settings */}
            <View style={styles.section}>
              <TouchableOpacity
                style={styles.resetButton}
                onPress={async () => {
                  await resetSettings();
                  onClose();
                }}
              >
                <Ionicons name="refresh" size={20} color={Colors.error} />
                <Text style={styles.resetButtonText}>Reset to Defaults</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.xl,
    fontWeight: 'bold',
    color: Colors.text,
  },
  closeButton: {
    padding: Spacing.sm,
  },
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: Typography.md,
    color: Colors.textSecondary,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.lg,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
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
  settingLabel: {
    fontSize: Typography.md,
    fontWeight: '600',
    color: Colors.text,
  },
  settingDescription: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  intensityOptions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  intensityButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  intensityButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  intensityButtonText: {
    fontSize: Typography.sm,
    fontWeight: '600',
    color: Colors.text,
  },
  intensityButtonTextActive: {
    color: Colors.white,
  },
  patternSection: {
    marginBottom: Spacing.lg,
  },
  patternLabel: {
    fontSize: Typography.md,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  patternOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  patternButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
  },
  patternButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  patternButtonTesting: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  patternButtonText: {
    fontSize: Typography.sm,
    color: Colors.text,
  },
  patternButtonTextActive: {
    color: Colors.white,
    fontWeight: '600',
  },
  testAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
  },
  testAllButtonText: {
    fontSize: Typography.md,
    fontWeight: '600',
    color: Colors.primary,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: BorderRadius.md,
  },
  resetButtonText: {
    fontSize: Typography.md,
    fontWeight: '600',
    color: Colors.error,
  },
});

export default QuizVibrationControls;