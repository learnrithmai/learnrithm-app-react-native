/**
 * Responsive StyleSheet Utilities
 *
 * Provides utilities for creating responsive styles that adapt to different
 * screen sizes, orientations, and device types.
 *
 * Features:
 * - Breakpoint-based style objects
 * - Orientation-aware styles
 * - Device-specific styles
 * - Adaptive spacing and sizing
 */

import { StyleSheet, ViewStyle, TextStyle, ImageStyle } from 'react-native';
import type { ResponsiveState, Breakpoint } from '@/hooks/useResponsive';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type ResponsiveStyle = ViewStyle | TextStyle | ImageStyle;
export type BreakpointStyles = Partial<Record<Breakpoint, ResponsiveStyle>>;
export type OrientationStyles = {
  portrait?: ResponsiveStyle;
  landscape?: ResponsiveStyle;
};

export interface ResponsiveStylesObject {
  base?: ResponsiveStyle;
  xs?: ResponsiveStyle;
  sm?: ResponsiveStyle;
  md?: ResponsiveStyle;
  lg?: ResponsiveStyle;
  xl?: ResponsiveStyle;
  portrait?: ResponsiveStyle;
  landscape?: ResponsiveStyle;
}

// ============================================================================
// RESPONSIVE STYLE SHEET CREATOR
// ============================================================================

/**
 * Create responsive styles based on current breakpoint and orientation
 */
export const createResponsiveStyles = (
  responsive: ResponsiveState,
  styleObject: ResponsiveStylesObject
): ResponsiveStyle => {
  const { breakpoint, isPortrait } = responsive;

  // Start with base styles
  let style: ResponsiveStyle = styleObject.base || {};

  // Apply breakpoint-specific styles (smaller screens override larger ones)
  if (breakpoint === 'xs' && styleObject.xs) {
    style = { ...style, ...styleObject.xs };
  } else if (breakpoint === 'sm' && styleObject.sm) {
    style = { ...style, ...(styleObject.xs || {}), ...styleObject.sm };
  } else if (breakpoint === 'md' && styleObject.md) {
    style = { ...style, ...(styleObject.sm || {}), ...styleObject.md };
  } else if (breakpoint === 'lg' && styleObject.lg) {
    style = { ...style, ...(styleObject.md || {}), ...styleObject.lg };
  } else if (breakpoint === 'xl' && styleObject.xl) {
    style = { ...style, ...(styleObject.lg || {}), ...styleObject.xl };
  }

  // Apply orientation-specific styles
  const orientationStyle = isPortrait ? styleObject.portrait : styleObject.landscape;
  if (orientationStyle) {
    style = { ...style, ...orientationStyle };
  }

  return style;
};

// ============================================================================
// PRE-BUILT RESPONSIVE STYLE PATTERNS
// ============================================================================

/**
 * Responsive container patterns
 */
export const responsiveContainer = (
  responsive: ResponsiveState,
  options: {
    maxContentWidth?: number;
    horizontalPadding?: number;
    verticalPadding?: number;
  } = {}
): ViewStyle => {
  const {
    screenWidth,
    isTablet,
    breakpoint,
    horizontalScale,
    verticalScale,
  } = responsive;

  const {
    maxContentWidth = 1200,
    horizontalPadding = 16,
    verticalPadding = 24,
  } = options;

  // Calculate adaptive padding
  const adaptiveHPadding = scaleHorizontal(horizontalPadding, screenWidth);
  const adaptiveVPadding = scaleVertical(verticalPadding, screenWidth);

  // On larger screens, limit content width and center it
  if (isTablet || breakpoint === 'lg' || breakpoint === 'xl') {
    return {
      paddingHorizontal: adaptiveHPadding,
      paddingVertical: adaptiveVPadding,
      maxWidth: maxContentWidth,
      width: '100%',
      alignSelf: 'center',
    };
  }

  // On phones, use full width
  return {
    paddingHorizontal: adaptiveHPadding,
    paddingVertical: adaptiveVPadding,
    width: '100%',
  };
};

/**
 * Responsive grid layout
 */
export const responsiveGrid = (
  responsive: ResponsiveState,
  options: {
    columns?: number;
    gap?: number;
    minWidth?: number;
  } = {}
): ViewStyle => {
  const { screenWidth, breakpoint } = responsive;

  const {
    columns = 4,
    gap = 16,
    minWidth = 280,
  } = options;

  // Calculate adaptive number of columns
  const adaptiveColumns = Math.max(1, Math.floor(screenWidth / (minWidth + gap)));

  // Calculate gap based on screen size
  const adaptiveGap = {
    xs: gap * 0.75,
    sm: gap,
    md: gap * 1.25,
    lg: gap * 1.5,
    xl: gap * 1.75,
  }[breakpoint];

  return {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -adaptiveGap / 2,
    marginVertical: -adaptiveGap / 2,
  };
};

/**
 * Responsive card layout
 */
export const responsiveCard = (
  responsive: ResponsiveState,
  options: {
    baseWidth?: number;
    aspectRatio?: number;
    gap?: number;
  } = {}
): ViewStyle => {
  const { screenWidth, isTablet, breakpoint } = responsive;

  const {
    baseWidth = 280,
    aspectRatio,
    gap = 16,
  } = options;

  // Calculate card width based on screen size
  let cardWidth: number | string;
  let columns: number;

  if (breakpoint === 'xs') {
    columns = 1;
    cardWidth = '100%';
  } else if (breakpoint === 'sm') {
    columns = 2;
    cardWidth = (screenWidth - gap * (columns + 1)) / columns;
  } else if (breakpoint === 'md') {
    columns = 2;
    cardWidth = (screenWidth - gap * (columns + 1)) / columns;
  } else {
    columns = isTablet ? 3 : 4;
    cardWidth = (screenWidth - gap * (columns + 1)) / columns;
  }

  const cardStyle: ViewStyle = {
    width: cardWidth,
    margin: gap / 2,
  };

  // Add aspect ratio if specified
  if (aspectRatio) {
    cardStyle.aspectRatio = aspectRatio;
  }

  return cardStyle;
};

/**
 * Responsive text sizing
 */
export const responsiveText = (
  responsive: ResponsiveState,
  baseFontSize: number,
  options: {
    lineScale?: number;
    letterSpacingScale?: number;
  } = {}
): TextStyle => {
  const { screenWidth } = responsive;

  const { lineScale = 1.5, letterSpacingScale = 0 } = options;

  // Scale font size based on screen width
  const scaledFontSize = scaleFont(baseFontSize, screenWidth);

  return {
    fontSize: scaledFontSize,
    lineHeight: scaledFontSize * lineScale,
    letterSpacing: scaledFontSize * letterSpacingScale,
  };
};

/**
 * Responsive button sizing
 */
export const responsiveButton = (
  responsive: ResponsiveState,
  options: {
    minHeight?: number;
    horizontalPadding?: number;
    iconSize?: number;
  } = {}
): ViewStyle => {
  const { screenWidth, isTablet, isSmallPhone } = responsive;

  const {
    minHeight = 48,
    horizontalPadding = 24,
    iconSize = 24,
  } = options;

  // Scale button size based on device
  let adaptiveMinHeight = scaleVertical(minHeight, screenWidth);
  let adaptiveHPadding = scaleHorizontal(horizontalPadding, screenWidth);
  let adaptiveIconSize = iconSize;

  if (isSmallPhone) {
    adaptiveMinHeight *= 0.9;
    adaptiveHPadding *= 0.9;
    adaptiveIconSize *= 0.9;
  } else if (isTablet) {
    adaptiveMinHeight *= 1.1;
    adaptiveHPadding *= 1.2;
    adaptiveIconSize *= 1.1;
  }

  return {
    minHeight: adaptiveMinHeight,
    paddingHorizontal: adaptiveHPadding,
  };
};

// ============================================================================
// ORIENTATION-SPECIFIC STYLES
// ============================================================================

/**
 * Layout adjustments for landscape orientation
 */
export const landscapeAdjustments = (
  responsive: ResponsiveState,
  baseStyle: ViewStyle
): ViewStyle => {
  const { isLandscape, isTablet } = responsive;

  if (!isLandscape) {
    return baseStyle;
  }

  // In landscape, reduce vertical spacing on phones
  if (!isTablet) {
    return {
      ...baseStyle,
      paddingVertical: (baseStyle.paddingVertical as number) * 0.7 || 0,
      marginVertical: (baseStyle.marginVertical as number) * 0.7 || 0,
      gap: (baseStyle.gap as number) * 0.8 || 0,
    };
  }

  // On tablets in landscape, maintain full spacing
  return baseStyle;
};

/**
 * Layout adjustments for portrait orientation
 */
export const portraitAdjustments = (
  responsive: ResponsiveState,
  baseStyle: ViewStyle
): ViewStyle => {
  const { isPortrait } = responsive;

  if (!isPortrait) {
    return baseStyle;
  }

  // In portrait, ensure full-width content on phones
  return {
    ...baseStyle,
    width: '100%',
  };
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Scale a value horizontally based on screen width
 */
function scaleHorizontal(value: number, screenWidth: number): number {
  const BASE_WIDTH = 375; // iPhone 12/13 base
  const scale = Math.min(Math.max(screenWidth / BASE_WIDTH, 0.8), 1.5);
  return Math.round(value * scale);
}

/**
 * Scale a value vertically based on screen height
 */
function scaleVertical(value: number, screenWidth: number): number {
  const BASE_HEIGHT = 812; // iPhone 12/13 base
  const { height: screenHeight } = Dimensions.get('window');
  const scale = Math.min(Math.max(screenHeight / BASE_HEIGHT, 0.8), 1.5);
  return Math.round(value * scale);
}

/**
 * Scale font size with readability limits
 */
function scaleFont(fontSize: number, screenWidth: number): number {
  const BASE_WIDTH = 375;
  const scale = Math.min(Math.max(screenWidth / BASE_WIDTH, 0.9), 1.2);
  const fontScale = PixelRatio.getFontScale();
  return Math.round(fontSize * scale * Math.min(fontScale, 1.3));
}

// ============================================================================
// RESPONSIVE SHEET CREATE HELPER
// ============================================================================

/**
 * Create a StyleSheet object with responsive styles
 */
export const createResponsiveSheet = <T extends Record<string, ResponsiveStylesObject>>(
  styleFactory: (responsive: ResponsiveState) => T,
  responsive: ResponsiveState
): T => {
  const stylesObject = styleFactory(responsive);

  // Transform responsive style objects into regular styles
  const styles: Record<string, ResponsiveStyle> = {};

  Object.keys(stylesObject).forEach((key) => {
    styles[key] = createResponsiveStyles(responsive, stylesObject[key]);
  });

  return styles as T;
};

// ============================================================================
// EXPORTS
// ============================================================================

export const responsiveUtils = {
  createResponsiveStyles,
  responsiveContainer,
  responsiveGrid,
  responsiveCard,
  responsiveText,
  responsiveButton,
  landscapeAdjustments,
  portraitAdjustments,
  createResponsiveSheet,
};