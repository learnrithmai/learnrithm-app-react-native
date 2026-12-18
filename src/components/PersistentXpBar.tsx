/**
 * PersistentXpBar
 *
 * Slim, always-visible XP/level bar pinned to the top of every authenticated
 * screen. Reads from the shared `useUserProgress()` cache (no extra API call),
 * so it stays consistent with the dashboard, quiz, and daily-tasks surfaces.
 *
 * Layout (height ~36px + safe-area top inset):
 *   [ ★ N ]  [ ████████░░░░░░ progress ]  [ 1,545 XP ]
 *
 * Behavior:
 *  - Smoothly animates the progress fill whenever the level-progress % changes.
 *  - Brief gold flash when a level-up is detected (currentLevel increases).
 *  - Loading / null-safe: dims to a "Level 1" placeholder before first fetch.
 *  - Hidden entirely on auth screens (unauthenticated) so we never render a
 *    "0 XP" bar on login/register, and we never fire /user/progress pre-auth.
 *  - Mounted once in the root layout as a sibling above <Stack>, so it does
 *    NOT re-mount on navigation — it persists across every screen transition.
 *  - Web-safe: uses Animated (JS driver) + plain View/Text only, no native-only APIs.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Platform, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUserProgress } from '@/hooks/useUserProgress';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/styles/theme';
import { haptic } from '@/lib/haptics';

const ACCENT = '#0269E0'; // XP/level accent (matches XpLevelHeader)
const GOLD = '#F5A623'; // streak / level-up accent

/**
 * Outer wrapper: gates visibility on auth so the hook (and its /user/progress
 * fetch) only runs while a user is actually signed in. Returning null here is
 * safe because no hooks are called before the early return.
 */
export default function PersistentXpBar() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return null;
  return <PersistentXpBarInner />;
}

function PersistentXpBarInner() {
  const {
    currentLevel,
    currentXp,
    levelProgressPct,
    isLoading,
  } = useUserProgress();
  const insets = useSafeAreaInsets();

  const level = currentLevel || 1;
  const xp = Number(currentXp || 0);
  const pct = Math.min(100, Math.max(0, Math.round(levelProgressPct || 0)));
  const dim = isLoading;

  // --- Animated progress fill ------------------------------------------------
  // Measure the track on layout and animate the fill width numerically. This
  // avoids relying on percentage-string interpolation (inconsistent across
  // react-native-web) and works everywhere with useNativeDriver: false.
  // useMemo (empty deps) gives us a stable Animated.Value without touching a
  // ref during render (which the react-hooks/refs rule forbids).
  const [trackWidth, setTrackWidth] = useState(0);
  const widthAnim = useMemo(() => new Animated.Value(0), []);

  // XP gained (never on first paint) → a few ticks while the bar fills.
  const prevPctRef = useRef(pct);
  useEffect(() => {
    if (pct > prevPctRef.current) haptic.countUp(500);
    prevPctRef.current = pct;
  }, [pct]);

  useEffect(() => {
    if (trackWidth <= 0) return;
    Animated.timing(widthAnim, {
      toValue: (pct / 100) * trackWidth,
      duration: 500,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [pct, trackWidth, widthAnim]);

  // --- Level-up gold flash ---------------------------------------------------
  // Fire a short gold pulse whenever currentLevel increases. We track the
  // previous level in a ref so we only flash on a real increase, never on
  // mount or on a level decrease (which shouldn't happen, but be defensive).
  // prevLevelRef is a genuine ref — only mutated/read inside the effect below.
  const prevLevelRef = useRef(level);
  const flashAnim = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (level > prevLevelRef.current) {
      haptic.celebrate();
      Animated.sequence([
        Animated.timing(flashAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(flashAnim, {
          toValue: 0,
          duration: 850,
          easing: Easing.in(Easing.quad),
          useNativeDriver: false,
        }),
      ]).start();
    }
    prevLevelRef.current = level;
  }, [level, flashAnim]);

  const flashBg = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(2, 105, 224, 0.08)', 'rgba(245, 166, 35, 0.22)'],
  });
  const flashBorder = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(2, 105, 224, 0.18)', 'rgba(245, 166, 35, 0.70)'],
  });

  const containerStyle: ViewStyle = {
    paddingTop: insets.top,
    backgroundColor: flashBg,
    borderBottomColor: flashBorder,
  };

  return (
    <Animated.View
      style={[styles.container, containerStyle]}
      accessibilityRole="header"
      accessibilityLabel={`Level ${level}, ${xp.toLocaleString()} XP, ${pct} percent to next level`}
    >
      <View style={[styles.row, dim && styles.dim]}>
        {/* Level badge */}
        <View style={styles.levelBadge}>
          <Text style={styles.levelStar}>★</Text>
          <Text style={styles.levelNum}>{level}</Text>
        </View>

        {/* Progress track */}
        <View
          style={styles.barBg}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) setTrackWidth(w);
          }}
        >
          <Animated.View
            style={[styles.barFill, { width: widthAnim }]}
          />
        </View>

        {/* XP total */}
        <Text style={styles.xpText}>{xp.toLocaleString()} XP</Text>
      </View>
    </Animated.View>
  );
}

const BADGE_SIZE = 26;
const ROW_HEIGHT = 36;

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    // bottom padding = a hair of breathing room above screen content
    paddingBottom: 4,
    paddingHorizontal: 12,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dim: {
    opacity: 0.45,
  },
  levelBadge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: BADGE_SIZE / 2,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    // tiny pop so the badge reads above the track
    ...Platform.select({
      ios: { shadowColor: ACCENT, shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
      android: { elevation: 2 },
      default: {},
    }),
  },
  levelStar: {
    position: 'absolute',
    top: -1,
    color: GOLD,
    fontSize: 9,
    fontWeight: '700',
  },
  levelNum: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
    marginTop: 2,
  },
  barBg: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(2, 105, 224, 0.14)',
    overflow: 'hidden',
  },
  barFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: ACCENT,
  },
  xpText: {
    color: Colors.text.primary,
    fontWeight: '700',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    minWidth: 64,
    textAlign: 'right',
  },
});
