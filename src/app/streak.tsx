/**
 * Streak Detail Screen (/streak)
 *
 * Tapping the 🔥 StreakBadge in the dashboard header navigates here.
 *
 * Redesigned after the reference "streak celebration" layout (big cartoon
 * flame → giant gradient counter → week strip with a completed-days pill →
 * message line → 3D bottom CTA) but rendered in the app's own theme: cream
 * #FAF9F6 canvas, brand-blue #0269E0 CTAs, Syne body / Urbanist display type,
 * and the streak system's fox-orange accents from `@/design/streakTokens`.
 * No dark-navy Duolingo palette — the structure is borrowed, the colors are
 * Learnrithm's.
 *
 * Layout (top → bottom):
 *   1. Header — back chevron + "Your Streak" title (unchanged).
 *   2. Hero — <FlameMark /> (shared SVG flame, gold outline, gradient fill,
 *      organic flicker — the same fire the celebration overlay shows) over
 *      <GradientStreakNumber /> (SVG text filled with the fox-orange →
 *      cardinal gradient) + "day streak" label.
 *   3. Week strip — <WeekStrip />. Rolling 7-day window (2 back, today, 4
 *      forward — today is always the 3rd column, matching the reference).
 *      Completed days collapse into a bordered gradient pill with white ✓s;
 *      today-pending pulses as an outlined orange circle; future days are
 *      soft gray circles.
 *   4. Message line — state-aware copy (cold / at-risk / milestone / earned)
 *      with a bold accent phrase, like the reference's "Perfect Streak" line.
 *   5. Freeze CTA — "🛡️ Equip Freeze (100 coins)", app-blue outline style,
 *      shown only when streakFreezeCount < FREEZE_MAX.
 *   6. Info text — how streaks work.
 *
 * The streak-earned celebration itself lives in StreakCompletionAnimation
 * (mounted via StreakCelebration on the dashboard) — this page is the calm
 * detail view, that overlay is the party.
 *
 * All data + refresh come from useUserProgress(); the freeze purchase goes
 * through quizApi.purchaseStreakFreeze() then refreshes the shared cache so
 * every other mounted streak surface updates in lockstep.
 *
 * Why Reanimated (not RN Animated): the flame flicker, today-pending pulse,
 * and press scales run on the UI thread, leaving JS free for scroll.
 * Animations respect useReducedMotion where they loop.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withRepeat,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import FlameMark from '@/components/FlameMark';
import AppButton from '@/components/AppButton';
import { useUserProgress } from '@/hooks/useUserProgress';
import { quizApi } from '@/lib/api/client';
import { Colors } from '@/styles/theme';
import { streakTokens as T, StreakColors } from '@/design/streakTokens';
import HolaAdSlot from '@/components/HolaAdSlot';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import type { TpcMessage } from '@/components/chatAdHtml';
import { haptic } from '@/lib/haptics';
import { playStreakMoment } from '@/lib/haptics/moments';

// -----------------------------------------------------------------------------
// Shared spring config + local palette glue.
// -----------------------------------------------------------------------------

const PRESS_SPRING = { damping: 18, stiffness: 350, mass: 0.7 } as const;

// Milestone thresholds for the celebration message (matches StreakFlame's list).
const MILESTONES = [7, 30, 100, 365];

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
// GradientStreakNumber — the giant day counter. RN can't gradient-fill Text
// natively and MaskedView isn't a dependency, so the glyph is SVG <Text> with
// a vertical fox-orange → cardinal linear-gradient fill. Width is estimated
// from the digit count so the Svg box never clips multi-digit streaks.
// -----------------------------------------------------------------------------

function GradientStreakNumber({ value }: { value: number }) {
  const fontSize = 92;
  const digits = String(value).length;
  const width = Math.max(150, Math.ceil(digits * 0.64 * fontSize) + 28);

  return (
    <Svg width={width} height={fontSize + 12}>
      <Defs>
        <SvgGradient id="streakNumGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={StreakColors.foxOrange} />
          <Stop offset="1" stopColor={StreakColors.cardinalRed} />
        </SvgGradient>
      </Defs>
      <SvgText
        x={width / 2}
        y={fontSize}
        textAnchor="middle"
        fontFamily="Urbanist_700Bold"
        fontSize={fontSize}
        fill="url(#streakNumGrad)"
      >
        {value}
      </SvgText>
    </Svg>
  );
}

// -----------------------------------------------------------------------------
// WeekStrip — the reference's calendar strip in the light theme.
//
// Rolling 7-day window: 2 days back, today (always the 3rd column), 4 forward.
// Completed days (derived from streak + lastActive, same rule the old
// WeeklyCalendarGrid used) collapse into one bordered gradient pill with a
// white ✓ per day. Today-pending is an outlined fox-orange circle that pulses;
// future days are soft gray circles. Day labels sit above the cells — the
// current day's label lights up in flame orange.
// -----------------------------------------------------------------------------

const CELL = 42;
const CELL_GAP = 6;
const DAY_LETTERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

type StripState = 'completed' | 'today-active' | 'today-pending' | 'future';

interface StripCell {
  label: string;
  state: StripState;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildStrip(streak: number, lastActiveStr: string | null): StripCell[] {
  const now = new Date();
  const lastActive = lastActiveStr ? new Date(lastActiveStr) : null;
  const activeToday = lastActive ? !Number.isNaN(lastActive.getTime()) && isSameDay(lastActive, now) : false;
  const safeStreak = Math.max(0, Math.floor(streak));

  // Offsets -2..+4 relative to today (today at index 2, matching the reference).
  return [-2, -1, 0, 1, 2, 3, 4].map((offset) => {
    const d = new Date(now);
    d.setDate(now.getDate() + offset);
    const label = DAY_LETTERS[d.getDay()];
    if (offset === 0) {
      return { label, state: (activeToday ? 'today-active' : 'today-pending') as StripState };
    }
    if (offset < 0) {
      const daysAgo = -offset;
      // Streak days run back from today (if active) or yesterday (if pending).
      const completed = activeToday ? daysAgo < safeStreak : daysAgo - 1 < safeStreak;
      return { label, state: (completed ? 'completed' : 'future') as StripState };
    }
    return { label, state: 'future' as StripState };
  });
}

function WeekStrip({ streak, lastActive }: { streak: number; lastActive: string | null }) {
  const reduceMotion = useReducedMotion();
  const cells = useMemo(() => buildStrip(streak, lastActive), [streak, lastActive]);
  const hasPendingToday = cells.some((c) => c.state === 'today-pending');

  // Today-pending pulse (opacity 0.45 ↔ 1.0, 800ms loop) — skipped under
  // Reduce Motion.
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!hasPendingToday || reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = 0.45;
    pulse.value = withRepeat(
      withTiming(1, { duration: T.PENDING_PULSE_MS, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    return () => {
      pulse.value = 1;
    };
  }, [hasPendingToday, reduceMotion, pulse]);

  const pendingStyle = useAnimatedStyle(() => ({ opacity: pulse.value }), []);

  // The pill wraps the leading run of completed cells (they're always
  // contiguous, ending at today or yesterday).
  const firstDone = cells.findIndex((c) => c.state === 'completed' || c.state === 'today-active');
  const lastDone = cells.reduce(
    (acc, c, i) => (c.state === 'completed' || c.state === 'today-active' ? i : acc),
    -1
  );
  const hasPill = firstDone !== -1;

  return (
    <View style={styles.stripWrap} accessibilityRole="text" accessibilityLabel="This week's streak calendar">
      {/* Day labels */}
      <View style={styles.stripLabels}>
        {cells.map((c, i) => (
          <Text
            key={`l${i}`}
            style={[
              styles.stripLabel,
              i === 2 && styles.stripLabelToday,
              (c.state === 'completed' || c.state === 'today-active') && styles.stripLabelDone,
            ]}
            allowFontScaling={false}
          >
            {c.label}
          </Text>
        ))}
      </View>

      {/* Cells: [gray circles] [gradient pill] [gray circles] */}
      <View style={styles.stripRow}>
        {/* Leading gray circles exist only when a pill follows them; on a cold
            streak the trailing block below carries all 7 cells instead. */}
        {(hasPill ? cells.slice(0, firstDone) : []).map((c, i) => (
          <View key={`p${i}`} style={styles.cellColumn}>
            <View style={styles.circleIdle} />
          </View>
        ))}

        {hasPill && (
          <LinearGradient
            colors={[StreakColors.foxOrange, StreakColors.foxOrange, StreakColors.cardinalRed]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.pill}
          >
            {cells.slice(firstDone, lastDone + 1).map((c, i) => (
              <View key={`d${i}`} style={styles.cellColumn}>
                <View style={styles.cellDone}>
                  <Text style={styles.cellCheck} allowFontScaling={false}>
                    ✓
                  </Text>
                </View>
              </View>
            ))}
          </LinearGradient>
        )}

        {cells.slice(hasPill ? lastDone + 1 : 0).map((c, i) => {
          const idx = (hasPill ? lastDone + 1 : 0) + i;
          const isPendingToday = cells[idx]?.state === 'today-pending';
          return (
            <View key={`f${i}`} style={styles.cellColumn}>
              {isPendingToday ? (
                <Animated.View style={[styles.cellPending, pendingStyle]} />
              ) : (
                <View style={styles.circleIdle} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// -----------------------------------------------------------------------------

export default function StreakScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    currentStreak,
    streakFreezeCount,
    lastActive,
    refresh,
  } = useUserProgress();

  const streak = Math.max(0, Math.floor(currentStreak || 0));
  const freezes = Math.max(0, Math.floor(streakFreezeCount || 0));
  const [kitoMessages, setKitoMessages] = useState<TpcMessage[]>([]);

  // Streak state drives the hero copy (mirrors the old StreakFlame prompts).
  const isCold = streak === 0;
  const isStale = useMemo(() => {
    if (!lastActive || isCold) return false;
    const d = new Date(lastActive);
    return !Number.isNaN(d.getTime()) && !isSameDay(d, new Date());
  }, [lastActive, isCold]);
  const isMilestone = streak > 0 && MILESTONES.includes(streak);
  const adContext = isCold
    ? 'student checking their study streak, no active streak yet, about to start one with a quiz or lesson'
    : `student checking their ${streak}-day study streak${isStale ? ', not practiced yet today and at risk of losing it' : ', already practiced today'}, ${freezes} streak freeze${freezes === 1 ? '' : 's'} saved`;

  // --- Haptic moment: celebrate today's extended streak / milestone, or warn
  // that it is at risk. Once per day per state (remembered on device).
  useEffect(() => {
    if (isCold) return;
    const d = lastActive ? new Date(lastActive) : null;
    const activeToday = !!d && !Number.isNaN(d.getTime()) && isSameDay(d, new Date());
    void playStreakMoment({ streak, activeToday, atRisk: isStale });
  }, [streak, isCold, isStale, lastActive]);

  // --- Back button press scale ------------------------------------------------
  const back = usePressableScale();

  // --- Freeze purchase --------------------------------------------------------
  const [purchasing, setPurchasing] = useState(false);
  const showFreezeBtn = freezes < T.FREEZE_MAX;

  const handleEquipFreeze = useCallback(async () => {
    if (purchasing) return;
    setPurchasing(true);
    try {
      const res = await quizApi.purchaseStreakFreeze();
      if (res.success === false) {
        haptic.error();
        Alert.alert("Couldn't equip freeze", 'Please try again later.');
      } else {
        haptic.success();
        // refresh() updates the shared cache; every mounted streak surface
        // (hero, dashboard badge, this page's stat cards) re-renders from
        // the new value.
        await refresh();
      }
    } catch (e) {
      // Friendly copy only — never surface raw axios messages
      // ("request failed with status code 404"). The purchase endpoint's
      // two meaningful 400s (insufficient coins / cap reached) carry their
      // reason in the body, so use it when present.
      const err = e as {
        response?: { data?: { message?: string; cost?: number; cap?: number } };
      };
      const msg = err?.response?.data?.message ?? '';
      let body = "Couldn't equip the freeze — try again.";
      if (/insufficient/i.test(msg)) {
        const cost = err?.response?.data?.cost ?? T.FREEZE_COST;
        body = `Not enough coins yet — a freeze costs ${cost} coins. Keep earning to top up!`;
      } else if (/cap/i.test(msg)) {
        const cap = err?.response?.data?.cap ?? T.FREEZE_MAX;
        body = `You already have ${cap} freezes equipped — that's the max.`;
      }
      haptic.error();
      Alert.alert("Couldn't equip freeze", body);
    } finally {
      setPurchasing(false);
    }
  }, [purchasing, refresh]);

  // --- Message line (state-aware, one bold accent phrase) ----------------------
  const plural = streak === 1 ? 'day' : 'days';
  let message: React.ReactNode;
  if (isCold) {
    message = (
      <Text style={styles.message} allowFontScaling={false}>
        Your streak starts today — finish one quiz or lesson to{' '}
        <Text style={styles.messageAccent}>light the flame</Text>.
      </Text>
    );
  } else if (isStale) {
    message = (
      <Text style={styles.message} allowFontScaling={false}>
        <Text style={[styles.messageAccent, styles.messageAccentRisk]}>
          Don&apos;t lose your {streak}-day streak!
        </Text>{' '}
        Practice today to keep the flame alive.
      </Text>
    );
  } else if (isMilestone) {
    message = (
      <Text style={styles.message} allowFontScaling={false}>
        You earned a{' '}
        <Text style={styles.messageAccent}>{streak}-day milestone</Text> —
        you&apos;re on fire! Practiced {streak} {plural} in a row.
      </Text>
    );
  } else {
    message = (
      <Text style={styles.message} allowFontScaling={false}>
        You earned a{' '}
        <Text style={styles.messageAccent}>{streak}-day streak</Text> for
        practicing {streak} {plural} in a row!
      </Text>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* --- Header ---------------------------------------------------------- */}
      <View style={styles.header}>
        <Animated.View style={back.animatedStyle}>
          <Pressable
            onPress={() => {
            haptic.tap();
            router.back();
          }}
            onPressIn={back.onPressIn}
            onPressOut={back.onPressOut}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={28} color={Colors.text.primary} />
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
        {/* --- Hero: flame + gradient counter --------------------------------- */}
        <View style={styles.hero}>
          <FlameMark />
          <GradientStreakNumber value={streak} />
          <Text style={styles.dayStreakLabel} allowFontScaling={false}>
            day streak
          </Text>
        </View>

        {/* --- Week strip ----------------------------------------------------- */}
        <WeekStrip streak={streak} lastActive={lastActive ?? null} />

        {/* --- Message line ---------------------------------------------------- */}
        <View style={styles.messageWrap}>{message}</View>

        <View style={{ paddingHorizontal: 16 }}>
          <KitoScreenChat
            kind="streak"
            data={{ current_streak_days: streak, studied_today: !isCold && !isStale, streak_freezes_saved: freezes }}
            fallbackQuestion={
              isCold
                ? 'Want to start a streak today with a quick session?'
                : isStale
                  ? `Your ${streak}-day streak needs today's practice. Ready for a quick one?`
                  : `${streak} days in a row! Want to make tomorrow easy too?`
            }
            chips={isCold || isStale ? ['Yes, 10 minutes now', 'Remind me later', 'What counts?'] : ['Yes, plan tomorrow', 'How do I protect it?', 'Just checking']}
            action={{ label: 'Start a 10-min session', onPress: () => router.push('/study-lock' as any) }}
            onMessages={setKitoMessages}
          />
        </View>

        {/* --- Freeze CTA ------------------------------------------------------ */}
        {showFreezeBtn ? (
          <AppButton
            title={`Streak freeze · ${T.FREEZE_COST} coins`}
            onPress={() => router.push('/shop' as any)}
            variant="secondary"
            style={styles.freezeBtn}
            accessibilityLabel="Get a streak freeze in the shop"
            accessibilityHint="Opens the coin shop, where a freeze protects your streak from one missed day."
            testID="streak-freeze-shop"
          />
        ) : null}

        {/* --- Info text ------------------------------------------------------- */}
        <Text style={styles.info} allowFontScaling={false}>
          Open the app every day to keep your streak alive. Miss a day and your
          streak resets — unless you have a Streak Freeze equipped.
        </Text>

        <HolaAdSlot messages={kitoMessages} context={adContext} />
      </ScrollView>
    </View>
  );
}

// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.ui.divider,
  },
  title: {
    fontFamily: 'Syne_500Medium',
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: 0.2,
  },
  headerSpacer: {
    width: 40, // matches the back chevron + hit-slop width
  },
  scroll: {
    flex: 1,
  },

  // --- Hero -------------------------------------------------------------------
  hero: {
    alignItems: 'center',
    marginTop: 20,
  },
  dayStreakLabel: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 26,
    fontWeight: '700',
    color: StreakColors.foxOrange,
    marginTop: -6,
    letterSpacing: 0.3,
  },

  // --- Week strip ---------------------------------------------------------------
  stripWrap: {
    alignItems: 'center',
    marginTop: 30,
  },
  stripLabels: {
    flexDirection: 'row',
    gap: CELL_GAP,
    marginBottom: 8,
  },
  stripLabel: {
    width: CELL,
    textAlign: 'center',
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.tertiary,
  },
  stripLabelDone: {
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  stripLabelToday: {
    color: StreakColors.foxOrange,
    fontWeight: '700',
  },
  stripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CELL_GAP,
  },
  cellColumn: {
    width: CELL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleIdle: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    backgroundColor: Colors.gray[100],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.ui.border,
  },
  pill: {
    flexDirection: 'row',
    gap: CELL_GAP,
    padding: 3,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: StreakColors.beeYellow,
  },
  cellDone: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellCheck: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  cellPending: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    borderWidth: 2,
    borderColor: StreakColors.foxOrange,
    backgroundColor: 'rgba(255, 150, 0, 0.12)',
  },

  // --- Message line --------------------------------------------------------------
  messageWrap: {
    marginTop: 28,
    marginHorizontal: 32,
  },
  message: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    lineHeight: 25,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
  messageAccent: {
    color: StreakColors.foxOrange,
    fontWeight: '700',
  },
  messageAccentRisk: {
    color: Colors.error,
  },

  // --- Freeze CTA ----------------------------------------------------------------
  freezeBtn: {
    marginHorizontal: 16,
    marginTop: 14,
  },

  // --- Info -----------------------------------------------------------------
  info: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    lineHeight: 20,
    color: Colors.text.tertiary,
    marginHorizontal: 20,
    marginTop: 22,
    textAlign: 'center',
  },
});
