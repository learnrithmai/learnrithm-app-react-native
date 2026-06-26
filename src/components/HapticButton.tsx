/**
 * Haptic Button Component
 *
 * Enhanced button with built-in haptic feedback:
 * - Automatic haptic feedback on press
 * - Configurable intensity
 * - Loading state support
 * - Disabled state support
 * - Full TypeScript support
 * - Accessibility features
 */

import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  TouchableOpacityProps,
} from 'react-native';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';

export type HapticButtonIntensity = 'light' | 'medium' | 'heavy';
export type HapticButtonType = 'primary' | 'secondary' | 'outline' | 'ghost';

interface HapticButtonProps extends Omit<TouchableOpacityProps, 'onPress'> {
  title: string;
  onPress: () => void | Promise<void>;
  intensity?: HapticButtonIntensity;
  buttonType?: HapticButtonType;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  hapticDisabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

export const HapticButton: React.FC<HapticButtonProps> = ({
  title,
  onPress,
  intensity = 'medium',
  buttonType = 'primary',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  hapticDisabled = false,
  style,
  textStyle,
  fullWidth = false,
  ...TouchableOpacityProps
}) => {
  const { triggerImpact } = useHapticFeedback();
  const [isPressed, setIsPressed] = useState(false);

  const handlePress = async () => {
    if (disabled || loading || hapticDisabled) {
      await onPress();
      return;
    }

    // Trigger haptic feedback
    await triggerImpact(intensity);

    // Call original onPress
    await onPress();
  };

  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.button,
      ...(fullWidth && styles.fullWidth),
    };

    switch (buttonType) {
      case 'primary':
        return {
          ...baseStyle,
          backgroundColor: disabled || loading ? Colors.gray.light : Colors.primary.main,
        };
      case 'secondary':
        return {
          ...baseStyle,
          backgroundColor: disabled || loading ? Colors.gray.light : Colors.secondary.main,
        };
      case 'outline':
        return {
          ...baseStyle,
          backgroundColor: 'transparent',
          borderWidth: 2,
          borderColor: disabled || loading ? Colors.gray.light : Colors.primary.main,
        };
      case 'ghost':
        return {
          ...baseStyle,
          backgroundColor: isPressed ? Colors.primary.light : 'transparent',
        };
      default:
        return baseStyle;
    }
  };

  const getTextStyle = (): TextStyle => {
    const baseTextStyle: TextStyle = {
      ...styles.text,
    };

    switch (buttonType) {
      case 'primary':
        return {
          ...baseTextStyle,
          color: disabled || loading ? Colors.gray.medium : Colors.white,
        };
      case 'secondary':
        return {
          ...baseTextStyle,
          color: disabled || loading ? Colors.gray.medium : Colors.white,
        };
      case 'outline':
        return {
          ...baseTextStyle,
          color: disabled || loading ? Colors.gray.medium : Colors.primary.main,
        };
      case 'ghost':
        return {
          ...baseTextStyle,
          color: disabled || loading ? Colors.gray.medium : Colors.primary.main,
        };
      default:
        return baseTextStyle;
    }
  };

  return (
    <TouchableOpacity
      style={[getButtonStyle(), style]}
      onPress={handlePress}
      disabled={disabled || loading}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      activeOpacity={0.8}
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      {...TouchableOpacityProps}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            buttonType === 'outline' || buttonType === 'ghost'
              ? Colors.primary.main
              : Colors.white
          }
        />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <>{icon}</>
          )}
          <Text style={[getTextStyle(), textStyle]}>{title}</Text>
          {icon && iconPosition === 'right' && (
            <>{icon}</>
          )}
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    minHeight: 48,
  },
  fullWidth: {
    width: '100%',
  },
  text: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semiBold,
    textAlign: 'center',
  },
});