/**
 * StreakAtRiskBanner — Duolingo-style warning shown when a streak is in danger.
 *
 * Surfaces two recovery paths: earn the streak back with a quiz, or spend a
 * streak freeze. Designed to inject urgency without panic — warm amber card,
 * pulsing border, and a clear "expires at midnight" deadline.
 *
 * Design (Duolingo spec, dark theme):
 *  - Pale-amber card (#FAEEDA / rgba(255,200,0,0.12)) with a 2px #FFC800
 *    border that gently pulses on a 2s cycle (reanimated withRepeat).
 *  - 24px warning icon, bold 17px title, 15px supporting copy, 13px/600
 *    orange timer line.
 *  - Solid green "Take Quiz" + outlined "Use Freeze" action pair (radius 12).
 *  - Entrance: slides down from the top on mount.
 *  - Optional onDismiss renders an X and animates back up before firing.
 *
 * Tokens come from @/design/streakTokens (StreakAtRiskColors / Metrics /
 * Animation) so this stays in lockstep with the wider streak family
 * (StreakFlame, StreakLostBanner, PerfectStreakBadge).
 */
import React, { useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  interpolateColor,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { AlertTriangle, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  StreakAtRiskColors as C,
  StreakAtRiskMetrics as M,
  StreakAtRiskAnimation as A,
} from '@/design/streakTokens';

export interface StreakAtRiskBannerProps {
  /** Current streak in days (rendered in the copy). */
  currentStreak: number;
  /** Fired when the user chooses to earn the streak back via a quiz. */
  onTakeQuiz: () => void;
  /** Fired when the user chooses to spend a streak freeze. */
  onUseFreeze: () => void;
  /** Optional dismiss handler — renders an X and animates out before firing. */
  onDismiss?: () => void;
}

export function StreakAtRiskBanner({
  currentStreak,
  onTakeQuiz,
  onUseFreeze,
  onDismiss,
}: StreakAtRiskBannerProps) {
  const scheme = useColorScheme();
  // Spec is dark-theme first; only treat as light when explicitly light.
  const isDark = scheme !== 'light';

  const bgColor = isDark ? C.bg : C.bgLight;
  const titleColor = isDark ? C.titleDark : C.titleLight;
  const copyColor = isDark ? C.copyDark : C.copyLight;
  const freezeOutline = isDark ? C.freezeOutlineDark : C.freezeOutlineLight;

  // --- Entrance: slide down from the top on mount --------------------------
  const translateY = useSharedValue(A.enterFromY);
  useEffect(() => {
    translateY.value = withTiming(0, {
      duration: A.enterMs,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
    });
  }, [translateY]);

  // --- Subtle border pulse (2s cycle) --------------------------------------
  // 0 → 1 over 1s, then reverse 1 → 0 over 1s = 2s total cycle.
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: A.borderPulseHalfMs, easing: Easing.inOut(Easing.sin) }),
      -1, // infinite
      true, // reverse each iteration
    );
  }, [pulse]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const borderStyle = useAnimatedStyle(() => ({
    // Animate the amber border's alpha between the tokenised low/high values.
    borderColor: interpolateColor(
      pulse.value,
      [0, 1],
      [
        `rgba(255, 200, 0, ${A.borderAlphaLow})`,
        `rgba(255, 200, 0, ${A.borderAlphaHigh})`,
      ],
    ),
  }));

  const handleTakeQuiz = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onTakeQuiz();
  }, [onTakeQuiz]);

  const handleUseFreeze = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onUseFreeze();
  }, [onUseFreeze]);

  const handleDismiss = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    translateY.value = withTiming(
      A.enterFromY,
      { duration: A.dismissMs, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished && onDismiss) runOnJS(onDismiss)();
      },
    );
  }, [onDismiss, translateY]);

  return (
    <Animated.View
      style={[styles.container, { backgroundColor: bgColor }, slideStyle, borderStyle]}
      accessibilityRole="alert"
      accessibilityLabel={`Streak at risk. Complete a quiz to keep your ${currentStreak}-day streak.`}
    >
      {onDismiss ? (
        <Pressable
          style={styles.dismiss}
          onPress={handleDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss streak warning"
        >
          <X size={16} color={copyColor} />
        </Pressable>
      ) : null}

      <View style={styles.headerRow}>
        <AlertTriangle size={M.iconSize} color={C.border} style={styles.icon} />
        <View style={styles.textBlock}>
          <Text style={[styles.title, { color: titleColor }]}>Streak at risk!</Text>
          <Text style={[styles.copy, { color: copyColor }]}>
            {`Complete a quiz to keep your ${currentStreak}-day streak.`}
          </Text>
          <Text style={styles.timer}>{`⏰ expires at midnight`}</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.takeQuizBtn, pressed && styles.takeQuizPressed]}
          onPress={handleTakeQuiz}
          accessibilityRole="button"
          accessibilityLabel="Take a quiz to save your streak"
        >
          <Text style={styles.takeQuizText}>Take Quiz</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.freezeBtn,
            { borderColor: freezeOutline },
            pressed && styles.freezePressed,
          ]}
          onPress={handleUseFreeze}
          accessibilityRole="button"
          accessibilityLabel="Use a streak freeze"
        >
          <Text style={[styles.freezeText, { color: freezeOutline }]}>Use Freeze</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: M.cardRadius,
    padding: M.padding,
    borderWidth: M.borderWidth,
    // Shadow kept subtle so the pulsing border reads as the focal effect.
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  icon: {
    marginRight: M.iconSpacing,
    marginTop: 1,
  },
  textBlock: {
    flex: 1,
    paddingRight: 24, // keep copy clear of the dismiss X
  },
  title: {
    fontSize: M.titleSize,
    fontWeight: M.titleWeight,
    letterSpacing: 0.1,
  },
  copy: {
    fontSize: M.copySize,
    lineHeight: 20,
    marginTop: 2,
  },
  timer: {
    fontSize: M.timerSize,
    fontWeight: M.timerWeight,
    color: C.timer,
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    marginTop: 14,
    gap: M.ctaGap,
  },
  takeQuizBtn: {
    flex: 1,
    backgroundColor: C.ctaGreen,
    borderRadius: M.ctaRadius,
    paddingVertical: M.ctaPaddingY,
    paddingHorizontal: M.ctaPaddingX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  takeQuizPressed: {
    backgroundColor: C.ctaGreenPressed,
  },
  takeQuizText: {
    color: C.ctaText,
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  freezeBtn: {
    flex: 1,
    borderRadius: M.ctaRadius,
    paddingVertical: M.ctaPaddingY,
    paddingHorizontal: M.ctaPaddingX,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  freezePressed: {
    opacity: 0.7,
  },
  freezeText: {
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  dismiss: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default StreakAtRiskBanner;
