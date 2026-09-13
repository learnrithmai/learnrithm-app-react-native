/**
 * Assignment Detail — Professor Jerry question-based flow.
 * Fetches questions, renders by type (MCQ / true_false / numeric / short_answer),
 * collects answers, submits, polls for deterministic grade, shows results.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  assignmentApi,
  Assignment as ApiAssignment,
  AssignmentQuestion,
} from '@/lib/api/client';
import { Colors, Spacing, BorderRadius, Typography } from '@/styles/theme';

const REASON_HUMAN: Record<string, string> = {
  PERSISTENT_WEAKNESS: "I noticed you've been finding this topic a bit tricky lately, so I made this one specially for you.",
  RECENT_FAILURE: "You had some trouble with this recently — this will help it click.",
  SPACED_REVIEW: "It's been a while since you practiced this. Let's make sure it stuck.",
  REINFORCEMENT: "A bit more practice and this will really lock in.",
  MASTERY_CHALLENGE: "You're doing great with this topic — here's a challenge to push you further.",
  DIAGNOSTIC: "I want to see where you are with this topic.",
};

export default function AssignmentDetailScreen() {
  const { assignmentId } = useLocalSearchParams<{ assignmentId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [assignment, setAssignment] = useState<ApiAssignment | null>(null);
  const [questions, setQuestions] = useState<AssignmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [grade, setGrade] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!assignmentId) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, questionsRes] = await Promise.all([
        assignmentApi.getAssignment(assignmentId),
        assignmentApi.getAssignmentQuestions(assignmentId).catch(() => ({ success: false, questions: [] })),
      ]);
      setAssignment(detailRes.assignment);
      setQuestions(questionsRes.questions || []);
      if (detailRes.assignment?.grade) setGrade(detailRes.assignment.grade);
    } catch (e: any) {
      setError(e.message || 'Failed to load assignment');
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => { loadData(); }, [loadData]);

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
      setError(e.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  const setAnswer = (qid: string, val: string) => setAnswers(prev => ({ ...prev, [qid]: val }));

  // ─── Loading ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[S.wrap, S.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={S.muted}>Loading assignment...</Text>
      </View>
    );
  }

  if (error || !assignment) {
    return (
      <View style={[S.wrap, S.center]}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.error} />
        <Text style={S.errorText}>{error || 'Assignment not found'}</Text>
        <TouchableOpacity style={S.btn} onPress={() => router.back()}>
          <Text style={S.btnText}>Go Back</Text>
        </TouchableOpacity>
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
          <TouchableOpacity onPress={() => router.back()} style={S.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="arrow-back" size={22} color={Colors.text.primary} />
          </TouchableOpacity>
          <Text style={S.title}>{assignment.title}</Text>
          {assignment.courseSubject ? (
            <Text style={S.subject}>{assignment.courseSubject}</Text>
          ) : null}
          <View style={S.metaRow}>
            {assignment.estimatedMinutes ? (
              <View style={S.chip}><Ionicons name="time-outline" size={14} color={Colors.muted} /><Text style={S.chipText}>~{assignment.estimatedMinutes} min</Text></View>
            ) : null}
            {assignment.difficulty ? (
              <View style={S.chip}><Ionicons name="bar-chart-outline" size={14} color={Colors.muted} /><Text style={S.chipText}>{assignment.difficulty}</Text></View>
            ) : null}
            <View style={S.chip}><Ionicons name="calendar-outline" size={14} color={Colors.muted} /><Text style={S.chipText}>Due {new Date(assignment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text></View>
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
                      onPress={() => setAnswer(q.id, opt)}
                    >
                      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={selected ? Colors.primary : Colors.muted} />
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
                          onPress={() => setAnswer(q.id, val)}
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
      </ScrollView>

      {/* ─── Submit bar ─── */}
      {!isGraded ? (
        <View style={[S.submitBar, { paddingBottom: insets.bottom + Spacing.sm }]}>
          {submitting ? (
            <View style={S.submittingRow}>
              <ActivityIndicator color={Colors.primary} />
              <Text style={S.muted}>Grading...</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[S.btn, (!allAnswered && questions.length > 0) && S.btnDisabled]}
              disabled={!allAnswered && questions.length > 0}
              onPress={handleSubmit}
            >
              <Text style={S.btnText}>Submit Assignment</Text>
            </TouchableOpacity>
          )}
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
  title: { ...Typography.heading2, marginBottom: 4 },
  instructionsCard: { backgroundColor: '#eef2ff', borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md },
  instructionsLabel: { fontSize: 12, fontWeight: '700', color: Colors.primary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  instructionsText: { fontSize: 15, lineHeight: 22, color: Colors.text.primary },
  instructionsHint: { fontSize: 12, color: Colors.muted, marginTop: 8 },
  subject: { fontSize: 14, color: Colors.muted, marginBottom: 12 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f3f4f6', paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.sm },
  chipText: { fontSize: 12, color: Colors.muted },
  reasonCard: { margin: Spacing.lg, padding: Spacing.md, backgroundColor: '#eef2ff', borderRadius: BorderRadius.md },
  reasonLabel: { fontSize: 12, fontWeight: '700', color: '#4f46e5', marginBottom: 6, textTransform: 'uppercase' },
  reasonText: { fontSize: 15, color: '#3730a3', lineHeight: 21 },
  gradeCard: { margin: Spacing.lg, padding: Spacing.lg, backgroundColor: '#fff', borderRadius: BorderRadius.lg, alignItems: 'center' },
  scoreLabel: { fontSize: 12, fontWeight: '600', color: Colors.muted, textTransform: 'uppercase', marginBottom: 4 },
  scoreText: { fontSize: 18, fontWeight: '600', color: Colors.text, marginBottom: 16 },
  scorePct: { fontSize: 48, fontWeight: '800', marginBottom: 4 },
  feedbackSection: { alignSelf: 'stretch', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  feedbackTitle: { fontSize: 14, fontWeight: '700', color: Colors.text, marginBottom: 10 },
  feedbackItem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  feedbackText: { fontSize: 14, color: Colors.text, flex: 1 },
  detailedFeedback: { fontSize: 15, color: Colors.text, lineHeight: 22 },
  qrItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, alignSelf: 'stretch' },
  qrText: { fontSize: 14, color: Colors.muted, flex: 1 },
  questionsWrap: { padding: Spacing.lg, gap: 16 },
  questionCard: { backgroundColor: '#fff', borderRadius: BorderRadius.md, padding: Spacing.md },
  qPrompt: { fontSize: 16, fontWeight: '500', marginBottom: 12, lineHeight: 22, color: Colors.text },
  qNumber: { fontWeight: '700', color: Colors.primary },
  optionBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: BorderRadius.sm, marginBottom: 4, borderWidth: 1.5, borderColor: '#e5e7eb' },
  optionSelected: { borderColor: Colors.primary, backgroundColor: '#eef2ff' },
  optionText: { fontSize: 15, color: Colors.text, flex: 1 },
  tfRow: { flexDirection: 'row', gap: 12 },
  tfBtn: { flex: 1, paddingVertical: 14, borderRadius: BorderRadius.sm, alignItems: 'center', borderWidth: 1.5, borderColor: '#e5e7eb' },
  tfText: { fontSize: 16, fontWeight: '600', color: Colors.text },
  input: { borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: BorderRadius.sm, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, backgroundColor: '#fff', color: Colors.text },
  inputMulti: { minHeight: 80, textAlignVertical: 'top' },
  essayWrap: { padding: Spacing.lg },
  muted: { fontSize: 14, color: Colors.muted, marginTop: 8 },
  submitBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  submittingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 14 },
  btn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: BorderRadius.md, alignItems: 'center' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  errorText: { color: Colors.error, fontSize: 14, marginTop: 8, textAlign: 'center' },
});
