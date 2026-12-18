/**
 * Study lock (/study-lock) — a guided study session.
 *
 *   Goal → Learn → Practise → Prove → Next
 *
 *  1. Goal: an upcoming exam, the course in progress, or the weakest topic,
 *     and 10 / 25 / 45 minutes. The backend plans the session from the
 *     student's real data (POST /study/sessions/plan).
 *  2. Start: the lock goes on. iOS shields the chosen apps (Screen Time),
 *     Android pins a countdown and can switch on Do Not Disturb.
 *  3. Learn the lesson, practise with Kito's explanations, then prove it on a
 *     short exit quiz that the server grades.
 *  4. Apps unlock when the time is up OR as soon as the exit quiz is passed
 *     (60%). Giving up shows how close they are and forfeits the XP.
 *  5. Summary: what was learnt, score, XP, exam readiness, the next session.
 *
 * The learning flow never depends on the native module: in builds without it
 * (current store builds, Expo Go) the same session runs in-app with a timer.
 * A session started without a plan (the Android Quick Settings tile, or when
 * the plan could not be built offline) still runs as the plain focus timer.
 */
import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '@/components/AppButton';
import Mascot from '@/components/mascot/Mascot';
import { LearnPhase, QuestionPhase, SessionSummary } from '@/components/studyFlow/SessionPhases';
import { useGamification } from '@/context/GamificationContext';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { useUserProgress } from '@/hooks/useUserProgress';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { shareText } from '@/lib/achievements/share';
import { getWidgetData, syncExamWidget } from '@/lib/widgets';
import { completeSession, listExams, planSession, studyErrorMessage } from '@/lib/studyFlow/api';
import { daysLeftPhrase } from '@/lib/studyFlow/examMath';
import {
  buildCompleteBody,
  flowReducer,
  giveUpMessage,
  initialFlowState,
  RUNNING_PHASES,
  shareMessage,
  shouldUnlock,
  stepIndex,
} from '@/lib/studyFlow/flow';
import { clearFlow, loadFlow, saveFlow } from '@/lib/studyFlow/store';
import type { StudyExam, StudyGoal } from '@/lib/studyFlow/types';
import {
  STUDY_DURATIONS,
  chooseAppsToBlock,
  completeStudySession,
  describeSelection,
  finishGuidedStudySession,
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
const sameGoal = (a: StudyGoal | null, b: StudyGoal) =>
  Boolean(a) && a!.type === b.type && (a!.examId ?? '') === (b.examId ?? '') && (a!.courseId ?? '') === (b.courseId ?? '');
const STEPS = ['Learn', 'Practise', 'Prove'];

export default function StudyLockScreen() {
  useProtectedRoute();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ courseTitle?: string; courseId?: string; goal?: string; examId?: string; topic?: string }>();
  const paramCourseTitle = first(params.courseTitle)?.trim() || undefined;
  const paramCourseId = first(params.courseId) || undefined;
  const paramGoal = first(params.goal);
  const paramExamId = first(params.examId) || undefined;
  const paramTopic = first(params.topic)?.trim() || undefined;

  const { addXP } = useGamification();
  const { refresh: refreshProgress } = useUserProgress();

  const [flow, dispatch] = useReducer(flowReducer, initialFlowState);
  const [caps] = useState(getStudyLockCapabilities);
  const [ready, setReady] = useState(false);
  const [useDnd, setUseDnd] = useState(false);
  const [selection, setSelection] = useState<SelectionSummary | null>(null);
  /** The lock itself (native shield / pinned countdown, or the in-app timer). */
  const [session, setSession] = useState<StudySession | null>(null);
  /** A plain (unplanned) timer session that just finished. */
  const [finished, setFinished] = useState<Finished | null>(null);
  const [exams, setExams] = useState<StudyExam[]>([]);
  const [examsLoaded, setExamsLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState(false);
  const finishing = useRef(false);
  const submitting = useRef(false);
  const lockId = useRef<string | null>(null);
  /** Waiting for the student to grant Do Not Disturb access in Settings. */
  const pendingDnd = useRef(false);

  const guided = flow.plan != null && flow.phase !== 'goal' && flow.phase !== 'planning';
  const running = RUNNING_PHASES.includes(flow.phase);
  const course = paramCourseId
    ? { id: paramCourseId, title: paramCourseTitle ?? 'your course' }
    : getWidgetData().course?.id
      ? { id: getWidgetData().course!.id, title: getWidgetData().course!.title }
      : null;

  // ── plain timer (no plan): unchanged behaviour ────────────────────────────
  const finishPlain = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const result = await completeStudySession();
      if (!result) return;
      if (result.awarded) {
        addXP(result.xp);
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

  // ── restore on mount ──────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    (async () => {
      const prefs = await loadStudyLockPrefs();
      if (!alive) return;
      setUseDnd(prefs.useDnd && hasDndAccess());
      setSelection(getBlockedSelection());

      const [saved, current] = await Promise.all([loadFlow(), getCurrentStudySession()]);
      if (!alive) return;
      if (saved) {
        // A guided session was in progress when the app closed.
        lockId.current = saved.lockSessionId;
        dispatch({ type: 'RESTORE', state: saved.state });
        if (current && !isSessionFinished(current)) setSession(current);
      } else if (current) {
        if (isSessionFinished(current)) await finishPlain();
        else setSession(current);
      } else {
        dispatch({ type: 'SET_MINUTES', minutes: prefs.minutes });
        if (paramGoal === 'exam' && paramExamId) dispatch({ type: 'SET_GOAL', goal: { type: 'exam', examId: paramExamId } });
        else if (paramGoal === 'topic') dispatch({ type: 'SET_GOAL', goal: { type: 'topic', topic: paramTopic } });
        else if (paramCourseId) dispatch({ type: 'SET_GOAL', goal: { type: 'course', courseId: paramCourseId } });
      }
      setNow(Date.now());
      setReady(true);

      // The goal options. Exams are optional: the picker works without them.
      listExams()
        .then((list) => alive && setExams(list))
        .catch(() => {})
        .finally(() => alive && setExamsLoaded(true));
    })();
    return () => {
      alive = false;
    };
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Default goal once the options are known: today's exam session, else the
  // course in progress, else the weakest topic.
  useEffect(() => {
    if (!ready || !examsLoaded || flow.phase !== 'goal' || flow.goal) return;
    const exam = exams.find((e) => e.today && !e.today.done) ?? exams[0];
    if (exam) {
      dispatch({ type: 'SET_GOAL', goal: { type: 'exam', examId: exam.id } });
      if (exam.today) dispatch({ type: 'SET_MINUTES', minutes: exam.today.minutes });
    } else if (course) dispatch({ type: 'SET_GOAL', goal: { type: 'course', courseId: course.id } });
    else dispatch({ type: 'SET_GOAL', goal: { type: 'topic' } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, examsLoaded, exams, flow.phase, flow.goal]);

  // Keep the session across app restarts while it is in progress.
  useEffect(() => {
    if (!ready) return;
    if (running) saveFlow(flow, lockId.current);
    else if (flow.phase === 'summary' || flow.phase === 'goal') clearFlow();
  }, [flow, ready, running]);

  // Coming back to the app: timers pause in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setNow(Date.now());
      if (pendingDnd.current && hasDndAccess()) {
        pendingDnd.current = false;
        setUseDnd(true);
      }
    });
    return () => sub.remove();
  }, []);

  // One-second tick while anything is counting down.
  const ticking = Boolean(session) || (guided && flow.endsAt != null && !flow.timeUp);
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  // Time is up. Guided: the apps unlock and the session carries on in-app so
  // the exit quiz can still be finished. Plain: credit the timer.
  useEffect(() => {
    if (guided) {
      if (flow.endsAt != null && !flow.timeUp && now >= flow.endsAt && (running || flow.phase === 'summary')) {
        dispatch({ type: 'TIME_UP' });
        finishGuidedStudySession(lockId.current).then(() => setSession(null));
      }
    } else if (session && isSessionFinished(session, now)) {
      finishPlain();
    }
  }, [guided, running, flow.endsAt, flow.timeUp, flow.phase, session, now, finishPlain]);

  // Grade + credit on the server once the exit quiz is done (or on give up).
  const submit = useCallback(async () => {
    if (submitting.current || !flow.plan) return;
    submitting.current = true;
    try {
      const summary = await completeSession(flow.plan.sessionId, buildCompleteBody(flow));
      dispatch({ type: 'SUMMARY_READY', summary });
      if (!summary.gaveUp) {
        // The unlock rule: time is up, or the exit quiz was passed.
        const unlock = shouldUnlock({ timeUp: flow.timeUp, gaveUp: false, summary });
        await finishGuidedStudySession(lockId.current, { keepLock: !unlock });
        if (unlock) setSession(null);
        if (summary.xp > 0) addXP(summary.xp);
      }
      refreshProgress();
      syncExamWidget();
    } catch (e) {
      dispatch({ type: 'SUBMIT_FAILED', error: studyErrorMessage(e, "Couldn't save your session. Check your connection and try again.") });
    } finally {
      submitting.current = false;
    }
  }, [flow, addXP, refreshProgress]);

  useEffect(() => {
    // The state it sets arrives after the network call, not during this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (flow.phase === 'submitting' && !flow.error) submit();
  }, [flow.phase, flow.error, submit]);

  // ── actions ───────────────────────────────────────────────────────────────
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
    if (!value) return setUseDnd(false);
    if (hasDndAccess()) return setUseDnd(true);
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

  const onPlan = async () => {
    if (!flow.goal) return;
    const goal = flow.goal;
    dispatch({ type: 'PLAN_REQUEST' });
    try {
      await saveStudyLockPrefs({ minutes: flow.minutes as StudyDuration, useDnd });
      dispatch({ type: 'PLAN_READY', plan: await planSession(flow.minutes, goal) });
    } catch (e) {
      dispatch({ type: 'PLAN_FAILED', error: studyErrorMessage(e, "Couldn't build your session. Check your connection and try again.") });
    }
  };

  const onStart = async () => {
    if (starting || !flow.plan) return;
    setStarting(true);
    try {
      const started = await startStudySession({
        minutes: flow.plan.minutes,
        courseTitle: flow.plan.title,
        courseId: flow.plan.goal.courseId,
        useDnd,
      });
      lockId.current = started.id;
      setFinished(null);
      setNow(Date.now());
      setSession(started);
      dispatch({ type: 'START', startedAt: started.startedAt, endsAt: started.endsAt });
    } finally {
      setStarting(false);
    }
  };

  /** Offline fallback: the plain focus timer, exactly as before. */
  const onStartPlain = async () => {
    if (starting) return;
    setStarting(true);
    try {
      const started = await startStudySession({ minutes: flow.minutes, courseTitle: paramCourseTitle, courseId: paramCourseId, useDnd });
      dispatch({ type: 'RESET' });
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
      guided
        ? giveUpMessage(flow, Date.now())
        : session?.shielding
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
            if (guided) dispatch({ type: 'GIVE_UP' });
          },
        },
      ]
    );
  };

  const restart = (goal?: StudyGoal) => {
    dispatch({ type: 'RESET' });
    if (goal) dispatch({ type: 'SET_GOAL', goal });
    setFinished(null);
    listExams().then(setExams).catch(() => {});
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/dashboard');
  };

  // ── derived ───────────────────────────────────────────────────────────────
  const hasSelection = Boolean(selection && (selection.apps || selection.categories || selection.websites));
  const guidedLeft = flow.endsAt != null ? Math.max(0, flow.endsAt - now) : 0;
  const plainLeft = session ? remainingMs(session, now) : 0;
  const plainTotal = session ? Math.max(1, session.endsAt - session.startedAt) : 1;
  const plainDone = session ? Math.min(1, Math.max(0, 1 - plainLeft / plainTotal)) : 0;
  const target = (session?.courseTitle ?? paramCourseTitle) || 'your lesson';
  const plan = flow.plan;
  const lockNote =
    flow.phase === 'summary' && flow.summary && !flow.summary.gaveUp && !shouldUnlock(flow) && session?.shielding
      ? `Your apps unlock in ${formatCountdown(guidedLeft)}. Pass the exit quiz next time to unlock early.`
      : null;

  const goalRow = (goal: StudyGoal, icon: keyof typeof Ionicons.glyphMap, title: string, subtitle: string, key: string) => {
    const selected = sameGoal(flow.goal, goal);
    return (
      <Pressable
        key={key}
        style={[styles.row, selected && styles.rowSelected]}
        onPress={() => dispatch({ type: 'SET_GOAL', goal })}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        testID={`study-goal-${key}`}
      >
        <View style={styles.rowIcon}>
          <Ionicons name={icon} size={20} color={Colors.primary} />
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
        <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? Colors.primary : Colors.text.tertiary} />
      </Pressable>
    );
  };

  const lockRows = (
    <>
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
        <Text style={styles.note}>No apps chosen yet. The session still runs, without blocking.</Text>
      )}
    </>
  );

  // ── render ────────────────────────────────────────────────────────────────
  let body: React.ReactNode = null;
  if (!ready) {
    body = null;
  } else if (finished) {
    body = (
      <View style={styles.center} testID="study-lock-finished">
        <Mascot mood="cheer" size={150} />
        <Text style={styles.heroTitle}>Session complete</Text>
        <Text style={styles.heroBody}>
          {finished.minutes} focused minutes{finished.courseTitle ? ` on ${finished.courseTitle}` : ''}. Today counts toward your streak.
        </Text>
        {finished.awarded && (
          <View style={styles.xpPill}>
            <Ionicons name="flash" size={18} color={Colors.warningDark} />
            <Text style={styles.xpPillText}>+{finished.xp} XP</Text>
          </View>
        )}
        <AppButton title="Start another" onPress={() => restart()} style={styles.cta} />
        <AppButton
          title={finished.courseId ? 'Back to course' : 'Done'}
          variant="secondary"
          onPress={() => (finished.courseId ? router.replace(`/course/detail/${finished.courseId}` as any) : goBack())}
          style={styles.ctaSecond}
        />
      </View>
    );
  } else if (guided && plan && flow.phase === 'preview') {
    body = (
      <View testID="study-flow-preview">
        <View style={styles.center}>
          <Mascot mood="talk" size={120} />
          <Text style={styles.heroTitle}>{plan.title}</Text>
          <Text style={styles.heroBody}>Here is your {plan.minutes}-minute session. By the end you will have proved you know it.</Text>
        </View>
        {[
          {
            icon: 'book' as const,
            title: `Learn · about ${plan.learn.estimatedMinutes} min`,
            sub:
              plan.learn.kind === 'lesson'
                ? `Lesson ${plan.learn.lessonNumber ?? ''}: ${plan.learn.lessonTitle ?? plan.title}`.replace('Lesson :', 'Lesson:')
                : plan.learn.kind === 'review'
                  ? `Go back over ${plan.learn.cards?.length ?? 0} questions you missed`
                  : `Key ideas in ${plan.topic}`,
          },
          {
            icon: 'create' as const,
            title: `Practise · ${plan.practise.questions.length} questions`,
            sub: 'Kito explains every answer.',
          },
          {
            icon: 'ribbon' as const,
            title: `Prove it · ${plan.prove.questions.length}-question exit quiz`,
            sub: `Score ${Math.round(plan.passMark * 100)}% or more and your apps unlock early.`,
          },
        ].map((step) => (
          <View key={step.title} style={styles.row}>
            <View style={styles.rowIcon}>
              <Ionicons name={step.icon} size={20} color={Colors.primary} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{step.title}</Text>
              <Text style={styles.rowSubtitle}>{step.sub}</Text>
            </View>
          </View>
        ))}
        <View style={[styles.xpPill, styles.xpPillCenter]}>
          <Ionicons name="flash" size={18} color={Colors.warningDark} />
          <Text style={styles.xpPillText}>
            Up to +{plan.xp.pass + plan.xp.perCorrect * plan.prove.questions.length} XP
          </Text>
        </View>
        <AppButton title={`Start ${plan.minutes}-minute session`} onPress={onStart} loading={starting} style={styles.cta} testID="study-lock-start" />
        <AppButton title="Change goal" variant="secondary" onPress={() => restart(flow.goal ?? undefined)} style={styles.ctaSecond} />
      </View>
    );
  } else if (guided && plan && flow.phase === 'summary' && flow.summary) {
    const next = flow.summary.nextSession;
    body = (
      <SessionSummary
        summary={flow.summary}
        lockNote={lockNote}
        onShare={() => shareText(shareMessage(flow.summary!))}
        onNext={next ? () => restart(next.goal) : null}
        onDone={goBack}
      />
    );
  } else if (guided && plan) {
    body = (
      <View testID="study-flow-running">
        <View style={styles.lockBar}>
          <Ionicons name={flow.timeUp ? 'lock-open' : 'lock-closed'} size={18} color={Colors.primary} />
          <Text style={styles.lockBarTime} accessibilityLabel={flow.timeUp ? 'Time is up' : `${Math.ceil(guidedLeft / 60_000)} minutes left`}>
            {flow.timeUp ? "Time's up" : formatCountdown(guidedLeft)}
          </Text>
          <View style={styles.steps}>
            {STEPS.map((label, i) => {
              const at = stepIndex(flow.phase);
              return (
                <View key={label} style={[styles.step, i <= at && styles.stepOn]}>
                  <Text style={[styles.stepText, i <= at && styles.stepTextOn]}>{label}</Text>
                </View>
              );
            })}
          </View>
        </View>
        {flow.timeUp && (
          <Text style={styles.note}>
            {session?.shielding === false || !caps.appBlocking ? 'The timer has ended.' : 'Your apps are unlocked.'} Finish the exit quiz to bank
            your XP.
          </Text>
        )}

        {flow.phase === 'learn' && <LearnPhase learn={plan.learn} title={plan.title} onDone={() => dispatch({ type: 'LEARN_DONE' })} />}
        {flow.phase === 'practise' && (
          <QuestionPhase
            mode="practise"
            questions={plan.practise.questions}
            index={flow.practiseIndex}
            answers={flow.practiseAnswers}
            onAnswer={(index) => dispatch({ type: 'PRACTISE_ANSWER', index })}
            onNext={() => dispatch({ type: 'PRACTISE_NEXT' })}
          />
        )}
        {flow.phase === 'prove' && (
          <QuestionPhase
            mode="prove"
            questions={plan.prove.questions}
            index={flow.proveIndex}
            answers={flow.proveAnswers}
            onAnswer={(index) => dispatch({ type: 'PROVE_ANSWER', index })}
            onNext={() => dispatch({ type: 'PROVE_NEXT' })}
          />
        )}
        {flow.phase === 'submitting' &&
          (flow.error ? (
            <View style={styles.center}>
              <Text style={styles.error}>{flow.error}</Text>
              <AppButton title="Try again" onPress={submit} style={styles.cta} testID="study-flow-retry" />
              {flow.gaveUp && <AppButton title="Close" variant="secondary" onPress={() => restart()} style={styles.ctaSecond} />}
            </View>
          ) : (
            <View style={styles.center}>
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
              <Text style={styles.heroBody}>{flow.gaveUp ? 'Ending your session…' : 'Marking your exit quiz…'}</Text>
            </View>
          ))}

        {flow.phase !== 'submitting' && !flow.timeUp && (
          <Pressable onPress={onGiveUp} style={styles.giveUp} accessibilityRole="button" testID="study-lock-give-up">
            <Text style={styles.giveUpText}>I give up</Text>
          </Pressable>
        )}
      </View>
    );
  } else if (session) {
    body = (
      <View style={styles.center} testID="study-lock-running">
        <Mascot mood="think" size={130} />
        <Text style={styles.countdown} accessibilityLabel={`${Math.ceil(plainLeft / 60_000)} minutes left`}>
          {formatCountdown(plainLeft)}
        </Text>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.max(3, plainDone * 100)}%` }]} />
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
        {(session.courseId ?? paramCourseId) && (
          <AppButton
            title="Back to course"
            onPress={() => router.replace(`/course/detail/${session.courseId ?? paramCourseId}` as any)}
            style={styles.cta}
          />
        )}
        <Pressable onPress={onGiveUp} style={styles.giveUp} accessibilityRole="button" testID="study-lock-give-up">
          <Text style={styles.giveUpText}>I give up</Text>
        </Pressable>
      </View>
    );
  } else if (flow.phase === 'planning') {
    body = (
      <View style={styles.center} testID="study-flow-planning">
        <Mascot mood="think" size={130} />
        <Text style={styles.heroTitle}>Building your session</Text>
        <Text style={styles.heroBody}>Kito is picking what to learn and writing your questions. This can take up to a minute.</Text>
        <ActivityIndicator color={Colors.primary} style={styles.loader} />
      </View>
    );
  } else {
    body = (
      <View testID="study-lock-setup">
        <View style={styles.center}>
          <Mascot mood="idle" size={120} />
          <Text style={styles.heroTitle}>Lock in and learn</Text>
          <Text style={styles.heroBody}>Pick a goal. You will learn it, practise it and prove it before the lock comes off.</Text>
        </View>

        <Text style={styles.label}>What are you studying for?</Text>
        {exams.map((exam) =>
          goalRow(
            { type: 'exam', examId: exam.id },
            'calendar',
            `${exam.subject} exam ${daysLeftPhrase(exam.daysLeft)}`,
            exam.today
              ? exam.today.done
                ? `Readiness ${exam.readiness}%. Today's session is done; do another.`
                : `Readiness ${exam.readiness}%. Today: ${exam.today.title}`
              : `Readiness ${exam.readiness}%`,
            `exam-${exam.id}`
          )
        )}
        {course && goalRow({ type: 'course', courseId: course.id }, 'book', `Continue ${course.title}`, 'Your next unfinished lesson.', 'course')}
        {goalRow(
          { type: 'topic', topic: paramTopic },
          'trending-up',
          paramTopic ? paramTopic : 'My weakest topic',
          paramTopic ? 'A session on this topic.' : 'Built from the questions you got wrong.',
          'topic'
        )}
        {exams.length === 0 && (
          <Pressable onPress={() => router.push('/exams' as any)} hitSlop={8} accessibilityRole="button" testID="study-goal-add-exam">
            <Text style={styles.link}>Have an exam coming up? Add it</Text>
          </Pressable>
        )}

        <Text style={styles.label}>How long?</Text>
        <View style={styles.durations}>
          {STUDY_DURATIONS.map((d) => {
            const selected = d === flow.minutes;
            return (
              <Pressable
                key={d}
                onPress={() => dispatch({ type: 'SET_MINUTES', minutes: d })}
                style={[styles.duration, selected && styles.durationSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${d} minutes`}
              >
                <Text style={[styles.durationValue, selected && styles.durationValueSelected]}>{d}</Text>
                <Text style={[styles.durationUnit, selected && styles.durationValueSelected]}>min</Text>
              </Pressable>
            );
          })}
        </View>

        {lockRows}

        {flow.error && (
          <>
            <Text style={styles.error}>{flow.error}</Text>
            <Pressable onPress={onStartPlain} hitSlop={8} accessibilityRole="button" testID="study-lock-plain">
              <Text style={styles.link}>Start a plain {flow.minutes}-minute focus timer instead</Text>
            </Pressable>
          </>
        )}
        <AppButton title="Build my session" onPress={onPlan} disabled={!flow.goal} style={styles.cta} testID="study-flow-plan" />
      </View>
    );
  }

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
        {body}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.ui.divider,
  },
  headerTitle: { fontFamily: 'Syne_500Medium', fontSize: 16, color: Colors.text.primary },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  center: { alignItems: 'center' },
  heroTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 28, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.md },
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
  barFill: { height: 14, borderRadius: 7, backgroundColor: Colors.primary },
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
  xpPillCenter: { alignSelf: 'center' },
  xpPillText: { fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.warningDark },
  label: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  durations: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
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
  durationSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  durationValue: { fontFamily: 'Urbanist_700Bold', fontSize: 28, color: Colors.text.primary },
  durationUnit: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary },
  durationValueSelected: { color: Colors.primaryDark },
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
  rowSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.text.primary },
  rowSubtitle: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary },
  note: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  link: {
    fontFamily: 'Syne_500Medium',
    fontSize: 14,
    color: Colors.primary,
    textDecorationLine: 'underline',
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  error: { fontFamily: 'Syne_400Regular', fontSize: 14, lineHeight: 20, color: Colors.error, textAlign: 'center', marginTop: Spacing.md },
  loader: { marginVertical: Spacing.lg },
  cta: { alignSelf: 'stretch', marginTop: Spacing.lg },
  ctaSecond: { alignSelf: 'stretch', marginTop: Spacing.sm },
  lockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  lockBarTime: { fontFamily: 'Urbanist_700Bold', fontSize: 18, color: Colors.text.primary, fontVariant: ['tabular-nums'] },
  steps: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  step: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: BorderRadius.pill, backgroundColor: Colors.ui.border },
  stepOn: { backgroundColor: Colors.primaryLight },
  stepText: { fontFamily: 'Syne_500Medium', fontSize: 11, color: Colors.text.tertiary },
  stepTextOn: { color: Colors.primaryDark },
  giveUp: { alignSelf: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, marginTop: Spacing.md },
  giveUpText: { fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.tertiary, textDecorationLine: 'underline' },
});
