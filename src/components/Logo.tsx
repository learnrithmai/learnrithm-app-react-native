/**
 * Logo Component
 *
 * Reusable Learnrithm logo component with multiple size and style options.
 * Supports different contexts: auth screens, dashboard, headers, etc.
 */

import React from 'react';
import { View, Image, ImageStyle, ViewStyle } from 'react-native';
import { Spacing } from '@/styles/theme';

interface LogoProps {
  /** Size of the logo in pixels */
  size?: number;
  /** Show the wordmark (text) alongside the icon */
  showWordmark?: boolean;
  /** Style variant for different contexts */
  variant?: 'default' | 'centered' | 'small' | 'large';
  /** Custom styles for the container */
  style?: ViewStyle;
  /** Custom styles for the image */
  imageStyle?: ImageStyle;
}

/**
 * Learnrithm Logo Component
 */
export default function Logo({
  size = 40,
  showWordmark = false,
  variant = 'default',
  style,
  imageStyle,
}: LogoProps) {
  // Define size presets based on variant
  const getSize = () => {
    switch (variant) {
      case 'small':
        return 28;
      case 'large':
        return 64;
      case 'default':
      case 'centered':
      default:
        return size;
    }
  };

  const logoSize = getSize();

  // Container styles based on variant
  const getContainerStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      alignItems: 'center',
      justifyContent: 'center',
    };

    switch (variant) {
      case 'centered':
        return {
          ...baseStyle,
          alignSelf: 'center',
          marginBottom: Spacing.lg,
        };
      case 'small':
        return {
          ...baseStyle,
          marginBottom: Spacing.sm,
        };
      case 'large':
        return {
          ...baseStyle,
          alignSelf: 'center',
          marginBottom: Spacing.xl,
        };
      case 'default':
      default:
        return {
          ...baseStyle,
          marginBottom: Spacing.md,
        };
    }
  };

  return (
    <View style={[getContainerStyle(), style]}>
      <Image
        source={require('../../public/images/brand/Logomark.png')}
        style={[
          {
            width: logoSize,
            height: logoSize,
            resizeMode: 'contain',
          },
          imageStyle,
        ]}
      />
    </View>
  );
}
