/**
 * Quiz Theme Storage Service Tests
 *
 * TDD tests for AsyncStorage-based theme persistence
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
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
  updateCustomTheme,
  deleteCustomTheme,
  clearAllThemeData,
  initializeDefaultPreferences,
  getActiveThemeConfiguration,
} from '../quizThemeStorage';
import { QuizTheme, QuizThemePreferences } from '@/types/quizTheme';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  multiRemove: jest.fn(),
  removeItem: jest.fn(),
}));

describe('Quiz Theme Storage Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Theme Preferences', () => {
    it('should save theme preferences', async () => {
      const preferences: QuizThemePreferences = {
        themes: [],
        activeThemeId: 'theme-123',
        darkModeEnabled: true,
        customDefaults: {
          darkMode: 'auto',
        },
      };

      await saveThemePreferences(preferences);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_theme_preferences',
        JSON.stringify(preferences)
      );
    });

    it('should load theme preferences', async () => {
      const preferences: QuizThemePreferences = {
        themes: [],
        activeThemeId: 'theme-123',
        darkModeEnabled: true,
        customDefaults: {
          darkMode: 'auto',
        },
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(
        JSON.stringify(preferences)
      );

      const loaded = await loadThemePreferences();

      expect(loaded).toEqual(preferences);
      expect(AsyncStorage.getItem).toHaveBeenCalledWith('quiz_theme_preferences');
    });

    it('should return null when no preferences exist', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

      const loaded = await loadThemePreferences();

      expect(loaded).toBeNull();
    });

    it('should handle JSON parse errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('invalid json');

      const loaded = await loadThemePreferences();

      expect(loaded).toBeNull();
    });
  });

  describe('Active Theme ID', () => {
    it('should save active theme ID', async () => {
      await saveActiveThemeId('theme-123');

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_active_theme',
        'theme-123'
      );
    });

    it('should remove active theme ID when null is passed', async () => {
      await saveActiveThemeId(null);

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith('quiz_active_theme');
    });

    it('should load active theme ID', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('theme-123');

      const themeId = await loadActiveThemeId();

      expect(themeId).toBe('theme-123');
      expect(AsyncStorage.getItem).toHaveBeenCalledWith('quiz_active_theme');
    });

    it('should return null when no active theme exists', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

      const themeId = await loadActiveThemeId();

      expect(themeId).toBeNull();
    });
  });

  describe('Dark Mode Settings', () => {
    it('should save dark mode enabled', async () => {
      await saveDarkModeSetting(true);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_dark_mode',
        JSON.stringify(true)
      );
    });

    it('should save dark mode disabled', async () => {
      await saveDarkModeSetting(false);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_dark_mode',
        JSON.stringify(false)
      );
    });

    it('should load dark mode enabled', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(true));

      const enabled = await loadDarkModeSetting();

      expect(enabled).toBe(true);
    });

    it('should load dark mode disabled', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(false));

      const enabled = await loadDarkModeSetting();

      expect(enabled).toBe(false);
    });

    it('should default to disabled when no setting exists', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

      const enabled = await loadDarkModeSetting();

      expect(enabled).toBe(false);
    });
  });

  describe('Custom Themes', () => {
    const mockTheme: QuizTheme = {
      id: 'theme-123',
      userId: 'user-456',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      isActive: true,
      presetId: 'preset-789',
      colors: {} as any,
    };

    it('should save custom themes', async () => {
      const themes: QuizTheme[] = [mockTheme];

      await saveCustomThemes(themes);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_custom_themes',
        JSON.stringify(themes)
      );
    });

    it('should load custom themes', async () => {
      const themes: QuizTheme[] = [mockTheme];

      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(themes));

      const loaded = await loadCustomThemes();

      expect(loaded).toEqual(themes);
    });

    it('should return empty array when no themes exist', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

      const loaded = await loadCustomThemes();

      expect(loaded).toEqual([]);
    });

    it('should add a custom theme', async () => {
      const existingThemes: QuizTheme[] = [];
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(existingThemes));

      await addCustomTheme(mockTheme);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const savedThemes = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(savedThemes).toContainEqual(mockTheme);
    });

    it('should update a custom theme', async () => {
      const themes: QuizTheme[] = [mockTheme];
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(themes));

      await updateCustomTheme('theme-123', { isActive: false });

      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const savedThemes = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(savedThemes[0].isActive).toBe(false);
    });

    it('should throw error when updating non-existent theme', async () => {
      const themes: QuizTheme[] = [mockTheme];
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(themes));

      await expect(updateCustomTheme('non-existent', {})).rejects.toThrow('Theme not found');
    });

    it('should delete a custom theme', async () => {
      const themes: QuizTheme[] = [mockTheme];
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(themes));

      await deleteCustomTheme('theme-123');

      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const savedThemes = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(savedThemes).toEqual([]);
    });

    it('should throw error when deleting non-existent theme', async () => {
      const themes: QuizTheme[] = [mockTheme];
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(themes));

      await expect(deleteCustomTheme('non-existent')).rejects.toThrow('Theme not found');
    });

    it('should clear active theme when deleting active theme', async () => {
      const themes: QuizTheme[] = [mockTheme];
      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(JSON.stringify(themes))
        .mockResolvedValueOnce('theme-123');

      await deleteCustomTheme('theme-123');

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith('quiz_active_theme');
    });
  });

  describe('Clear All Data', () => {
    it('should clear all theme data', async () => {
      await clearAllThemeData();

      expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([
        'quiz_theme_preferences',
        'quiz_active_theme',
        'quiz_dark_mode',
        'quiz_custom_themes',
      ]);
    });
  });

  describe('Initialize Default Preferences', () => {
    it('should create default preferences', async () => {
      const preferences = await initializeDefaultPreferences();

      expect(preferences.themes).toEqual([]);
      expect(preferences.activeThemeId).toBeNull();
      expect(preferences.darkModeEnabled).toBe(false);
      expect(preferences.customDefaults.darkMode).toBe('auto');
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });

  describe('Get Active Theme Configuration', () => {
    it('should return configuration with active theme', async () => {
      const preferences: QuizThemePreferences = {
        themes: [],
        activeThemeId: 'theme-123',
        darkModeEnabled: true,
        customDefaults: {
          darkMode: 'auto',
        },
      };

      const mockTheme: QuizTheme = {
        id: 'theme-123',
        userId: 'user-456',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        isActive: true,
      } as QuizTheme;

      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(JSON.stringify(preferences))
        .mockResolvedValueOnce('theme-123')
        .mockResolvedValueOnce(JSON.stringify([mockTheme]));

      const config = await getActiveThemeConfiguration();

      expect(config.preferences).toEqual(preferences);
      expect(config.activeTheme).toEqual(mockTheme);
    });

    it('should initialize defaults when no preferences exist', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

      const config = await getActiveThemeConfiguration();

      expect(config.preferences.themes).toEqual([]);
      expect(config.activeTheme).toBeNull();
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should return null active theme when no theme is active', async () => {
      const preferences: QuizThemePreferences = {
        themes: [],
        activeThemeId: null,
        darkModeEnabled: false,
        customDefaults: {
          darkMode: 'auto',
        },
      };

      (AsyncStorage.getItem as jest.Mock)
        .mockResolvedValueOnce(JSON.stringify(preferences))
        .mockResolvedValueOnce(null);

      const config = await getActiveThemeConfiguration();

      expect(config.activeTheme).toBeNull();
    });
  });
});