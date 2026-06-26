/**
 * Quiz Theme Context Provider
 *
 * Provides quiz theme management functionality including:
 * - Theme selection and application
 * - Custom theme creation and modification
 * - Dark mode support
 * - Theme persistence with AsyncStorage
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  QuizTheme,
  QuizThemeCustomization,
  QuizThemePreferences,
  QUIZ_THEME_STORAGE_KEYS,
} from '@/types/quizTheme';
import {
  saveThemePreferences,
  loadThemePreferences,
  saveActiveThemeId,
  loadActiveThemeId,
  saveDarkModeSetting,
  loadDarkModeSetting,
  saveCustomThemes,
  loadCustomThemes,
  addCustomTheme,
  updateCustomTheme as updateCustomThemeStorage,
  deleteCustomTheme as deleteCustomThemeStorage,
  getActiveThemeConfiguration,
  initializeDefaultPreferences,
} from '@/services/quizThemeStorage';
import { getPresetById } from '@/constants/quizThemePresets';

interface QuizThemeContextValue {
  // Current state
  activeTheme: QuizTheme | null;
  activeThemeCustomization: QuizThemeCustomization | null;
  darkModeEnabled: boolean;
  customThemes: QuizTheme[];

  // Actions
  applyPreset: (presetId: string) => Promise<void>;
  applyCustomTheme: (themeId: string) => Promise<void>;
  createCustomTheme: (theme: Omit<QuizTheme, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateCustomTheme: (themeId: string, updates: Partial<QuizTheme>) => Promise<void>;
  deleteCustomTheme: (themeId: string) => Promise<void>;
  toggleDarkMode: () => Promise<void>;
  setDarkMode: (enabled: boolean) => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

const QuizThemeContext = createContext<QuizThemeContextValue | undefined>(undefined);

export const useQuizTheme = () => {
  const context = useContext(QuizThemeContext);
  if (!context) {
    throw new Error('useQuizTheme must be used within QuizThemeProvider');
  }
  return context;
};

interface QuizThemeProviderProps {
  children: React.ReactNode;
  userId?: string;
}

export const QuizThemeProvider: React.FC<QuizThemeProviderProps> = ({ children, userId = 'anonymous' }) => {
  const [activeTheme, setActiveTheme] = useState<QuizTheme | null>(null);
  const [activeThemeCustomization, setActiveThemeCustomization] = useState<QuizThemeCustomization | null>(null);
  const [darkModeEnabled, setDarkModeEnabledState] = useState(false);
  const [customThemes, setCustomThemes] = useState<QuizTheme[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize theme settings
  useEffect(() => {
    initializeThemes();
  }, []);

  const initializeThemes = async () => {
    try {
      // Load dark mode setting
      const darkMode = await loadDarkModeSetting();
      setDarkModeEnabledState(darkMode);

      // Load custom themes
      const themes = await loadCustomThemes();
      setCustomThemes(themes);

      // Load active theme configuration
      const config = await getActiveThemeConfiguration();

      if (config.activeTheme) {
        setActiveTheme(config.activeTheme);
        setActiveThemeCustomization({
          presetId: config.activeTheme.presetId,
          colors: config.activeTheme.colors,
          background: config.activeTheme.background,
          appearance: config.activeTheme.appearance,
          darkMode: darkMode ? 'dark' : 'light',
        });
      }

      setIsInitialized(true);
    } catch (error) {
      console.error('Error initializing quiz themes:', error);
      setIsInitialized(true);
    }
  };

  // Apply a preset theme
  const applyPreset = useCallback(async (presetId: string) => {
    try {
      const preset = getPresetById(presetId);
      if (!preset) {
        throw new Error(`Preset not found: ${presetId}`);
      }

      // Create a temporary theme object from preset
      const tempTheme: QuizTheme = {
        id: `preset-${presetId}`,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        presetId: preset.id,
        colors: preset.colors,
        appearance: preset.appearance,
      };

      setActiveTheme(tempTheme);
      setActiveThemeCustomization({
        presetId: preset.id,
        colors: preset.colors,
        appearance: preset.appearance,
        darkMode: darkModeEnabled ? 'dark' : 'light',
      });

      // Save as active theme
      await saveActiveThemeId(tempTheme.id);
    } catch (error) {
      console.error('Error applying preset:', error);
      throw error;
    }
  }, [userId, darkModeEnabled]);

  // Apply a custom theme
  const applyCustomTheme = useCallback(async (themeId: string) => {
    try {
      const theme = customThemes.find(t => t.id === themeId);
      if (!theme) {
        throw new Error(`Custom theme not found: ${themeId}`);
      }

      setActiveTheme(theme);
      setActiveThemeCustomization({
        presetId: theme.presetId,
        colors: theme.colors,
        background: theme.background,
        appearance: theme.appearance,
        darkMode: darkModeEnabled ? 'dark' : 'light',
      });

      await saveActiveThemeId(themeId);
    } catch (error) {
      console.error('Error applying custom theme:', error);
      throw error;
    }
  }, [customThemes, darkModeEnabled]);

  // Create a new custom theme
  const createCustomTheme = useCallback(async (themeData: Omit<QuizTheme, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    try {
      const newTheme: QuizTheme = {
        ...themeData,
        id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await addCustomTheme(newTheme);
      setCustomThemes(prev => [...prev, newTheme]);

      return newTheme;
    } catch (error) {
      console.error('Error creating custom theme:', error);
      throw error;
    }
  }, [userId]);

  // Update an existing custom theme
  const updateCustomTheme = useCallback(async (themeId: string, updates: Partial<QuizTheme>) => {
    try {
      await updateCustomThemeStorage(themeId, updates);

      setCustomThemes(prev =>
        prev.map(theme =>
          theme.id === themeId
            ? { ...theme, ...updates, updatedAt: new Date().toISOString() }
            : theme
        )
      );

      // Update active theme if it's the one being modified
      if (activeTheme?.id === themeId) {
        setActiveTheme(prev => prev ? { ...prev, ...updates, updatedAt: new Date().toISOString() } : null);
      }
    } catch (error) {
      console.error('Error updating custom theme:', error);
      throw error;
    }
  }, [activeTheme]);

  // Delete a custom theme
  const deleteCustomTheme = useCallback(async (themeId: string) => {
    try {
      await deleteCustomThemeStorage(themeId);

      setCustomThemes(prev => prev.filter(theme => theme.id !== themeId));

      // Clear active theme if it's the one being deleted
      if (activeTheme?.id === themeId) {
        setActiveTheme(null);
        setActiveThemeCustomization(null);
      }
    } catch (error) {
      console.error('Error deleting custom theme:', error);
      throw error;
    }
  }, [activeTheme]);

  // Toggle dark mode
  const toggleDarkMode = useCallback(async () => {
    try {
      const newDarkMode = !darkModeEnabled;
      await setDarkMode(newDarkMode);
    } catch (error) {
      console.error('Error toggling dark mode:', error);
      throw error;
    }
  }, [darkModeEnabled]);

  // Set dark mode
  const setDarkMode = useCallback(async (enabled: boolean) => {
    try {
      await saveDarkModeSetting(enabled);
      setDarkModeEnabledState(enabled);

      // Update active theme customization
      if (activeThemeCustomization) {
        setActiveThemeCustomization(prev => ({
          ...prev!,
          darkMode: enabled ? 'dark' : 'light',
        }));
      }
    } catch (error) {
      console.error('Error setting dark mode:', error);
      throw error;
    }
  }, []);

  // Reset all themes to defaults
  const resetToDefaults = useCallback(async () => {
    try {
      await initializeDefaultPreferences();
      await saveDarkModeSetting(false);
      await saveActiveThemeId(null);

      setDarkModeEnabledState(false);
      setActiveTheme(null);
      setActiveThemeCustomization(null);
      setCustomThemes([]);
    } catch (error) {
      console.error('Error resetting to defaults:', error);
      throw error;
    }
  }, []);

  const value: QuizThemeContextValue = {
    // Current state
    activeTheme,
    activeThemeCustomization,
    darkModeEnabled,
    customThemes,

    // Actions
    applyPreset,
    applyCustomTheme,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    toggleDarkMode,
    setDarkMode,
    resetToDefaults,
  };

  // Don't render children until initialized
  if (!isInitialized) {
    return null;
  }

  return (
    <QuizThemeContext.Provider value={value}>
      {children}
    </QuizThemeContext.Provider>
  );
};