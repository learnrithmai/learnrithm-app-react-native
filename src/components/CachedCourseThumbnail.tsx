/**
 * Cached Course Thumbnail Component
 *
 * Optimized course thumbnail component with caching, lazy loading,
 * and progressive loading for course cards and detail screens.
 */

import React from 'react';
import { View, StyleSheet, ViewStyle, ImageStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptimizedImage, optimizeImageUrl } from '@/utils/imageCacheUtils';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface CachedCourseThumbnailProps {
  /** Image URI for the thumbnail */
  uri?: string | null;
  /** Width of the thumbnail */
  width?: number;
  /** Height of the thumbnail */
  height?: number;
  /** Custom container style */
  containerStyle?: ViewStyle;
  /** Custom image style */
  imageStyle?: ImageStyle;
  /** Border radius (default: 12) */
  borderRadius?: number;
  /** Enable lazy loading */
  lazyLoad?: boolean;
  /** Image quality for optimization */
  quality?: number;
  /** Show placeholder when loading */
  showPlaceholder?: boolean;
  /** On press callback */
  onPress?: () => void;
  /** Accessibility label */
  accessibilityLabel?: string;
}

export const CachedCourseThumbnail: React.FC<CachedCourseThumbnailProps> = ({
  uri,
  width = 300,
  height = 180,
  containerStyle,
  imageStyle,
  borderRadius = 12,
  lazyLoad = true,
  quality = 80,
  showPlaceholder = true,
  onPress,
  accessibilityLabel = 'Course thumbnail',
}) => {
  const containerSize = {
    width,
    height,
  };

  // Optimize image URL for better performance
  const optimizedUri = uri ? optimizeImageUrl(uri, { width, height, quality }) : null;

  const placeholder = (
    <View style={[styles.placeholder, containerSize, { borderRadius }]}>
      <Ionicons name="image-outline" size={40} color={Colors.text.tertiary} />
    </View>
  );

  const errorComponent = (
    <View style={[styles.errorPlaceholder, containerSize, { borderRadius }]}>
      <Ionicons name="alert-circle-outline" size={40} color={Colors.text.tertiary} />
    </View>
  );

  if (!optimizedUri && !showPlaceholder) {
    return null;
  }

  if (!optimizedUri) {
    return placeholder;
  }

  return (
    <View style={[containerStyle, containerSize]}>
      <OptimizedImage
        source={{ uri: optimizedUri }}
        style={[
          styles.image,
          {
            width,
            height,
            borderRadius,
          },
          imageStyle,
        ]}
        config={{
          lazyLoad,
          enableDiskCache: true,
          enableMemoryCache: true,
          quality: quality / 100,
        }}
        placeholder={placeholder}
        errorComponent={errorComponent}
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  image: {
    backgroundColor: Colors.background.secondary,
  },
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

export default CachedCourseThumbnail;