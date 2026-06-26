/**
 * Quiz Theme Types
 *
 * Complete type definitions for quiz theme customization system
 * supporting colors, backgrounds, appearance settings, and dark mode
 */

export interface QuizThemeColors {
  // Primary colors
  primary: string;
  primaryLight: string;
  primaryDark: string;

  // Secondary colors
  secondary: string;
  secondaryLight: string;
  secondaryDark: string;

  // Feedback colors
  correct: string;
  incorrect: string;
  warning: string;

  // Background colors
  background: string;
  backgroundSecondary: string;
  cardBackground: string;

  // Text colors
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;

  // UI elements
  border: string;
  divider: string;
  shadow: string;
  progressBar: string;
  progressBarFill: string;

  // Button colors
  buttonPrimary: string;
  buttonPrimaryText: string;
  buttonSecondary: string;
  buttonSecondaryText: string;
  buttonDisabled: string;
  buttonDisabledText: string;
}

export interface QuizThemeBackground {
  type: 'solid' | 'gradient' | 'image';
  value: string; // Color hex for solid/gradient, URI for image
  gradientColors?: string[]; // For gradient type
  gradientDirection?: 'vertical' | 'horizontal' | 'diagonal';
  opacity?: number; // 0-1
  blur?: number; // 0-100 for background blur
}

export interface QuizThemeAppearance {
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };

  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };

  typography: {
    questionFontSize: number;
    answerFontSize: number;
    buttonFontSize: number;
    fontFamily?: string; // Optional custom font
  };

  shadows: {
    enabled: boolean;
    intensity: 'subtle' | 'medium' | 'strong';
  };

  animations: {
    enabled: boolean;
    duration: number; // ms
    easing?: string;
  };
}

export interface QuizThemePreset {
  id: string;
  name: string;
  description: string;
  colors: QuizThemeColors;
  appearance: QuizThemeAppearance;
  previewImage?: string;
  category: 'classic' | 'modern' | 'playful' | 'minimal' | 'vibrant';
}

export interface QuizThemeCustomization {
  presetId?: string; // Reference to preset if using one
  colors?: Partial<QuizThemeColors>;
  background?: QuizThemeBackground;
  appearance?: Partial<QuizThemeAppearance>;
  darkMode?: 'light' | 'dark' | 'auto';
}

export interface QuizTheme extends QuizThemeCustomization {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface QuizThemePreferences {
  themes: QuizTheme[];
  activeThemeId: string | null;
  darkModeEnabled: boolean;
  customDefaults: QuizThemeCustomization;
}

// Dark mode theme overrides
export interface QuizThemeDarkModeOverrides {
  colors?: Partial<QuizThemeColors>;
  background?: QuizThemeBackground;
  adjustColorsAutomatically?: boolean; // Auto-generate dark mode colors
}

// Theme validation
export interface QuizThemeValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// Theme storage keys
export const QUIZ_THEME_STORAGE_KEYS = {
  PREFERENCES: 'quiz_theme_preferences',
  ACTIVE_THEME: 'quiz_active_theme',
  DARK_MODE: 'quiz_dark_mode',
  CUSTOM_THEMES: 'quiz_custom_themes',
} as const;