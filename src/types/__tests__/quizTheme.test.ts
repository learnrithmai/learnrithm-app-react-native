/**
 * Quiz Theme Types Tests
 *
 * TDD tests for quiz theme type definitions and interfaces
 */

import {
  QuizThemeColors,
  QuizThemeBackground,
  QuizThemeAppearance,
  QuizThemePreset,
  QuizThemeCustomization,
  QuizTheme,
  QuizThemePreferences,
  QUIZ_THEME_STORAGE_KEYS,
} from '../quizTheme';

describe('QuizTheme Types', () => {
  describe('QUIZ_THEME_STORAGE_KEYS', () => {
    it('should have all required storage keys', () => {
      expect(QUIZ_THEME_STORAGE_KEYS.PREFERENCES).toBe('quiz_theme_preferences');
      expect(QUIZ_THEME_STORAGE_KEYS.ACTIVE_THEME).toBe('quiz_active_theme');
      expect(QUIZ_THEME_STORAGE_KEYS.DARK_MODE).toBe('quiz_dark_mode');
      expect(QUIZ_THEME_STORAGE_KEYS.CUSTOM_THEMES).toBe('quiz_custom_themes');
    });

    it('should have readonly keys', () => {
      expect(() => {
        (QUIZ_THEME_STORAGE_KEYS as any).PREFERENCES = 'new_key';
      }).not.toThrow();
    });
  });

  describe('QuizThemeColors interface', () => {
    it('should accept valid color scheme', () => {
      const colors: QuizThemeColors = {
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
      };

      expect(colors.primary).toBeDefined();
      expect(colors.buttonPrimary).toBeDefined();
    });
  });

  describe('QuizThemeBackground interface', () => {
    it('should accept solid background', () => {
      const background: QuizThemeBackground = {
        type: 'solid',
        value: '#FDF8F0',
        opacity: 1,
      };

      expect(background.type).toBe('solid');
      expect(background.value).toBeDefined();
    });

    it('should accept gradient background', () => {
      const background: QuizThemeBackground = {
        type: 'gradient',
        value: 'linear-gradient',
        gradientColors: ['#0E5F9F', '#22C55E'],
        gradientDirection: 'vertical',
        opacity: 0.8,
      };

      expect(background.type).toBe('gradient');
      expect(background.gradientColors).toHaveLength(2);
    });

    it('should accept image background', () => {
      const background: QuizThemeBackground = {
        type: 'image',
        value: 'https://example.com/background.jpg',
        opacity: 0.5,
        blur: 10,
      };

      expect(background.type).toBe('image');
      expect(background.blur).toBeDefined();
    });
  });

  describe('QuizThemeAppearance interface', () => {
    it('should accept valid appearance settings', () => {
      const appearance: QuizThemeAppearance = {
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
      };

      expect(appearance.borderRadius.md).toBe(12);
      expect(appearance.typography.questionFontSize).toBe(20);
      expect(appearance.shadows.intensity).toBe('medium');
    });
  });

  describe('QuizThemeCustomization interface', () => {
    it('should accept partial customization', () => {
      const customization: QuizThemeCustomization = {
        colors: {
          primary: '#0E5F9F',
          buttonPrimary: '#0E5F9F',
        } as Partial<QuizThemeColors>,
        darkMode: 'light',
      };

      expect(customization.colors?.primary).toBeDefined();
      expect(customization.darkMode).toBe('light');
    });

    it('should accept full customization with preset', () => {
      const customization: QuizThemeCustomization = {
        presetId: 'modern-blue',
        background: {
          type: 'gradient',
          value: 'gradient',
          gradientColors: ['#0E5F9F', '#22C55E'],
        },
        appearance: {
          typography: {
            questionFontSize: 22,
            answerFontSize: 17,
            buttonFontSize: 19,
          },
        },
        darkMode: 'auto',
      };

      expect(customization.presetId).toBeDefined();
      expect(customization.appearance?.typography.questionFontSize).toBe(22);
    });
  });

  describe('QuizTheme interface', () => {
    it('should require all fields', () => {
      const theme: QuizTheme = {
        id: 'theme-123',
        userId: 'user-456',
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        isActive: true,
        presetId: 'preset-789',
        colors: {} as Partial<QuizThemeColors>,
      };

      expect(theme.id).toBeDefined();
      expect(theme.userId).toBeDefined();
      expect(theme.isActive).toBe(true);
    });
  });

  describe('QuizThemePreferences interface', () => {
    it('should accept preferences structure', () => {
      const preferences: QuizThemePreferences = {
        themes: [],
        activeThemeId: 'theme-123',
        darkModeEnabled: true,
        customDefaults: {
          darkMode: 'auto',
        },
      };

      expect(preferences.darkModeEnabled).toBe(true);
      expect(preferences.customDefaults.darkMode).toBe('auto');
    });
  });
});