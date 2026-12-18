/**
 * Exams (/exams) — exam mode.
 *
 * Add an exam (subject + date) and the app plans a session for every day
 * until it, tracks a readiness score and counts the days down on the
 * dashboard, the widgets and the lock screen. Editing an exam saves the new
 * one and removes the old.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '@/components/AppButton';
import ExamDatePicker from '@/components/studyFlow/ExamDatePicker';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { createExam, deleteExam, listExams, studyErrorMessage } from '@/lib/studyFlow/api';
import { addDaysKey, daysLeftPhrase, formatExamDate, isValidExamDate } from '@/lib/studyFlow/examMath';
import { syncExamWidget } from '@/lib/widgets';
import type { StudyExam } from '@/lib/studyFlow/types';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function ExamsScreen() {
  useProtectedRoute();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ subject?: string; courseId?: string }>();

  const [exams, setExams] = useState<StudyExam[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<StudyExam | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [subject, setSubject] = useState(first(params.subject)?.trim() ?? '');
  const [examDate, setExamDate] = useState(() => addDaysKey(14));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await listExams();
      setExams(list);
      setLoadError(null);
      if (list.length === 0) setFormOpen(true);
    } catch (e) {
      setExams([]);
      setLoadError(studyErrorMessage(e, "Couldn't load your exams. Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    // Loads from the network; state is set when the response arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const openForm = (exam: StudyExam | null) => {
    setEditing(exam);
    setSubject(exam?.subject ?? first(params.subject)?.trim() ?? '');
    setExamDate(exam?.examDate ?? addDaysKey(14));
    setFormError(null);
    setFormOpen(true);
  };

  const save = async () => {
    const name = subject.trim();
    if (!name) return setFormError('Type the subject of the exam.');
    if (!isValidExamDate(examDate)) return setFormError('Pick a date from today onwards.');
    setSaving(true);
    setFormError(null);
    try {
      const courseId = editing ? editing.courseId : first(params.courseId) || null;
      const created = await createExam({ subject: name, examDate, courseId });
      if (editing && editing.id !== created.id) await deleteExam(editing.id).catch(() => {});
      setFormOpen(false);
      setEditing(null);
      await load();
      syncExamWidget();
    } catch (e) {
      setFormError(studyErrorMessage(e, "Couldn't save this exam. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const remove = (exam: StudyExam) => {
    Alert.alert(`Remove the ${exam.subject} exam?`, 'Its daily plan and countdown go away. Your quiz history stays.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteExam(exam.id);
          } catch {
            /* already gone */
          }
          await load();
          syncExamWidget();
        },
      },
    ]);
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/dashboard'));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={26} color={Colors.text.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>Exams</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loadError && <Text style={styles.error}>{loadError}</Text>}

        {(exams ?? []).map((exam) => (
          <View key={exam.id} style={styles.card} testID={`exam-${exam.id}`}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {exam.subject}
                </Text>
                <Text style={styles.cardSub}>
                  {formatExamDate(exam.examDate)} · {daysLeftPhrase(exam.daysLeft)}
                </Text>
              </View>
              <Text style={styles.readiness}>{exam.readiness}%</Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(3, exam.readiness)}%` }]} />
            </View>
            <Text style={styles.cardSub}>Readiness: half how much you have covered, half how you scored lately.</Text>

            {exam.plan.slice(0, 3).map((day, i) => (
              <View key={day.date} style={styles.planRow}>
                <Text style={styles.planWhen}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatExamDate(day.date)}</Text>
                <Text style={styles.planTitle} numberOfLines={1}>
                  {i === 0 && exam.today ? exam.today.title : day.title}
                </Text>
                <Text style={styles.planMin}>{i === 0 && exam.today?.done ? 'done' : `${day.minutes} min`}</Text>
              </View>
            ))}

            {exam.today && !exam.today.done && (
              <AppButton
                title={`Start today's ${exam.today.minutes} min`}
                onPress={() => router.push({ pathname: '/study-lock', params: { goal: 'exam', examId: exam.id } } as any)}
                style={styles.cardCta}
              />
            )}
            <View style={styles.cardActions}>
              <Pressable onPress={() => openForm(exam)} hitSlop={8} accessibilityRole="button" testID={`exam-edit-${exam.id}`}>
                <Text style={styles.link}>Edit</Text>
              </Pressable>
              <Pressable onPress={() => remove(exam)} hitSlop={8} accessibilityRole="button" testID={`exam-remove-${exam.id}`}>
                <Text style={[styles.link, styles.linkDanger]}>Remove</Text>
              </Pressable>
            </View>
          </View>
        ))}

        {formOpen ? (
          <View style={styles.card} testID="exam-form">
            <Text style={styles.cardTitle}>{editing ? 'Edit exam' : 'Add an exam'}</Text>
            <Text style={styles.label}>Subject</Text>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="e.g. Chemistry"
              placeholderTextColor={Colors.text.tertiary}
              style={styles.input}
              maxLength={80}
              autoCapitalize="words"
              returnKeyType="done"
              testID="exam-subject-input"
            />
            <Text style={styles.label}>Exam date</Text>
            <ExamDatePicker value={examDate} onChange={setExamDate} />
            {formError && <Text style={styles.error}>{formError}</Text>}
            <AppButton title={editing ? 'Save changes' : 'Save exam'} onPress={save} loading={saving} style={styles.cardCta} testID="exam-save" />
            {(exams?.length ?? 0) > 0 && (
              <AppButton title="Cancel" variant="secondary" onPress={() => setFormOpen(false)} style={styles.cancel} />
            )}
          </View>
        ) : (
          exams != null && <AppButton title="Add an exam" variant="secondary" onPress={() => openForm(null)} testID="exam-add" />
        )}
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
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: 6,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cardTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 18, color: Colors.text.primary },
  cardSub: { fontFamily: 'Syne_400Regular', fontSize: 13, lineHeight: 19, color: Colors.text.secondary },
  readiness: { fontFamily: 'Urbanist_700Bold', fontSize: 22, color: Colors.primary },
  bar: { height: 10, borderRadius: 5, backgroundColor: Colors.ui.border, overflow: 'hidden', marginTop: 4 },
  barFill: { height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.ui.divider,
  },
  planWhen: { width: 86, fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.tertiary },
  planTitle: { flex: 1, fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.primary },
  planMin: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.secondary },
  cardCta: { alignSelf: 'stretch', marginTop: Spacing.sm },
  cancel: { alignSelf: 'stretch', marginTop: Spacing.sm },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.lg, marginTop: Spacing.sm },
  link: { fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.primary, textDecorationLine: 'underline' },
  linkDanger: { color: Colors.error },
  label: { fontFamily: 'Urbanist_700Bold', fontSize: 14, color: Colors.text.primary, marginTop: Spacing.sm },
  input: {
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    backgroundColor: Colors.background.primary,
  },
  error: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.error, marginVertical: Spacing.sm },
});
