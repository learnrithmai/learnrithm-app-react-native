/**
 * Responsive Container Component
 *
 * A container component that automatically adapts its layout based on:
 * - Screen size (phones, tablets, desktop)
 * - Orientation (portrait, landscape)
 * - Breakpoint (xs, sm, md, lg, xl)
 *
 * Features:
 * - Adaptive padding and margins
 * - Maximum content width on large screens
 * - Orientation-aware spacing
 * - Child sizing control
 */

import React, { forwardRef, ReactNode } from 'react';
import {
  View,
  ViewProps,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { useResponsive, type ResponsiveState } from '@/hooks/useResponsive';
import { responsiveContainer, landscapeAdjustments } from '@/utils/responsiveStyles';

// ============================================================================
// TYPES
// ============================================================================

export interface ResponsiveContainerProps extends ViewProps {
  children: ReactNode;

  // Sizing options
  maxWidth?: number;
  fullHeight?: boolean;

  // Padding options
  horizontalPadding?: number;
  verticalPadding?: number;
  disablePadding?: boolean;

  // Layout options
  centerContent?: boolean;
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';

  // Orientation-specific options
  landscapePadding?: number;
  portraitPadding?: number;

  // Breakpoint-specific overrides
  xs?: Partial<ViewProps>;
  sm?: Partial<ViewProps>;
  md?: Partial<ViewProps>;
  lg?: Partial<ViewProps>;
  xl?: Partial<ViewProps>;

  // Responsive utilities
  useSafeArea?: boolean;
  backgroundColor?: string;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ResponsiveContainer = forwardRef<View, ResponsiveContainerProps>(
  (props, ref) => {
    const responsive = useResponsive();

    const {
      children,
      maxWidth,
      fullHeight = false,
      horizontalPadding,
      verticalPadding,
      disablePadding = false,
      centerContent = false,
      alignItems,
      justifyContent,
      landscapePadding,
      portraitPadding,
      xs,
      sm,
      md,
      lg,
      xl,
      useSafeArea = true,
      backgroundColor,
      style,
      ...restProps
    } = props;

    // Calculate responsive container styles
    const containerStyle = createContainerStyles(responsive, {
      maxWidth,
      fullHeight,
      horizontalPadding,
      verticalPadding,
      disablePadding,
      centerContent,
      alignItems,
      justifyContent,
      landscapePadding,
      portraitPadding,
      backgroundColor,
    });

    // Apply breakpoint-specific overrides
    const breakpointStyle = getBreakpointStyle(responsive.breakpoint, { xs, sm, md, lg, xl });

    return (
      <View
        ref={ref}
        style={[containerStyle, breakpointStyle, style]}
        {...restProps}
      >
        {children}
      </View>
    );
  }
);

ResponsiveContainer.displayName = 'ResponsiveContainer';

// ============================================================================
// STYLE CREATION
// ============================================================================

interface ContainerStyleOptions {
  maxWidth?: number;
  fullHeight?: boolean;
  horizontalPadding?: number;
  verticalPadding?: number;
  disablePadding?: boolean;
  centerContent?: boolean;
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
  landscapePadding?: number;
  portraitPadding?: number;
  backgroundColor?: string;
}

const createContainerStyles = (
  responsive: ResponsiveState,
  options: ContainerStyleOptions
) => {
  const {
    isTablet,
    isLandscape,
    screenWidth,
    horizontalScale,
    verticalScale,
  } = responsive;

  const {
    maxWidth,
    fullHeight,
    horizontalPadding: customHPadding,
    verticalPadding: customVPadding,
    disablePadding,
    centerContent,
    alignItems,
    justifyContent,
    landscapePadding,
    portraitPadding,
    backgroundColor,
  } = options;

  // Default padding based on device type
  const defaultHPadding = isTablet ? 32 : 16;
  const defaultVPadding = isTablet ? 32 : 24;

  // Calculate responsive padding
  let hPadding = disablePadding ? 0 : customHPadding ?? defaultHPadding;
  let vPadding = disablePadding ? 0 : customVPadding ?? defaultVPadding;

  // Apply orientation-specific padding
  if (isLandscape && landscapePadding !== undefined) {
    hPadding = landscapePadding;
  } else if (!isLandscape && portraitPadding !== undefined) {
    hPadding = portraitPadding;
  }

  // Scale padding
  const scaledHPadding = Math.round(hPadding * horizontalScale);
  const scaledVPadding = Math.round(vPadding * verticalScale);

  // Build base style
  const style: any = {
    width: '100%',
  };

  // Add height if specified
  if (fullHeight) {
    style.height = '100%';
  }

  // Add padding if not disabled
  if (!disablePadding) {
    style.paddingHorizontal = scaledHPadding;
    style.paddingVertical = scaledVPadding;
  }

  // Add max width on larger screens
  if (isTablet && maxWidth) {
    style.maxWidth = maxWidth;
    style.alignSelf = 'center';
  }

  // Add alignment options
  if (centerContent) {
    style.alignItems = 'center';
    style.justifyContent = 'center';
  } else {
    if (alignItems) style.alignItems = alignItems;
    if (justifyContent) style.justifyContent = justifyContent;
  }

  // Add background color if specified
  if (backgroundColor) {
    style.backgroundColor = backgroundColor;
  }

  return style;
};

// ============================================================================
// BREAKPOINT SPECIFIC STYLES
// ============================================================================

const getBreakpointStyle = (
  breakpoint: string,
  styles: {
    xs?: Partial<ViewProps>;
    sm?: Partial<ViewProps>;
    md?: Partial<ViewProps>;
    lg?: Partial<ViewProps>;
    xl?: Partial<ViewProps>;
  }
) => {
  const breakpointMap = {
    xs: styles.xs,
    sm: styles.sm,
    md: styles.md,
    lg: styles.lg,
    xl: styles.xl,
  };

  return breakpointMap[breakpoint as keyof typeof breakpointMap] || {};
};

// ============================================================================
// SPECIALIZED CONTAINER VARIANTS
// ============================================================================

interface CenterContainerProps extends Omit<ResponsiveContainerProps, 'centerContent' | 'alignItems' | 'justifyContent'> {}

/**
 * Container that centers its children both horizontally and vertically
 */
export const CenterContainer = forwardRef<View, CenterContainerProps>((props, ref) => {
  return (
    <ResponsiveContainer
      ref={ref}
      centerContent={true}
      {...props}
    />
  );
});

CenterContainer.displayName = 'CenterContainer';

interface PaddedContainerProps extends Omit<ResponsiveContainerProps, 'horizontalPadding' | 'verticalPadding'> {
  padding?: number;
}

/**
 * Container with equal padding on all sides
 */
export const PaddedContainer = forwardRef<View, PaddedContainerProps>((props, ref) => {
  const { padding, horizontalPadding, verticalPadding, ...rest } = props;

  return (
    <ResponsiveContainer
      ref={ref}
      horizontalPadding={padding ?? horizontalPadding}
      verticalPadding={padding ?? verticalPadding}
      {...rest}
    />
  );
});

PaddedContainer.displayName = 'PaddedContainer';

interface MaxWidthContainerProps extends Omit<ResponsiveContainerProps, 'maxWidth'> {
  width?: number;
}

/**
 * Container with maximum content width (for large screens)
 */
export const MaxWidthContainer = forwardRef<View, MaxWidthContainerProps>((props, ref) => {
  const { width, maxWidth, ...rest } = props;

  return (
    <ResponsiveContainer
      ref={ref}
      maxWidth={width ?? maxWidth}
      {...rest}
    />
  );
});

MaxWidthContainer.displayName = 'MaxWidthContainer';

// ============================================================================
// EXPORTS
// ============================================================================

export const ResponsiveContainers = {
  ResponsiveContainer,
  CenterContainer,
  PaddedContainer,
  MaxWidthContainer,
};

export default ResponsiveContainer;