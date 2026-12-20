/**
 * Assignment Detail — Professor Jerry question-based flow.
 * Fetches questions, renders by type (MCQ / true_false / numeric / short_answer),
 * collects answers, submits, polls for deterministic grade, shows results.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { endAssignmentDueCountdown, startAssignmentDueCountdown } from '@/lib/widgets/assignmentDue';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  assignmentApi,
  Assignment as ApiAssignment,
  AssignmentQuestion,
  ReadingPassage,
} from '@/lib/api/client';
import { Colors, Spacing, BorderRadius, Typography } from '@/styles/theme';
import AppButton from '@/components/AppButton';
import HolaAdSlot from '@/components/HolaAdSlot';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import type { TpcMessage } from '@/components/chatAdHtml';
import { holdPendingRoute } from '@/services/deepLinkRouter';
import { reportProgress } from '@/lib/achievements/store';
import { haptic } from '@/lib/haptics';

const AUTH_TOKEN_KEY = 'auth_access_token';
// How long the screen waits for a session to appear when opened signed-out
// (cold deep link). Same budget as deepLinkRouter's navigateWhenReady.
const AUTH_POLL_MS = 1_500;
const AUTH_POLL_MAX_TRIES = 20;

async function hasAuthToken(): Promise<boolean> {
  try {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    return Boolean(token && token.trim());
  } catch {
    return false;
  }
}

const REASON_HUMAN: Record<string, string> = {
  PERSISTENT_WEAKNESS: "I noticed you've been finding this topic a bit tricky lately, so I made this one specially for you.",
  RECENT_FAILURE: "You had some trouble with this recently — this will help it click.",
  SPACED_REVIEW: "It's been a while since you practiced this. Let's make sure it stuck.",
  REINFORCEMENT: "A bit more practice and this will really lock in.",
  MASTERY_CHALLENGE: "You're doing great with this topic — here's a challenge to push you further.",
  DIAGNOSTIC: "I want to see where you are with this topic.",
};

export default function AssignmentDetailScreen() {
  const params = useLocalSearchParams<{ assignmentId: string | string[] }>();
  // expo-router hands dynamic segments back as string | string[]; take the
  // first so a repeated param can never sneak a bogus id into the URL.
  const assignmentId = Array.isArray(params.assignmentId)
    ? params.assignmentId[0]
    : params.assignmentId;
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [assignment, setAssignment] = useState<ApiAssignment | null>(null);
  const [questions, setQuestions] = useState<AssignmentQuestion[]>([]);
  // Reading-comprehension passages (IELTS-style) — the texts questions cite.
  // BUG (user report 2026-10-20): questions referenced passages that were never
  // generated; the generator now requires them, the API returns them, and this
  // screen renders them above the questions.
  const [passages, setPassages] = useState<ReadingPassage[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [grade, setGrade] = useState<any>(null);
  const [kitoMessages, setKitoMessages] = useState<TpcMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  // BUG-023: no session (or an expired one) — show a sign-in gate instead of a
  // misleading "not found", and NEVER bounce to the dashboard.
  const [needsAuth, setNeedsAuth] = useState(false);
  // Hold the route only once per mount even if several 401s land.
  const heldRouteRef = useRef(false);

  const holdRouteForSignIn = useCallback(() => {
    if (heldRouteRef.current || !assignmentId) return;
    heldRouteRef.current = true;
    void holdPendingRoute(`/assignments/${assignmentId}`);
  }, [assignmentId]);

  const loadData = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);
    setError(null);
    setNeedsAuth(false);
    try {
      const [detailRes, questionsRes] = await Promise.all([
        assignmentApi.getAssignment(assignmentId),
        assignmentApi.getAssignmentQuestions(assignmentId).catch(() => ({ success: false, questions: [] as AssignmentQuestion[], readingPassages: [] as ReadingPassage[] })),
      ]);
      setAssignment(detailRes.assignment);
      // Due today and not submitted → countdown on the Lock Screen (iOS) or a
      // pinned notification (Android). Also clears it if already submitted.
      if (detailRes.assignment) {
        startAssignmentDueCountdown({ ...detailRes.assignment, id: detailRes.assignment.id ?? assignmentId });
      }
      setQuestions(questionsRes.questions || []);
      setPassages(Array.isArray(questionsRes.readingPassages) ? questionsRes.readingPassages : []);
      if (detailRes.assignment?.grade) setGrade(detailRes.assignment.grade);
    } catch (e: any) {
      // The axios client rejects with the raw error, so the status is on
      // e.response. 401/403 = session missing/expired → sign-in gate (the
      // client already attempted one silent token refresh before this).
      const status = e?.response?.status ?? e?.status;
      if (status === 401 || status === 403) {
        setNeedsAuth(true);
        holdRouteForSignIn();
      } else {
        // Not-mine / deleted / network — an honest error with a way back,
        // never a silent redirect.
        setError(e.message || 'Failed to load assignment');
      }
    } finally {
      setLoading(false);
    }
  }, [assignmentId, holdRouteForSignIn]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (await hasAuthToken()) {
        if (!cancelled) loadData();
        return;
      }
      // Signed-out deep-link open: show the sign-in gate immediately, then
      // wait for a session (auth still restoring, or the student signs in
      // from elsewhere and comes back) before fetching.
      if (!cancelled) {
        setLoading(false);
        setNeedsAuth(true);
      }
      for (let i = 0; i < AUTH_POLL_MAX_TRIES; i++) {
        await new Promise((r) => setTimeout(r, AUTH_POLL_MS));
        if (cancelled) return;
        if (await hasAuthToken()) {
          if (!cancelled) loadData();
          return;
        }
      }
      // No session after ~30s: hold the route so the next launch after
      // sign-in reopens this assignment (deepLinkRouter resume).
      if (!cancelled) holdRouteForSignIn();
    })();
    return () => { cancelled = true; };
  }, [loadData, holdRouteForSignIn]);

  // BUG-023: a deep-linked assignment is often the FIRST route in the stack
  // (cold start) — router.back() would no-op and strand the student. Fall
  // back to the dashboard only on an explicit tap.
  const goBack = useCallback(() => {
    haptic.tap();
    try {
      if (typeof router.canGoBack === 'function' && router.canGoBack()) {
        router.back();
      } else {
        router.replace('/dashboard' as never);
      }
    } catch {
      router.replace('/dashboard' as never);
    }
  }, [router]);

  const isEssayOnly = questions.length === 0;
  const essayText = answers['_essay'] || '';
  const allAnswered = isEssayOnly
    ? essayText.trim().length > 0
    : questions.every(q => { const a = answers[q.id]; return a !== undefined && a !== ''; });

  const handleSubmit = async () => {
    if (!assignmentId || !allAnswered) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isEssayOnly) {
        // Old essay assignment: submit as text
        await assignmentApi.submitAssignment(assignmentId, {
          submissionType: 'text',
          textContent: essayText.trim(),
        } as any);
      } else {
        // New question-based assignment: submit answers
        const answerArray = questions.map(q => ({ questionId: q.id, answer: answers[q.id] }));
        await assignmentApi.submitAssignment(assignmentId, {
          submissionType: 'text',
          answers: answerArray,
        } as any);
      }
      endAssignmentDueCountdown(assignmentId, true).catch(() => {});
      {
        const due = assignment?.dueDate ? new Date(assignment.dueDate).getTime() : NaN;
        reportProgress({ type: 'assignment_submitted', onTime: Number.isNaN(due) || Date.now() <= due });
      }
      haptic.success();
      // Poll for grade
      for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 1000));
        try {
          const results = await assignmentApi.getResults(assignmentId);
          if (results?.grade || results?.submission?.grade) {
            setGrade(results.grade || results.submission?.grade);
            break;
          }
        } catch {}
      }
    } catch (e: any) {
      haptic.error();
      setError(e.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  const setAnswer = (qid: string, val: string) => setAnswers(prev => ({ ...prev, [qid]: val }));
  // Picking an option (not typing) gets a selection tick.
  const pickAnswer = (qid: string, val: string) => {
    haptic.select();
    setAnswer(qid, val);
  };

  // ─── Loading ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[S.wrap, S.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={S.muted}>Loading assignment...</Text>
      </View>
    );
  }

  // ─── Signed out ──────────────────────────────────────────────────────────
  // BUG-023: a student tapping "Open assignment" from the email before
  // signing in must see THIS, not a fake "not found" (401) or the dashboard.
  if (needsAuth) {
    return (
      <View style={[S.wrap, S.center]}>
        <Ionicons name="lock-closed-outline" size={48} color={Colors.primary} />
        <Text style={S.errorText}>Sign in to view this assignment</Text>
        <Text style={S.muted}>
          It will open right after you sign in.
        </Text>
        <AppButton
          title="Sign In"
          onPress={() => router.push('/auth/SignInScreen' as never)}
          style={S.btn}
        />
        <TouchableOpacity onPress={goBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={[S.muted, { marginTop: Spacing.md }]}>Not now</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error || !assignment) {
    return (
      <View style={[S.wrap, S.center]}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
        <Text style={S.errorText}>{error || 'Assignment not found'}</Text>
        <AppButton title="Go Back" onPress={goBack} style={S.btn} />
      </View>
    );
  }

  const isGraded = !!grade;
  const score = grade?.score ?? 0;
  const correctCount = grade?.questionResults?.filter((r: any) => r.correct === true).length ?? 0;
  const totalCount = grade?.questionResults?.length ?? questions.length;
  const reasonText = assignment.reason ? (REASON_HUMAN[assignment.reason] || '') : '';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={S.wrap}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 100 }}
      >
        {/* ─── Header ─── */}
        <View style={S.header}>
          <TouchableOpacity onPress={goBack} style={S.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="arrow-back" size={22} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={S.title}>{assignment.title}</Text>
          {assignment.courseSubject ? (
            <Text style={S.subject}>{assignment.courseSubject}</Text>
          ) : null}
          <View style={S.metaRow}>
            {assignment.estimatedMinutes ? (
              <View style={S.chip}><Ionicons name="time-outline" size={14} color={Colors.text.tertiary} /><Text style={S.chipText}>~{assignment.estimatedMinutes} min</Text></View>
            ) : null}
            {assignment.difficulty ? (
              <View style={S.chip}><Ionicons name="bar-chart-outline" size={14} color={Colors.text.tertiary} /><Text style={S.chipText}>{assignment.difficulty}</Text></View>
            ) : null}
            <View style={S.chip}><Ionicons name="calendar-outline" size={14} color={Colors.text.tertiary} /><Text style={S.chipText}>Due {new Date(assignment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text></View>
          </View>
        </View>

        {/* ─── Why this assignment? ─── */}
        {reasonText ? (
          <View style={S.reasonCard}>
            <Text style={S.reasonLabel}>Why Professor Jerry gave you this</Text>
            <Text style={S.reasonText}>{reasonText}</Text>
          </View>
        ) : null}

        {/* ─── Results (if graded) ─── */}
        {isGraded ? (
          <View style={S.gradeCard}>
            <Text style={S.scoreLabel}>Your Score</Text>
            <Text style={[S.scorePct, score >= 80 ? { color: '#10b981' } : score >= 50 ? { color: '#f59e0b' } : { color: '#ef4444' }]}>{score}%</Text>
            <Text style={S.scoreText}>{correctCount} out of {totalCount} correct</Text>

            <KitoScreenChat
              kind="assignment_result"
              scope={assignment.id ?? null}
              data={{
                assignment: assignment.title,
                subject: assignment.courseSubject ?? null,
                score_percent: Math.round(score),
                correct: correctCount,
                questions: totalCount,
                to_improve: grade?.improvements?.[0] ?? null,
              }}
              fallbackQuestion={
                score >= 80
                  ? `${Math.round(score)}% on ${assignment.title}. Want to lock it in?`
                  : `You got ${correctCount} of ${totalCount}. Which part should we go over?`
              }
              chips={score >= 80 ? ['What should I learn next?', 'Explain what I missed', 'Thanks!'] : ['Explain what I missed', 'Give me practice', 'How can I improve?']}
              action={{ label: 'Start a 10-min session', onPress: () => router.push('/study-lock' as any) }}
              onMessages={setKitoMessages}
            />

            {/* AI feedback */}
            {grade?.strengths?.length ? (
              <View style={S.feedbackSection}>
                <Text style={S.feedbackTitle}>What you did well</Text>
                {grade.strengths.map((s: string, i: number) => (
                  <View key={i} style={S.feedbackItem}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                    <Text style={S.feedbackText}>{s}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {grade?.improvements?.length ? (
              <View style={S.feedbackSection}>
                <Text style={S.feedbackTitle}>Areas to improve</Text>
                {grade.improvements.map((s: string, i: number) => (
                  <View key={i} style={S.feedbackItem}>
                    <Ionicons name="arrow-up-circle" size={16} color="#f59e0b" />
                    <Text style={S.feedbackText}>{s}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {grade?.detailedFeedback ? (
              <View style={S.feedbackSection}>
                <Text style={S.feedbackTitle}>Professor Jerry's feedback</Text>
                <Text style={S.detailedFeedback}>{grade.detailedFeedback}</Text>
              </View>
            ) : null}

            {grade?.questionResults?.length ? (
              <View style={S.feedbackSection}>
                <Text style={S.feedbackTitle}>Question breakdown</Text>
                {grade.questionResults.map((qr: any, i: number) => {
                  const q = questions.find(x => x.id === qr.questionId) || { prompt: `Question ${i + 1}` };
                  return (
                    <View key={i} style={S.qrItem}>
                      <Ionicons
                        name={qr.correct === true ? 'checkmark-circle' : qr.correct === false ? 'close-circle' : 'help-circle'}
                        size={20}
                        color={qr.correct === true ? '#10b981' : qr.correct === false ? '#ef4444' : '#9ca3af'}
                      />
                      <Text style={S.qrText}>{q.prompt?.slice(0, 80)}{q.prompt?.length > 80 ? '...' : ''}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ─── Reading passages ─── */}
        {!isGraded && passages.length > 0 ? (
          <View style={S.passagesWrap}>
            {passages.map((p, idx) => (
              <View key={`${p.title}-${idx}`} style={S.passageCard}>
                <View style={S.passageHeader}>
                  <Ionicons name="book-outline" size={16} color={Colors.primary} />
                  <Text style={S.passageTitle}>
                    {passages.length > 1 ? `Passage ${idx + 1}: ${p.title}` : p.title}
                  </Text>
                </View>
                <Text style={S.passageText}>{p.text}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* ─── Questions ─── */}
        {!isGraded && questions.length > 0 ? (
          <View style={S.questionsWrap}>
            {questions.map((q, idx) => (
              <View key={q.id} style={S.questionCard}>
                <Text style={S.qPrompt}>
                  <Text style={S.qNumber}>Q{idx + 1}</Text>  {q.prompt}
                </Text>

                {/* MCQ */}
                {q.type === 'mcq' && q.options?.map((opt, oi) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <TouchableOpacity
                      key={oi}
                      style={[S.optionBtn, selected && S.optionSelected]}
                      onPress={() => pickAnswer(q.id, opt)}
                    >
                      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? Colors.primary : Colors.text.tertiary} />
                      <Text style={[S.optionText, selected && { color: Colors.primary, fontWeight: '600' }]}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })}

                {/* True / False */}
                {q.type === 'true_false' ? (
                  <View style={S.tfRow}>
                    {['true', 'false'].map(val => {
                      const selected = answers[q.id] === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          style={[S.tfBtn, selected && S.optionSelected]}
                          onPress={() => pickAnswer(q.id, val)}
                        >
                          <Text style={[S.tfText, selected && { color: Colors.primary, fontWeight: '600' }]}>
                            {val === 'true' ? 'True' : 'False'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}

                {/* Numeric */}
                {q.type === 'numeric' ? (
                  <TextInput
                    style={S.input}
                    keyboardType="numeric"
                    placeholder="Enter a number"
                    value={answers[q.id] || ''}
                    onChangeText={v => setAnswer(q.id, v)}
                  />
                ) : null}

                {/* Short answer */}
                {q.type === 'short_answer' ? (
                  <TextInput
                    style={[S.input, S.inputMulti]}
                    multiline
                    placeholder="Type your answer..."
                    value={answers[q.id] || ''}
                    onChangeText={v => setAnswer(q.id, v)}
                  />
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* ─── Fallback: essay (no questions) ─── */}
        {!isGraded && questions.length === 0 ? (
          <View style={S.essayWrap}>
            {assignment.instructions ? (
              <View style={S.instructionsCard}>
                <Text style={S.instructionsLabel}>Your task</Text>
                <Text style={S.instructionsText}>{assignment.instructions}</Text>
                {assignment.maxWords ? (
                  <Text style={S.instructionsHint}>Target length: up to {assignment.maxWords} words</Text>
                ) : null}
              </View>
            ) : (
              <Text style={S.muted}>This is a writing assignment. Write your response below.</Text>
            )}
            <TextInput
              style={[S.input, S.inputMulti, { minHeight: 200 }]}
              multiline
              placeholder="Write your answer..."
              value={answers['_essay'] || ''}
              onChangeText={v => setAnswer('_essay', v)}
            />
          </View>
        ) : null}

        {/* Ad only on the graded result, never while answering. */}
        {isGraded ? (
          <HolaAdSlot
            messages={kitoMessages}
            context={`student just got their graded assignment back: "${assignment.title}"${assignment.courseSubject ? ` (${assignment.courseSubject})` : ''}, scored ${Math.round(score)}%${totalCount ? `, ${correctCount} of ${totalCount} correct` : ''}`}
          />
        ) : null}
      </ScrollView>

      {/* ─── Submit bar ─── */}
      {!isGraded ? (
        <View style={[S.submitBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <AppButton
            title="Submit Assignment"
            onPress={handleSubmit}
            disabled={!allAnswered && questions.length > 0}
            loading={submitting}
          />
          {error ? <Text style={S.errorText}>{error}</Text> : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#f9fafb' },
  center: { justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  header: { padding: Spacing.lg, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  backBtn: { marginBottom: Spacing.sm },
  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: 4,
  },
  instructionsCard: { backgroundColor: '#eef2ff', borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md },
  instructionsLabel: { fontSize: 12, fontWeight: '700', color: Colors.primary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  instructionsText: { fontSize: 15, lineHeight: 22, color: Colors.text.primary },
  instructionsHint: { fontSize: 12, color: Colors.text.tertiary, marginTop: 8 },
  subject: { fontSize: 14, color: Colors.text.tertiary, marginBottom: 12 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f3f4f6', paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.sm },
  chipText: { fontSize: 12, color: Colors.text.tertiary },
  reasonCard: { margin: Spacing.lg, padding: Spacing.md, backgroundColor: '#eef2ff', borderRadius: BorderRadius.md },
  reasonLabel: { fontSize: 12, fontWeight: '700', color: '#4f46e5', marginBottom: 6, textTransform: 'uppercase' },
  reasonText: { fontSize: 15, color: '#3730a3', lineHeight: 21 },
  gradeCard: { margin: Spacing.lg, padding: Spacing.lg, backgroundColor: '#fff', borderRadius: BorderRadius.lg, alignItems: 'center' },
  scoreLabel: { fontSize: 12, fontWeight: '600', color: Colors.text.tertiary, textTransform: 'uppercase', marginBottom: 4 },
  scoreText: { fontSize: 18, fontWeight: '600', color: Colors.text.primary, marginBottom: 16 },
  scorePct: { fontSize: 48, fontWeight: '800', marginBottom: 4 },
  feedbackSection: { alignSelf: 'stretch', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  feedbackTitle: { fontSize: 14, fontWeight: '700', color: Colors.text.primary, marginBottom: 10 },
  feedbackItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  feedbackText: { fontSize: 14, color: Colors.text.primary, flex: 1 },
  detailedFeedback: { fontSize: 15, color: Colors.text.primary, lineHeight: 22 },
  qrItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, alignSelf: 'stretch' },
  qrText: { fontSize: 14, color: Colors.text.tertiary, flex: 1 },
  questionsWrap: { padding: Spacing.lg, gap: 16 },
  // Reading passages — a calm reading surface above the questions
  passagesWrap: { padding: Spacing.lg, paddingBottom: 0, gap: 12 },
  passageCard: { backgroundColor: '#fff', borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: '#eef2ff' },
  passageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  passageTitle: { fontSize: 15, fontWeight: '600', color: Colors.primary, flex: 1 },
  passageText: { fontSize: 15, lineHeight: 24, color: Colors.text.primary },
  questionCard: { backgroundColor: '#fff', borderRadius: BorderRadius.md, padding: Spacing.md },
  qPrompt: { fontSize: 16, fontWeight: '500', marginBottom: 12, lineHeight: 22, color: Colors.text.primary },
  qNumber: { fontWeight: '700', color: Colors.primary },
  optionBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: BorderRadius.sm, marginBottom: 4, borderWidth: 1.5, borderColor: '#e5e7eb' },
  optionSelected: { borderColor: Colors.primary, backgroundColor: '#eef2ff' },
  optionText: { fontSize: 15, color: Colors.text.primary, flex: 1 },
  tfRow: { flexDirection: 'row', gap: 12 },
  tfBtn: { flex: 1, paddingVertical: 14, borderRadius: BorderRadius.sm, alignItems: 'center', borderWidth: 1.5, borderColor: '#e5e7eb' },
  tfText: { fontSize: 16, fontWeight: '600', color: Colors.text.primary },
  input: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: BorderRadius.sm, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, backgroundColor: '#fff', color: Colors.text.primary },
  inputMulti: { minHeight: 80, textAlignVertical: 'top' },
  essayWrap: { padding: Spacing.lg },
  muted: { fontSize: 14, color: Colors.text.tertiary, marginTop: 8 },
  submitBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  btn: { paddingHorizontal: Spacing.xl },
  errorText: { color: Colors.error, fontSize: 14, marginTop: 8, textAlign: 'center' },
});
