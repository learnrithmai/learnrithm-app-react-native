/**
 * Quiz Theme Storage Service
 *
 * Handles AsyncStorage operations for quiz theme persistence
 * including theme preferences, custom themes, and dark mode settings
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  QuizTheme,
  QuizThemePreferences,
  QuizThemeCustomization,
  QUIZ_THEME_STORAGE_KEYS,
} from '@/types/quizTheme';

/**
 * Save theme preferences to AsyncStorage
 */
export const saveThemePreferences = async (
  preferences: QuizThemePreferences
): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(preferences);
    await AsyncStorage.setItem(QUIZ_THEME_STORAGE_KEYS.PREFERENCES, jsonValue);
  } catch (error) {
    console.error('Error saving theme preferences:', error);
    throw new Error('Failed to save theme preferences');
  }
};

/**
 * Load theme preferences from AsyncStorage
 */
export const loadThemePreferences = async (): Promise<QuizThemePreferences | null> => {
  try {
    const jsonValue = await AsyncStorage.getItem(QUIZ_THEME_STORAGE_KEYS.PREFERENCES);
    if (jsonValue !== null) {
      return JSON.parse(jsonValue);
    }
    return null;
  } catch (error) {
    console.error('Error loading theme preferences:', error);
    return null;
  }
};

/**
 * Save active theme ID
 */
export const saveActiveThemeId = async (themeId: string | null): Promise<void> => {
  try {
    if (themeId === null) {
      await AsyncStorage.removeItem(QUIZ_THEME_STORAGE_KEYS.ACTIVE_THEME);
    } else {
      await AsyncStorage.setItem(QUIZ_THEME_STORAGE_KEYS.ACTIVE_THEME, themeId);
    }
  } catch (error) {
    console.error('Error saving active theme ID:', error);
    throw new Error('Failed to save active theme ID');
  }
};

/**
 * Load active theme ID
 */
export const loadActiveThemeId = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(QUIZ_THEME_STORAGE_KEYS.ACTIVE_THEME);
  } catch (error) {
    console.error('Error loading active theme ID:', error);
    return null;
  }
};

/**
 * Save dark mode setting
 */
export const saveDarkModeSetting = async (enabled: boolean): Promise<void> => {
  try {
    await AsyncStorage.setItem(QUIZ_THEME_STORAGE_KEYS.DARK_MODE, JSON.stringify(enabled));
  } catch (error) {
    console.error('Error saving dark mode setting:', error);
    throw new Error('Failed to save dark mode setting');
  }
};

/**
 * Load dark mode setting
 */
export const loadDarkModeSetting = async (): Promise<boolean> => {
  try {
    const jsonValue = await AsyncStorage.getItem(QUIZ_THEME_STORAGE_KEYS.DARK_MODE);
    if (jsonValue !== null) {
      return JSON.parse(jsonValue);
    }
    return false; // Default to disabled
  } catch (error) {
    console.error('Error loading dark mode setting:', error);
    return false;
  }
};

/**
 * Save custom themes
 */
export const saveCustomThemes = async (themes: QuizTheme[]): Promise<void> => {
  try {
    const jsonValue = JSON.stringify(themes);
    await AsyncStorage.setItem(QUIZ_THEME_STORAGE_KEYS.CUSTOM_THEMES, jsonValue);
  } catch (error) {
    console.error('Error saving custom themes:', error);
    throw new Error('Failed to save custom themes');
  }
};

/**
 * Load custom themes
 */
export const loadCustomThemes = async (): Promise<QuizTheme[]> => {
  try {
    const jsonValue = await AsyncStorage.getItem(QUIZ_THEME_STORAGE_KEYS.CUSTOM_THEMES);
    if (jsonValue !== null) {
      return JSON.parse(jsonValue);
    }
    return [];
  } catch (error) {
    console.error('Error loading custom themes:', error);
    return [];
  }
};

/**
 * Add a custom theme
 */
export const addCustomTheme = async (theme: QuizTheme): Promise<void> => {
  try {
    const themes = await loadCustomThemes();
    themes.push(theme);
    await saveCustomThemes(themes);
  } catch (error) {
    console.error('Error adding custom theme:', error);
    throw new Error('Failed to add custom theme');
  }
};

/**
 * Update a custom theme
 */
export const updateCustomTheme = async (
  themeId: string,
  updates: Partial<QuizTheme>
): Promise<void> => {
  try {
    const themes = await loadCustomThemes();
    const index = themes.findIndex(theme => theme.id === themeId);

    if (index === -1) {
      throw new Error('Theme not found');
    }

    themes[index] = { ...themes[index], ...updates, updatedAt: new Date().toISOString() };
    await saveCustomThemes(themes);
  } catch (error) {
    console.error('Error updating custom theme:', error);
    throw new Error('Failed to update custom theme');
  }
};

/**
 * Delete a custom theme
 */
export const deleteCustomTheme = async (themeId: string): Promise<void> => {
  try {
    const themes = await loadCustomThemes();
    const filteredThemes = themes.filter(theme => theme.id !== themeId);

    if (filteredThemes.length === themes.length) {
      throw new Error('Theme not found');
    }

    await saveCustomThemes(filteredThemes);

    // If deleted theme was active, clear active theme
    const activeThemeId = await loadActiveThemeId();
    if (activeThemeId === themeId) {
      await saveActiveThemeId(null);
    }
  } catch (error) {
    console.error('Error deleting custom theme:', error);
    throw new Error('Failed to delete custom theme');
  }
};

/**
 * Clear all theme data
 */
export const clearAllThemeData = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([
      QUIZ_THEME_STORAGE_KEYS.PREFERENCES,
      QUIZ_THEME_STORAGE_KEYS.ACTIVE_THEME,
      QUIZ_THEME_STORAGE_KEYS.DARK_MODE,
      QUIZ_THEME_STORAGE_KEYS.CUSTOM_THEMES,
    ]);
  } catch (error) {
    console.error('Error clearing theme data:', error);
    throw new Error('Failed to clear theme data');
  }
};

/**
 * Initialize default theme preferences
 */
export const initializeDefaultPreferences = async (): Promise<QuizThemePreferences> => {
  const defaultPreferences: QuizThemePreferences = {
    themes: [],
    activeThemeId: null,
    darkModeEnabled: false,
    customDefaults: {
      darkMode: 'auto',
    },
  };

  await saveThemePreferences(defaultPreferences);
  return defaultPreferences;
};

/**
 * Get complete theme configuration including active theme
 */
export const getActiveThemeConfiguration = async (): Promise<{
  preferences: QuizThemePreferences;
  activeTheme: QuizTheme | null;
}> => {
  try {
    const preferences = await loadThemePreferences();
    const activeThemeId = await loadActiveThemeId();

    if (!preferences) {
      const defaultPrefs = await initializeDefaultPreferences();
      return {
        preferences: defaultPrefs,
        activeTheme: null,
      };
    }

    let activeTheme: QuizTheme | null = null;
    if (activeThemeId) {
      const customThemes = await loadCustomThemes();
      activeTheme = customThemes.find(theme => theme.id === activeThemeId) || null;
    }

    return {
      preferences,
      activeTheme,
    };
  } catch (error) {
    console.error('Error getting active theme configuration:', error);
    throw new Error('Failed to get active theme configuration');
  }
};