/**
 * Haptic Card Component
 *
 * Enhanced card with built-in haptic feedback:
 * - Automatic haptic feedback on press
 * - Configurable intensity
 * - Multiple card styles
 * - Loading state support
 * - Accessibility features
 * - Full TypeScript support
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  TouchableOpacityProps,
} from 'react-native';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

export type HapticCardIntensity = 'light' | 'medium' | 'heavy';
export type HapticCardVariant = 'elevated' | 'outlined' | 'filled';

interface HapticCardProps {
  title: string;
  subtitle?: string;
  description?: string;
  onPress: () => void | Promise<void>;
  intensity?: HapticCardIntensity;
  variant?: HapticCardVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  hapticDisabled?: boolean;
  style?: ViewStyle;
  titleStyle?: TextStyle;
  subtitleStyle?: TextStyle;
  descriptionStyle?: TextStyle;
  fullWidth?: boolean;
}

export const HapticCard: React.FC<HapticCardProps> = ({
  title,
  subtitle,
  description,
  onPress,
  intensity = 'medium',
  variant = 'elevated',
  disabled = false,
  loading = false,
  icon,
  rightElement,
  hapticDisabled = false,
  style,
  titleStyle,
  subtitleStyle,
  descriptionStyle,
  fullWidth = false,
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

  const getCardStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.card,
      ...(fullWidth && styles.fullWidth),
      ...(isPressed && styles.pressedCard),
    };

    switch (variant) {
      case 'elevated':
        return {
          ...baseStyle,
          backgroundColor: Colors.background.primary,
          ...Shadows.md,
        };
      case 'outlined':
        return {
          ...baseStyle,
          backgroundColor: Colors.background.primary,
          borderWidth: 1,
          borderColor: Colors.gray.light,
        };
      case 'filled':
        return {
          ...baseStyle,
          backgroundColor: Colors.primary.light,
        };
      default:
        return baseStyle;
    }
  };

  const getTitleStyle = (): TextStyle => {
    return {
      ...styles.title,
      ...(disabled && styles.disabledText),
    };
  };

  const getSubtitleStyle = (): TextStyle => {
    return {
      ...styles.subtitle,
      ...(disabled && styles.disabledText),
    };
  };

  const getDescriptionStyle = (): TextStyle => {
    return {
      ...styles.description,
      ...(disabled && styles.disabledText),
    };
  };

  return (
    <TouchableOpacity
      style={[getCardStyle(), style]}
      onPress={handlePress}
      disabled={disabled || loading}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      activeOpacity={0.9}
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      accessibilityHint={subtitle || description}
    >
      {/* Loading Overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={Colors.primary.main} />
        </View>
      )}

      {/* Card Content */}
      <View style={styles.content}>
        {/* Left Icon */}
        {icon && (
          <View style={styles.iconContainer}>{icon}</View>
        )}

        {/* Text Content */}
        <View style={styles.textContainer}>
          <Text style={[getTitleStyle(), titleStyle]} numberOfLines={1}>
            {title}
          </Text>

          {subtitle && (
            <Text style={[getSubtitleStyle(), subtitleStyle]} numberOfLines={2}>
              {subtitle}
            </Text>
          )}

          {description && (
            <Text style={[getDescriptionStyle(), descriptionStyle]} numberOfLines={3}>
              {description}
            </Text>
          )}
        </View>

        {/* Right Element */}
        {rightElement && (
          <View style={styles.rightElementContainer}>{rightElement}</View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginVertical: Spacing.xs,
    overflow: 'hidden',
  },
  fullWidth: {
    width: '100%',
  },
  pressedCard: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.lg,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text.primary,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.secondary,
    marginBottom: 2,
  },
  description: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.tertiary,
    lineHeight: Typography.lineHeight.sm,
  },
  disabledText: {
    color: Colors.gray.medium,
  },
  rightElementContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});