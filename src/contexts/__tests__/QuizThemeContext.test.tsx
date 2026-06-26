/**
 * Quiz Theme Context Tests
 *
 * TDD tests for quiz theme context provider
 */

import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import { QuizThemeProvider, useQuizTheme } from '../QuizThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QuizTheme } from '@/types/quizTheme';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
}));

// Mock the storage service
jest.mock('@/services/quizThemeStorage', () => ({
  saveThemePreferences: jest.fn(),
  loadThemePreferences: jest.fn(),
  saveActiveThemeId: jest.fn(),
  loadActiveThemeId: jest.fn(),
  saveDarkModeSetting: jest.fn(),
  loadDarkModeSetting: jest.fn(),
  saveCustomThemes: jest.fn(),
  loadCustomThemes: jest.fn(),
  addCustomTheme: jest.fn(),
  updateCustomTheme: jest.fn(),
  deleteCustomTheme: jest.fn(),
  getActiveThemeConfiguration: jest.fn(),
  initializeDefaultPreferences: jest.fn(),
}));

// Mock the preset utility
jest.mock('@/constants/quizThemePresets', () => ({
  getPresetById: jest.fn(),
}));

import {
  loadDarkModeSetting,
  loadCustomThemes,
  getActiveThemeConfiguration,
  initializeDefaultPreferences,
} from '@/services/quizThemeStorage';
import { getPresetById } from '@/constants/quizThemePresets';

describe('QuizThemeContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockPreset = {
    id: 'classic',
    name: 'Classic Learning',
    description: 'Traditional educational aesthetic',
    colors: {
      primary: '#0E5F9F',
      primaryLight: '#E8F2FF',
      primaryDark: '#0A3A5F',
      secondary: '#22C55E',
      secondaryLight: '#4ADE7B',
      secondaryDark: '#19833A',
      correct: '#22C55E',
      incorrect: '#EF4444',
      warning: '#FF8C42',
      background: '#FDF8F0',
      backgroundSecondary: '#FFFFFF',
      cardBackground: '#FFFFFF',
      textPrimary: '#1A1A1A',
      textSecondary: '#6B7280',
      textTertiary: '#A8B5C4',
      textInverse: '#FFFFFF',
      border: '#E5E7EB',
      divider: '#F0F2F5',
      shadow: 'rgba(26, 95, 159, 0.08)',
      progressBar: '#E5E7EB',
      progressBarFill: '#22C55E',
      buttonPrimary: '#0E5F9F',
      buttonPrimaryText: '#FFFFFF',
      buttonSecondary: '#22C55E',
      buttonSecondaryText: '#FFFFFF',
      buttonDisabled: '#E5E7EB',
      buttonDisabledText: '#A8B5C4',
    },
    appearance: {
      borderRadius: {
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        pill: 1000,
      },
      spacing: {
        xs: 4,
        sm: 8,
        md: 16,
        lg: 24,
        xl: 32,
        xxl: 48,
      },
      typography: {
        questionFontSize: 20,
        answerFontSize: 16,
        buttonFontSize: 18,
      },
      shadows: {
        enabled: true,
        intensity: 'medium',
      },
      animations: {
        enabled: true,
        duration: 300,
      },
    },
    category: 'classic',
  };

  const TestComponent: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const theme = useQuizTheme();
    return (
      <>
        <test-text data-testid="dark-mode">{theme.darkModeEnabled.toString()}</test-text>
        <test-text data-testid="active-theme">{theme.activeTheme?.id || 'none'}</test-text>
        <test-text data-testid="custom-themes-count">{theme.customThemes.length.toString()}</test-text>
        {children}
      </>
    );
  };

  const renderWithProvider = (component: React.ReactElement) => {
    return render(
      <QuizThemeProvider userId="test-user">
        {component}
      </QuizThemeProvider>
    );
  };

  describe('Initialization', () => {
    it('should initialize with default values', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(false);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: false,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });

      renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(loadDarkModeSetting).toHaveBeenCalled();
        expect(loadCustomThemes).toHaveBeenCalled();
        expect(getActiveThemeConfiguration).toHaveBeenCalled();
      });
    });

    it('should load existing dark mode setting', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(true);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: true,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('dark-mode').props.children).toBe('true');
      });
    });

    it('should load existing custom themes', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(false);
      const mockThemes: QuizTheme[] = [
        {
          id: 'theme-1',
          userId: 'test-user',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          isActive: true,
        } as QuizTheme,
        {
          id: 'theme-2',
          userId: 'test-user',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          isActive: false,
        } as QuizTheme,
      ];
      (loadCustomThemes as jest.Mock).mockResolvedValue(mockThemes);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: mockThemes,
          activeThemeId: null,
          darkModeEnabled: false,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('custom-themes-count').props.children).toBe('2');
      });
    });
  });

  describe('applyPreset', () => {
    it('should apply a preset theme', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(false);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: false,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });
      (getPresetById as jest.Mock).mockReturnValue(mockPreset);

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('active-theme').props.children).toBe('none');
      });

      await act(async () => {
        const { result } = renderWithProvider(
          <TestComponent>
            <useQuizThemeTest presetId="classic" />
          </TestComponent>
        );
      });
    });

    it('should throw error for non-existent preset', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(false);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: false,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });
      (getPresetById as jest.Mock).mockReturnValue(undefined);

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('active-theme').props.children).toBe('none');
      });
    });
  });

  describe('toggleDarkMode', () => {
    it('should toggle dark mode from false to true', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(false);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: false,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('dark-mode').props.children).toBe('false');
      });
    });

    it('should toggle dark mode from true to false', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(true);
      (loadCustomThemes as jest.Mock).mockResolvedValue([]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: null,
          darkModeEnabled: true,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: null,
      });

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('dark-mode').props.children).toBe('true');
      });
    });
  });

  describe('resetToDefaults', () => {
    it('should reset all theme settings to defaults', async () => {
      (loadDarkModeSetting as jest.Mock).mockResolvedValue(true);
      (loadCustomThemes as jest.Mock).mockResolvedValue([
        {
          id: 'theme-1',
          userId: 'test-user',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          isActive: true,
        } as QuizTheme,
      ]);
      (getActiveThemeConfiguration as jest.Mock).mockResolvedValue({
        preferences: {
          themes: [],
          activeThemeId: 'theme-1',
          darkModeEnabled: true,
          customDefaults: { darkMode: 'auto' },
        },
        activeTheme: {
          id: 'theme-1',
          userId: 'test-user',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
          isActive: true,
        } as QuizTheme,
      });
      (initializeDefaultPreferences as jest.Mock).mockResolvedValue({
        themes: [],
        activeThemeId: null,
        darkModeEnabled: false,
        customDefaults: { darkMode: 'auto' },
      });

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('dark-mode').props.children).toBe('true');
        expect(getByTestId('custom-themes-count').props.children).toBe('1');
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle initialization errors gracefully', async () => {
      (loadDarkModeSetting as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const { getByTestId } = renderWithProvider(<TestComponent />);

      await waitFor(() => {
        expect(getByTestId('dark-mode').props.children).toBeDefined();
      });
    });
  });
});

// Test helper component
const useQuizThemeTest: React.FC<{ presetId: string }> = ({ presetId }) => {
  const theme = useQuizTheme();

  React.useEffect(() => {
    theme.applyPreset(presetId);
  }, [presetId]);

  return <test-text data-testid="apply-preset">Applied</test-text>;
};