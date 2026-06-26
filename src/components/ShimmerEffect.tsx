/**
 * Shimmer Effect Component
 *
 * Creates a shimmering loading animation effect for skeleton screens.
 * Provides smooth, progressive loading visual feedback.
 *
 * Features:
 * - Animated shimmer gradient
 * - Customizable dimensions and styling
 * - Smooth opacity transitions
 * - Performance-optimized animation
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, ViewStyle } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/styles/theme';

interface ShimmerEffectProps {
  width?: number;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
  duration?: number;
}

export const ShimmerEffect: React.FC<ShimmerEffectProps> = ({
  width = 100,
  height = 20,
  borderRadius = BorderRadius.sm,
  style,
  duration = 1500,
}) => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: duration / 2,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [shimmerAnim, duration]);

  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.8],
  });

  return (
    <Animated.View
      testID="shimmer-effect"
      style={[
        styles.shimmer,
        {
          width,
          height,
          borderRadius,
          opacity,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  shimmer: {
    backgroundColor: Colors.ui.divider,
  },
});
