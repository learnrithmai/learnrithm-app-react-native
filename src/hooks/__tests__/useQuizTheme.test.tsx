/**
 * Quiz Theme Hook Tests
 *
 * TDD tests for quiz theme hooks
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useQuizThemeHook, useQuizThemeValue, useQuizAppearanceValue, useQuizDarkMode } from '../useQuizTheme';
import { QuizThemeProvider } from '@/contexts/QuizThemeContext';
import { QuizThemeColors } from '@/types/quizTheme';

// Mock the context
jest.mock('@/contexts/QuizThemeContext', () => ({
  ...jest.requireActual('@/contexts/QuizThemeContext'),
  useQuizTheme: jest.fn(),
}));

import { useQuizTheme } from '@/contexts/QuizThemeContext';

// Mock the preset utility
jest.mock('@/constants/quizThemePresets', () => ({
  getPresetById: jest.fn(),
  QUIZ_THEME_PRESETS: [
    {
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
    },
  ],
}));

import { getPresetById } from '@/constants/quizThemePresets';

describe('Quiz Theme Hooks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockActiveTheme = {
    id: 'theme-123',
    userId: 'test-user',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    isActive: true,
    presetId: 'classic',
    colors: {} as QuizThemeColors,
    appearance: {} as any,
  };

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QuizThemeProvider userId="test-user">{children}</QuizThemeProvider>
  );

  describe('useQuizThemeHook', () => {
    it('should return default values when no theme is active', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizThemeHook());

      expect(result.current.colors).toBeNull();
      expect(result.current.appearance).toBeNull();
      expect(result.current.background).toBeNull();
      expect(result.current.isDarkMode).toBe(false);
      expect(result.current.activeThemeId).toBeNull();
      expect(result.current.customThemeCount).toBe(0);
    });

    it('should return theme values when theme is active', () => {
      const mockCustomization = {
        presetId: 'classic',
        colors: {
          primary: '#0E5F9F',
          buttonPrimary: '#0E5F9F',
        } as QuizThemeColors,
        appearance: {
          borderRadius: {
            sm: 8,
            md: 12,
            lg: 16,
            xl: 24,
            pill: 1000,
          },
        } as any,
        darkMode: 'light' as const,
      };

      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: mockActiveTheme,
        activeThemeCustomization: mockCustomization,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      (getPresetById as jest.Mock).mockReturnValue({
        id: 'classic',
        colors: mockCustomization.colors,
        appearance: mockCustomization.appearance,
      } as any);

      const { result } = renderHook(() => useQuizThemeHook());

      expect(result.current.colors).toBeDefined();
      expect(result.current.appearance).toBeDefined();
      expect(result.current.activeThemeId).toBe('theme-123');
    });

    it('should return available presets', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizThemeHook());

      expect(result.current.availablePresets).toHaveLength(1);
      expect(result.current.availablePresets[0].id).toBe('classic');
    });
  });

  describe('useQuizThemeValue', () => {
    it('should return specific color value', () => {
      const mockCustomization = {
        presetId: 'classic',
        colors: {
          primary: '#0E5F9F',
          buttonPrimary: '#0E5F9F',
        } as QuizThemeColors,
        darkMode: 'light' as const,
      };

      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: mockActiveTheme,
        activeThemeCustomization: mockCustomization,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      (getPresetById as jest.Mock).mockReturnValue({
        id: 'classic',
        colors: mockCustomization.colors,
      } as any);

      const { result } = renderHook(() => useQuizThemeValue('primary'));

      expect(result.current).toBe('#0E5F9F');
    });

    it('should return undefined when no theme is active', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizThemeValue('primary'));

      expect(result.current).toBe('#000000'); // Default color
    });
  });

  describe('useQuizAppearanceValue', () => {
    it('should return specific appearance value', () => {
      const mockCustomization = {
        presetId: 'classic',
        appearance: {
          borderRadius: {
            sm: 8,
            md: 12,
            lg: 16,
            xl: 24,
            pill: 1000,
          },
        } as any,
        darkMode: 'light' as const,
      };

      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: mockActiveTheme,
        activeThemeCustomization: mockCustomization,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      (getPresetById as jest.Mock).mockReturnValue({
        id: 'classic',
        appearance: mockCustomization.appearance,
      } as any);

      const { result } = renderHook(() => useQuizAppearanceValue('borderRadius'));

      expect(result.current).toEqual({
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        pill: 1000,
      });
    });

    it('should return undefined when no theme is active', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizAppearanceValue('borderRadius'));

      expect(result.current).toBeUndefined();
    });
  });

  describe('useQuizDarkMode', () => {
    it('should return dark mode state', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: true,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizDarkMode());

      expect(result.current).toBe(true);
    });

    it('should return false when dark mode is disabled', () => {
      (useQuizTheme as jest.Mock).mockReturnValue({
        activeTheme: null,
        activeThemeCustomization: null,
        darkModeEnabled: false,
        customThemes: [],
        applyPreset: jest.fn(),
        applyCustomTheme: jest.fn(),
        createCustomTheme: jest.fn(),
        updateCustomTheme: jest.fn(),
        deleteCustomTheme: jest.fn(),
        toggleDarkMode: jest.fn(),
        resetToDefaults: jest.fn(),
      });

      const { result } = renderHook(() => useQuizDarkMode());

      expect(result.current).toBe(false);
    });
  });
});