/**
 * Pro Badge Component
 *
 * A reusable component to display Pro subscription status.
 * Can be used across the app to indicate premium features or user status.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Colors } from '@/styles/theme';

interface ProBadgeProps {
  /**
   * Size variant for different use cases
   * - small: For compact spaces (header, tabs)
   * - medium: For cards and list items
   * - large: For featured sections
   */
  size?: 'small' | 'medium' | 'large';

  /**
   * Text variant to display
   * - text: "PRO"
   * - full: "PRO MEMBER"
   * - custom: Custom text
   */
  text?: 'text' | 'full' | 'custom';
  customText?: string;

  /**
   * Style variant
   * - default: Standard purple badge
   * - minimal: Minimalist design
   * - featured: Enhanced styling with more visual emphasis
   */
  variant?: 'default' | 'minimal' | 'featured';

  /**
   * Whether to show the diamond icon
   */
  showIcon?: boolean;

  /**
   * Custom styles
   */
  style?: any;
}

const ProBadge: React.FC<ProBadgeProps> = ({
  size = 'medium',
  text = 'text',
  customText,
  variant = 'default',
  showIcon = true,
  style,
}) => {
  // Get badge text based on text prop
  const getBadgeText = () => {
    if (text === 'custom' && customText) {
      return customText;
    }
    if (text === 'full') {
      return 'PRO MEMBER';
    }
    return 'PRO';
  };

  // Get size styles
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          paddingHorizontal: 8,
          paddingVertical: 4,
          borderRadius: 12,
        };
      case 'large':
        return {
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: 20,
        };
      default:
        return {
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 16,
        };
    }
  };

  // Get text styles
  const getTextStyles = () => {
    const fontSize = size === 'small' ? 10 : size === 'large' ? 14 : 12;
    const iconSize = size === 'small' ? 12 : size === 'large' ? 18 : 14;

    return {
      fontSize,
      iconSize,
      fontWeight: '700' as any,
      letterSpacing: 0.5,
    };
  };

  // Get variant styles
  const getVariantStyles = () => {
    switch (variant) {
      case 'minimal':
        return {
          backgroundColor: Colors.secondary + '15',
          borderWidth: 1,
          borderColor: Colors.secondary,
        };
      case 'featured':
        return {
          backgroundColor: Colors.secondary,
          shadowColor: 'rgba(245, 158, 11, 0.3)',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 1,
          shadowRadius: 4,
          elevation: 3,
        };
      default:
        return {
          backgroundColor: Colors.secondary,
        };
    }
  };

  const sizeStyles = getSizeStyles();
  const textStyles = getTextStyles();
  const variantStyles = getVariantStyles();
  const badgeText = getBadgeText();

  return (
    <View
      style={[
        styles.proBadge,
        sizeStyles,
        variantStyles,
        style,
      ]}
    >
      {showIcon && (
        <Ionicons
          name="diamond"
          size={textStyles.iconSize}
          color="#FFFFFF"
        />
      )}
      <Text
        style={[
          styles.proBadgeText,
          {
            fontSize: textStyles.fontSize,
            fontWeight: textStyles.fontWeight,
            letterSpacing: textStyles.letterSpacing,
          },
        ]}
      >
        {badgeText}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  proBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'DMSans_400Regular',
    textTransform: 'uppercase',
  },
});

export default ProBadge;