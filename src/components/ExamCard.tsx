/**
 * ExamCard — exam mode on the dashboard.
 *
 * With an exam: "Chemistry exam in 12 days", the readiness score once (beside
 * the bar), and "Today: 25 min";
 * tapping starts today's planned session. Without one: a quiet "add your
 * exam" row. It also keeps the widgets' exam countdown fresh, saves an exam
 * picked during onboarding, and opens the first session once when the student
 * chose "start now" there.
 */
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { getStudyToday } from '@/lib/studyFlow/api';
import { examCountdownLine } from '@/lib/studyFlow/examMath';
import { readinessValue } from '@/lib/studyFlow/copy';
import { consumeStartNowIntent, flushPendingExam } from '@/lib/studyFlow/onboardingCarryOver';
import { syncExamWidget } from '@/lib/widgets';
import type { StudyToday } from '@/lib/studyFlow/types';

export default function ExamCard() {
  const router = useRouter();
  const [today, setToday] = useState<StudyToday | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        try {
          await flushPendingExam();
          const data = await getStudyToday();
          if (!alive) return;
          setToday(data);
          syncExamWidget(data);
          if (await consumeStartNowIntent()) {
            if (!alive) return;
            router.push({
              pathname: '/study-lock',
              params: data.exam ? { goal: 'exam', examId: data.exam.id } : {},
            } as any);
          }
        } catch {
          /* offline or an older backend: the card simply stays as it was */
        }
      })();
      return () => {
        alive = false;
      };
    }, [router])
  );

  const exam = today?.exam ?? null;
  const session = today?.session ?? null;

  if (!exam) {
    return (
      <Pressable
        style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
        onPress={() => router.push('/exams' as any)}
        accessibilityRole="button"
        accessibilityLabel="Add an exam. Get a daily plan and a readiness score."
        testID="exam-card-add"
      >
        <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
        <Text style={styles.addText}>Exam coming up? Add it for a daily plan</Text>
        <Ionicons name="chevron-forward" size={18} color={Colors.text.tertiary} />
      </Pressable>
    );
  }

  // Null or 0 means there is nothing behind the score yet: say so, don't show 0%.
  const readiness = readinessValue(exam.readiness) ?? 0;
  const scored = readiness > 0;
  const todayLine = !session ? '' : session.done ? 'Today: done' : `Today: ${session.minutes} min · ${session.title}`;
  const start = () =>
    router.push({ pathname: '/study-lock', params: { goal: 'exam', examId: exam.id } } as any);

  return (
    <View style={styles.card} testID="exam-card">
      <Pressable
        onPress={start}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${examCountdownLine(exam)}. ${scored ? `Readiness ${readiness} percent` : 'Readiness not scored yet'}. ${todayLine}`}
      >
        <View style={styles.headRow}>
          <Text style={styles.title} numberOfLines={1}>
            {examCountdownLine(exam)}
          </Text>
          {scored ? <Text style={styles.readiness}>{readiness}%</Text> : null}
        </View>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.max(3, readiness)}%` }]} />
        </View>
        <Text style={styles.sub} numberOfLines={1}>
          {scored ? 'Exam readiness' : 'Readiness not scored yet'}
          {todayLine ? ` · ${todayLine}` : ''}
        </Text>
        {session && !session.done && (
          <View style={styles.cta}>
            <Ionicons name="lock-closed" size={14} color="#FFFFFF" />
            <Text style={styles.ctaText}>{`Start today's ${session.minutes} min`}</Text>
          </View>
        )}
      </Pressable>
      <Pressable
        onPress={() => router.push('/exams' as any)}
        hitSlop={8}
        style={styles.manage}
        accessibilityRole="button"
        accessibilityLabel="Manage exams"
        testID="exam-card-manage"
      >
        <Text style={styles.manageText}>Edit exams</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  main: { gap: 6 },
  pressed: { opacity: 0.85 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1, fontFamily: 'Urbanist_700Bold', fontSize: 17, color: Colors.text.primary },
  readiness: { fontFamily: 'Urbanist_700Bold', fontSize: 17, color: Colors.primary },
  bar: { height: 10, borderRadius: 5, backgroundColor: Colors.ui.border, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  sub: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    marginTop: 4,
  },
  ctaText: { fontFamily: 'Urbanist_700Bold', fontSize: 13, color: '#FFFFFF' },
  manage: { alignSelf: 'flex-end', marginTop: 4 },
  manageText: { fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.tertiary, textDecorationLine: 'underline' },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  addText: { flex: 1, fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.primary },
});
