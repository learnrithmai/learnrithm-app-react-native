/**
 * Quiz Theme Picker Component
 *
 * Allows users to select and apply quiz themes
 * Shows available presets and custom themes with visual previews
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useQuizThemeHook } from '@/hooks/useQuizTheme';
import { QuizThemePreset, QuizTheme } from '@/types/quizTheme';
import { QUIZ_THEME_PRESETS } from '@/constants/quizThemePresets';

interface QuizThemePickerProps {
  // Callbacks
  onPresetSelect?: (presetId: string) => void | Promise<void>;
  onCustomThemeSelect?: (themeId: string) => void | Promise<void>;
  onError?: (error: Error) => void;

  // Display options
  selectedPresetId?: string;
  category?: QuizThemePreset['category'];
  showPreview?: boolean;
  showDarkModeToggle?: boolean;
  showCustomThemes?: boolean;

  // Styling
  style?: any;
  presetCardStyle?: any;
  previewStyle?: any;
}

interface ThemePresetCardProps {
  preset: QuizThemePreset;
  isSelected: boolean;
  showPreview: boolean;
  onPress: () => void;
  style?: any;
}

/**
 * Theme preset card component
 */
const ThemePresetCard: React.FC<ThemePresetCardProps> = ({
  preset,
  isSelected,
  showPreview,
  onPress,
  style,
}) => {
  const { colors } = useQuizThemeHook();

  const cardStyles = StyleSheet.create({
    container: {
      backgroundColor: preset.colors.cardBackground,
      borderRadius: 12,
      borderWidth: isSelected ? 2 : 1,
      borderColor: isSelected ? preset.colors.primary : preset.colors.border,
      padding: 16,
      margin: 8,
      shadowColor: preset.colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    title: {
      fontSize: 16,
      fontWeight: '700',
      color: preset.colors.textPrimary,
      flex: 1,
    },
    description: {
      fontSize: 14,
      color: preset.colors.textSecondary,
      marginBottom: 12,
    },
    previewContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    },
    colorPreview: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: preset.colors.border,
    },
    selectedIndicator: {
      position: 'absolute',
      top: 8,
      right: 8,
      backgroundColor: preset.colors.primary,
      borderRadius: 12,
      padding: 4,
    },
  });

  return (
    <TouchableOpacity
      style={[cardStyles.container, style]}
      onPress={onPress}
      activeOpacity={0.7}
      testID={`preset-${preset.id}-${isSelected ? 'selected' : 'card'}`}
    >
      {isSelected && (
        <View style={cardStyles.selectedIndicator}>
          <Text style={{ color: preset.colors.textInverse, fontSize: 12 }}>✓</Text>
        </View>
      )}

      <View style={cardStyles.header}>
        <Text style={cardStyles.title}>{preset.name}</Text>
      </View>

      <Text style={cardStyles.description}>{preset.description}</Text>

      {showPreview && (
        <View style={cardStyles.previewContainer}>
          <View style={[cardStyles.colorPreview, { backgroundColor: preset.colors.primary }]} />
          <View style={[cardStyles.colorPreview, { backgroundColor: preset.colors.secondary }]} />
          <View style={[cardStyles.colorPreview, { backgroundColor: preset.colors.correct }]} />
          <View style={[cardStyles.colorPreview, { backgroundColor: preset.colors.incorrect }]} />
          <View style={[cardStyles.colorPreview, { backgroundColor: preset.colors.background }]} />
        </View>
      )}

      <View
        style={{
          height: 4,
          backgroundColor: preset.colors.progressBar,
          borderRadius: 2,
          overflow: 'hidden',
          marginTop: 8,
        }}
      >
        <View
          style={{
            width: '60%',
            height: '100%',
            backgroundColor: preset.colors.progressBarFill,
          }}
        />
      </View>
    </TouchableOpacity>
  );
};

/**
 * Main Quiz Theme Picker Component
 */
export const QuizThemePicker: React.FC<QuizThemePickerProps> = ({
  onPresetSelect,
  onCustomThemeSelect,
  onError,
  selectedPresetId,
  category,
  showPreview = true,
  showDarkModeToggle = true,
  showCustomThemes = true,
  style,
  presetCardStyle,
  previewStyle,
}) => {
  const {
    colors,
    appearance,
    isDarkMode,
    customThemes,
    applyTheme,
    toggleDarkMode,
    isPresetActive,
  } = useQuizThemeHook();

  const [isLoading, setIsLoading] = useState<string | null>(null);

  // Filter presets by category if specified
  const filteredPresets = React.useMemo(() => {
    if (category) {
      return QUIZ_THEME_PRESETS.filter(preset => preset.category === category);
    }
    return QUIZ_THEME_PRESETS;
  }, [category]);

  // Handle preset selection
  const handlePresetSelect = useCallback(
    async (presetId: string) => {
      if (isLoading) return;

      try {
        setIsLoading(presetId);

        // Call custom handler if provided
        if (onPresetSelect) {
          await onPresetSelect(presetId);
        } else {
          // Default behavior: apply the preset
          await applyTheme(`preset-${presetId}`);
        }
      } catch (error) {
        console.error('Error applying preset:', error);
        if (onError) {
          onError(error as Error);
        } else {
          Alert.alert('Error', 'Failed to apply theme. Please try again.');
        }
      } finally {
        setIsLoading(null);
      }
    },
    [isLoading, onPresetSelect, applyTheme, onError]
  );

  // Handle custom theme selection
  const handleCustomThemeSelect = useCallback(
    async (themeId: string) => {
      if (isLoading) return;

      try {
        setIsLoading(themeId);

        if (onCustomThemeSelect) {
          await onCustomThemeSelect(themeId);
        } else {
          await applyTheme(themeId);
        }
      } catch (error) {
        console.error('Error applying custom theme:', error);
        if (onError) {
          onError(error as Error);
        } else {
          Alert.alert('Error', 'Failed to apply custom theme. Please try again.');
        }
      } finally {
        setIsLoading(null);
      }
    },
    [isLoading, onCustomThemeSelect, applyTheme, onError]
  );

  // Handle dark mode toggle
  const handleDarkModeToggle = useCallback(async () => {
    try {
      await toggleDarkMode();
    } catch (error) {
      console.error('Error toggling dark mode:', error);
      if (onError) {
        onError(error as Error);
      }
    }
  }, [toggleDarkMode, onError]);

  const currentColors = colors || {
    textPrimary: '#1A1A1A',
    textSecondary: '#6B7280',
    background: '#FFFFFF',
    border: '#E5E7EB',
    primary: '#0E5F9F',
  };

  const currentAppearance = appearance || {
    borderRadius: { sm: 8, md: 12, lg: 16, xl: 24, pill: 1000 },
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  };

  return (
    <ScrollView
      style={[
        styles.container,
        {
          backgroundColor: currentColors.background,
          padding: currentAppearance.spacing.lg,
        },
        style,
      ]}
      testID="theme-picker"
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.title,
            {
              color: currentColors.textPrimary,
              fontSize: currentAppearance.typography?.questionFontSize || 20,
            },
          ]}
        >
          Theme Picker
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: currentColors.textSecondary,
              fontSize: currentAppearance.typography?.answerFontSize || 16,
            },
          ]}
        >
          Choose your quiz appearance
        </Text>
      </View>

      {showDarkModeToggle && (
        <View
          style={[
            styles.darkModeSection,
            {
              backgroundColor: currentColors.cardBackground,
              borderColor: currentColors.border,
              borderRadius: currentAppearance.borderRadius.lg,
              padding: currentAppearance.spacing.md,
              marginBottom: currentAppearance.spacing.lg,
            },
          ]}
        >
          <View style={styles.darkModeTextContainer}>
            <Text
              style={[
                styles.darkModeTitle,
                {
                  color: currentColors.textPrimary,
                  fontSize: currentAppearance.typography?.answerFontSize || 16,
                },
              ]}
            >
              Dark Mode
            </Text>
            <Text
              style={[
                styles.darkModeDescription,
                {
                  color: currentColors.textSecondary,
                  fontSize: (currentAppearance.typography?.answerFontSize || 16) - 2,
                },
              ]}
            >
              Reduce eye strain with darker colors
            </Text>
          </View>
          <Switch
            testID="dark-mode-toggle"
            value={isDarkMode}
            onValueChange={handleDarkModeToggle}
            trackColor={{ false: '#767577', true: currentColors.primary }}
            thumbColor={isDarkMode ? currentColors.primary : '#f4f3f4'}
          />
        </View>
      )}

      <View style={styles.section}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: currentColors.textPrimary,
              fontSize: currentAppearance.typography?.answerFontSize || 16,
              marginBottom: currentAppearance.spacing.sm,
            },
          ]}
        >
          Preset Themes
        </Text>

        {filteredPresets.map(preset => (
          <ThemePresetCard
            key={preset.id}
            preset={preset}
            isSelected={isPresetActive(preset.id) || selectedPresetId === preset.id}
            showPreview={showPreview}
            onPress={() => handlePresetSelect(preset.id)}
            style={presetCardStyle}
          />
        ))}
      </View>

      {showCustomThemes && customThemes.length > 0 && (
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              {
                color: currentColors.textPrimary,
                fontSize: currentAppearance.typography?.answerFontSize || 16,
                marginBottom: currentAppearance.spacing.sm,
                marginTop: currentAppearance.spacing.lg,
              },
            ]}
          >
            Custom Themes
          </Text>

          {customThemes.map(theme => (
            <TouchableOpacity
              key={theme.id}
              style={[
                styles.customThemeCard,
                {
                  backgroundColor: currentColors.cardBackground,
                  borderColor: currentColors.border,
                  borderRadius: currentAppearance.borderRadius.md,
                  padding: currentAppearance.spacing.md,
                  marginVertical: currentAppearance.spacing.xs,
                },
              ]}
              onPress={() => handleCustomThemeSelect(theme.id)}
              testID={`custom-theme-${theme.id}`}
            >
              <Text
                style={{
                  color: currentColors.textPrimary,
                  fontSize: currentAppearance.typography?.answerFontSize || 16,
                  fontWeight: '600',
                }}
              >
                {theme.id}
              </Text>
              {theme.colors && (
                <View style={styles.customThemePreview}>
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: theme.colors.primary || currentColors.primary,
                      marginRight: 4,
                    }}
                  />
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: theme.colors.secondary || currentColors.textSecondary,
                      marginRight: 4,
                    }}
                  />
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: theme.colors.background || currentColors.background,
                    }}
                  />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <Text
            style={[
              styles.loadingText,
              {
                color: currentColors.textSecondary,
                marginTop: currentAppearance.spacing.sm,
              },
            ]}
          >
            Applying theme...
          </Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    marginBottom: 4,
  },
  darkModeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    marginBottom: 16,
  },
  darkModeTextContainer: {
    flex: 1,
  },
  darkModeTitle: {
    fontWeight: '600',
  },
  darkModeDescription: {
    marginTop: 2,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontWeight: '600',
  },
  customThemeCard: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customThemePreview: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 14,
  },
});
