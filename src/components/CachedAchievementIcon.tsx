/**
 * Cached Achievement Icon Component
 *
 * Optimized achievement icon component with caching and lazy loading
 * for gamification badges and achievement displays.
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptimizedImage } from '@/utils/imageCacheUtils';
import { Colors, Spacing } from '@/styles/theme';

interface CachedAchievementIconProps {
  /** Image URI for the icon */
  uri?: string | null;
  /** Size of the icon (default: 48) */
  size?: number;
  /** Custom style */
  style?: ViewStyle;
  /** Icon name for fallback */
  fallbackIcon?: keyof typeof Ionicons.glyphMap;
  /** Fallback icon color */
  fallbackColor?: string;
  /** Enable lazy loading */
  lazyLoad?: boolean;
  /** On press callback */
  onPress?: () => void;
  /** Accessibility label */
  accessibilityLabel?: string;
}

export const CachedAchievementIcon: React.FC<CachedAchievementIconProps> = ({
  uri,
  size = 48,
  style,
  fallbackIcon = 'trophy',
  fallbackColor = Colors.warning,
  lazyLoad = true,
  onPress,
  accessibilityLabel = 'Achievement icon',
}) => {
  const iconSize = size * 0.6;

  if (!uri) {
    return (
      <View style={[styles.container, { width: size, height: size }, style]}>
        <Ionicons name={fallbackIcon} size={iconSize} color={fallbackColor} />
      </View>
    );
  }

  return (
    <OptimizedImage
      source={{ uri }}
      style={[
        styles.container,
        {
          width: size,
          height: size,
        },
        style,
      ]}
      config={{
        lazyLoad,
        enableDiskCache: true,
        enableMemoryCache: true,
      }}
      placeholder={
        <View style={[styles.placeholder, { width: size, height: size }]}>
          <Ionicons name="hourglass" size={iconSize} color={Colors.text.tertiary} />
        </View>
      }
      errorComponent={
        <View style={[styles.errorPlaceholder, { width: size, height: size }]}>
          <Ionicons name={fallbackIcon} size={iconSize} color={fallbackColor} />
        </View>
      }
      accessibilityLabel={accessibilityLabel}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    backgroundColor: Colors.ui.divider,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  errorPlaceholder: {
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
});

export default CachedAchievementIcon;