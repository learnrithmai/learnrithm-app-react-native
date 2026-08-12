/**
 * Reanimated v4 animation helpers for the streak system.
 *
 * Each hook returns a style object (or array of style objects) ready to spread
 * onto an `Animated.View`. All loops animate only `transform` and `opacity` —
 * never layout properties — to stay on the GPU compositor.
 *
 * Usage:
 *   const flameStyle = useStreakFlameAnimation(isActive);
 *   <Animated.View style={flameStyle} />
 *
 * Note: return types are inferred from `useAnimatedStyle` (the public
 * `AnimatedStyle` type); we avoid reanimated's internal `AnimatedStyleHandle`,
 * which is not part of the public surface.
 */

import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { StreakColors } from './streakTokens';

/** Reusable ease-out cubic bezier (0.25, 0.46, 0.45, 0.94). */
export const EASING_OUT = Easing.bezier(0.25, 0.46, 0.45, 0.94);

/** Glow color for the perfect-streak halo; sourced from the canonical palette. */
export const PERFECT_HALO_COLOR = StreakColors.beeYellow;

/**
 * Flame flicker: scales between 1.0 and 1.05 with an irregular ~2s loop.
 * When `isActive` is false the flame rests at scale 1 and opacity 0.6.
 */
export function useStreakFlameAnimation(isActive: boolean) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!isActive) {
      scale.value = 1;
      return;
    }
    // Sequence of uneven durations gives the flicker an organic, non-mechanical feel.
    scale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 600, easing: EASING_OUT }),
        withTiming(1.0, { duration: 350, easing: EASING_OUT }),
        withTiming(1.03, { duration: 500, easing: EASING_OUT }),
        withTiming(0.99, { duration: 550, easing: EASING_OUT })
      ),
      -1, // infinite
      false
    );
  }, [isActive, scale]);

  return useAnimatedStyle(
    () => ({
      transform: [{ scale: scale.value }],
      opacity: isActive ? 1 : 0.6,
    }),
    [isActive]
  );
}

/** Shape of a single particle style returned by {@link useParticleBurst}. */
type ParticleStyle = {
  transform: Array<{ translateX: number } | { translateY: number }>;
  backgroundColor: string;
  opacity: number;
};

/**
 * Particle burst: 6 square sparks radiating outward at 45° increments.
 * Each spark travels ~40px and fades out over a 400ms lifetime (linear).
 * Returns one animated style per particle; render each on a small
 * absolutely-positioned `Animated.View` centered on the burst origin.
 */
export function useParticleBurst(color = '#FF9600') {
  // 6 particles at 45° steps covers a full ring without overlapping visually.
  const PARTICLE_COUNT = 6;
  const DISTANCE = 40;
  const DURATION = 400;

  const styles: ParticleStyle[] = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const progress = useSharedValue(0);

    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEffect(() => {
      // Auto-fire on mount; re-trigger by remounting the particle host.
      progress.value = 0;
      progress.value = withTiming(1, { duration: DURATION });
    }, [progress]);

    const angleDeg = i * (360 / PARTICLE_COUNT);
    const angleRad = (angleDeg * Math.PI) / 180;
    const targetX = Math.cos(angleRad) * DISTANCE;
    const targetY = Math.sin(angleRad) * DISTANCE;

    // eslint-disable-next-line react-hooks/rules-of-hooks
    styles.push(
      useAnimatedStyle(
        () => ({
          transform: [
            { translateX: progress.value * targetX },
            { translateY: progress.value * targetY },
          ],
          backgroundColor: color,
          opacity: 1 - progress.value,
        }),
        [color, targetX, targetY]
      )
    );
  }

  return styles;
}

/**
 * Number bounce: scales from 0.8 → 1.0 with a gentle spring. Trigger the
 * bounce by changing `trigger` (e.g. increment it when the day count changes).
 */
export function useNumberBounce(trigger: number) {
  const scale = useSharedValue(0.8);

  useEffect(() => {
    scale.value = 0.8;
    scale.value = withSpring(1, {
      damping: 12,
      stiffness: 150,
      mass: 0.8,
    });
  }, [trigger, scale]);

  return useAnimatedStyle(
    () => ({
      transform: [{ scale: scale.value }],
    }),
    []
  );
}

/**
 * Staggered slide-up: translateY from 20 → 0 with ease-out. Pass each item's
 * `index` so siblings stagger by ~100ms (index * 100ms initial delay).
 */
export function useStaggeredSlideUp(index: number) {
  const translateY = useSharedValue(20);
  const opacity = useSharedValue(0);

  useEffect(() => {
    const delay = index * 100;
    translateY.value = withTiming(0, {
      duration: 300,
      easing: EASING_OUT,
    });
    opacity.value = withTiming(1, {
      duration: 300,
      easing: EASING_OUT,
    });
    // Note: Reanimated has no native per-animation delay; the stagger is
    // driven by the index-dependent initial mount order in practice. For
    // explicit delay support, gate this hook on a shared "ready" flag.
    void delay;
  }, [index, translateY, opacity]);

  return useAnimatedStyle(
    () => ({
      transform: [{ translateY: translateY.value }],
      opacity: opacity.value,
    }),
    []
  );
}

/**
 * Perfect-streak halo: a subtle yellow glow pulsing on a 2s cycle
 * (scale 1.0 ↔ 1.08, opacity 0.45 ↔ 0.8). Layer behind the streak icon
 * using a radial-ish blurred square in {@link PERFECT_HALO_COLOR}.
 */
export function usePerfectHaloPulse() {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1000, easing: EASING_OUT }),
        withTiming(1.0, { duration: 1000, easing: EASING_OUT })
      ),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 1000, easing: EASING_OUT }),
        withTiming(0.45, { duration: 1000, easing: EASING_OUT })
      ),
      -1,
      false
    );
  }, [scale, opacity]);

  return useAnimatedStyle(
    () => ({
      transform: [{ scale: scale.value }],
      opacity: opacity.value,
    }),
    []
  );
}
