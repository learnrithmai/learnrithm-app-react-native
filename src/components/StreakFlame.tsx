/**
 * StreakFlame — animated hero flame for the streak detail page (/streak).
 *
 * A large 🔥 centered in a dark card, flickering organically via Reanimated.
 * Four visual states derived from useUserProgress():
 *   - Active:    ~2s irregular flicker loop (scale 0.96↔1.07, opacity 0.9↔1.0),
 *                amber halo, streak number in PlayfairDisplay #FF9600 below.
 *   - At-risk:   0.8s (faster) flicker loop + red #FF4B4B halo tint + the
 *                loss-aversion prompt "🔥 Don't lose your N-day streak!".
 *   - Zero/cold: flame dimmed to a static 30% opacity, "Light your streak
 *                today!" prompt, no flicker.
 *   - Milestone: gold #FFC800 banner springs in (withSpring): "🔥 N-Day
 *                Streak! You're on fire!".
 *
 * Why Reanimated (not react-native's built-in Animated): the flicker runs on
 * the UI thread so the JS thread stays free for the page's scroll/content.
 * Only `transform` and `opacity` are animated (GPU-friendly, no layout thrash).
 *
 * Palette comes from `@/design/streakTokens` (StreakColors) so the hero stays
 * in lockstep with the sibling streak banners/badges. The solid dark card
 * background (#1A1520) is the spec value for this hero and is kept local.
 */
import { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { useUserProgress } from '@/hooks/useUserProgress';
import { StreakColors } from '@/design/streakTokens';

// Spec value for this hero's card chrome (not in the shared StreakColors palette).
const CARD_BG = '#FFFFFF';

// Flame emoji font-size band: 48px at streak 0, saturating at 64px by day 30.
const FLAME_MIN_PX = 48;
const FLAME_MAX_PX = 64;
const FLAME_SATURATION_DAY = 30;

// Spec milestone thresholds for the gold celebration banner.
const MILESTONES = [7, 30, 100, 365];

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function StreakFlame() {
  const { currentStreak, lastActive, isLoading } = useUserProgress();

  const streak = Math.max(0, Math.floor(currentStreak || 0));
  const isCold = streak === 0;

  // At-risk: user has a streak but lastActive is not today (about to lose it).
  const isStale = useMemo(() => {
    if (!lastActive || isCold) return false;
    const d = new Date(lastActive);
    return !Number.isNaN(d.getTime()) && !isSameDay(d, new Date());
  }, [lastActive, isCold]);

  const isMilestone = useMemo(
    () => streak > 0 && MILESTONES.includes(streak),
    [streak],
  );

  // Flame grows with the streak (48px → 64px, saturating at 30 days).
  const flameSize =
    FLAME_MIN_PX +
    (Math.min(streak, FLAME_SATURATION_DAY) / FLAME_SATURATION_DAY) *
      (FLAME_MAX_PX - FLAME_MIN_PX);

  // Halo tint: amber when active, red when at-risk. (Emoji glyphs can't be
  // recolored via `color`, so the tint is carried by the glow behind the 🔥.)
  const haloColor = isStale ? StreakColors.cardinalRed : StreakColors.foxOrange;

  // --- Organic flicker (~2s loop, or 0.8s when at-risk) ----------------------
  // A single shared value traverses 0→1 along an asymmetric withSequence of
  // uneven timings/easings; withRepeat(-1) loops it. That irregular envelope
  // is mapped to scale + opacity in the animated style below.
  const flicker = useSharedValue(0);
  useEffect(() => {
    if (isCold) {
      // Cold: no flicker — the flame rests at a static dim render.
      flicker.value = 0;
      return;
    }
    const loopMs = isStale ? 800 : 2000;
    flicker.value = withRepeat(
      withSequence(
        withTiming(0.35, {
          duration: loopMs * 0.2,
          easing: Easing.out(Easing.quad),
        }),
        withTiming(0.1, { duration: loopMs * 0.1 }),
        withTiming(0.85, {
          duration: loopMs * 0.22,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(0.3, { duration: loopMs * 0.14 }),
        withTiming(1.0, {
          duration: loopMs * 0.2,
          easing: Easing.out(Easing.cubic),
        }),
        withTiming(0.2, { duration: loopMs * 0.14 }),
      ),
      -1, // infinite
      false, // don't reverse each iteration — asymmetry is baked into the sequence
    );
  }, [flicker, isCold, isStale]);

  // Map the 0..1 flicker wave to the spec's scale (0.96↔1.07) + opacity (0.9↔1.0).
  const flameAnimatedStyle = useAnimatedStyle(() => {
    const scale = 0.96 + flicker.value * (1.07 - 0.96);
    const opacity = 0.9 + flicker.value * (1.0 - 0.9);
    return {
      transform: [{ scale }],
      opacity,
    };
  });

  // Halo breathes behind the flame (color is a static prop on the same view).
  const haloAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + flicker.value * 0.45,
    transform: [{ scale: 0.9 + flicker.value * 0.3 }],
  }));

  // --- Milestone banner spring-in --------------------------------------------
  const milestone = useSharedValue(0);
  useEffect(() => {
    if (isMilestone) {
      milestone.value = 0;
      milestone.value = withSpring(1, { damping: 14, stiffness: 120 });
    } else {
      milestone.value = 0;
    }
  }, [milestone, isMilestone]);

  const milestoneAnimatedStyle = useAnimatedStyle(() => ({
    opacity: milestone.value,
    transform: [{ scale: 0.82 + milestone.value * 0.18 }],
  }));

  // Loading guard — AFTER all hooks (Rules of Hooks: no conditional returns
  // before useSharedValue/useEffect/useAnimatedStyle).
  if (isLoading) {
    return (
      <View style={[styles.card, styles.cardLoading]}>
        <Text style={styles.loadingText}>Loading streak…</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {/* Flame + tinted halo */}
      <View style={styles.flameWell}>
        <Animated.View
          pointerEvents="none"
          style={[styles.halo, { backgroundColor: haloColor }, haloAnimatedStyle]}
        />
        {isCold ? (
          // Cold: static dim flame (no animated transform).
          <Text
            style={[styles.flame, { fontSize: flameSize, opacity: 0.3 }]}
            allowFontScaling={false}
          >
            🔥
          </Text>
        ) : (
          <Animated.Text
            style={[styles.flame, { fontSize: flameSize }, flameAnimatedStyle]}
            allowFontScaling={false}
          >
            🔥
          </Animated.Text>
        )}
      </View>

      {/* Streak number (PlayfairDisplay 48px/700, duo-orange) */}
      <Text style={styles.streakNumber} allowFontScaling={false}>
        {streak}
      </Text>
      <Text style={styles.streakUnit} allowFontScaling={false}>
        DAY STREAK
      </Text>

      {/* State prompts */}
      {isCold ? (
        <Text style={styles.prompt} allowFontScaling={false}>
          Light your streak today!
        </Text>
      ) : isStale ? (
        <Text style={[styles.prompt, styles.promptUrgent]} allowFontScaling={false}>
          {`🔥 Don't lose your ${streak}-day streak!`}
        </Text>
      ) : null}

      {/* Milestone celebration (independent — springs in on 7/30/100/365) */}
      {isMilestone ? (
        <Animated.View style={[styles.milestoneBanner, milestoneAnimatedStyle]}>
          <Text style={styles.milestoneText} allowFontScaling={false}>
            {`🔥 ${streak}-Day Streak! You're on fire!`}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: StreakColors.foxOrange,
    alignItems: 'center',
  },
  cardLoading: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#AFAFAF',
    fontSize: 13,
  },
  flameWell: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 1000,
  },
  flame: {
    // fontSize + lineHeight come from inline style (size scales with streak).
  },
  streakNumber: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 48,
    lineHeight: 56,
    fontWeight: '700',
    color: StreakColors.foxOrange,
    marginTop: 8,
  },
  streakUnit: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.5)',
    marginTop: 2,
  },
  prompt: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    fontWeight: '600',
    color: StreakColors.foxOrange,
    textAlign: 'center',
    marginTop: 14,
    paddingHorizontal: 12,
  },
  promptUrgent: {
    color: StreakColors.cardinalRed,
  },
  milestoneBanner: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 200, 0, 0.16)',
    borderWidth: 1,
    borderColor: StreakColors.beeYellow,
  },
  milestoneText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 14,
    fontWeight: '700',
    color: StreakColors.beeYellow,
    textAlign: 'center',
  },
});
