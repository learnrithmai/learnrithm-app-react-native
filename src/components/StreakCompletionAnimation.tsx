/**
 * StreakCompletionAnimation — full-screen celebration overlay played the
 * moment a learner earns their streak for the day (first app open — the
 * backend advances the streak inside GET /user/progress, so this fires as
 * soon as progress lands after login).
 *
 * Design: the same language as the redesigned /streak page — Learnrithm
 * cream/blue theme, Syne + Urbanist type, and the shared <FlameMark /> fire
 * (identical SVG flame + flicker as the streak detail page) — so the party
 * feels like the detail screen came alive.
 *
 * Timeline (~2.2–2.5s, Duolingo-style):
 *   0–300ms   Particle burst + flame pops (scale 1 → 1.3 → settle 1.08)
 *   300–500ms Old number scales/fades out; new number springs in (gold → fox orange)
 *   500–2500ms Staggered slide-up of label, week chips, motivation, Continue button
 *
 * Built on react-native-reanimated. Timings from @/design/streakTokens
 * (CELEBR_*); colors from the app theme + streakTokens.
 */

import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withDelay,
  interpolateColor,
  Easing,
  type SharedValue,
  type WithSpringConfig,
} from 'react-native-reanimated';
import FlameMark from '@/components/FlameMark';
import { Colors, Shadows } from '@/styles/theme';
import { streakTokens as T, StreakColors } from '@/design/streakTokens';

// ----------------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------------

export interface StreakCompletionAnimationProps {
  /** Streak count before the increment. */
  previousCount: number;
  /** Streak count after the increment (the value being celebrated). */
  newCount: number;
  /** Whether the overlay is visible. The animation re-runs each time this
   *  flips to true and resets when it flips to false. */
  visible: boolean;
  /** Called when the user taps Continue or the Android back button. */
  onContinue?: () => void;
}

interface Particle {
  id: number;
  angleDeg: number;
  distance: number;
  size: number;
  color: string;
}

// ----------------------------------------------------------------------------
// Constants
// ----------------------------------------------------------------------------

const PARTICLE_ANGLES = Array.from(
  { length: T.CELEBR_PARTICLE_COUNT },
  (_, i) => (360 / T.CELEBR_PARTICLE_COUNT) * i,
); // 0°, 45°, 90°, … 315°

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // Sunday-first for getDay()

// Particle sparks alternate between flame orange + halo yellow.
const PARTICLE_COLORS: readonly string[] = [T.FLAME, T.PERFECT_HALO];

const SPRING_NUMBER: WithSpringConfig = { damping: 12, stiffness: 180, mass: 1 };
const SPRING_FLAME_SETTLE: WithSpringConfig = { damping: 14, stiffness: 160, mass: 1 };

// ----------------------------------------------------------------------------
// Sub-components (module scope so hook order is unconditional)
// ----------------------------------------------------------------------------

/** One square spark that translates outward + fades as `progress` goes 0 → 1. */
function StreakParticle({
  progress,
  angleDeg,
  distance,
  size,
  color,
}: {
  progress: SharedValue<number>;
  angleDeg: number;
  distance: number;
  size: number;
  color: string;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const t = progress.value; // 0 → 1
    const rad = (angleDeg * Math.PI) / 180;
    const tx = Math.cos(rad) * distance * t;
    const ty = Math.sin(rad) * distance * t;
    // Snap bright in, then fade — ~400ms lifetime, linear feel.
    const opacity = t < 0.4 ? t / 0.4 : 1 - (t - 0.4) / 0.6;
    const scale = 0.6 + t * 0.6; // 0.6 → 1.2
    return {
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
      opacity,
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          backgroundColor: color,
          borderRadius: 2,
        },
        animatedStyle,
      ]}
    />
  );
}

/** Wraps children so they slide up (translateY 20 → 0) + fade in as progress → 1. */
function SlideUpItem({
  progress,
  children,
  style,
}: {
  progress: SharedValue<number>;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      transform: [{ translateY: (1 - t) * T.CELEBR_SLIDE_FROM_Y }],
      opacity: t,
    };
  });

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

/** Deterministic pseudo-random in [min, max] keyed by `seed`. Keeps a given
 *  celebration's particle layout stable across re-renders. */
function seededRandom(seed: number, min: number, max: number): number {
  const x = Math.sin(seed * 9999) * 10000;
  const frac = x - Math.floor(x); // 0..1
  return min + frac * (max - min);
}

function buildParticles(newCount: number): Particle[] {
  return PARTICLE_ANGLES.map((angleDeg, i) => {
    const seed = newCount * 100 + i;
    return {
      id: i,
      angleDeg,
      distance: seededRandom(seed, T.CELEBR_PARTICLE_DIST_MIN, T.CELEBR_PARTICLE_DIST_MAX),
      size: Math.round(
        seededRandom(seed + 0.5, T.CELEBR_PARTICLE_MIN_PX, T.CELEBR_PARTICLE_MAX_PX),
      ),
      color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
    };
  });
}

function getMotivation(count: number): string {
  if (count <= 1) return 'Great start!';
  if (count === 2) return 'Keep it up!';
  if (count < 7) return "You're on fire!";
  if (count < 30) return 'Unstoppable!';
  return 'Legendary!';
}

/** Last 7 days ending today; marks the trailing min(count, 7) as complete. */
function buildWeek(count: number) {
  const today = new Date();
  const completedCount = Math.min(Math.max(count, 0), 7);
  return Array.from({ length: 7 }, (_, i) => {
    const offset = 6 - i; // 0 = today (rightmost), 6 = oldest
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    return {
      initial: DAY_INITIALS[d.getDay()],
      completed: offset < completedCount,
    };
  });
}

// ----------------------------------------------------------------------------
// Main component
// ----------------------------------------------------------------------------

export default function StreakCompletionAnimation({
  previousCount,
  newCount,
  visible,
  onContinue,
}: StreakCompletionAnimationProps) {
  // --- Shared values ---------------------------------------------------------
  const cardOpacity = useSharedValue(0);

  const flameScale = useSharedValue(1);
  const burst = useSharedValue(0);

  const oldNumberScale = useSharedValue(1);
  const oldNumberOpacity = useSharedValue(1);
  const newNumberScale = useSharedValue(0.8);
  const newNumberColorT = useSharedValue(0);

  const slideLabel = useSharedValue(0);
  const slideWeek = useSharedValue(0);
  const slideMessage = useSharedValue(0);
  const slideButton = useSharedValue(0);

  // --- Derived data (stable across renders for a given newCount) -------------
  const particles = useMemo(() => buildParticles(newCount), [newCount]);
  const week = useMemo(() => buildWeek(newCount), [newCount]);
  const motivation = useMemo(() => getMotivation(newCount), [newCount]);

  // --- Orchestration ---------------------------------------------------------
  useEffect(() => {
    if (!visible) {
      // Reset so the next show starts clean.
      cardOpacity.value = 0;
      flameScale.value = 1;
      burst.value = 0;
      oldNumberScale.value = 1;
      oldNumberOpacity.value = 1;
      newNumberScale.value = 0.8;
      newNumberColorT.value = 0;
      slideLabel.value = 0;
      slideWeek.value = 0;
      slideMessage.value = 0;
      slideButton.value = 0;
      return;
    }

    // Celebration haptic (best-effort — silently skipped if unavailable).
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );

    // Card pop-in.
    cardOpacity.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) });

    // Phase 1: 0–300ms particle burst + flame pops (1 → peak → settle). The
    // FlameMark keeps its own organic flicker underneath, exactly like the
    // streak detail page.
    flameScale.value = withSequence(
      withTiming(T.CELEBR_FLAME_PEAK, {
        duration: T.CELEBR_FLAME_LIT_MS,
        easing: Easing.out(Easing.cubic),
      }),
      withSpring(T.CELEBR_FLAME_SETTLE, SPRING_FLAME_SETTLE),
    );
    burst.value = withTiming(1, { duration: T.CELEBR_BURST_MS, easing: Easing.linear });

    // Phase 2: 300–500ms number swap.
    oldNumberScale.value = withDelay(
      T.CELEBR_NUMBER_DELAY_MS,
      withTiming(0.8, { duration: T.CELEBR_NUMBER_SWAP_MS }),
    );
    oldNumberOpacity.value = withDelay(
      T.CELEBR_NUMBER_DELAY_MS,
      withTiming(0, { duration: T.CELEBR_NUMBER_SWAP_MS }),
    );
    newNumberScale.value = withDelay(
      T.CELEBR_NUMBER_DELAY_MS,
      withSpring(1, SPRING_NUMBER),
    );
    newNumberColorT.value = withDelay(
      T.CELEBR_NUMBER_DELAY_MS,
      withTiming(1, { duration: T.CELEBR_NUMBER_COLOR_MS }),
    );

    // Phase 3: 500–2500ms staggered slide-up (100ms apart).
    const slideOpts = {
      duration: T.CELEBR_STAGGER_ITEM_MS,
      easing: Easing.out(Easing.cubic),
    };
    slideLabel.value = withDelay(T.CELEBR_STAGGER_BASE_MS, withTiming(1, slideOpts));
    slideWeek.value = withDelay(
      T.CELEBR_STAGGER_BASE_MS + T.CELEBR_STAGGER_STEP_MS,
      withTiming(1, slideOpts),
    );
    slideMessage.value = withDelay(
      T.CELEBR_STAGGER_BASE_MS + T.CELEBR_STAGGER_STEP_MS * 2,
      withTiming(1, slideOpts),
    );
    slideButton.value = withDelay(
      T.CELEBR_STAGGER_BASE_MS + T.CELEBR_STAGGER_STEP_MS * 3,
      withTiming(1, slideOpts),
    );

    // Safety net: if the animations above never run (seen with system
    // animations switched off), the card would stay invisible over a dimmed
    // screen. Once they should be long finished, put everything at its end
    // state directly.
    const settle = setTimeout(() => {
      cardOpacity.value = 1;
      oldNumberOpacity.value = 0;
      newNumberScale.value = 1;
      newNumberColorT.value = 1;
      slideLabel.value = 1;
      slideWeek.value = 1;
      slideMessage.value = 1;
      slideButton.value = 1;
    }, T.CELEBR_STAGGER_BASE_MS + T.CELEBR_STAGGER_STEP_MS * 3 + T.CELEBR_STAGGER_ITEM_MS + 400);
    return () => clearTimeout(settle);
  }, [
    visible,
    cardOpacity,
    flameScale,
    burst,
    oldNumberScale,
    oldNumberOpacity,
    newNumberScale,
    newNumberColorT,
    slideLabel,
    slideWeek,
    slideMessage,
    slideButton,
  ]);

  // --- Animated styles -------------------------------------------------------
  const cardStyle = useAnimatedStyle(() => ({ opacity: cardOpacity.value }));

  const flameScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  const oldNumberStyle = useAnimatedStyle(() => ({
    transform: [{ scale: oldNumberScale.value }],
    opacity: oldNumberOpacity.value,
  }));

  const newNumberStyle = useAnimatedStyle(() => ({
    transform: [{ scale: newNumberScale.value }],
    color: interpolateColor(newNumberColorT.value, [0, 1], [
      T.PERFECT_HALO,
      StreakColors.foxOrange,
    ]),
  }));

  // --- Handlers --------------------------------------------------------------
  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    onContinue?.();
  };

  // --- Render ----------------------------------------------------------------
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleContinue}>
      <View style={styles.overlay}>
        <Animated.View
          style={[styles.card, cardStyle]}
          testID="streak-completion-animation"
        >
          {/* Hero: particles + flame + number swap */}
          <View style={styles.hero}>
            <View style={styles.flameRegion}>
              {/* Particle layer — centered on flame, independent of flame scale */}
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {particles.map((p) => (
                  <StreakParticle
                    key={p.id}
                    progress={burst}
                    angleDeg={p.angleDeg}
                    distance={p.distance}
                    size={p.size}
                    color={p.color}
                  />
                ))}
              </View>

              {/* The fire — the exact same animated FlameMark the /streak page
                  shows, popped by a burst scale on top of its flicker. */}
              <Animated.View style={flameScaleStyle}>
                <FlameMark size={120} />
              </Animated.View>
            </View>

            <View style={styles.numberStack}>
              <Animated.Text
                style={[styles.numberBase, styles.numberOld, oldNumberStyle]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {previousCount}
              </Animated.Text>
              <Animated.Text
                style={[styles.numberBase, styles.numberNew, newNumberStyle]}
                numberOfLines={1}
                allowFontScaling={false}
              >
                {newCount}
              </Animated.Text>
            </View>
          </View>

          {/* Staggered slide-up content */}
          <SlideUpItem progress={slideLabel} style={styles.labelWrap}>
            <Text style={styles.labelText} allowFontScaling={false}>
              {newCount} day streak
            </Text>
          </SlideUpItem>

          <SlideUpItem progress={slideWeek} style={styles.weekWrap}>
            <View style={styles.weekRow}>
              {week.map((day, i) => (
                <View
                  key={i}
                  style={[styles.dayChip, day.completed && styles.dayChipDone]}
                >
                  {day.completed ? (
                    <Text style={styles.dayCheck} allowFontScaling={false}>
                      ✓
                    </Text>
                  ) : (
                    <Text style={styles.dayInitial} allowFontScaling={false}>
                      {day.initial}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </SlideUpItem>

          <SlideUpItem progress={slideMessage} style={styles.messageWrap}>
            <Text style={styles.messageText} allowFontScaling={false}>
              {motivation}
            </Text>
          </SlideUpItem>

          <SlideUpItem progress={slideButton} style={styles.buttonWrap}>
            <Pressable
              onPress={handleContinue}
              accessibilityRole="button"
              accessibilityLabel="Continue"
              accessibilityHint="Dismiss the streak celebration"
            >
              {({ pressed }) => (
                <View
                  style={[styles.continueButton, pressed && styles.continueButtonPressed]}
                >
                  <Text style={styles.continueButtonText} allowFontScaling={false}>
                    CONTINUE
                  </Text>
                </View>
              )}
            </Pressable>
          </SlideUpItem>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ----------------------------------------------------------------------------
// Styles — app theme: white card on a soft dark scrim, Syne/Urbanist, brand
// blue 3D Continue button, fox-orange streak accents (mirrors /streak).
// ----------------------------------------------------------------------------

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 16, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.background.secondary,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.ui.border,
    ...Shadows.large,
  },
  hero: {
    alignItems: 'center',
    width: 220,
    marginBottom: 8,
  },
  flameRegion: {
    width: 130,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberStack: {
    width: '100%',
    height: 68,
    marginTop: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberBase: {
    position: 'absolute',
    fontFamily: 'Urbanist_700Bold',
    fontSize: 60,
    textAlign: 'center',
  },
  numberOld: {
    color: T.VALUE_IDLE,
  },
  numberNew: {
    color: T.PERFECT_HALO,
  },
  labelWrap: {
    marginTop: 8,
    alignItems: 'center',
  },
  labelText: {
    fontFamily: 'Urbanist_600SemiBold',
    color: StreakColors.foxOrange,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  weekWrap: {
    marginTop: 16,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayChip: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.gray[100],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.ui.border,
  },
  dayChipDone: {
    backgroundColor: StreakColors.foxOrange,
    borderColor: StreakColors.foxOrange,
  },
  dayCheck: {
    color: Colors.text.inverse,
    fontSize: 14,
    fontWeight: '900',
  },
  dayInitial: {
    color: Colors.text.tertiary,
    fontSize: 11,
    fontWeight: '700',
  },
  messageWrap: {
    marginTop: 14,
  },
  messageText: {
    fontFamily: 'Syne_400Regular',
    color: Colors.text.secondary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  buttonWrap: {
    marginTop: 24,
    width: '100%',
  },
  continueButton: {
    paddingVertical: 15,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderBottomWidth: 4,
    borderBottomColor: Colors.primaryDark,
  },
  continueButtonPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 1,
  },
  continueButtonText: {
    fontFamily: 'Urbanist_700Bold',
    color: Colors.text.inverse,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
});
