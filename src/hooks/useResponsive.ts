/**
 * Responsive Design Hook
 *
 * Provides comprehensive responsive design utilities for React Native apps.
 * Handles screen dimensions, orientation, breakpoint detection, and adaptive sizing.
 *
 * Features:
 * - Real-time dimension tracking
 * - Orientation detection
 * - Breakpoint-based styling
 * - Adaptive font scaling
 * - Tablet/phone detection
 */

import { useState, useEffect, useCallback } from 'react';
import { Dimensions, Platform, ScaledSize, PixelRatio, StyleSheet } from 'react-native';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface ResponsiveState {
  // Screen dimensions
  screenWidth: number;
  screenHeight: number;
  isPortrait: boolean;
  isLandscape: boolean;

  // Device detection
  isPhone: boolean;
  isTablet: boolean;
  isSmallPhone: boolean;
  isLargeTablet: boolean;

  // Breakpoint detection
  breakpoint: Breakpoint;
  isSmall: boolean;
  isMedium: boolean;
  isLarge: boolean;
  isExtraLarge: boolean;

  // Adaptive scaling
  scale: number;
  fontScale: number;
  horizontalScale: number;
  verticalScale: number;

  // Window vs Screen (for desktop web)
  windowWidth: number;
  windowHeight: number;
}

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// ============================================================================
// BREAKPOINT DEFINITIONS
// ============================================================================

export const BREAKPOINTS: Record<Breakpoint, number> = {
  xs: 320,   // Small phones
  sm: 375,   // Medium phones (iPhone SE, iPhone 12 Mini)
  md: 768,   // Tablets (iPad Mini, iPad Air)
  lg: 1024,  // Large tablets (iPad Pro 11")
  xl: 1280,  // Desktop/large tablets (iPad Pro 12.9", desktop)
};

// ============================================================================
// DEVICE CATEGORIES
// ============================================================================

const DEVICE_CATEGORIES = {
  SMALL_PHONE: 320,    // iPhone SE, older Android phones
  LARGE_TABLET: 1024,   // iPad Pro 11" and larger
};

// ============================================================================
// BASE DIMENSIONS (for scaling calculations)
// ============================================================================

// Based on iPhone 12/13 dimensions (375x812) as the base design
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get the current breakpoint based on screen width
 */
export const getBreakpoint = (width: number): Breakpoint => {
  if (width < BREAKPOINTS.sm) return 'xs';
  if (width < BREAKPOINTS.md) return 'sm';
  if (width < BREAKPOINTS.lg) return 'md';
  if (width < BREAKPOINTS.xl) return 'lg';
  return 'xl';
};

/**
 * Check if device is a tablet
 */
export const isTabletDevice = (): boolean => {
  const { width, height } = Dimensions.get('window');
  const aspectRatio = Math.max(width, height) / Math.min(width, height);

  // Tablet detection: larger screen or more square aspect ratio
  return (
    Platform.OS === 'ios' && Platform.isPad ||
    Math.min(width, height) >= 768 ||
    aspectRatio < 1.6
  );
};

/**
 * Calculate scaling factor for maintaining visual proportions
 */
export const calculateScale = (
  dimension: number,
  base: number,
  minScale: number = 0.8,
  maxScale: number = 1.5
): number => {
  const scale = dimension / base;
  return Math.min(Math.max(scale, minScale), maxScale);
};

/**
 * Scale a value horizontally based on screen width
 */
export const scaleHorizontal = (value: number, screenWidth: number): number => {
  const scale = calculateScale(screenWidth, BASE_WIDTH);
  return Math.round(value * scale);
};

/**
 * Scale a value vertically based on screen height
 */
export const scaleVertical = (value: number, screenHeight: number): number => {
  const scale = calculateScale(screenHeight, BASE_HEIGHT);
  return Math.round(value * scale);
};

/**
 * Scale font size based on screen width with readability limits
 */
export const scaleFont = (fontSize: number, screenWidth: number): number => {
  const scale = calculateScale(screenWidth, BASE_WIDTH, 0.9, 1.2);

  // Apply font scale from device settings
  const fontScale = PixelRatio.getFontScale();

  return Math.round(fontSize * scale * Math.min(fontScale, 1.3));
};

/**
 * Get adaptive spacing value
 */
export const getAdaptiveSpacing = (
  baseSpacing: number,
  screenWidth: number,
  breakpoint: Breakpoint
): number => {
  // Increase spacing on larger screens for better visual hierarchy
  const multiplier = {
    xs: 1,
    sm: 1,
    md: 1.25,
    lg: 1.5,
    xl: 1.75,
  }[breakpoint];

  return Math.round(baseSpacing * multiplier);
};

/**
 * Get adaptive number of columns
 */
export const getAdaptiveColumns = (
  baseColumns: number,
  breakpoint: Breakpoint
): number => {
  const columnMap: Record<Breakpoint, number> = {
    xs: Math.min(baseColumns, 1),
    sm: Math.min(baseColumns, 2),
    md: Math.min(baseColumns, 3),
    lg: Math.min(baseColumns, 4),
    xl: baseColumns,
  };

  return columnMap[breakpoint];
};

/**
 * Check if device is in portrait orientation
 */
export const isPortraitMode = (width: number, height: number): boolean => {
  return height >= width;
};

// ============================================================================
// MAIN HOOK
// ============================================================================

export const useResponsive = (): ResponsiveState => {
  const [dimensions, setDimensions] = useState(() => {
    const { width, height } = Dimensions.get('window');
    return { width, height };
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window, screen }) => {
      setDimensions({ width: window.width, height: window.height });
    });

    return () => subscription?.remove();
  }, []);

  const { width, height } = dimensions;

  // Calculate orientation
  const isPortrait = isPortraitMode(width, height);
  const isLandscape = !isPortrait;

  // Detect device type
  const isTablet = isTabletDevice();
  const isPhone = !isTablet;
  const isSmallPhone = width < DEVICE_CATEGORIES.SMALL_PHONE;
  const isLargeTablet = Math.max(width, height) >= DEVICE_CATEGORIES.LARGE_TABLET;

  // Determine breakpoint
  const breakpoint = getBreakpoint(width);

  // Breakpoint booleans
  const isSmall = breakpoint === 'xs' || breakpoint === 'sm';
  const isMedium = breakpoint === 'md';
  const isLarge = breakpoint === 'lg';
  const isExtraLarge = breakpoint === 'xl';

  // Calculate adaptive scaling
  const scale = calculateScale(width, BASE_WIDTH);
  const fontScale = PixelRatio.getFontScale();
  const horizontalScale = calculateScale(width, BASE_WIDTH, 0.8, 1.5);
  const verticalScale = calculateScale(height, BASE_HEIGHT, 0.8, 1.5);

  // For web: distinguish between window and screen dimensions
  const windowWidth = width;
  const windowHeight = height;
  const screenWidth = width;
  const screenHeight = height;

  return {
    // Screen dimensions
    screenWidth,
    screenHeight,
    isPortrait,
    isLandscape,

    // Device detection
    isPhone,
    isTablet,
    isSmallPhone,
    isLargeTablet,

    // Breakpoint detection
    breakpoint,
    isSmall,
    isMedium,
    isLarge,
    isExtraLarge,

    // Adaptive scaling
    scale,
    fontScale,
    horizontalScale,
    verticalScale,

    // Window dimensions
    windowWidth,
    windowHeight,
  };
};

// ============================================================================
// SPECIALIZED HOOKS
// ============================================================================

/**
 * Hook that only updates when orientation changes
 */
export const useOrientation = () => {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(() => {
    const { width, height } = Dimensions.get('window');
    return height >= width ? 'portrait' : 'landscape';
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      const newOrientation = window.height >= window.width ? 'portrait' : 'landscape';
      setOrientation(newOrientation);
    });

    return () => subscription?.remove();
  }, []);

  return orientation;
};

/**
 * Hook for responsive values (like media queries)
 */
export const useResponsiveValue = <T>(
  values: Partial<Record<Breakpoint, T>>,
  defaultValue: T
): T => {
  const { breakpoint } = useResponsive();
  return values[breakpoint] ?? values[Object.keys(values)[0] as Breakpoint] ?? defaultValue;
};

/**
 * Hook for adaptive styles
 */
export const useAdaptiveStyles = <T extends StyleSheet.NamedStyles<T>>(
  styleFactory: (responsive: ResponsiveState) => T
): T => {
  const responsive = useResponsive();
  return styleFactory(responsive);
};

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

export const responsiveUtils = {
  getBreakpoint,
  isTabletDevice,
  calculateScale,
  scaleHorizontal,
  scaleVertical,
  scaleFont,
  getAdaptiveSpacing,
  getAdaptiveColumns,
  isPortraitMode,
};