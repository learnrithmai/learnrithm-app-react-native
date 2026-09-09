/**
 * DifficultyBadge Component
 *
 * Displays quiz difficulty level with color-coded badges:
 * - Easy: Green (#4CAF50)
 * - Medium: Orange/Yellow (#FF9800)
 * - Hard: Red (#F44336)
 *
 * Features:
 * - Icon indicators for each difficulty
 * - Multiple size variants
 * - Customizable labels
 * - Accessibility support
 * - Responsive design
 * - Enhanced styling with gradients and animations
 * - Interactive difficulty explanations
 * - Points multiplier display
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

// ============================================================================
// THEME CONSTANTS
// ============================================================================

const Colors = {
  easy: '#4CAF50',
  medium: '#FF9800',
  hard: '#F44336',
  white: '#FFFFFF',
};

const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  pill: 9999,
};

const Typography = {
  sizes: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
  },
};

// ============================================================================
// TYPES
// ============================================================================

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type DifficultyBadgeSize = 'compact' | 'small' | 'medium' | 'large';

interface DifficultyBadgeProps {
  /**
   * The difficulty level to display
   */
  difficulty: DifficultyLevel | string;

  /**
   * Size variant of the badge
   * @default 'medium'
   */
  size?: DifficultyBadgeSize;

  /**
   * Custom label text (overrides default)
   */
  label?: string;

  /**
   * Whether to show the icon
   * @default true
   */
  showIcon?: boolean;

  /**
   * Whether to show the text label
   * @default true
   */
  showLabel?: boolean;

  /**
   * Whether to show points multiplier
   * @default false
   */
  showPoints?: boolean;

  /**
   * Whether to enable enhanced styling with gradients
   * @default true
   */
  enhanced?: boolean;

  /**
   * Whether the badge is interactive (pressable)
   * @default false
   */
  interactive?: boolean;

  /**
   * Callback when badge is pressed (for interactive mode)
   */
  onPress?: () => void;

  /**
   * Custom styles for the container
   */
  style?: ViewStyle;

  /**
   * Custom styles for the text
   */
  textStyle?: TextStyle;

  /**
   * Test ID for testing
   */
  testID?: string;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DIFFICULTY_CONFIG = {
  easy: {
    label: 'Easy',
    color: '#4CAF50',
    icon: 'checkmark-circle',
    description: 'Build confidence',
    pointsMultiplier: '1x',
    gradientColors: ['#4CAF50', '#66BB6A'] as const,
    shadowColor: 'rgba(76, 175, 80, 0.3)',
  },
  medium: {
    label: 'Medium',
    color: '#FF9800',
    icon: 'alert-circle',
    description: 'Challenge yourself',
    pointsMultiplier: '1.5x',
    gradientColors: ['#FF9800', '#FFA726'] as const,
    shadowColor: 'rgba(255, 152, 0, 0.3)',
  },
  hard: {
    label: 'Hard',
    color: '#F44336',
    icon: 'warning',
    description: 'Push your limits',
    pointsMultiplier: '2x',
    gradientColors: ['#F44336', '#EF5350'] as const,
    shadowColor: 'rgba(244, 67, 54, 0.3)',
  },
};

const SIZE_CONFIG = {
  compact: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xxs,
    fontSize: Typography.sizes.xs,
    iconSize: 12,
    gap: Spacing.xxs,
  },
  small: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    fontSize: Typography.sizes.sm,
    iconSize: 14,
    gap: Spacing.xs,
  },
  medium: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.sizes.md,
    iconSize: 16,
    gap: Spacing.xs,
  },
  large: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontSize: Typography.sizes.lg,
    iconSize: 20,
    gap: Spacing.sm,
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export const DifficultyBadge: React.FC<DifficultyBadgeProps> = ({
  difficulty,
  size = 'medium',
  label: customLabel,
  showIcon = true,
  showLabel = true,
  showPoints = false,
  enhanced = true,
  interactive = false,
  onPress,
  style,
  textStyle,
  testID = 'difficulty-badge',
}) => {
  // Get configuration for the difficulty level
  const config =
    DIFFICULTY_CONFIG[difficulty as DifficultyLevel] || DIFFICULTY_CONFIG.easy;
  const sizeConfig = SIZE_CONFIG[size];

  const displayLabel = customLabel || config.label;

  const BadgeContent = (
    <>
      {showIcon && (
        <Ionicons
          testID="difficulty-icon"
          name={config.icon as any}
          size={sizeConfig.iconSize}
          color="#FFFFFF"
        />
      )}
      {showLabel && (
        <Text
          style={[
            styles.text,
            {
              fontSize: sizeConfig.fontSize,
            },
            textStyle,
          ]}
        >
          {displayLabel}
        </Text>
      )}
      {showPoints && (
        <View style={styles.pointsContainer}>
          <Text style={styles.pointsText}>{config.pointsMultiplier}</Text>
        </View>
      )}
    </>
  );

  const containerStyle = [
    styles.container,
    {
      paddingHorizontal: sizeConfig.paddingHorizontal,
      paddingVertical: sizeConfig.paddingVertical,
      gap: sizeConfig.gap,
    },
    interactive && styles.interactive,
    style,
  ];

  const accessibilityProps = {
    accessibilityLabel: `${config.label} difficulty${showPoints ? `, ${config.pointsMultiplier} points` : ''}`,
    accessibilityRole: interactive ? ('button' as const) : ('text' as const),
    accessibilityHint: interactive ? `Tap to learn about ${config.label.toLowerCase()} difficulty` : `Quiz difficulty level: ${config.label.toLowerCase()}`,
  };

  if (enhanced) {
    const Wrapper = interactive ? TouchableOpacity : View;
    return (
      <Wrapper
        testID={testID}
        onPress={onPress}
        disabled={!interactive}
        style={containerStyle}
        {...accessibilityProps}
      >
        <LinearGradient
          colors={config.gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.gradientContainer, { borderRadius: BorderRadius.pill }]}
        >
          <View
            style={[
              styles.badgeContent,
              {
                shadowColor: config.shadowColor,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 4,
                elevation: 3,
              },
            ]}
          >
            {BadgeContent}
          </View>
        </LinearGradient>
      </Wrapper>
    );
  }

  const Wrapper = interactive ? TouchableOpacity : View;
  return (
    <Wrapper
      testID={testID}
      onPress={onPress}
      disabled={!interactive}
      style={[
        styles.container,
        {
          backgroundColor: config.color,
          paddingHorizontal: sizeConfig.paddingHorizontal,
          paddingVertical: sizeConfig.paddingVertical,
          gap: sizeConfig.gap,
        },
        style,
      ]}
      {...accessibilityProps}
    >
      {BadgeContent}
    </Wrapper>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.pill,
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  gradientContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badgeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: 'Urbanist_600SemiBold',
    color: '#FFFFFF',
    fontWeight: '600',
  },
  pointsContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 4,
  },
  pointsText: {
    fontFamily: 'Urbanist_700Bold',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  interactive: {
    cursor: 'pointer',
  },
});
