/**
 * Cached Explanation Image Component
 *
 * Optimized image component for quiz question explanations with caching,
 * lazy loading, and proper accessibility for educational content.
 */

import React, { useState } from 'react';
import { View, StyleSheet, ViewStyle, ImageStyle, TouchableOpacity, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptimizedImage, optimizeImageUrl } from '@/utils/imageCacheUtils';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface CachedExplanationImageProps {
  /** Image URI for the explanation */
  uri?: string | null;
  /** Width of the image */
  width?: number;
  /** Height of the image */
  height?: number;
  /** Custom container style */
  containerStyle?: ViewStyle;
  /** Custom image style */
  imageStyle?: ImageStyle;
  /** Border radius (default: 8) */
  borderRadius?: number;
  /** Enable lazy loading */
  lazyLoad?: boolean;
  /** Enable fullscreen view */
  enableFullscreen?: boolean;
  /** Image quality for optimization */
  quality?: number;
  /** On press callback */
  onPress?: () => void;
  /** Accessibility label */
  accessibilityLabel?: string;
}

export const CachedExplanationImage: React.FC<CachedExplanationImageProps> = ({
  uri,
  width,
  height,
  containerStyle,
  imageStyle,
  borderRadius = 8,
  lazyLoad = true,
  enableFullscreen = true,
  quality = 85,
  onPress,
  accessibilityLabel = 'Explanation image',
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Optimize image URL for better performance
  const optimizedUri = uri ? optimizeImageUrl(uri, { quality }) : null;

  const handlePress = () => {
    if (enableFullscreen && optimizedUri) {
      setIsFullscreen(true);
    }
    onPress?.();
  };

  const placeholder = (
    <View style={[styles.placeholder, containerStyle, { borderRadius }]}>
      <Ionicons name="image-outline" size={32} color={Colors.text.tertiary} />
    </View>
  );

  const errorComponent = (
    <View style={[styles.errorPlaceholder, containerStyle, { borderRadius }]}>
      <Ionicons name="alert-circle-outline" size={32} color={Colors.error} />
    </View>
  );

  if (!optimizedUri) {
    return placeholder;
  }

  return (
    <>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.9}
        accessible={true}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Double tap to view fullscreen"
      >
        <OptimizedImage
          source={{ uri: optimizedUri }}
          style={[
            styles.image,
            imageStyle,
            { borderRadius },
          ]}
          config={{
            lazyLoad,
            enableDiskCache: true,
            enableMemoryCache: true,
            quality: quality / 100,
          }}
          placeholder={placeholder}
          errorComponent={errorComponent}
        />
        {enableFullscreen && (
          <View style={styles.fullscreenIndicator}>
            <Ionicons name="expand" size={16} color={Colors.text.primary} />
          </View>
        )}
      </TouchableOpacity>

      {enableFullscreen && (
        <Modal
          visible={isFullscreen}
          onRequestClose={() => setIsFullscreen(false)}
          transparent={true}
          animationType="fade"
        >
          <TouchableOpacity
            style={styles.fullscreenContainer}
            activeOpacity={1}
            onPress={() => setIsFullscreen(false)}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Close fullscreen image"
          >
            <TouchableOpacity activeOpacity={1}>
              <OptimizedImage
                source={{ uri: optimizedUri }}
                style={styles.fullscreenImage}
                config={{
                  lazyLoad: false,
                  enableDiskCache: true,
                  enableMemoryCache: true,
                }}
              />
            </TouchableOpacity>
            <View style={styles.closeButton}>
              <Ionicons name="close-circle" size={32} color={Colors.text.primary} />
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  image: {
    backgroundColor: Colors.background.secondary,
    resizeMode: 'contain',
  },
  placeholder: {
    backgroundColor: Colors.ui.divider,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    padding: Spacing.lg,
  },
  errorPlaceholder: {
    backgroundColor: '#FFF5F5',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#FED7D7',
  },
  fullscreenIndicator: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 12,
    padding: Spacing.xs,
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenImage: {
    width: '90%',
    height: '80%',
    resizeMode: 'contain',
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
  },
});

export default CachedExplanationImage;