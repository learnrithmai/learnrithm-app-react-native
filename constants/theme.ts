/**
 * Learnrithm AI Design System
 *
 * A comprehensive theme system for auth and onboarding flows.
 * All design tokens are centralized here - NO hardcoded values in components.
 *
 * Design Philosophy:
 * - Duolingo-inspired: rounded geometry, bold typography, generous whitespace
 * - Blue primary (#2563EB) for educational confidence
 * - Soft, friendly aesthetic without generic AI vibes
 * - One primary action per screen to reduce anxiety
 */

import { TextStyle, ViewStyle } from 'react-native';

// ============================================================================
// COLOR SYSTEM
// ============================================================================

export const theme = {
  colors: {
    // Primary brand colors
    primary: '#2563EB',        // Main blue — CTAs, progress, accents
    primaryLight: '#EFF6FF',   // Very light blue — backgrounds, tags
    primaryDark: '#1D4ED8',    // Deeper blue — pressed states

    // Neutral colors
    white: '#FFFFFF',
    black: '#0F172A',          // Not pure black — slightly warm

    // Text colors
    text: {
      primary: '#0F172A',
      secondary: '#64748B',
      tertiary: '#94A3B8',
      onPrimary: '#FFFFFF',
    },

    // Background colors
    background: {
      screen: '#FFFFFF',
      card: '#F8FAFC',
      input: '#F1F5F9',
      inputFocused: '#EFF6FF',
    },

    // Border colors
    border: {
      default: '#E2E8F0',
      focused: '#2563EB',
      error: '#EF4444',
    },

    // Semantic colors
    success: '#22C55E',
    error: '#EF4444',
    warning: '#F59E0B',

    // Overlay colors
    overlay: 'rgba(15, 23, 42, 0.5)',
  },

  // Playful colors (Duolingo-inspired for gamified dashboard)
  playColors: {
    // Primary action colors (Duolingo-inspired)
    primaryAction: '#58CC02',      // Duolingo green - main CTAs
    secondaryAction: '#1CB0F6',     // Bright blue - secondary actions
    accentAction: '#FF9600',         // Orange - featured/highlight
    specialAction: '#CE82FF',        // Purple - premium/special

    // Background colors (more variety)
    background: '#FFFFFF',
    cardBackground: '#F7F7F7',       // Light gray instead of pure white
    heroBackground: '#58CC02',        // Green hero instead of blue

    // Subject-specific card colors (vibrant)
    math: '#00A4EF',               // Blue for math
    science: '#FF9600',             // Orange for science
    history: '#FF4B4B',            // Red for history
    english: '#58CC02',             // Green for english
    coding: '#8842D2',             // Purple for coding
    other: '#FFC800',               // Yellow for other

    // Text colors
    textPrimary: '#3C3C3C',        // Softer black
    textSecondary: '#777777',       // Softer gray
    textMuted: '#AFAFAF',          // Light gray

    // Success/error/playful colors
    success: '#58CC02',             // Playful green
    error: '#FF4B4B',              // Playful red
    warning: '#FF9600',            // Playful orange
    streak: '#FF9600',             // Orange for streaks
  },

  // ============================================================================
  // BORDER RADIUS SYSTEM
  // ============================================================================
  borderRadius: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 20,
    xl: 28,
    full: 999, // Pill shape for buttons and tags
  },

  // ============================================================================
  // SPACING SYSTEM
  // ============================================================================
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
    xxxl: 64,
  },

  // ============================================================================
  // TYPOGRAPHY SYSTEM
  // ============================================================================
  typography: {
    // Hero / Display text - for main headlines
    hero: {
      fontFamily: 'Nunito_800ExtraBold' as const,
      fontSize: 34,
      lineHeight: 42,
      color: '#0F172A',
    } as TextStyle,

    // Title text - for screen titles
    title: {
      fontFamily: 'Nunito_700Bold' as const,
      fontSize: 26,
      lineHeight: 34,
      color: '#0F172A',
    } as TextStyle,

    // Subtitle text - for secondary headings
    subtitle: {
      fontFamily: 'Nunito_600SemiBold' as const,
      fontSize: 18,
      lineHeight: 26,
      color: '#0F172A',
    } as TextStyle,

    // Body text - for main content
    body: {
      fontFamily: 'Nunito_400Regular' as const,
      fontSize: 16,
      lineHeight: 24,
      color: '#0F172A',
    } as TextStyle,

    // Small body text - for supporting text
    bodySmall: {
      fontFamily: 'Nunito_400Regular' as const,
      fontSize: 14,
      lineHeight: 20,
      color: '#64748B',
    } as TextStyle,

    // Label text - for input labels and form fields
    label: {
      fontFamily: 'Nunito_600SemiBold' as const,
      fontSize: 14,
      lineHeight: 20,
      color: '#64748B',
    } as TextStyle,

    // Button text - for all CTAs
    button: {
      fontFamily: 'Nunito_700Bold' as const,
      fontSize: 17,
      lineHeight: 24,
      color: '#FFFFFF',
    } as TextStyle,

    // Caption text - for hints, errors, and tiny text
    caption: {
      fontFamily: 'Nunito_400Regular' as const,
      fontSize: 13,
      lineHeight: 18,
      color: '#64748B',
    } as TextStyle,
  },

  // ============================================================================
  // SHADOW SYSTEM
  // ============================================================================
  shadows: {
    // Card shadow - subtle elevation for cards and containers
    card: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 3,
    } as ViewStyle,

    // Button shadow - more pronounced for CTAs
    button: {
      shadowColor: '#2563EB',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.20,
      shadowRadius: 12,
      elevation: 6,
    } as ViewStyle,

    // Input shadow - subtle glow on focus
    input: {
      shadowColor: '#2563EB',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.12,
      shadowRadius: 6,
      elevation: 2,
    } as ViewStyle,
  },

  // ============================================================================
  // ANIMATION TIMING
  // ============================================================================
  animation: {
    duration: {
      fast: 150,
      normal: 200,
      slow: 300,
    },
    easing: {
      ease: 'ease-in-out' as const,
      spring: 'spring' as const,
    },
  },
};

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type Theme = typeof theme;
export type ThemeColors = typeof theme.colors;
export type ThemeSpacing = typeof theme.spacing;
export type ThemeBorderRadius = typeof theme.borderRadius;
export type ThemeTypography = typeof theme.typography;
export type ThemeShadows = typeof theme.shadows;
