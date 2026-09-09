/**
 * AppBackground — the Learnrithm signature backdrop, ported from the landing
 * site (learnrithm-new) and web frontend globals.css:
 *   radial-gradient(ellipse 70% 45% at 50% 0%, primary/5%, transparent 60%)
 *   + faint 1px grid lines (48x40 cells) over the light bg (#FAF9F6).
 *
 * React Native has no CSS background-image, so the grid is drawn as repeating
 * row/column hairlines and the glow as a centered LinearGradient ellipse cap.
 * Render it once, absolutely positioned behind a screen's content.
 */

import React from 'react';
import { View, StyleSheet, DimensionValue } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/styles/theme';

const GRID_CELL_W = 48;
const GRID_CELL_H = 40;

export default function AppBackground() {
  // Enough repeats to cover the tallest phone without measurably costing
  // layout time (views are cheap; 30 rows x 9 cols ≈ 270 hairline views).
  const columns = Array.from({ length: 9 });
  const rows = Array.from({ length: 30 });

  return (
    <View style={styles.root} pointerEvents="none">
      {/* Soft brand glow anchored to the top, like the site's radial-gradient */}
      <LinearGradient
        colors={[`${Colors.primary}0D`, `${Colors.primary}00`]}
        style={styles.glow}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Vertical grid hairlines */}
      <View style={styles.grid}>
        {columns.map((_, i) => (
          <View
            key={`c${i}`}
            style={[styles.vline, { left: (i * GRID_CELL_W) as DimensionValue }]}
          />
        ))}
        {/* Horizontal grid hairlines */}
        {rows.map((_, i) => (
          <View
            key={`r${i}`}
            style={[styles.hline, { top: (i * GRID_CELL_H) as DimensionValue }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background.primary,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 600,
  },
  grid: {
    ...StyleSheet.absoluteFillObject,
  },
  vline: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(10, 9, 16, 0.035)',
  },
  hline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(10, 9, 16, 0.035)',
  },
});
