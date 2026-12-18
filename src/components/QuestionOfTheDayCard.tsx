/**
 * QuestionOfTheDayCard
 *
 * One multiple-choice question a day, picked from what the student got wrong
 * (or their current course). Same endpoints as the push action and the
 * widgets, so an answer given anywhere shows up here: the card re-reads the
 * server on focus. Renders nothing when there is no question yet.
 *
 * JS-only and self-contained (src/lib/qotd + this file): no native module.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import { useUserProgress } from '@/hooks/useUserProgress';
import { LETTERS, streakLine } from '@/lib/qotd/copy';
import { fetchQotd, loadQotdState, localDayKey, onQotdChange, submitQotdAnswer } from '@/lib/qotd/store';
import type { QotdState } from '@/lib/qotd/types';

const GREEN = '#059669';
const AMBER = '#B45309';

export default function QuestionOfTheDayCard() {
  const { refresh } = useUserProgress();
  const [state, setState] = useState<QotdState | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    // Answers given from a notification / widget while the app is open.
    const off = onQotdChange((next) => {
      if (mounted.current) setState(next);
    });
    return () => {
      mounted.current = false;
      off();
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const stored = await loadQotdState();
      if (mounted.current && stored && stored.dayKey === localDayKey()) setState(stored);
      const fresh = await fetchQotd({ force: true });
      if (mounted.current) setState(fresh);
    } catch {
      // Offline / signed out: keep whatever is stored for today, else hide.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const answer = useCallback(
    async (index: number) => {
      if (!state || state.result || pending !== null) return;
      setPending(index);
      setFailed(false);
      try {
        const { state: next } = await submitQotdAnswer(state.question.id, index);
        if (mounted.current) setState(next);
        refresh().catch(() => {}); // XP + streak everywhere
      } catch {
        if (mounted.current) setFailed(true);
      } finally {
        if (mounted.current) setPending(null);
      }
    },
    [state, pending, refresh]
  );

  if (!state || state.question.options.length !== 4) return null;
  const { question, result } = state;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Question of the day</Text>
        {question.topic ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {question.topic}
          </Text>
        ) : null}
      </View>
      <View style={styles.card}>
        <Text style={styles.question}>{question.question}</Text>

        {question.options.map((option, index) => {
          const isCorrect = result ? index === result.correctIndex : false;
          const isWrongPick = result ? index === result.answerIndex && !result.correct : false;
          return (
            <Pressable
              key={index}
              disabled={Boolean(result) || pending !== null}
              onPress={() => answer(index)}
              accessibilityRole="button"
              accessibilityLabel={`Answer ${LETTERS[index]}: ${option}`}
              accessibilityState={{ disabled: Boolean(result), selected: isCorrect || isWrongPick }}
              style={({ pressed }) => [
                styles.option,
                isCorrect && styles.optionCorrect,
                isWrongPick && styles.optionWrong,
                pressed && !result && styles.optionPressed,
              ]}
            >
              <Text style={[styles.letter, isCorrect && { color: GREEN }, isWrongPick && { color: AMBER }]}>
                {LETTERS[index]}
              </Text>
              <Text style={styles.optionText}>{option}</Text>
              {pending === index ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
              {isCorrect ? <Ionicons name="checkmark-circle" size={20} color={GREEN} /> : null}
              {isWrongPick ? <Ionicons name="close-circle" size={20} color={AMBER} /> : null}
            </Pressable>
          );
        })}

        {failed ? <Text style={styles.error}>{"Couldn't send your answer. Check your connection and try again."}</Text> : null}

        {result ? (
          <View style={styles.result}>
            <Text style={[styles.verdict, { color: result.correct ? GREEN : AMBER }]}>
              {result.correct ? 'Correct!' : `Not quite — it was ${LETTERS[result.correctIndex] ?? ''}.`}
              {result.streakDays > 0 ? `  🔥 ${streakLine(result.streakDays)}` : ''}
              {result.xpAwarded > 0 ? `  +${result.xpAwarded} XP` : ''}
            </Text>
            {result.explanation ? <Text style={styles.explanation}>{result.explanation}</Text> : null}
            <Text style={styles.footnote}>A new question arrives tomorrow.</Text>
          </View>
        ) : (
          <Text style={styles.footnote}>Answering keeps your streak for today.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: Spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
    flexShrink: 1,
    marginLeft: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
  },
  question: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.xs,
  },
  optionPressed: {
    borderColor: Colors.primary,
  },
  optionCorrect: {
    borderColor: GREEN,
    backgroundColor: '#ECFDF5',
  },
  optionWrong: {
    borderColor: AMBER,
    backgroundColor: '#FFFBEB',
  },
  letter: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    width: 22,
    fontWeight: '800',
    color: Colors.primary,
  },
  optionText: {
    ...Typography.body,
    flex: 1,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
  },
  result: {
    marginTop: Spacing.sm,
  },
  verdict: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
  },
  explanation: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
    marginTop: Spacing.xs,
  },
  footnote: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
  },
  error: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.error,
    marginTop: Spacing.sm,
  },
});
