/**
 * WeeklyCalendarGrid — Duolingo-style 7-day streak calendar.
 *
 * Layout (S M T W T F S, left→right, single row):
 *  - 40×40px boxes, 8px gap, radius 8.
 *  - Day-of-week label above each box: 13px / 400, hare gray (#AFAFAF).
 *    The label turns feather green (#58CC02) on completed/today-active days.
 *
 * Cell states (Duolingo spec):
 *  - Completed          → #58CC02 green fill, white ✓.
 *  - Today (pending)    → pulsing #FF9600 orange fill (opacity 0.4↔1.0,
 *                         800ms loop, Reanimated). Skipped under Reduce Motion.
 *  - Freeze-saved       → #1CB0F6 blue fill, ❄️. (Rendered when a cell's state
 *                         is 'freeze-saved'; the default week builder below
 *                         does not populate this state from streak/lastActive
 *                         alone — freeze data isn't carried by the props —
 *                         but the visual is implemented for completeness.)
 *  - Future / pending   → rgba(255,255,255,0.08) translucent fill, empty.
 *
 * Perfect streak mode (isPerfect=true): the 7 boxes collapse into a single
 * continuous #FF9600 bar (18px tall, full width, radius 8) that grows
 * left→right on mount via a Reanimated width animation (700ms ease-out).
 *
 * Days are computed internally from `streak` + `lastActive`: the strip ends
 * at today and each column is the most recent occurrence of that day-of-week,
 * so a streak of N marks the N most recent days completed.
 *
 * Colors come from @/design/streakTokens so every streak surface agrees.
 * Solid dark theme: the only alpha is the future-cell fill (intentional).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { streakTokens as T } from '@/design/streakTokens';

export interface WeeklyCalendarGridProps {
  streak: number;
  lastActive: string | null;
  isPerfect?: boolean;
}

type DayState = 'completed' | 'today-active' | 'today-pending' | 'freeze-saved' | 'future';

interface DayCell {
  label: string;
  state: DayState;
}

const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
const BOX_SIZE = 40;
const BOX_GAP = 8;
const BOX_RADIUS = 8;

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Build the 7-day strip (S..S, ending today). Each column is the most recent
 * occurrence of that day-of-week; `offset` is days-ago (0 = today). A streak
 * of N marks the N most recent consecutive days as completed.
 */
function buildWeek(streak: number, lastActiveStr: string | null): DayCell[] {
  const now = new Date();
  const todayDow = now.getDay(); // 0=Sun..6=Sat
  const lastActive = lastActiveStr ? new Date(lastActiveStr) : null;
  const activeToday = lastActive ? isSameDay(lastActive, now) : false;
  const safeStreak = Math.max(0, Math.floor(streak));

  return DOW_LABELS.map((label, dow) => {
    // Days-ago for this column (0 = today, 1 = yesterday, ... 6 = six days ago).
    const offset = dow <= todayDow ? todayDow - dow : 7 - (dow - todayDow);
    if (offset === 0) {
      return { label, state: activeToday ? ('today-active' as const) : ('today-pending' as const) };
    }
    const withinStreak = safeStreak > 0 && offset <= safeStreak;
    return { label, state: withinStreak ? ('completed' as const) : ('future' as const) };
  });
}

export default function WeeklyCalendarGrid({
  streak,
  lastActive,
  isPerfect = false,
}: WeeklyCalendarGridProps) {
  const reduceMotion = useReducedMotion();
  const week = useMemo(() => buildWeek(streak, lastActive), [streak, lastActive]);
  const hasPendingToday = week.some((d) => d.state === 'today-pending');

  // --- Today-pending pulse (opacity 0.4 ↔ 1.0, 800ms loop) ------------------
  // GPU-friendly: only opacity is animated (per the streakAnimations convention).
  const pulse = useSharedValue(T.PENDING_PULSE_MAX);
  useEffect(() => {
    if (!hasPendingToday) {
      pulse.value = T.PENDING_PULSE_MAX;
      return;
    }
    if (reduceMotion) {
      pulse.value = T.PENDING_PULSE_MAX;
      return;
    }
    pulse.value = T.PENDING_PULSE_MIN;
    pulse.value = withRepeat(
      withTiming(T.PENDING_PULSE_MAX, { duration: T.PENDING_PULSE_MS, easing: Easing.inOut(Easing.ease) }),
      -1, // infinite
      true, // reverse → 0.4↔1.0
    );
    return () => {
      pulse.value = T.PENDING_PULSE_MAX;
    };
  }, [hasPendingToday, reduceMotion, pulse]);

  const pendingStyle = useAnimatedStyle(
    () => ({ opacity: pulse.value }),
    [],
  );

  // --- Perfect-streak bar: grow left→right on mount (width 0 → measured) ----
  const [trackWidth, setTrackWidth] = useState(0);
  const barWidth = useSharedValue(0);
  useEffect(() => {
    if (!isPerfect || trackWidth === 0) return;
    if (reduceMotion) {
      barWidth.value = trackWidth;
      return;
    }
    barWidth.value = 0;
    barWidth.value = withTiming(trackWidth, {
      duration: T.PERFECT_BAR_GROW_MS,
      easing: Easing.out(Easing.quad),
    });
  }, [isPerfect, trackWidth, reduceMotion, barWidth]);

  const perfectBarStyle = useAnimatedStyle(
    () => ({ width: barWidth.value }),
    [],
  );

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  // --- Perfect mode: single continuous bar ----------------------------------
  if (isPerfect) {
    const label = `Perfect ${streak}-day streak`;
    return (
      <View
        style={styles.perfectWrap}
        accessibilityLabel={label}
        accessibilityRole="text"
        onLayout={handleTrackLayout}
      >
        <View style={styles.perfectTrack}>
          <Animated.View style={[styles.perfectBar, perfectBarStyle]} />
        </View>
      </View>
    );
  }

  // --- Standard 7-day grid --------------------------------------------------
  return (
    <View style={styles.row} accessibilityRole="text">
      {week.map((day, i) => {
        const isActive = day.state === 'completed' || day.state === 'today-active';
        return (
          <View key={i} style={styles.cell}>
            <Text
              style={[styles.dayLabel, isActive && styles.dayLabelActive]}
              allowFontScaling={false}
            >
              {day.label}
            </Text>
            {day.state === 'completed' || day.state === 'today-active' ? (
              <View style={[styles.box, styles.boxCompleted]}>
                <Text style={styles.check} allowFontScaling={false}>
                  ✓
                </Text>
              </View>
            ) : day.state === 'today-pending' ? (
              <Animated.View style={[styles.box, styles.boxPending, pendingStyle]} />
            ) : day.state === 'freeze-saved' ? (
              <View style={[styles.box, styles.boxFreeze]}>
                <Text style={styles.snowflake} allowFontScaling={false}>
                  ❄️
                </Text>
              </View>
            ) : (
              <View style={[styles.box, styles.boxFuture]} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: BOX_GAP,
  },
  cell: {
    alignItems: 'center',
    gap: 4,
  },
  dayLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: T.DAY_LABEL,
  },
  dayLabelActive: {
    color: T.DAY_LABEL_ACTIVE,
  },
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: BOX_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxCompleted: {
    backgroundColor: T.COMPLETED,
  },
  boxPending: {
    backgroundColor: T.FLAME,
  },
  boxFreeze: {
    backgroundColor: T.FREEZE_SAVED,
  },
  boxFuture: {
    backgroundColor: T.FUTURE,
  },
  check: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  snowflake: {
    fontSize: 16,
    lineHeight: 18,
  },
  // --- Perfect-streak continuous bar ---
  perfectWrap: {
    width: '100%',
  },
  perfectTrack: {
    width: '100%',
    height: T.PERFECT_BAR_HEIGHT,
    borderRadius: BOX_RADIUS,
    overflow: 'hidden',
  },
  perfectBar: {
    height: '100%',
    borderRadius: BOX_RADIUS,
    backgroundColor: T.FLAME,
  },
});
