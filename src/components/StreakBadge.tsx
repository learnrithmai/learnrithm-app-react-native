/**
 * StreakBadge — Duolingo-style tappable streak card for the dashboard header.
 *
 * Tap routes to /streak (full detail screen: calendar, freeze mgmt, milestone
 * history). Visual state is driven by useUserProgress():
 *
 *   Active     fox-orange flame + white bold number on the solid dark card.
 *   Zero       solid dark-amber card (#3D2800), orange number. Still visible —
 *              day-one users see the streak they're starting, never a hole.
 *   At-risk    yellow gold border pulses when streak > 0 and lastActive is not
 *              today (the user will lose the streak if they skip today).
 *   Milestone  gold ring + warm glow shadow at 7 / 30 / 100 / 365 days.
 *
 * Animations run on the Reanimated UI thread so the press scale and the
 * at-risk pulse never block JS:
 *   - Press scale 1.0 → 1.02 withTiming (out on release).
 *   - At-risk borderColor interpolates gold ↔ goldDim via withRepeat. Both
 *     endpoints are SOLID colors (no alpha tints — dark-theme rule).
 *   - useReducedMotion disables both for accessibility.
 *
 * Dark-theme rule: every background below is a solid fill. Never substitute
 * a low-alpha tint — on #1A1A2E they read as muddy and "generic AI".
 */
import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useUserProgress } from '@/hooks/useUserProgress';
import {
  STREAK_BADGE_MILESTONES,
  StreakBadgeColors as StreakColors,
  StreakMetrics,
} from '@/design/streakTokens';

const PRESS_IN_MS = 120;
const PRESS_OUT_MS = 160;
/** At-risk pulse half-cycle (gold → goldDim → gold takes ~2.2s total). */
const PULSE_HALF_MS = 1100;

/**
 * True if `lastActive` (ISO) falls on the same local calendar day as now.
 * Calendar comparison (not 24h diff) so "today" rolls over at local midnight,
 * matching how the backend credits a daily streak.
 */
function isSameLocalDay(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export default function StreakBadge() {
  const { currentStreak, lastActive } = useUserProgress();
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const streak = Math.max(0, Math.floor(currentStreak || 0));
  const isZero = streak <= 0;
  const isMilestone = (STREAK_BADGE_MILESTONES as readonly number[]).includes(streak);
  // At-risk = has a streak to lose AND hasn't logged activity today.
  const isAtRisk = streak > 0 && !isSameLocalDay(lastActive);

  // --- Press scale (1.0 → 1.02) ---------------------------------------------
  // Plain handlers (not useCallback): mutating a Reanimated SharedValue
  // inside useCallback trips react-hooks/immutability, and Pressable doesn't
  // benefit enough from stable handler identity here to justify the friction.
  const scale = useSharedValue(1);
  const handlePressIn = () => {
    if (reduceMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withTiming(1.02, {
      duration: PRESS_IN_MS,
      easing: Easing.out(Easing.ease),
    });
  };
  const handlePressOut = () => {
    scale.value = withTiming(1, {
      duration: PRESS_OUT_MS,
      easing: Easing.out(Easing.ease),
    });
  };
  const animatedScale = useAnimatedStyle(
    () => ({ transform: [{ scale: scale.value }] }),
    [],
  );

  // --- At-risk border pulse (gold ↔ goldDim) --------------------------------
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (isAtRisk && !reduceMotion) {
      pulse.value = withRepeat(
        withTiming(1, { duration: PULSE_HALF_MS, easing: Easing.inOut(Easing.ease) }),
        -1,
        true, // reverse: 0→1→0→1… gives a breathe, not a snap-back.
      );
    } else {
      // Reset cleanly so a state transition doesn't leave the border stuck dim.
      pulse.value = 0;
    }
  }, [isAtRisk, reduceMotion, pulse]);

  const animatedBorder = useAnimatedStyle(() => {
    if (isAtRisk) {
      return {
        borderColor: interpolateColor(
          pulse.value,
          [0, 1],
          [StreakColors.gold, StreakColors.goldDim],
        ),
      };
    }
    return {
      borderColor: isMilestone ? StreakColors.gold : StreakColors.cardBorder,
    };
  }, [isAtRisk, isMilestone]);

  const handlePress = useCallback(() => {
    router.push('/streak');
  }, [router]);

  // Solid fills per state — never a tint.
  const backgroundColor = isZero ? StreakColors.zeroBg : StreakColors.cardBg;
  const borderWidth = isMilestone
    ? StreakMetrics.milestoneBorderWidth
    : StreakMetrics.borderWidth;
  const numberColor = isZero ? StreakColors.zeroText : StreakColors.countText;

  const a11yLabel = isZero
    ? 'No streak yet. Tap to start your streak.'
    : `${streak}-day streak${isAtRisk ? ', at risk today' : ''}. Tap to view details.`;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      // Hit-target slop keeps the tap area generous without growing the card.
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
    >
      <Animated.View
        style={[
          styles.card,
          { backgroundColor, borderWidth },
          isMilestone && styles.cardMilestone,
          animatedScale,
          animatedBorder,
        ]}
      >
        <Text style={styles.flame} allowFontScaling={false}>
          🔥
        </Text>

        <Text
          style={[styles.count, { color: numberColor }]}
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {streak}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: StreakMetrics.paddingHorizontal,
    paddingVertical: StreakMetrics.paddingVertical,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardMilestone: {
    // Warm gold glow layered as a solid-color shadow (no tint).
    shadowColor: StreakColors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 6,
  },
  flame: {
    fontSize: StreakMetrics.flameSize,
    marginRight: 3,
  },
  count: {
    fontSize: StreakMetrics.countSize,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
