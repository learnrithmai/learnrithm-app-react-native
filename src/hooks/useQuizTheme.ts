/**
 * Quiz Theme Hook
 *
 * Custom hook for accessing quiz theme functionality
 * Provides convenient methods for theme management
 */

import { useMemo } from 'react';
import { useQuizTheme } from '@/contexts/QuizThemeContext';
import { getPresetById, QUIZ_THEME_PRESETS } from '@/constants/quizThemePresets';
import { QuizThemeColors, QuizThemeAppearance, QuizThemeBackground, QuizThemeCustomization } from '@/types/quizTheme';

export interface UseQuizThemeReturn {
  // Current theme state
  colors: QuizThemeColors | null;
  appearance: QuizThemeAppearance | null;
  background: QuizThemeBackground | null;
  isDarkMode: boolean;
  activeThemeId: string | null;
  customThemeCount: number;

  // Available themes
  availablePresets: typeof QUIZ_THEME_PRESETS;

  // Theme actions
  applyTheme: (themeId: string) => Promise<void>;
  createCustomTheme: (theme: Omit<QuizThemeCustomization, 'presetId'>) => Promise<void>;
  updateTheme: (themeId: string, updates: Partial<QuizThemeCustomization>) => Promise<void>;
  deleteTheme: (themeId: string) => Promise<void>;
  toggleDarkMode: () => Promise<void>;
  resetTheme: () => Promise<void>;

  // Utility methods
  getColorValue: (colorKey: keyof QuizThemeColors) => string;
  getAppearanceValue: <K extends keyof QuizThemeAppearance>(key: K) => QuizThemeAppearance[K] | undefined;
  isPresetActive: (presetId: string) => boolean;
  hasCustomThemes: () => boolean;
}

/**
 * Hook for accessing quiz theme functionality
 */
export const useQuizThemeHook = (): UseQuizThemeReturn => {
  const {
    activeTheme,
    activeThemeCustomization,
    darkModeEnabled,
    customThemes,
    applyPreset,
    applyCustomTheme,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    toggleDarkMode,
    resetToDefaults,
  } = useQuizTheme();

  // Extract current theme values
  const colors = useMemo(() => {
    if (!activeThemeCustomization?.colors) return null;

    // If it's a preset, get the preset colors
    if (activeThemeCustomization.presetId) {
      const preset = getPresetById(activeThemeCustomization.presetId);
      if (preset) {
        return preset.colors;
      }
    }

    return activeThemeCustomization.colors as QuizThemeColors;
  }, [activeThemeCustomization]);

  const appearance = useMemo(() => {
    if (!activeThemeCustomization?.appearance) return null;

    // If it's a preset, get the preset appearance
    if (activeThemeCustomization.presetId) {
      const preset = getPresetById(activeThemeCustomization.presetId);
      if (preset) {
        return preset.appearance;
      }
    }

    return activeThemeCustomization.appearance as QuizThemeAppearance;
  }, [activeThemeCustomization]);

  const background = useMemo(() => {
    return activeThemeCustomization?.background || null;
  }, [activeThemeCustomization]);

  const activeThemeId = useMemo(() => {
    return activeTheme?.id || null;
  }, [activeTheme]);

  // Apply a theme (preset or custom)
  const applyTheme = async (themeId: string) => {
    if (themeId.startsWith('preset-')) {
      const presetId = themeId.replace('preset-', '');
      await applyPreset(presetId);
    } else {
      await applyCustomTheme(themeId);
    }
  };

  // Create a custom theme
  const createThemeWrapper = async (theme: Omit<QuizThemeCustomization, 'presetId'>) => {
    await createCustomTheme({
      colors: theme.colors || {},
      background: theme.background,
      appearance: theme.appearance,
      darkMode: theme.darkMode,
    });
  };

  // Update a theme
  const updateThemeWrapper = async (themeId: string, updates: Partial<QuizThemeCustomization>) => {
    await updateCustomTheme(themeId, {
      colors: updates.colors,
      background: updates.background,
      appearance: updates.appearance,
    });
  };

  // Utility methods
  const getColorValue = (colorKey: keyof QuizThemeColors): string => {
    if (!colors) return '#000000';
    return colors[colorKey] || '#000000';
  };

  const getAppearanceValue = <K extends keyof QuizThemeAppearance>(key: K): QuizThemeAppearance[K] | undefined => {
    if (!appearance) return undefined;
    return appearance[key];
  };

  const isPresetActive = (presetId: string): boolean => {
    return activeThemeCustomization?.presetId === presetId;
  };

  const hasCustomThemes = (): boolean => {
    return customThemes.length > 0;
  };

  return {
    // Current theme state
    colors,
    appearance,
    background,
    isDarkMode: darkModeEnabled,
    activeThemeId,
    customThemeCount: customThemes.length,

    // Available themes
    availablePresets: QUIZ_THEME_PRESETS,

    // Theme actions
    applyTheme,
    createCustomTheme: createThemeWrapper,
    updateTheme: updateThemeWrapper,
    deleteTheme: deleteCustomTheme,
    toggleDarkMode,
    resetTheme: resetToDefaults,

    // Utility methods
    getColorValue,
    getAppearanceValue,
    isPresetActive,
    hasCustomThemes,
  };
};

/**
 * Hook for accessing specific theme values in components
 */
export const useQuizThemeValue = <T extends keyof QuizThemeColors>(
  colorKey: T
): string | undefined => {
  const { getColorValue } = useQuizThemeHook();
  return useMemo(() => getColorValue(colorKey), [getColorValue, colorKey]);
};

/**
 * Hook for accessing appearance values
 */
export const useQuizAppearanceValue = <K extends keyof QuizThemeAppearance>(
  key: K
): QuizThemeAppearance[K] | undefined => {
  const { getAppearanceValue } = useQuizThemeHook();
  return useMemo(() => getAppearanceValue(key), [getAppearanceValue, key]);
};

/**
 * Hook for checking if dark mode is enabled
 */
export const useQuizDarkMode = (): boolean => {
  const { isDarkMode } = useQuizThemeHook();
  return isDarkMode;
};