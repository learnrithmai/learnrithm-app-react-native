/**
 * Tooltip Component
 *
 * Comprehensive tooltip system with positioning, animations, and accessibility.
 *
 * Features:
 * - Multiple positioning options (top, bottom, left, right, center)
 * - Various animation types (fade, scale, slide, bounce)
 * - Customizable variants (default, info, warning, error, success)
 * - Arrow indicator pointing to anchor
 * - Accessibility support
 * - Dismissible on overlay press
 * - Auto-positioning to stay within screen bounds
 *
 * Usage:
 * ```tsx
 * <Tooltip content="This is helpful information">
 *   <TouchableOpacity>
 *     <Text>Hover me</Text>
 *   </TouchableOpacity>
 * </Tooltip>
 * ```
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  TouchableOpacity,
  AccessibilityInfo,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/styles/theme';
import { useTooltip } from '@/hooks/useTooltip';
import { useTooltipAnimation } from '@/hooks/useTooltipAnimation';
import type {
  TooltipProps,
  TooltipConfig,
  DEFAULT_TOOLTIP_CONFIG,
} from '@/types/tooltip';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  config = DEFAULT_TOOLTIP_CONFIG,
  disabled = false,
  onShow,
  onHide,
  accessibilityLabel,
  accessibilityHint,
  children,
}) => {
  const {
    position: positionProp = 'top',
    animation = 'fade',
    variant = 'default',
    showDelay = 200,
    hideDelay = 100,
    maxWidth = 250,
    showArrow = true,
    dismissable = true,
    zIndex = 1000,
    offset = 8,
    borderRadius = 12,
  } = config as TooltipConfig;

  const { state, show, hide, handleAnchorLayout } = useTooltip({
    config,
    onShow,
    onHide,
  });

  const { animatedStyles, triggerAnimation } = useTooltipAnimation({
    animation,
  });

  const anchorRef = useRef<View>(null);
  const isLongPressSupported = Platform.OS === 'ios' || Platform.OS === 'android';

  // Trigger animations based on visibility state
  useEffect(() => {
    triggerAnimation(state.visible);
  }, [state.visible, triggerAnimation]);

  /**
   * Handle press in (show tooltip)
   */
  const handlePressIn = () => {
    if (disabled) return;
    show();
  };

  /**
   * Handle press out (hide tooltip)
   */
  const handlePressOut = () => {
    if (disabled) return;
    hide();
  };

  /**
   * Handle overlay press (dismiss tooltip)
   */
  const handleOverlayPress = () => {
    if (dismissable && !disabled) {
      hide();
      AccessibilityInfo.announceForAccessibility('Tooltip closed');
    }
  };

  /**
   * Get variant styles
   */
  const getVariantStyles = () => {
    switch (variant) {
      case 'info':
        return {
          backgroundColor: Colors.primaryLight,
          borderColor: Colors.primary,
          textColor: Colors.primaryDark,
          iconName: 'information-circle-outline' as const,
        };
      case 'warning':
        return {
          backgroundColor: Colors.warningLight,
          borderColor: Colors.warning,
          textColor: Colors.warningDark,
          iconName: 'warning-outline' as const,
        };
      case 'error':
        return {
          backgroundColor: '#FEE2E2',
          borderColor: Colors.error,
          textColor: '#991B1B',
          iconName: 'alert-circle-outline' as const,
        };
      case 'success':
        return {
          backgroundColor: '#DCFCE7',
          borderColor: '#22C55E',
          textColor: '#166534',
          iconName: 'checkmark-circle-outline' as const,
        };
      default:
        return {
          backgroundColor: Colors.text.primary,
          borderColor: Colors.ui.border,
          textColor: Colors.background.secondary,
          iconName: 'information-circle-outline' as const,
        };
    }
  };

  const variantStyles = getVariantStyles();

  /**
   * Render arrow indicator
   */
  const renderArrow = () => {
    if (!showArrow) return null;

    const arrowColor = variantStyles.backgroundColor;
    const arrowSize = 8;
    const arrowRotation = {
      top: '180deg',
      bottom: '0deg',
      left: '90deg',
      right: '270deg',
      center: '0deg',
    }[positionProp || 'top'];

    return (
      <Animated.View
        style={[
          styles.arrow,
          {
            borderTopColor: arrowColor,
            left: '50%',
            marginLeft: -arrowSize / 2,
            transform: [{ rotate: arrowRotation }],
          },
          positionProp === 'top' && styles.arrowBottom,
          positionProp === 'bottom' && styles.arrowTop,
          positionProp === 'left' && styles.arrowRight,
          positionProp === 'right' && styles.arrowLeft,
        ]}
      />
    );
  };

  /**
   * Render tooltip content
   */
  const renderTooltip = () => {
    if (!state.visible) return null;

    return (
      <>
        {/* Overlay */}
        {dismissable && (
          <TouchableOpacity
            style={[styles.overlay, { zIndex: zIndex - 1 }]}
            onPress={handleOverlayPress}
            activeOpacity={1}
            accessible={true}
            accessibilityLabel="Close tooltip"
            accessibilityRole="button"
          />
        )}

        {/* Tooltip */}
        <Animated.View
          style={[
            styles.tooltipContainer,
            {
              left: state.position.x,
              top: state.position.y,
              maxWidth,
              borderRadius,
              zIndex,
              backgroundColor: variantStyles.backgroundColor,
              borderWidth: 1,
              borderColor: variantStyles.borderColor,
            },
            animatedStyles,
          ]}
          pointerEvents="box-none"
          accessible={true}
          accessibilityLabel={accessibilityLabel || 'Tooltip'}
          accessibilityHint={accessibilityHint || 'Helpful information'}
          accessibilityRole="text"
        >
          {/* Arrow */}
          {renderArrow()}

          {/* Content */}
          <View style={styles.contentContainer}>
            {variant !== 'default' && (
              <Ionicons
                name={variantStyles.iconName}
                size={16}
                color={variantStyles.textColor}
                style={styles.icon}
              />
            )}
            <View style={styles.textContent}>
              {typeof content === 'string' ? (
                <Text style={[styles.text, { color: variantStyles.textColor }]}>
                  {content}
                </Text>
              ) : (
                content
              )}
            </View>
          </View>
        </Animated.View>
      </>
    );
  };

  return (
    <View style={styles.container} ref={anchorRef} collapsable={false}>
      {/* Anchor Element */}
      <AnimatedPressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onLayout={handleAnchorLayout}
        style={styles.anchor}
        accessible={true}
        accessibilityLabel={accessibilityLabel || 'Show tooltip'}
        accessibilityHint={accessibilityHint || 'Press and hold to show tooltip'}
        accessibilityRole="button"
      >
        {children}
      </AnimatedPressable>

      {/* Tooltip */}
      {renderTooltip()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignSelf: 'flex-start',
  },
  anchor: {
    alignSelf: 'flex-start',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  tooltipContainer: {
    position: 'absolute',
    padding: Spacing.md,
    ...Shadows.medium,
  },
  arrow: {
    position: 'absolute',
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderTopWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 0,
    borderLeftWidth: 8,
    borderTopColor: Colors.text.primary,
  },
  arrowTop: {
    top: -8,
  },
  arrowBottom: {
    bottom: -8,
  },
  arrowLeft: {
    left: -8,
  },
  arrowRight: {
    right: -8,
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  icon: {
    marginTop: 2,
  },
  textContent: {
    flex: 1,
  },
  text: {
    fontSize: Typography.body.fontSize.small,
    lineHeight: 20,
    fontWeight: '500',
  },
});