/**
 * Streak Detail Screen (/streak)
 *
 * Tapping the 🔥 StreakBadge in the dashboard header navigates here.
 * Composes the StreakFlame hero with a weekly calendar, three stat cards,
 * and a freeze-purchase CTA. Always-dark (Duolingo-style) — colors come from
 * `@/design/streakTokens` so the page renders identically regardless of the
 * app's color scheme.
 *
 * Layout (top → bottom):
 *   1. Header — back chevron + "Your Streak" title.
 *   2. Hero — <StreakFlame /> (animated flame + streak number).
 *   3. Weekly calendar — <WeeklyCalendarGrid />. Skipped entirely when the
 *      streak is 0 (the empty grid would just be seven dim dots — noise).
 *   4. Stat cards row — Current / Longest / Freezes. Each is a #1A1A2E card
 *      with a 0.5px #E5E5E5 hairline border; the number animates idle → active
 *      (dim #4B4B4B → white) via Reanimated's interpolateColor so a value
 *      "lighting up" reads as progress.
 *   5. Freeze section — 🛡️ "Equip Freeze (100 coins)" CTA shown only when
 *      streakFreezeCount < 2. Duolingo-blue #1CB0F6.
 *   6. Info text — how streaks work, 13px #777777.
 *
 * All data + refresh come from useUserProgress(); the freeze purchase goes
 * through quizApi.purchaseStreakFreeze() then refreshes the shared cache so
 * every other mounted streak surface updates in lockstep.
 *
 * Why Reanimated (not RN Animated): press-scale on the back/CTA buttons and
 * the stat-number color crossfade run on the UI thread, leaving JS free for
 * the StreakFlame flicker + scroll.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolateColor,
  Easing,
} from 'react-native-reanimated';
import StreakFlame from '@/components/StreakFlame';
import WeeklyCalendarGrid from '@/components/WeeklyCalendarGrid';
import { useUserProgress } from '@/hooks/useUserProgress';
import { quizApi } from '@/lib/api/client';
import { streakTokens as T } from '@/design/streakTokens';

// -----------------------------------------------------------------------------
// Spring / timing config (shared by press scales + number color crossfade).
// -----------------------------------------------------------------------------

const PRESS_SPRING = { damping: 18, stiffness: 350, mass: 0.7 } as const;
const NUMBER_COLOR_MS = 450 as const;

// -----------------------------------------------------------------------------
// Pressable scale hook — small press-down on a wrapped Pressable.
//
// Routes press events through React state (pressed) and mutates the Reanimated
// SharedValue inside a useEffect rather than directly in the onPressIn /
// onPressOut callbacks. Mutating `.value` directly inside a useCallback trips
// the repo's `react-hooks/immutability` rule (it treats any hook return as
// immutable); the state-then-effect pattern matches how XPBar drives its
// SharedValue and passes lint cleanly.
// -----------------------------------------------------------------------------

function usePressableScale() {
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    scale.value = withSpring(pressed ? 0.94 : 1, PRESS_SPRING);
  }, [pressed, scale]);

  const onPressIn = useCallback(() => setPressed(true), []);
  const onPressOut = useCallback(() => setPressed(false), []);

  const animatedStyle = useAnimatedStyle(
    () => ({ transform: [{ scale: scale.value }] }),
    []
  );
  return { animatedStyle, onPressIn, onPressOut };
}

// -----------------------------------------------------------------------------
// Stat number — animates its color from VALUE_IDLE → VALUE_ACTIVE once a
// non-zero value arrives. Zero stays dim so the row reads as "nothing here
// yet" instead of three bright 0s.
// -----------------------------------------------------------------------------

const StatValue: React.FC<{ value: number; text: string }> = ({ value, text }) => {
  const colorT = useSharedValue(value > 0 ? 1 : 0);

  useEffect(() => {
    colorT.value = withTiming(value > 0 ? 1 : 0, {
      duration: NUMBER_COLOR_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [value, colorT]);

  const colorStyle = useAnimatedStyle(
    () => ({
      color: interpolateColor(colorT.value, [0, 1], [T.VALUE_IDLE, T.VALUE_ACTIVE]),
    }),
    []
  );

  return (
    <Animated.Text style={[styles.statValue, colorStyle]} allowFontScaling={false}>
      {text}
    </Animated.Text>
  );
};

// -----------------------------------------------------------------------------

export default function StreakScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    currentStreak,
    maxStreak,
    streakFreezeCount,
    lastActive,
    refresh,
  } = useUserProgress();

  const streak = Math.max(0, Math.floor(currentStreak || 0));
  const best = Math.max(streak, Math.floor(maxStreak || 0));
  const freezes = Math.max(0, Math.floor(streakFreezeCount || 0));

  // --- Back button press scale ------------------------------------------------
  const back = usePressableScale();

  // --- Freeze purchase --------------------------------------------------------
  const [purchasing, setPurchasing] = useState(false);
  const freeze = usePressableScale();
  const showFreezeBtn = freezes < T.FREEZE_MAX;

  const handleEquipFreeze = useCallback(async () => {
    if (purchasing) return;
    setPurchasing(true);
    try {
      const res = await quizApi.purchaseStreakFreeze();
      if (res.success === false) {
        Alert.alert("Couldn't equip freeze", 'Please try again later.');
      } else {
        // refresh() updates the shared cache; every mounted streak surface
        // (StreakFlame hero, dashboard badge, this page's stat cards)
        // re-renders from the new value.
        await refresh();
      }
    } catch (e) {
      Alert.alert(
        "Couldn't equip freeze",
        e instanceof Error ? e.message : 'Please try again later.'
      );
    } finally {
      setPurchasing(false);
    }
  }, [purchasing, refresh]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* --- Header ---------------------------------------------------------- */}
      <View style={styles.header}>
        <Animated.View style={back.animatedStyle}>
          <Pressable
            onPress={() => router.back()}
            onPressIn={back.onPressIn}
            onPressOut={back.onPressOut}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={28} color={T.VALUE_ACTIVE} />
          </Pressable>
        </Animated.View>

        <Text style={styles.title} allowFontScaling={false}>
          Your Streak
        </Text>

        {/* Spacer balances the back chevron so the title stays centered. */}
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* --- Hero ---------------------------------------------------------- */}
        <StreakFlame />

        {/* --- Weekly calendar (skip when there's no streak yet) ------------ */}
        {streak > 0 ? (
          <View style={styles.calendarWrap}>
            <WeeklyCalendarGrid
              streak={streak}
              lastActive={lastActive ?? null}
            />
          </View>
        ) : null}

        {/* --- Stat cards row ----------------------------------------------- */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <StatValue value={streak} text={String(streak)} />
            <Text style={styles.statLabel} allowFontScaling={false}>
              Current
            </Text>
          </View>
          <View style={styles.statCard}>
            <StatValue value={best} text={String(best)} />
            <Text style={styles.statLabel} allowFontScaling={false}>
              Longest
            </Text>
          </View>
          <View style={styles.statCard}>
            <StatValue value={freezes} text={`${freezes}/${T.FREEZE_MAX}`} />
            <Text style={styles.statLabel} allowFontScaling={false}>
              Freezes
            </Text>
          </View>
        </View>

        {/* --- Freeze CTA --------------------------------------------------- */}
        {showFreezeBtn ? (
          <Animated.View style={freeze.animatedStyle}>
            <Pressable
              onPress={handleEquipFreeze}
              onPressIn={freeze.onPressIn}
              onPressOut={freeze.onPressOut}
              disabled={purchasing}
              accessibilityRole="button"
              accessibilityLabel={`Equip Streak Freeze for ${T.FREEZE_COST} coins`}
              accessibilityHint="Spends 100 coins to protect your streak from one missed day."
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.freezeBtn,
                    (purchasing || pressed) && styles.freezeBtnDisabled,
                  ]}
                >
                  <Text style={styles.freezeBtnText} allowFontScaling={false}>
                    {purchasing
                      ? '🛡️ Equipping…'
                      : `🛡️ Equip Freeze (${T.FREEZE_COST} coins)`}
                  </Text>
                </View>
              )}
            </Pressable>
          </Animated.View>
        ) : null}

        {/* --- Info text ---------------------------------------------------- */}
        <Text style={styles.info} allowFontScaling={false}>
          Open the app every day to keep your streak alive. Miss a day and your
          streak resets — unless you have a Streak Freeze equipped.
        </Text>
      </ScrollView>
    </View>
  );
}

// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: T.PAGE_BG,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: T.DIVIDER,
  },
  title: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 17,
    fontWeight: '700',
    color: T.VALUE_ACTIVE,
    letterSpacing: 0.2,
  },
  headerSpacer: {
    width: 40, // matches the back chevron + hit-slop width
  },
  scroll: {
    flex: 1,
  },
  // Wrap the bare WeeklyCalendarGrid row in a card surface so it sits on the
  // same dark canvas as the stat cards. (The component returns just the row.)
  calendarWrap: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: T.SURFACE,
    borderWidth: 0.5,
    borderColor: T.BORDER,
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    gap: 10,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: T.SURFACE,
    borderWidth: 0.5,
    borderColor: T.BORDER,
  },
  statValue: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 24,
    fontWeight: '800',
    color: T.VALUE_ACTIVE,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    fontWeight: '700',
    color: T.LABEL_ACTIVE,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  freezeBtn: {
    marginHorizontal: 16,
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: T.FREEZE_SURFACE,
    borderWidth: 1,
    borderColor: T.FREEZE_BORDER,
  },
  freezeBtnDisabled: {
    opacity: 0.55,
  },
  freezeBtnText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '700',
    color: T.FREEZE_TEXT,
    letterSpacing: 0.2,
  },
  info: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
    color: T.BODY,
    marginHorizontal: 20,
    marginTop: 22,
  },
});
