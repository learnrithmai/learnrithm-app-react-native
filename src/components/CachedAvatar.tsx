/**
 * Cached Avatar Component
 *
 * Optimized avatar component with caching, lazy loading, and error handling
 * for user profile images in leaderboards and other UI elements.
 */

import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptimizedImage } from '@/utils/imageCacheUtils';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface CachedAvatarProps {
  /** Image URI for the avatar */
  uri?: string | null;
  /** Size of the avatar (default: 40) */
  size?: number;
  /** Custom style */
  style?: ViewStyle;
  /** Border radius (default: circular) */
  borderRadius?: number;
  /** Show placeholder when no image */
  showPlaceholder?: boolean;
  /** Lazy load the image */
  lazyLoad?: boolean;
  /** On press callback */
  onPress?: () => void;
  /** Accessibility label */
  accessibilityLabel?: string;
}

export const CachedAvatar: React.FC<CachedAvatarProps> = ({
  uri,
  size = 40,
  style,
  borderRadius,
  showPlaceholder = true,
  lazyLoad = true,
  onPress,
  accessibilityLabel = 'User avatar',
}) => {
  const avatarStyle = {
    width: size,
    height: size,
    borderRadius: borderRadius ?? size / 2,
  };

  if (!uri && !showPlaceholder) {
    return null;
  }

  if (!uri) {
    return (
      <View style={[styles.placeholder, avatarStyle, style]}>
        <Ionicons name="person" size={size * 0.5} color={Colors.text.secondary} />
      </View>
    );
  }

  return (
    <OptimizedImage
      source={{ uri }}
      style={[avatarStyle, style]}
      config={{
        lazyLoad,
        enableDiskCache: true,
        enableMemoryCache: true,
      }}
      placeholder={
        <View style={[styles.placeholder, avatarStyle]}>
          <Ionicons name="person" size={size * 0.5} color={Colors.text.secondary} />
        </View>
      }
      errorComponent={
        <View style={[styles.errorPlaceholder, avatarStyle]}>
          <Ionicons name="person" size={size * 0.5} color={Colors.text.tertiary} />
        </View>
      }
      accessibilityLabel={accessibilityLabel}
    />
  );
};

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: Colors.ui.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorPlaceholder: {
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
});

export default CachedAvatar;