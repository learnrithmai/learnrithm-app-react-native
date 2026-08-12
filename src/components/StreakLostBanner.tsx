/**
 * StreakLostBanner — Duolingo-style "streak broken" alert.
 *
 * Loss-aversion prompt shown when the user's daily streak breaks. Offers a
 * coin-priced "Restore" CTA (Duolingo's gem-revive pattern) inside a 48h
 * window, plus a low-emphasis "Maybe later" dismiss. Palette and geometry
 * come from @/design/streakTokens (StreakLostColors / StreakLostMetrics) so
 * this stays in lockstep with the wider streak family (StreakFlame.tsx).
 *
 * Animation (react-native-reanimated):
 *  - Entrance: translateY -20 → 0 via spring (slide in from top).
 *  - Mount shake: translateX ±2px, 2 cycles, 50ms per step, settles at 0.
 *    The two transforms run on independent shared values so the subtle
 *    shake doesn't fight the entrance.
 */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  StreakLostColors as C,
  StreakLostMetrics as M,
  StreakLostAnimation as A,
} from '@/design/streakTokens';

export interface StreakLostBannerProps {
  /** The streak day-count that was just lost (0 / undefined → generic copy). */
  lastStreak: number;
  /** Hours remaining in the restore window (rendered as "{n}h left"). */
  hoursLeftToRestore: number;
  /** Fired when the user taps the green Restore CTA. */
  onRestore: () => void;
  /** If provided, renders "Maybe later" and is fired on tap. */
  onDismiss?: () => void;
}

const ENTRANCE_SPRING = { damping: 14, stiffness: 150, mass: 1 };

export default function StreakLostBanner({
  lastStreak,
  hoursLeftToRestore,
  onRestore,
  onDismiss,
}: StreakLostBannerProps) {
  const translateY = useSharedValue(A.enterFromY);
  const translateX = useSharedValue(0);

  useEffect(() => {
    // Entrance: slide in from top.
    translateY.value = withSpring(0, ENTRANCE_SPRING);

    // Subtle attention shake on mount: ±shakeOffset, shakeCycles cycles,
    // shakeStepMs per step, settling at 0.
    const o = A.shakeOffset;
    const step = { duration: A.shakeStepMs };
    translateX.value = withSequence(
      withTiming(o, step),
      withTiming(-o, step),
      withTiming(o, step),
      withTiming(-o, step),
      withTiming(0, step),
    );
  }, [translateY, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
    ],
  }));

  const streakLabel = lastStreak > 0 ? ` ${lastStreak}-day` : '';
  const hoursLabel = Math.max(0, Math.round(hoursLeftToRestore));

  return (
    <Animated.View
      style={[styles.container, animatedStyle]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <View style={styles.headerRow}>
        <Text style={styles.heart} allowFontScaling={false}>
          {C.heart}
        </Text>
        <View style={styles.textCol}>
          <Text style={styles.title}>You lost your streak</Text>
          <Text style={styles.copy}>
            {`Complete ${M.quizzesToRestore} quiz to restore your${streakLabel} streak.`}
          </Text>
          <Text style={styles.window}>{`${hoursLabel}h left to restore`}</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [
            styles.restoreBtn,
            pressed && styles.restoreBtnPressed,
          ]}
          onPress={onRestore}
          accessibilityRole="button"
          accessibilityLabel={`Restore streak for ${M.restoreCostCoins} coins`}
          accessibilityHint="Charges your coin balance and revives the broken streak"
        >
          <Text style={styles.restoreText}>
            {`Restore (${M.restoreCostCoins} coins)`}
          </Text>
        </Pressable>

        {onDismiss ? (
          <Pressable
            style={styles.laterBtn}
            onPress={onDismiss}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Maybe later"
            accessibilityHint="Dismiss the streak restore prompt"
          >
            <Text style={styles.laterText}>Maybe later</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.bg,
    borderWidth: M.borderWidth,
    borderColor: C.border,
    borderRadius: M.cardRadius,
    padding: M.padding,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  heart: {
    fontSize: M.heartSize,
    lineHeight: M.heartSize + 4,
    marginRight: 12,
    color: C.red,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: 'DMSans_400Regular',
    fontSize: M.titleSize,
    fontWeight: '700',
    color: C.red,
  },
  copy: {
    fontFamily: 'DMSans_400Regular',
    fontSize: M.copySize,
    color: C.copy,
    marginTop: 4,
  },
  window: {
    fontFamily: 'DMSans_400Regular',
    fontSize: M.windowSize,
    fontWeight: '600',
    color: C.red,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 12,
  },
  restoreBtn: {
    backgroundColor: C.ctaGreen,
    borderRadius: M.ctaRadius,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  restoreBtnPressed: {
    backgroundColor: C.ctaGreenPressed,
  },
  restoreText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '800',
    color: C.ctaText,
  },
  laterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  laterText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: C.dismiss,
  },
});
