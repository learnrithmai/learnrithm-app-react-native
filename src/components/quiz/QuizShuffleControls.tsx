/**
 * Quiz Shuffle Controls Component
 *
 * Provides advanced shuffle controls for quiz questions:
 * - Toggle question shuffling
 * - Toggle answer option shuffling
 * - Advanced grouping options
 * - Shuffle quality indicators
 * - Real-time shuffle preview
 * - Shuffle preferences persistence
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import {
  validateShuffleQuality,
  enhancedFisherYatesShuffle,
  type AdvancedShuffleConfig,
} from '@/utils/quizShuffle';
import { QuizQuestion } from '@/constants/quizData';
import {
  saveQuizShufflePreference,
  getQuizShufflePreference,
  type QuizShuffleSettings,
} from '@/utils/quizSettingsStorage';

interface QuizShuffleControlsProps {
  visible: boolean;
  onClose: () => void;
  questions: QuizQuestion[];
  currentSettings: QuizShuffleSettings;
  onSettingsChange: (settings: QuizShuffleSettings) => void;
  onApplyShuffle?: (config: AdvancedShuffleConfig) => void;
}

type ShuffleMode = 'basic' | 'advanced';

interface QualityMetrics {
  isUniform: boolean;
  entropy: number;
  distribution: Record<string, number>;
  quality: 'excellent' | 'good' | 'fair' | 'poor';
}

export const QuizShuffleControls: React.FC<QuizShuffleControlsProps> = ({
  visible,
  onClose,
  questions,
  currentSettings,
  onSettingsChange,
  onApplyShuffle,
}) => {
  const [shuffleSettings, setShuffleSettings] = useState<QuizShuffleSettings>(currentSettings);
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>('basic');
  const [advancedConfig, setAdvancedConfig] = useState<AdvancedShuffleConfig>({
    shuffleQuestions: true,
    shuffleOptions: true,
    groupByDifficulty: false,
    groupByTopic: false,
    maintainSpread: false,
    ensureDistribution: false,
  });
  const [qualityMetrics, setQualityMetrics] = useState<QualityMetrics | null>(null);
  const [isTestingShuffle, setIsTestingShuffle] = useState(false);
  const [previewCount, setPreviewCount] = useState(0);

  // Load saved settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const saved = await getQuizShufflePreference();
        setShuffleSettings(saved);
        setAdvancedConfig(prev => ({
          ...prev,
          shuffleQuestions: saved.shuffleQuestions,
          shuffleOptions: saved.shuffleOptions,
        }));
      } catch (error) {
        console.error('Failed to load shuffle settings:', error);
      }
    };
    loadSettings();
  }, []);

  // Test shuffle quality when settings change
  useEffect(() => {
    if (questions.length > 0 && shuffleMode === 'advanced') {
      testShuffleQuality();
    }
  }, [advancedConfig, shuffleMode, questions]);

  const testShuffleQuality = useCallback(() => {
    setIsTestingShuffle(true);
    try {
      const seed = Date.now();
      const shuffleFn = (arr: QuizQuestion[]) =>
        enhancedFisherYatesShuffle(arr, seed);

      const metrics = validateShuffleQuality(
        shuffleFn,
        questions,
        100 // Use 100 iterations for quick testing
      );

      setQualityMetrics(metrics);
      setPreviewCount(prev => prev + 1);
    } catch (error) {
      console.error('Shuffle quality test failed:', error);
    } finally {
      setIsTestingShuffle(false);
    }
  }, [questions]);

  const handleBasicToggle = async (key: keyof QuizShuffleSettings, value: boolean) => {
    const newSettings = { ...shuffleSettings, [key]: value };
    setShuffleSettings(newSettings);

    try {
      await saveQuizShufflePreference(newSettings);
      onSettingsChange(newSettings);
    } catch (error) {
      console.error('Failed to save shuffle settings:', error);
    }
  };

  const handleAdvancedToggle = (key: keyof AdvancedShuffleConfig, value: boolean) => {
    setAdvancedConfig(prev => ({ ...prev, [key]: value }));

    // Sync basic settings
    if (key === 'shuffleQuestions' || key === 'shuffleOptions') {
      handleBasicToggle(
        key as keyof QuizShuffleSettings,
        value
      );
    }
  };

  const handleApplyShuffle = () => {
    if (onApplyShuffle) {
      const config: AdvancedShuffleConfig = shuffleMode === 'basic'
        ? {
            shuffleQuestions: shuffleSettings.shuffleQuestions,
            shuffleOptions: shuffleSettings.shuffleOptions,
          }
        : advancedConfig;

      onApplyShuffle(config);
      onClose();
    }
  };

  const handleResetToDefaults = async () => {
    const defaults: QuizShuffleSettings = {
      shuffleQuestions: true,
      shuffleOptions: true,
    };
    setShuffleSettings(defaults);
    setAdvancedConfig({
      shuffleQuestions: true,
      shuffleOptions: true,
      groupByDifficulty: false,
      groupByTopic: false,
      maintainSpread: false,
      ensureDistribution: false,
    });

    try {
      await saveQuizShufflePreference(defaults);
      onSettingsChange(defaults);
    } catch (error) {
      console.error('Failed to reset shuffle settings:', error);
    }
  };

  const getQualityColor = () => {
    if (!qualityMetrics) return Colors.textSecondary;

    switch (qualityMetrics.quality) {
      case 'excellent':
        return Colors.success;
      case 'good':
        return Colors.success;
      case 'fair':
        return Colors.warning;
      case 'poor':
        return Colors.error;
      default:
        return Colors.textSecondary;
    }
  };

  const getQualityIcon = () => {
    if (!qualityMetrics) return 'help-circle';

    switch (qualityMetrics.quality) {
      case 'excellent':
        return 'checkmark-circle';
      case 'good':
        return 'checkmark-circle';
      case 'fair':
        return 'warning';
      case 'poor':
        return 'close-circle';
      default:
        return 'help-circle';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Quiz Shuffle Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView style={styles.content}>
            {/* Mode Toggle */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Shuffle Mode</Text>
              <View style={styles.modeToggle}>
                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    shuffleMode === 'basic' && styles.modeButtonActive,
                  ]}
                  onPress={() => setShuffleMode('basic')}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      shuffleMode === 'basic' && styles.modeButtonTextActive,
                    ]}
                  >
                    Basic
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    shuffleMode === 'advanced' && styles.modeButtonActive,
                  ]}
                  onPress={() => setShuffleMode('advanced')}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      shuffleMode === 'advanced' && styles.modeButtonTextActive,
                    ]}
                  >
                    Advanced
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Basic Controls */}
            {shuffleMode === 'basic' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Basic Options</Text>

                {/* Shuffle Questions */}
                <View style={styles.settingRow}>
                  <View style={styles.settingInfo}>
                    <Ionicons name="shuffle" size={20} color={Colors.primary} />
                    <View style={styles.settingText}>
                      <Text style={styles.settingLabel}>Shuffle Questions</Text>
                      <Text style={styles.settingDescription}>
                        Randomize question order
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={shuffleSettings.shuffleQuestions}
                    onValueChange={(value) => handleBasicToggle('shuffleQuestions', value)}
                    trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                    thumbColor={shuffleSettings.shuffleQuestions ? Colors.primary : Colors.inactive}
                  />
                </View>

                {/* Shuffle Options */}
                <View style={styles.settingRow}>
                  <View style={styles.settingInfo}>
                    <Ionicons name="list" size={20} color={Colors.primary} />
                    <View style={styles.settingText}>
                      <Text style={styles.settingLabel}>Shuffle Answer Options</Text>
                      <Text style={styles.settingDescription}>
                        Randomize answer positions
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={shuffleSettings.shuffleOptions}
                    onValueChange={(value) => handleBasicToggle('shuffleOptions', value)}
                    trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                    thumbColor={shuffleSettings.shuffleOptions ? Colors.primary : Colors.inactive}
                  />
                </View>
              </View>
            )}

            {/* Advanced Controls */}
            {shuffleMode === 'advanced' && (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Advanced Options</Text>

                  {/* Group by Difficulty */}
                  <View style={styles.settingRow}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="layers" size={20} color={Colors.primary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingLabel}>Group by Difficulty</Text>
                        <Text style={styles.settingDescription}>
                          Organize questions by difficulty level
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={advancedConfig.groupByDifficulty || false}
                      onValueChange={(value) => handleAdvancedToggle('groupByDifficulty', value)}
                      trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                      thumbColor={advancedConfig.groupByDifficulty ? Colors.primary : Colors.inactive}
                    />
                  </View>

                  {/* Group by Topic */}
                  <View style={styles.settingRow}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="folder" size={20} color={Colors.primary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingLabel}>Group by Topic</Text>
                        <Text style={styles.settingDescription}>
                          Organize questions by topic
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={advancedConfig.groupByTopic || false}
                      onValueChange={(value) => handleAdvancedToggle('groupByTopic', value)}
                      trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                      thumbColor={advancedConfig.groupByTopic ? Colors.primary : Colors.inactive}
                    />
                  </View>

                  {/* Maintain Spread */}
                  <View style={styles.settingRow}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="grid" size={20} color={Colors.primary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingLabel}>Maintain Spread</Text>
                        <Text style={styles.settingDescription}>
                          Distribute questions evenly
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={advancedConfig.maintainSpread || false}
                      onValueChange={(value) => handleAdvancedToggle('maintainSpread', value)}
                      trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                      thumbColor={advancedConfig.maintainSpread ? Colors.primary : Colors.inactive}
                    />
                  </View>

                  {/* Ensure Distribution */}
                  <View style={styles.settingRow}>
                    <View style={styles.settingInfo}>
                      <Ionicons name="balance-scale" size={20} color={Colors.primary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingLabel}>Ensure Distribution</Text>
                        <Text style={styles.settingDescription}>
                          Optimal question distribution
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={advancedConfig.ensureDistribution || false}
                      onValueChange={(value) => handleAdvancedToggle('ensureDistribution', value)}
                      trackColor={{ false: Colors.inactive, true: Colors.primaryLight }}
                      thumbColor={advancedConfig.ensureDistribution ? Colors.primary : Colors.inactive}
                    />
                  </View>
                </View>

                {/* Shuffle Quality */}
                {qualityMetrics && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Shuffle Quality</Text>

                    <View style={styles.qualityCard}>
                      <View style={styles.qualityHeader}>
                        <Ionicons
                          name={getQualityIcon()}
                          size={24}
                          color={getQualityColor()}
                        />
                        <Text style={[styles.qualityText, { color: getQualityColor() }]}>
                          {qualityMetrics.quality.toUpperCase()} QUALITY
                        </Text>
                      </View>

                      <View style={styles.qualityMetrics}>
                        <View style={styles.metric}>
                          <Text style={styles.metricLabel}>Uniformity</Text>
                          <Text style={styles.metricValue}>
                            {qualityMetrics.isUniform ? '✓ Yes' : '✗ No'}
                          </Text>
                        </View>

                        <View style={styles.metric}>
                          <Text style={styles.metricLabel}>Entropy</Text>
                          <Text style={styles.metricValue}>
                            {(qualityMetrics.entropy * 100).toFixed(1)}%
                          </Text>
                        </View>

                        <View style={styles.metric}>
                          <Text style={styles.metricLabel}>Distribution</Text>
                          <Text style={styles.metricValue}>
                            {Object.keys(qualityMetrics.distribution).length} items
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={testShuffleQuality}
                        style={styles.retestButton}
                        disabled={isTestingShuffle}
                      >
                        {isTestingShuffle ? (
                          <ActivityIndicator size="small" color={Colors.primary} />
                        ) : (
                          <Text style={styles.retestButtonText}>Test Again</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Info Section */}
            <View style={styles.infoSection}>
              <Text style={styles.infoTitle}>About Shuffle</Text>
              <Text style={styles.infoText}>
                Fisher-Yates shuffle algorithm ensures unbiased randomization. Quality metrics
                measure distribution uniformity and randomness entropy.
              </Text>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={handleResetToDefaults}
              style={styles.resetButton}
            >
              <Text style={styles.resetButtonText}>Reset Defaults</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleApplyShuffle}
              style={styles.applyButton}
            >
              <Text style={styles.applyButtonText}>Apply Shuffle</Text>
            </TouchableOpacity>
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
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.large,
    borderTopRightRadius: BorderRadius.large,
    maxHeight: '90%',
    ...Shadows.medium,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.large,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.fontSize.large,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text,
  },
  closeButton: {
    padding: Spacing.small,
  },
  content: {
    flex: 1,
    padding: Spacing.large,
  },
  section: {
    marginBottom: Spacing.large,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text,
    marginBottom: Spacing.medium,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    padding: Spacing.small,
  },
  modeButton: {
    flex: 1,
    paddingVertical: Spacing.medium,
    paddingHorizontal: Spacing.large,
    borderRadius: BorderRadius.small,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: Colors.primary,
  },
  modeButtonText: {
    fontSize: Typography.fontSize.small,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.textSecondary,
  },
  modeButtonTextActive: {
    color: Colors.white,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.medium,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    marginLeft: Spacing.medium,
    flex: 1,
  },
  settingLabel: {
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text,
  },
  settingDescription: {
    fontSize: Typography.fontSize.small,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  qualityCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    padding: Spacing.medium,
    ...Shadows.small,
  },
  qualityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.medium,
  },
  qualityText: {
    marginLeft: Spacing.small,
    fontSize: Typography.fontSize.small,
    fontWeight: Typography.fontWeight.bold,
  },
  qualityMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.medium,
  },
  metric: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: Typography.fontSize.small,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text,
  },
  retestButton: {
    backgroundColor: Colors.primaryLight,
    paddingVertical: Spacing.small,
    paddingHorizontal: Spacing.medium,
    borderRadius: BorderRadius.small,
    alignItems: 'center',
  },
  retestButtonText: {
    color: Colors.primary,
    fontSize: Typography.fontSize.small,
    fontWeight: Typography.fontWeight.medium,
  },
  infoSection: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.medium,
    padding: Spacing.medium,
    marginBottom: Spacing.large,
  },
  infoTitle: {
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text,
    marginBottom: Spacing.small,
  },
  infoText: {
    fontSize: Typography.fontSize.small,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeight.medium,
  },
  footer: {
    flexDirection: 'row',
    padding: Spacing.large,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: Spacing.medium,
  },
  resetButton: {
    flex: 1,
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.medium,
    paddingHorizontal: Spacing.large,
    borderRadius: BorderRadius.medium,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  resetButtonText: {
    color: Colors.text,
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.medium,
  },
  applyButton: {
    flex: 2,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.medium,
    paddingHorizontal: Spacing.large,
    borderRadius: BorderRadius.medium,
    alignItems: 'center',
  },
  applyButtonText: {
    color: Colors.white,
    fontSize: Typography.fontSize.medium,
    fontWeight: Typography.fontWeight.bold,
  },
});

export default QuizShuffleControls;