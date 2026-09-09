/**
 * Quiz Theme Presets
 *
 * Predefined theme configurations for different quiz styles
 */

import { QuizThemePreset, QuizThemeColors } from '@/types/quizTheme';

// Base color utilities — defaults mirror the shared app palette (site-aligned)
const createColors = (overrides: Partial<QuizThemeColors>): QuizThemeColors => ({
  primary: '#0269E0',
  primaryLight: '#E8F1FC',
  primaryDark: '#0254B3',
  secondary: '#198754',
  secondaryLight: '#3FA36D',
  secondaryDark: '#146643',
  correct: '#198754',
  incorrect: '#DC3545',
  warning: '#FFC107',
  background: '#FAF9F6',
  backgroundSecondary: '#FFFFFF',
  cardBackground: '#FFFFFF',
  textPrimary: '#0A0910',
  textSecondary: '#6C6B70',
  textTertiary: '#98979D',
  textInverse: '#FFFFFF',
  border: '#E1E1E2',
  divider: '#ECECEE',
  shadow: 'rgba(0, 0, 0, 0.06)',
  progressBar: '#E1E1E2',
  progressBarFill: '#198754',
  buttonPrimary: '#0269E0',
  buttonPrimaryText: '#FFFFFF',
  buttonSecondary: '#198754',
  buttonSecondaryText: '#FFFFFF',
  buttonDisabled: '#E1E1E2',
  buttonDisabledText: '#98979D',
  ...overrides,
});

// Classic preset - Traditional learning aesthetic
export const CLASSIC_PRESET: QuizThemePreset = {
  id: 'classic',
  name: 'Classic Learning',
  description: 'Traditional educational aesthetic with warm, comforting colors',
  colors: createColors({
    primary: '#0269E0',
    primaryLight: '#E8F1FC',
    primaryDark: '#0254B3',
    background: '#FAF9F6',
    cardBackground: '#FFFFFF',
  }),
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

// Modern preset - Clean and professional
export const MODERN_PRESET: QuizThemePreset = {
  id: 'modern',
  name: 'Modern Minimal',
  description: 'Clean, minimalist design with bold accents',
  colors: createColors({
    primary: '#2563EB',
    primaryLight: '#DBEAFE',
    primaryDark: '#1E40AF',
    background: '#FFFFFF',
    cardBackground: '#F9FAFB',
    border: '#D1D5DB',
  }),
  appearance: {
    borderRadius: {
      sm: 4,
      md: 8,
      lg: 12,
      xl: 16,
      pill: 1000,
    },
    spacing: {
      xs: 4,
      sm: 8,
      md: 12,
      lg: 16,
      xl: 24,
      xxl: 32,
    },
    typography: {
      questionFontSize: 22,
      answerFontSize: 16,
      buttonFontSize: 16,
    },
    shadows: {
      enabled: true,
      intensity: 'subtle',
    },
    animations: {
      enabled: true,
      duration: 200,
    },
  },
  category: 'modern',
};

// Playful preset - Fun and engaging
export const PLAYFUL_PRESET: QuizThemePreset = {
  id: 'playful',
  name: 'Playful Colors',
  description: 'Vibrant and fun design perfect for engaging quizzes',
  colors: createColors({
    primary: '#8B5CF6',
    primaryLight: '#EDE9FE',
    primaryDark: '#6D28D9',
    secondary: '#EC4899',
    secondaryLight: '#FCE7F3',
    secondaryDark: '#BE185D',
    correct: '#10B981',
    background: '#FAF5FF',
    cardBackground: '#FFFFFF',
  }),
  appearance: {
    borderRadius: {
      sm: 12,
      md: 16,
      lg: 20,
      xl: 28,
      pill: 1000,
    },
    spacing: {
      xs: 6,
      sm: 10,
      md: 18,
      lg: 28,
      xl: 36,
      xxl: 56,
    },
    typography: {
      questionFontSize: 24,
      answerFontSize: 18,
      buttonFontSize: 20,
    },
    shadows: {
      enabled: true,
      intensity: 'strong',
    },
    animations: {
      enabled: true,
      duration: 400,
    },
  },
  category: 'playful',
};

// Vibrant preset - High energy
export const VIBRANT_PRESET: QuizThemePreset = {
  id: 'vibrant',
  name: 'Vibrant Energy',
  description: 'High-contrast design with energetic colors',
  colors: createColors({
    primary: '#FF5722',
    primaryLight: '#FFCCBC',
    primaryDark: '#E64A19',
    secondary: '#FFC107',
    secondaryLight: '#FFECB3',
    secondaryDark: '#FFA000',
    background: '#FFF3E0',
    cardBackground: '#FFFFFF',
  }),
  appearance: {
    borderRadius: {
      sm: 6,
      md: 10,
      lg: 14,
      xl: 20,
      pill: 1000,
    },
    spacing: {
      xs: 4,
      sm: 8,
      md: 14,
      lg: 20,
      xl: 28,
      xxl: 40,
    },
    typography: {
      questionFontSize: 21,
      answerFontSize: 17,
      buttonFontSize: 19,
    },
    shadows: {
      enabled: true,
      intensity: 'strong',
    },
    animations: {
      enabled: true,
      duration: 350,
    },
  },
  category: 'vibrant',
};

// Dark mode preset
export const DARK_MODE_PRESET: QuizThemePreset = {
  id: 'dark-mode',
  name: 'Dark Mode',
  description: 'Easy on the eyes with reduced brightness',
  colors: createColors({
    primary: '#60A5FA',
    primaryLight: '#3B82F6',
    primaryDark: '#93C5FD',
    secondary: '#34D399',
    secondaryLight: '#10B981',
    secondaryDark: '#6EE7B7',
    correct: '#34D399',
    incorrect: '#F87171',
    warning: '#FBBF24',
    background: '#111827',
    backgroundSecondary: '#1F2937',
    cardBackground: '#1F2937',
    textPrimary: '#F9FAFB',
    textSecondary: '#D1D5DB',
    textTertiary: '#9CA3AF',
    textInverse: '#111827',
    border: '#374151',
    divider: '#374151',
    shadow: 'rgba(0, 0, 0, 0.3)',
    progressBar: '#374151',
    progressBarFill: '#34D399',
    buttonPrimary: '#3B82F6',
    buttonPrimaryText: '#FFFFFF',
    buttonSecondary: '#34D399',
    buttonSecondaryText: '#111827',
  }),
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
      intensity: 'subtle',
    },
    animations: {
      enabled: true,
      duration: 250,
    },
  },
  category: 'minimal',
};

// Minimal preset - Clean and focused
export const MINIMAL_PRESET: QuizThemePreset = {
  id: 'minimal',
  name: 'Minimal Focus',
  description: 'Ultra-clean design for maximum focus',
  colors: createColors({
    primary: '#374151',
    primaryLight: '#E5E7EB',
    primaryDark: '#1F2937',
    background: '#FFFFFF',
    cardBackground: '#FAFAFA',
    border: '#E5E7EB',
    shadow: 'rgba(0, 0, 0, 0.05)',
  }),
  appearance: {
    borderRadius: {
      sm: 2,
      md: 4,
      lg: 6,
      xl: 8,
      pill: 1000,
    },
    spacing: {
      xs: 4,
      sm: 6,
      md: 10,
      lg: 14,
      xl: 20,
      xxl: 28,
    },
    typography: {
      questionFontSize: 20,
      answerFontSize: 15,
      buttonFontSize: 16,
    },
    shadows: {
      enabled: false,
      intensity: 'subtle',
    },
    animations: {
      enabled: true,
      duration: 150,
    },
  },
  category: 'minimal',
};

// Ocean preset - Calming blues
export const OCEAN_PRESET: QuizThemePreset = {
  id: 'ocean',
  name: 'Ocean Calm',
  description: 'Serene blue tones for focused learning',
  colors: createColors({
    primary: '#0891B2',
    primaryLight: '#CFFAFE',
    primaryDark: '#0E7490',
    secondary: '#06B6D4',
    secondaryLight: '#67E8F9',
    secondaryDark: '#0891B2',
    background: '#ECFEFF',
    cardBackground: '#FFFFFF',
  }),
  appearance: {
    borderRadius: {
      sm: 8,
      md: 12,
      lg: 18,
      xl: 26,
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
      questionFontSize: 21,
      answerFontSize: 17,
      buttonFontSize: 19,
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

// Forest preset - Natural greens
export const FOREST_PRESET: QuizThemePreset = {
  id: 'forest',
  name: 'Forest Green',
  description: 'Natural green tones for a calming environment',
  colors: createColors({
    primary: '#059669',
    primaryLight: '#D1FAE5',
    primaryDark: '#047857',
    secondary: '#10B981',
    secondaryLight: '#6EE7B7',
    secondaryDark: '#059669',
    background: '#F0FDF4',
    cardBackground: '#FFFFFF',
  }),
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

// Export all presets
export const QUIZ_THEME_PRESETS: QuizThemePreset[] = [
  CLASSIC_PRESET,
  MODERN_PRESET,
  PLAYFUL_PRESET,
  VIBRANT_PRESET,
  DARK_MODE_PRESET,
  MINIMAL_PRESET,
  OCEAN_PRESET,
  FOREST_PRESET,
];

// Get preset by ID
export const getPresetById = (id: string): QuizThemePreset | undefined => {
  return QUIZ_THEME_PRESETS.find(preset => preset.id === id);
};

// Get presets by category
export const getPresetsByCategory = (category: QuizThemePreset['category']): QuizThemePreset[] => {
  return QUIZ_THEME_PRESETS.filter(preset => preset.category === category);
};

// Get all preset IDs
export const getPresetIds = (): string[] => {
  return QUIZ_THEME_PRESETS.map(preset => preset.id);
};