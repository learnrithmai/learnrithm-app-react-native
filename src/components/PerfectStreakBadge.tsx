/**
 * PerfectStreakBadge — prestige treatment for a freezeless streak.
 *
 * Duolingo spec (Section 10 — Perfect Streak). Two visual elements:
 *  1. Flame with a bright #FFC800 yellow halo behind it. The halo gently
 *     pulses (scale 0.95↔1.05, opacity 0.6↔1.0, 2s loop) via Reanimated.
 *  2. "Perfect streak!" pill — #FF9600 orange text on a very light orange
 *     tint, radius 8, padding 4×12.
 *
 * Renders `null` when `isPerfect` is false. Respects Reduce Motion.
 */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { streakTokens as T } from '@/design/streakTokens';

interface PerfectStreakBadgeProps {
  isPerfect: boolean;
  days?: number; // consecutive perfect days
}

export default function PerfectStreakBadge({ isPerfect, days }: PerfectStreakBadgeProps) {
  const reduceMotion = useReducedMotion();
  const haloScale = useSharedValue(T.HALO_SCALE_MIN);
  const haloOpacity = useSharedValue(T.HALO_OPACITY_MIN);

  useEffect(() => {
    if (!isPerfect || reduceMotion) return;
    const half = T.HALO_PULSE_MS / 2;
    const ease = Easing.inOut(Easing.ease);
    haloScale.value = withRepeat(
      withSequence(
        withTiming(T.HALO_SCALE_MAX, { duration: half, easing: ease }),
        withTiming(T.HALO_SCALE_MIN, { duration: half, easing: ease }),
      ),
      -1,
      false,
    );
    haloOpacity.value = withRepeat(
      withSequence(
        withTiming(T.HALO_OPACITY_MAX, { duration: half, easing: ease }),
        withTiming(T.HALO_OPACITY_MIN, { duration: half, easing: ease }),
      ),
      -1,
      false,
    );
    return () => {
      haloScale.value = T.HALO_SCALE_MIN;
      haloOpacity.value = T.HALO_OPACITY_MIN;
    };
  }, [isPerfect, reduceMotion, haloScale, haloOpacity]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  if (!isPerfect) return null;

  const label = days && days > 0 ? `Perfect streak · ${days}d` : 'Perfect streak!';

  return (
    <View style={styles.row} accessibilityLabel={label} accessibilityRole="text">
      <View style={styles.flameWell}>
        <Animated.View pointerEvents="none" style={[styles.halo, haloStyle]} />
        <Text style={styles.flame} allowFontScaling={false}>
          🔥
        </Text>
      </View>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flameWell: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: T.PERFECT_HALO,
  },
  flame: { fontSize: 16, lineHeight: 18 },
  pill: {
    backgroundColor: T.PERFECT_BG,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillText: {
    color: T.PERFECT_TEXT,
    fontSize: 14,
    fontWeight: '600',
  },
});
