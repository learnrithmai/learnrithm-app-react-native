/**
 * Study lock (/study-lock)
 *
 * A timed focus session: pick 10 / 25 / 45 minutes, start, and stay with it.
 *
 *  - iOS: the student picks apps to block; they are shielded until the timer
 *    ends (Screen Time API). Ending early takes a deliberate "I give up".
 *  - Android: pinned countdown, optional Do Not Disturb, a "Back to
 *    studying?" nudge if they leave, and a Quick Settings tile.
 *  - Builds without the native module run the same session as a plain timer.
 *
 * Finishing awards XP once and counts as today's study activity for the
 * streak and daily goal. Opened from the dashboard card, the lesson screen
 * (with courseTitle / courseId), the Android tile and the Live Activity
 * (learnrithm://study-lock).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '@/components/AppButton';
import Mascot from '@/components/mascot/Mascot';
import { useGamification } from '@/context/GamificationContext';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { useUserProgress } from '@/hooks/useUserProgress';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import {
  STUDY_DURATIONS,
  chooseAppsToBlock,
  completeStudySession,
  describeSelection,
  formatCountdown,
  getBlockedSelection,
  getCurrentStudySession,
  getStudyLockCapabilities,
  giveUpStudySession,
  hasDndAccess,
  isSessionFinished,
  loadStudyLockPrefs,
  openDndSettings,
  remainingMs,
  requestAddQuickTile,
  saveStudyLockPrefs,
  startStudySession,
  xpForMinutes,
  type SelectionSummary,
  type StudyDuration,
  type StudySession,
} from '@/lib/studyLock';

type Finished = { xp: number; awarded: boolean; minutes: number; courseTitle?: string; courseId?: string };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function StudyLockScreen() {
  useProtectedRoute();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ courseTitle?: string; courseId?: string }>();
  const courseTitle = first(params.courseTitle)?.trim() || undefined;
  const courseId = first(params.courseId) || undefined;

  const { addXP } = useGamification();
  const { refresh: refreshProgress } = useUserProgress();

  const [caps] = useState(getStudyLockCapabilities);
  const [ready, setReady] = useState(false);
  const [minutes, setMinutes] = useState<StudyDuration>(25);
  const [useDnd, setUseDnd] = useState(false);
  const [selection, setSelection] = useState<SelectionSummary | null>(null);
  const [session, setSession] = useState<StudySession | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState(false);
  const finishing = useRef(false);
  /** Waiting for the student to grant Do Not Disturb access in Settings. */
  const pendingDnd = useRef(false);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const result = await completeStudySession();
      if (!result) return;
      if (result.awarded) {
        addXP(result.xp);
        // Dashboard streak / daily goal: re-read once the server counted today.
        result.credited.then(() => refreshProgress()).catch(() => {});
      }
      setSession(null);
      setFinished({
        xp: result.xp,
        awarded: result.awarded,
        minutes: result.session.minutes,
        courseTitle: result.session.courseTitle,
        courseId: result.session.courseId,
      });
    } finally {
      finishing.current = false;
    }
  }, [addXP, refreshProgress]);

  // Restore: saved preferences, the blocked-app selection, and any session
  // already running (or one the Android tile started, or one that ran out
  // while the app was closed).
  const restore = useCallback(async () => {
    const current = await getCurrentStudySession();
    if (current && isSessionFinished(current)) {
      await finish();
    } else {
      setSession(current);
    }
    setNow(Date.now());
  }, [finish]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const prefs = await loadStudyLockPrefs();
      if (!alive) return;
      setMinutes(prefs.minutes);
      setUseDnd(prefs.useDnd && hasDndAccess());
      setSelection(getBlockedSelection());
      await restore();
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
    // Mount only; `restore` is re-run on app resume below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coming back to the app: re-read the clock (timers pause in the
  // background) and pick up Do Not Disturb access granted in Settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      restore();
      if (pendingDnd.current && hasDndAccess()) {
        pendingDnd.current = false;
        setUseDnd(true);
      }
    });
    return () => sub.remove();
  }, [restore]);

  // One-second tick while a session runs.
  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session]);

  useEffect(() => {
    if (session && isSessionFinished(session, now)) finish();
  }, [session, now, finish]);

  const onPickApps = async () => {
    const result = await chooseAppsToBlock();
    if (result === 'denied') {
      Alert.alert(
        'Screen Time access needed',
        'To block apps while you study, allow Learnrithm to use Screen Time when iOS asks. You can still run a session without blocking.'
      );
      return;
    }
    if (result) setSelection(result);
  };

  const onToggleDnd = (value: boolean) => {
    if (!value) {
      setUseDnd(false);
      return;
    }
    if (hasDndAccess()) {
      setUseDnd(true);
      return;
    }
    Alert.alert(
      'Allow Do Not Disturb',
      'Learnrithm can silence notifications during a session and switch them back on when it ends. Turn on access for Learnrithm on the next screen.',
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Open settings',
          onPress: () => {
            pendingDnd.current = true;
            openDndSettings();
          },
        },
      ]
    );
  };

  const onStart = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await saveStudyLockPrefs({ minutes, useDnd });
      const started = await startStudySession({ minutes, courseTitle, courseId, useDnd });
      setFinished(null);
      setNow(Date.now());
      setSession(started);
    } finally {
      setStarting(false);
    }
  };

  const onGiveUp = () => {
    Alert.alert(
      'Give up this session?',
      session?.shielding
        ? 'Your apps unlock now and this session earns no XP.'
        : 'This session ends now and earns no XP.',
      [
        { text: 'Keep studying', style: 'cancel' },
        {
          text: 'I give up',
          style: 'destructive',
          onPress: async () => {
            await giveUpStudySession();
            setSession(null);
          },
        },
      ]
    );
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/dashboard');
  };

  const hasSelection = Boolean(selection && (selection.apps || selection.categories || selection.websites));
  const left = session ? remainingMs(session, now) : 0;
  const total = session ? Math.max(1, session.endsAt - session.startedAt) : 1;
  const done = session ? Math.min(1, Math.max(0, 1 - left / total)) : 0;
  const target = (session?.courseTitle ?? courseTitle) || 'your lesson';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={26} color={Colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>Study lock</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        {!ready ? null : finished ? (
          <View style={styles.center} testID="study-lock-finished">
            <Mascot mood="cheer" size={150} />
            <Text style={styles.heroTitle}>Session complete</Text>
            <Text style={styles.heroBody}>
              {finished.minutes} focused minutes{finished.courseTitle ? ` on ${finished.courseTitle}` : ''}. Today counts
              toward your streak.
            </Text>
            {finished.awarded && (
              <View style={styles.xpPill}>
                <Ionicons name="flash" size={18} color={Colors.warningDark} />
                <Text style={styles.xpPillText}>+{finished.xp} XP</Text>
              </View>
            )}
            <AppButton title="Start another" onPress={() => setFinished(null)} style={styles.cta} />
            <AppButton
              title={finished.courseId ? 'Back to course' : 'Done'}
              variant="secondary"
              onPress={() =>
                finished.courseId ? router.replace(`/course/detail/${finished.courseId}` as any) : goBack()
              }
              style={styles.ctaSecond}
            />
          </View>
        ) : session ? (
          <View style={styles.center} testID="study-lock-running">
            <Mascot mood="think" size={130} />
            <Text style={styles.countdown} accessibilityLabel={`${Math.ceil(left / 60_000)} minutes left`}>
              {formatCountdown(left)}
            </Text>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(3, done * 100)}%` }]} />
            </View>
            <Text style={styles.heroBody}>
              {session.shielding
                ? `Your chosen apps are locked until the timer ends. Back to ${target}.`
                : `Stay with ${target} until the timer ends.`}
            </Text>
            {session.dnd && <Text style={styles.note}>Do Not Disturb is on for this session.</Text>}
            <View style={styles.xpPill}>
              <Ionicons name="flash" size={18} color={Colors.warningDark} />
              <Text style={styles.xpPillText}>+{xpForMinutes(session.minutes)} XP when you finish</Text>
            </View>
            {(session.courseId ?? courseId) && (
              <AppButton
                title="Back to course"
                onPress={() => router.replace(`/course/detail/${session.courseId ?? courseId}` as any)}
                style={styles.cta}
              />
            )}
            <Pressable onPress={onGiveUp} style={styles.giveUp} accessibilityRole="button" testID="study-lock-give-up">
              <Text style={styles.giveUpText}>I give up</Text>
            </Pressable>
          </View>
        ) : (
          <View testID="study-lock-setup">
            <View style={styles.center}>
              <Mascot mood="idle" size={130} />
              <Text style={styles.heroTitle}>Lock in and study</Text>
              <Text style={styles.heroBody}>
                {courseTitle
                  ? `Pick a length and give ${courseTitle} your full attention.`
                  : 'Pick a length and give your studies your full attention.'}
              </Text>
            </View>

            <Text style={styles.label}>How long?</Text>
            <View style={styles.durations}>
              {STUDY_DURATIONS.map((d) => {
                const selected = d === minutes;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setMinutes(d)}
                    style={[styles.duration, selected && styles.durationSelected]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${d} minutes, ${xpForMinutes(d)} XP`}
                  >
                    <Text style={[styles.durationValue, selected && styles.durationValueSelected]}>{d}</Text>
                    <Text style={[styles.durationUnit, selected && styles.durationValueSelected]}>min</Text>
                    <Text style={[styles.durationXp, selected && styles.durationValueSelected]}>
                      +{xpForMinutes(d)} XP
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {caps.appBlocking && (
              <Pressable style={styles.row} onPress={onPickApps} accessibilityRole="button" testID="study-lock-pick-apps">
                <View style={styles.rowIcon}>
                  <Ionicons name="apps" size={20} color={Colors.primary} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Apps to block</Text>
                  <Text style={styles.rowSubtitle}>{describeSelection(selection)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
              </Pressable>
            )}

            {caps.androidFocus && (
              <>
                <View style={styles.row}>
                  <View style={styles.rowIcon}>
                    <Ionicons name="moon" size={20} color={Colors.primary} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>Do Not Disturb</Text>
                    <Text style={styles.rowSubtitle}>Silence notifications until the session ends.</Text>
                  </View>
                  <Switch value={useDnd} onValueChange={onToggleDnd} testID="study-lock-dnd" />
                </View>
                {Number(Platform.Version) >= 33 && (
                  <Pressable style={styles.row} onPress={() => requestAddQuickTile()} accessibilityRole="button">
                    <View style={styles.rowIcon}>
                      <Ionicons name="grid" size={20} color={Colors.primary} />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>Add a Quick Settings tile</Text>
                      <Text style={styles.rowSubtitle}>Start a 10-minute session from anywhere.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
                  </Pressable>
                )}
              </>
            )}

            {caps.appBlocking && !hasSelection && (
              <Text style={styles.note}>No apps chosen yet. The session will run as a timer without blocking.</Text>
            )}

            <AppButton
              title={`Start ${minutes}-minute session`}
              onPress={onStart}
              loading={starting}
              style={styles.cta}
              testID="study-lock-start"
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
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
  headerTitle: {
    fontFamily: 'Syne_500Medium',
    fontSize: 16,
    color: Colors.text.primary,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  center: {
    alignItems: 'center',
  },
  heroTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
  heroBody: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  countdown: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 72,
    color: Colors.text.primary,
    fontVariant: ['tabular-nums'],
    marginTop: Spacing.sm,
  },
  bar: {
    alignSelf: 'stretch',
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.ui.border,
    overflow: 'hidden',
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  barFill: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.primary,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF7DB',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.md,
  },
  xpPillText: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 15,
    color: Colors.warningDark,
  },
  label: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  durations: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  duration: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    paddingVertical: Spacing.md,
  },
  durationSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  durationValue: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
  },
  durationUnit: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  durationXp: {
    fontFamily: 'Syne_500Medium',
    fontSize: 12,
    color: Colors.text.tertiary,
    marginTop: 4,
  },
  durationValueSelected: {
    color: Colors.primaryDark,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
  },
  rowSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  note: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  cta: {
    alignSelf: 'stretch',
    marginTop: Spacing.lg,
  },
  ctaSecond: {
    alignSelf: 'stretch',
    marginTop: Spacing.sm,
  },
  giveUp: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  giveUpText: {
    fontFamily: 'Syne_500Medium',
    fontSize: 14,
    color: Colors.text.tertiary,
    textDecorationLine: 'underline',
  },
});
