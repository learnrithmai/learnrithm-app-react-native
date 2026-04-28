/**
 * GeometricIcon Component
 *
 * Purposeful geometric shapes to replace emoji-based icons.
 * Creates distinctive visual identifiers using sophisticated geometry.
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';

export type GeometricShape = 'hexagon' | 'circle' | 'diamond' | 'triangle' | 'square';

interface GeometricIconProps {
  shape: GeometricShape;
  size: number;
  color: string;
  style?: any;
}

export const GeometricIcon: React.FC<GeometricIconProps> = ({
  shape,
  size,
  color,
  style
}) => {
  const styles = StyleSheet.create({
    container: {
      width: size,
      height: size,
      justifyContent: 'center',
      alignItems: 'center',
    },
    circle: {
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: color,
    },
    square: {
      width: size,
      height: size,
      backgroundColor: color,
    },
    diamond: {
      width: size,
      height: size,
      backgroundColor: color,
      transform: [{ rotate: '45deg' }],
    },
    triangle: {
      width: 0,
      height: 0,
      backgroundColor: 'transparent',
      borderStyle: 'solid',
      borderLeftWidth: size / 2,
      borderRightWidth: size / 2,
      borderBottomWidth: size,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: color,
    },
    hexagon: {
      width: size,
      height: size * 0.866,
      backgroundColor: color,
      // Note: Perfect hexagon requires clip-path or SVG, using rounded rectangle as approximation
      borderRadius: size / 6,
      transform: [{ rotate: '30deg' }],
    },
  });

  const getShapeComponent = () => {
    switch (shape) {
      case 'circle':
        return <View style={styles.circle} />;
      case 'square':
        return <View style={styles.square} />;
      case 'diamond':
        return <View style={styles.diamond} />;
      case 'triangle':
        return <View style={styles.triangle} />;
      case 'hexagon':
        return <View style={styles.hexagon} />;
      default:
        return <View style={styles.circle} />;
    }
  };

  return (
    <View style={[styles.container, style]}>
      {getShapeComponent()}
    </View>
  );
};

export default GeometricIcon;