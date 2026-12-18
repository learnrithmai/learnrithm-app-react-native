/**
 * https://app.learnrithm.com/challenge/<id> (universal link) or
 * learnrithm://challenge/<id> opened in the installed app: a friend's quiz
 * challenge, and the "rematch" after taking one in the App Clip.
 *
 * Same questions as the challenger answered. The answer key stays on the
 * server until every question is answered, then the attempt is graded there,
 * compared with the challenger and saved to this learner's quiz history.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppButton from '@/components/AppButton';
import { useAuth } from '@/context/AuthContext';
import { quizApi } from '@/lib/api/client';
import {
  challengeApi,
  challengeResultPayload,
  cleanChallengeId,
  nicknameFor,
  shareChallenge,
  type ChallengeAttempt,
  type ChallengeInfo,
} from '@/lib/growth/playLinks';
import { holdPendingRoute } from '@/services/deepLinkRouter';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

type Phase = 'loading' | 'missing' | 'intro' | 'quiz' | 'grading' | 'result';

export default function ChallengeLink() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = cleanChallengeId(params.id);
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isInitialLoading, user } = useAuth();
  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState<ChallengeInfo | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [attempt, setAttempt] = useState<ChallengeAttempt | null>(null);
  const [savedResultId, setSavedResultId] = useState<string | null>(null);
  const [gradeFailed, setGradeFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (isInitialLoading || !id) return;
    let cancelled = false;
    (async () => {
      if (!isAuthenticated) {
        await holdPendingRoute(`/challenge/${id}`);
        if (!cancelled) router.replace('/');
        return;
      }
      try {
        const c = await challengeApi.get(id);
        if (cancelled) return;
        if (!Array.isArray(c?.questions) || c.questions.length === 0) throw new Error('empty');
        setInfo(c);
        setPhase('intro');
      } catch {
        if (!cancelled) setPhase('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isAuthenticated, isInitialLoading]);

  const grade = async (given: number[] = answers) => {
    if (!info || !id) return;
    setPhase('grading');
    setGradeFailed(false);
    try {
      const result = await challengeApi.attempt(id, nicknameFor(user), given);
      setAttempt(result);
      setPhase('result');
      // History + streak/XP through the normal save; the result still shows if it fails.
      quizApi
        .saveResult(challengeResultPayload(info, given, result) as never)
        .then((saved) => {
          const rid = saved?.savedQuiz?.id ?? saved?.resultId;
          if (typeof rid === 'string' && rid) setSavedResultId(rid);
        })
        .catch((e) => console.warn('[challenge] save failed:', e));
    } catch {
      setGradeFailed(true);
    }
  };

  const pick = (option: number) => {
    if (!info) return;
    const given = [...answers];
    given[index] = option;
    setAnswers(given);
    if (index + 1 < info.questions.length) setIndex(index + 1);
    else void grade(given);
  };

  const challengeBack = async () => {
    if (!savedResultId || !attempt || !info) return;
    setSharing(true);
    await shareChallenge({ quizResultId: savedResultId, topic: info.topic, score: attempt.score, total: attempt.total });
    setSharing(false);
  };

  const pad = { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.lg };

  if (phase === 'loading' && id) {
    return (
      <View style={[styles.center, pad]}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  if (phase === 'missing' || !id || (!info && phase !== 'loading')) {
    return (
      <View style={[styles.center, pad]}>
        <Text style={styles.title}>Challenge not found</Text>
        <Text style={styles.body}>This link may have expired. Ask your friend for a new one.</Text>
        <AppButton title="Go to quizzes" onPress={() => router.replace('/quiz' as never)} style={styles.stretch} />
      </View>
    );
  }
  if (!info) return null;
  const name = info.challengerFirstName || 'Your friend';

  if (phase === 'intro') {
    return (
      <View style={[styles.center, pad]}>
        <Text style={styles.eyebrow}>QUIZ CHALLENGE</Text>
        <Text style={styles.title}>{info.title}</Text>
        <Text style={styles.body}>
          {name} scored {info.challengerScore}/{info.total}. Same {info.total} questions. Can you beat that?
        </Text>
        <AppButton title="Start challenge" onPress={() => setPhase('quiz')} style={styles.stretch} testID="challenge-start" />
        <AppButton title="Not now" variant="secondary" onPress={() => router.replace('/' as never)} style={styles.stretch} />
      </View>
    );
  }

  if (phase === 'grading') {
    return (
      <View style={[styles.center, pad]}>
        {gradeFailed ? (
          <>
            <Text style={styles.title}>{"Couldn't check your answers"}</Text>
            <Text style={styles.body}>Your answers are kept. Check your connection and try again.</Text>
            <AppButton title="Try again" onPress={() => grade()} style={styles.stretch} />
          </>
        ) : (
          <>
            <ActivityIndicator color={Colors.primary} />
            <Text style={styles.body}>Checking your answers…</Text>
          </>
        )}
      </View>
    );
  }

  if (phase === 'result' && attempt) {
    const verdict =
      attempt.score > attempt.challengerScore
        ? `You beat ${name}!`
        : attempt.score === attempt.challengerScore
          ? `You tied with ${name}`
          : `${name} wins this one`;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={[styles.scroll, pad]}>
        <Text style={styles.eyebrow}>{info.title.toUpperCase()}</Text>
        <Text style={styles.title}>{verdict}</Text>
        <Text style={styles.versus} testID="challenge-versus">
          You {attempt.score}/{attempt.total} vs {name} {attempt.challengerScore}/{attempt.total}
        </Text>
        <Text style={styles.body}>
          Rank {attempt.rank} of {attempt.players}. Saved to your quiz history.
        </Text>
        {info.questions.map((q, i) => {
          const v = attempt.perQuestion[i];
          const mine = q.options[answers[i]];
          return (
            <View key={q.index} style={styles.reviewCard}>
              <Text style={styles.reviewQuestion}>
                {i + 1}. {q.question}
              </Text>
              <Text style={[styles.reviewLine, { color: v?.correct ? Colors.secondary : Colors.error }]}>
                {v?.correct ? 'Correct' : 'Your answer'}: {mine ?? 'Skipped'}
              </Text>
              {!v?.correct && <Text style={styles.reviewLine}>Answer: {q.options[v?.correctIndex ?? -1] ?? ''}</Text>}
              {!!v?.explanation && <Text style={styles.reviewExplanation}>{v.explanation}</Text>}
            </View>
          );
        })}
        {savedResultId && (
          <AppButton title="Challenge a friend" onPress={challengeBack} loading={sharing} style={styles.stretch} />
        )}
        <AppButton title="Done" variant="secondary" onPress={() => router.replace('/quiz' as never)} style={styles.stretch} />
      </ScrollView>
    );
  }

  const q = info.questions[index];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.scroll, pad]}>
      <Text style={styles.eyebrow}>
        QUESTION {index + 1} OF {info.questions.length} · {name.toUpperCase()} GOT {info.challengerScore}/{info.total}
      </Text>
      <Text style={styles.question}>{q.question}</Text>
      {q.options.map((option, i) => (
        <TouchableOpacity
          key={`${index}-${i}`}
          style={styles.option}
          activeOpacity={0.8}
          onPress={() => pick(i)}
          accessibilityRole="button"
          testID={`challenge-option-${i}`}
        >
          <Text style={styles.optionText}>{option}</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.hint}>Answers are shown at the end.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  scroll: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    backgroundColor: Colors.background.primary,
  },
  stretch: { alignSelf: 'stretch', marginTop: Spacing.md },
  eyebrow: { fontFamily: 'Syne_700Bold', fontSize: 12, letterSpacing: 0.8, color: Colors.text.secondary },
  title: { fontFamily: 'Syne_700Bold', fontSize: 24, color: Colors.text.primary, textAlign: 'center' },
  versus: { fontFamily: 'Syne_700Bold', fontSize: 18, color: Colors.primary, textAlign: 'center' },
  body: { fontFamily: 'Syne_400Regular', fontSize: 15, color: Colors.text.secondary, textAlign: 'center' },
  question: { fontFamily: 'Syne_700Bold', fontSize: 20, color: Colors.text.primary, marginVertical: Spacing.md },
  option: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  optionText: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.primary },
  hint: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, textAlign: 'center', marginTop: Spacing.sm },
  reviewCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    gap: 2,
  },
  reviewQuestion: { fontFamily: 'Syne_700Bold', fontSize: 15, color: Colors.text.primary },
  reviewLine: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.primary },
  reviewExplanation: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },
});
