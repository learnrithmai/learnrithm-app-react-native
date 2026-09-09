/**
 * Learnrithm AI Theme System
 *
 * Editorial Learning Aesthetic:
 * - Sophisticated magazine-like typography
 * - Warm educational color palette with sharp accents
 * - Unexpected layouts with generous spacing
 * - Micro-animations for delightful interactions
 *
 * Responsive Design Support:
 * - Adaptive sizing for different screen sizes
 * - Orientation-aware layouts
 * - Breakpoint-based styling
 */

import { StyleSheet, Dimensions, Platform } from 'react-native';
import type { ResponsiveState } from '@/hooks/useResponsive';
import { scaleFont, scaleHorizontal, scaleVertical, getAdaptiveSpacing } from '@/hooks/useResponsive';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Color Palette — aligned to the Learnrithm landing site (learnrithm-new style.css)
export const Colors = {
  // Primary - Brand Blue (site --ss-primary)
  primary: '#0269E0',
  primaryLight: '#E8F1FC',
  primaryDark: '#0254B3',

  // Secondary - Success Green (site --ss-success)
  secondary: '#198754',
  secondaryLight: '#3FA36D',
  secondaryDark: '#146643',

  // Warning - Site yellow (use warningDark for text — yellow on cream is low contrast)
  warning: '#FFC107',
  warningLight: '#FFD24D',
  warningDark: '#CC9A06',

  // Error - Red (site --ss-danger)
  error: '#DC3545',

  // Backgrounds
  background: {
    primary: '#FAF9F6', // Site light bg
    secondary: '#FFFFFF', // Pure White
    dark: '#0A0910', // Site dark
  },

  // Text
  text: {
    primary: '#0A0910', // Site heading color
    secondary: '#6C6B70', // Site body text
    tertiary: '#98979D', // Muted neutral
    inverse: '#FFFFFF', // On dark backgrounds
  },

  // UI Elements
  ui: {
    border: '#E1E1E2',
    divider: '#ECECEE',
    shadow: 'rgba(0, 0, 0, 0.06)',
    cardShadow: 'rgba(0, 0, 0, 0.10)',
    error: '#DC3545',
  },

  // Social Auth
  social: {
    apple: '#000000',
    google: '#FFFFFF',
    googleBorder: '#DADCE0',
  },

  // Gray scale
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
    light: '#E5E7EB',
    default: '#6B7280',
    dark: '#374151',
  },

  // Convenience aliases for backwards compatibility
  white: '#FFFFFF',
  black: '#0A0910',
};

// Typography
export const Typography = {
  // Display - Urbanist headings (matches landing site)
  display: {
    fontFamily: Platform.select({
      ios: 'Urbanist_600SemiBold',
      android: 'Urbanist_600SemiBold',
    }),
    fontSize: {
      hero: 36,
      title: 28,
      subtitle: 18,
    },
  },

  // Body - Syne for readability (matches landing site)
  body: {
    fontFamily: Platform.select({
      ios: 'Syne_400Regular',
      android: 'Syne_400Regular',
    }),
    fontSize: {
      small: 14,
      regular: 16,
      large: 18,
    },
  },

  // Convenience aliases for backwards compatibility
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    '2xl': 28,
    '3xl': 36,
  },

  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    '2xl': 28,
    '3xl': 36,
  },

  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },

  // Alias for backwards compatibility
  fontWeight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
};

// Spacing Scale
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

// Border Radius
export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 1000, // Full round
};

// Shadows
export const Shadows = {
  small: {
    shadowColor: Colors.ui.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  large: {
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  // Aliases for backwards compatibility
  sm: {
    shadowColor: Colors.ui.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: Colors.ui.cardShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
};

// ============================================================================
// RESPONSIVE THEME UTILITIES
// ============================================================================

/**
 * Create responsive typography styles
 */
export const createResponsiveTypography = (responsive: ResponsiveState) => {
  const { screenWidth, breakpoint } = responsive;

  return {
    display: {
      fontFamily: Platform.select({
        ios: 'Urbanist_600SemiBold',
        android: 'Urbanist_600SemiBold',
      }),
      fontSize: scaleFont(Typography.display.fontSize.hero, screenWidth),
      lineHeight: scaleFont(Typography.display.fontSize.hero, screenWidth) * 1.2,
      letterSpacing: -0.5,
      color: Colors.text.primary,
    },
    title: {
      fontFamily: Platform.select({
        ios: 'Urbanist_600SemiBold',
        android: 'Urbanist_600SemiBold',
      }),
      fontSize: scaleFont(Typography.display.fontSize.title, screenWidth),
      lineHeight: scaleFont(Typography.display.fontSize.title, screenWidth) * 1.2,
      letterSpacing: -0.3,
      color: Colors.text.primary,
      fontWeight: '700',
    },
    subtitle: {
      ...Typography.body,
      fontSize: scaleFont(Typography.display.fontSize.subtitle, screenWidth),
      color: Colors.text.secondary,
      lineHeight: scaleFont(Typography.display.fontSize.subtitle, screenWidth) * 1.5,
    },
    body: {
      ...Typography.body,
      fontSize: scaleFont(Typography.body.fontSize.regular, screenWidth),
      lineHeight: scaleFont(Typography.body.fontSize.regular, screenWidth) * 1.5,
      color: Colors.text.primary,
    },
    small: {
      ...Typography.body,
      fontSize: scaleFont(Typography.body.fontSize.small, screenWidth),
      lineHeight: scaleFont(Typography.body.fontSize.small, screenWidth) * 1.5,
      color: Colors.text.secondary,
    },
  };
};

/**
 * Create responsive spacing scale
 */
export const createResponsiveSpacing = (responsive: ResponsiveState) => {
  const { screenWidth, breakpoint } = responsive;

  return {
    xs: scaleHorizontal(Spacing.xs, screenWidth),
    sm: scaleHorizontal(Spacing.sm, screenWidth),
    md: scaleHorizontal(Spacing.md, screenWidth),
    lg: scaleHorizontal(Spacing.lg, screenWidth),
    xl: scaleHorizontal(Spacing.xl, screenWidth),
    xxl: scaleHorizontal(Spacing.xxl, screenWidth),
    xxxl: scaleHorizontal(Spacing.xxxl, screenWidth),
  };
};

/**
 * Create responsive button styles
 */
export const createResponsiveButtonStyles = (responsive: ResponsiveState) => {
  const { screenWidth, isSmallPhone, isTablet } = responsive;
  const spacing = createResponsiveSpacing(responsive);

  const minHeightScale = isSmallPhone ? 0.9 : isTablet ? 1.1 : 1;
  const paddingScale = isSmallPhone ? 0.9 : isTablet ? 1.2 : 1;

  return {
    primary: {
      backgroundColor: Colors.primary,
      borderRadius: BorderRadius.pill,
      paddingVertical: spacing.md * paddingScale,
      paddingHorizontal: spacing.xl * paddingScale,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 56 * minHeightScale,
      ...Shadows.medium,
    },
    secondary: {
      backgroundColor: Colors.background.secondary,
      borderRadius: BorderRadius.pill,
      paddingVertical: spacing.md * paddingScale,
      paddingHorizontal: spacing.xl * paddingScale,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 56 * minHeightScale,
      borderWidth: 2,
      borderColor: Colors.primary,
      ...Shadows.small,
    },
  };
};

/**
 * Create responsive container styles
 */
export const createResponsiveContainer = (
  responsive: ResponsiveState,
  options: {
    horizontalPadding?: number;
    verticalPadding?: number;
    maxWidth?: number;
  } = {}
) => {
  const { screenWidth, isTablet, breakpoint } = responsive;
  const spacing = createResponsiveSpacing(responsive);

  const {
    horizontalPadding = spacing.lg,
    verticalPadding = spacing.lg,
    maxWidth = 1200,
  } = options;

  if (isTablet || breakpoint === 'lg' || breakpoint === 'xl') {
    return {
      paddingHorizontal: horizontalPadding,
      paddingVertical: verticalPadding,
      maxWidth,
      width: '100%',
      alignSelf: 'center',
    };
  }

  return {
    paddingHorizontal: horizontalPadding,
    paddingVertical: verticalPadding,
    width: '100%',
  };
};

// Stylesheet
export const styles = StyleSheet.create({
  // Container Styles
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  screenDark: {
    flex: 1,
    backgroundColor: Colors.background.dark,
  },

  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Platform.select({
      ios: Spacing.xxl,
      android: Spacing.xl,
    }),
    paddingBottom: Platform.select({
      ios: Spacing.xl,
      android: Spacing.lg,
    }),
  },

  // Typography Styles
  heroText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    color: Colors.text.primary,
    textAlign: 'center',
    lineHeight: 36 * 1.2,
    letterSpacing: -0.5,
  },

  titleText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 28 * 1.2,
    letterSpacing: -0.3,
  },

  subtitleText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 16 * 1.5,
  },

  bodyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: 16 * 1.5,
  },

  bodyTextSecondary: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    lineHeight: 16 * 1.5,
  },

  // Button Styles
  buttonPrimary: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    ...Shadows.medium,
  },

  buttonPrimaryText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.background.secondary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonSecondary: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 2,
    borderColor: Colors.primary,
    ...Shadows.small,
  },

  buttonSecondaryText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  buttonGoogle: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: Colors.social.googleBorder,
    ...Shadows.small,
  },

  buttonApple: {
    backgroundColor: Colors.social.apple,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flexDirection: 'row',
    ...Shadows.small,
  },

  // Input Styles
  inputContainer: {
    marginBottom: Spacing.lg,
  },

  inputLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },

  inputWrapper: {
    position: 'relative',
  },

  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    minHeight: 56,
  },

  inputError: {
    borderColor: Colors.warning,
  },

  inputErrorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.warning,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  // Card Styles
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    ...Shadows.large,
  },

  cardSelected: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },

  // Progress Bar
  progressBar: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.pill,
  },

  // Separator
  divider: {
    height: 1,
    backgroundColor: Colors.ui.divider,
    marginVertical: Spacing.lg,
  },
});

export default styles;
