/**
 * The three working phases of a guided study session and its summary:
 *   LearnPhase    — the lesson (existing lesson renderer), the questions the
 *                   student missed before, or short key points
 *   QuestionPhase — the shared quiz question surface. Practice shows Kito's
 *                   explanation after each answer; the exit quiz gives no
 *                   feedback until the server has graded it.
 *   SessionSummary — what was learnt, the score, XP, readiness, what's next.
 * The screen (src/app/study-lock.tsx) owns the state; these only render.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '@/components/AppButton';
import Mascot from '@/components/mascot/Mascot';
import { MarkdownMathRenderer } from '@/components/MarkdownMathRenderer';
import { QuizQuestionExperience } from '@/components/quiz/QuizQuestionExperience';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import {
  failLockNote,
  focusedLine,
  focusedMinutesOf,
  lessonLabel,
  nextIsRepeat,
  passMarkLine,
  passUnlockLine,
  plural,
  proveIntro,
  readinessValue,
  type Enforcement,
} from '@/lib/studyFlow/copy';
import type { StudyLearn, StudyQuestion, StudySummary } from '@/lib/studyFlow/types';

// ─── Learn ───────────────────────────────────────────────────────────────────

/** The stored theory of the planned lesson, via the endpoint the lesson screen uses. */
async function loadLessonTheory(learn: StudyLearn): Promise<string> {
  if (learn.kind !== 'lesson' || !learn.courseId) return '';
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { quizApi } = require('@/lib/api/client');
  const res = await quizApi.getCourseTopics(learn.courseId);
  const topics: any[] = Array.isArray(res?.topics) ? res.topics : [];
  const wanted = (learn.lessonTitle ?? '').trim().toLowerCase();
  const hit =
    topics.find((t) => Number(t.moduleIndex) === learn.moduleIndex && Number(t.lessonIndex) === learn.lessonIndex) ??
    topics.find((t) => String(t.title ?? '').trim().toLowerCase() === wanted);
  return typeof hit?.theory === 'string' ? hit.theory : '';
}

export function LearnPhase({ learn, title, onDone }: { learn: StudyLearn; title: string; onDone: () => void }) {
  const [theory, setTheory] = useState<string | null>(learn.kind === 'lesson' ? null : '');

  useEffect(() => {
    if (learn.kind !== 'lesson') return;
    let alive = true;
    loadLessonTheory(learn)
      .then((t) => alive && setTheory(t))
      .catch(() => alive && setTheory(''));
    return () => {
      alive = false;
    };
  }, [learn]);

  return (
    <View testID="study-flow-learn">
      <Text style={styles.kicker}>LEARN · ABOUT {learn.estimatedMinutes} MIN</Text>
      <Text style={styles.title}>{learn.kind === 'lesson' ? lessonLabel(learn.lessonNumber, title) : title}</Text>

      {learn.kind === 'lesson' &&
        (theory === null ? (
          <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : theory.trim() ? (
          <MarkdownMathRenderer content={theory} />
        ) : learn.summary ? (
          <MarkdownMathRenderer content={learn.summary} />
        ) : (
          <Text style={styles.body}>
            {"This lesson's notes are not written yet. Work through the practice questions: each one comes with an explanation."}
          </Text>
        ))}

      {learn.kind === 'review' && (
        <>
          {learn.summary ? <Text style={styles.body}>{learn.summary}</Text> : null}
          {(learn.cards ?? []).map((card, i) => (
            <View key={i} style={styles.card}>
              <Text style={styles.cardQuestion}>{card.question}</Text>
              {card.yourAnswer ? (
                <View style={styles.answerRow}>
                  <Ionicons name="close-circle" size={18} color={Colors.error} />
                  <Text style={styles.answerText}>You said: {card.yourAnswer}</Text>
                </View>
              ) : null}
              <View style={styles.answerRow}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.secondary} />
                <Text style={[styles.answerText, styles.answerRight]}>{card.correctAnswer}</Text>
              </View>
              {card.explanation ? <Text style={styles.cardExplanation}>{card.explanation}</Text> : null}
            </View>
          ))}
        </>
      )}

      {learn.kind === 'notes' && (
        <>
          {learn.summary ? <Text style={styles.body}>{learn.summary}</Text> : null}
          {(learn.keyPoints ?? []).map((point, i) => (
            <View key={i} style={styles.pointRow}>
              <View style={styles.pointDot}>
                <Text style={styles.pointNumber}>{i + 1}</Text>
              </View>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
        </>
      )}

      <AppButton title="Got it, practise" onPress={onDone} style={styles.cta} testID="study-flow-learn-done" />
    </View>
  );
}

// ─── Practise / Prove ────────────────────────────────────────────────────────

interface QuestionPhaseProps {
  mode: 'practise' | 'prove';
  questions: StudyQuestion[];
  index: number;
  answers: (number | null)[];
  onAnswer: (index: number) => void;
  onNext: () => void;
  /** What passing the exit quiz ends on this device (drives the wording). */
  enforcement?: Enforcement;
  /** Share of exit-quiz answers needed to pass (0-1). */
  passMark?: number;
  /** True when an exit quiz follows practice (the last button says so). */
  proveFollows?: boolean;
  /** The feedback card was laid out: the screen scrolls it into view. */
  onFeedbackLayout?: () => void;
}

export function QuestionPhase({
  mode,
  questions,
  index,
  answers,
  onAnswer,
  onNext,
  enforcement = 'none',
  passMark,
  proveFollows = true,
  onFeedbackLayout,
}: QuestionPhaseProps) {
  const question = questions[index];
  if (!question) return null;
  const selected = answers[index] ?? null;
  const practise = mode === 'practise';
  const correctIndex = practise ? question.correctIndex ?? -1 : -1;
  const last = index >= questions.length - 1;
  // Correct answers in a row up to this question (drives the feedback copy).
  let streak = 0;
  if (practise) {
    for (let i = index; i >= 0 && answers[i] != null && answers[i] === questions[i].correctIndex; i--) streak++;
  }

  return (
    <View testID={`study-flow-${mode}`}>
      <Text style={styles.kicker}>
        {practise ? 'PRACTISE' : 'PROVE IT · EXIT QUIZ'} · {index + 1} OF {questions.length}
      </Text>
      {!practise && index === 0 && selected == null ? (
        <Text style={styles.body}>{proveIntro(enforcement, passMark)}</Text>
      ) : null}
      <QuizQuestionExperience
        // Remount per question so the feedback sheet's animation state resets.
        key={`${mode}-${question.id}`}
        question={{
          question: question.question,
          options: question.options,
          correctAnswer: correctIndex,
          explanation: question.explanation ?? '',
          points: 0,
        }}
        questionIndex={index}
        totalQuestions={questions.length}
        selectedAnswer={selected}
        showFeedback={practise && selected != null}
        isCorrect={practise && selected === correctIndex}
        streak={streak}
        onSelectAnswer={onAnswer}
        onNext={onNext}
        isLastQuestion={last}
        enableVibration={practise}
        feedbackPlacement="inline"
        hidePoints
        nextLabel={last ? (proveFollows ? 'Go to the exit quiz' : 'Finish practice') : 'Next question'}
        onFeedbackLayout={onFeedbackLayout}
      />
      {!practise && selected != null ? (
        <AppButton title={last ? 'Finish exit quiz' : 'Next question'} onPress={onNext} style={styles.cta} testID="study-flow-prove-next" />
      ) : null}
    </View>
  );
}

// ─── Summary ─────────────────────────────────────────────────────────────────

interface SummaryProps {
  summary: StudySummary;
  /** Share of exit-quiz answers needed to pass (0-1), from the plan. */
  passMark?: number;
  /** What the lock enforced on this device for this session. */
  enforcement?: Enforcement;
  /** "4:12" while a failed quiz keeps the lock running; null once it is off. */
  lockCountdown: string | null;
  /** Plan the same goal again (a fresh exit quiz). Null when it can't be offered. */
  onRetry: (() => void) | null;
  onShare: () => void;
  onNext: (() => void) | null;
  onDone: () => void;
}

export function SessionSummary({ summary, passMark, enforcement = 'none', lockCountdown, onRetry, onShare, onNext, onDone }: SummaryProps) {
  const review = Array.isArray(summary.review) ? summary.review : [];
  const learnt = Array.isArray(summary.learnt) ? summary.learnt : [];
  const missed = review.filter((r) => r.yourIndex !== r.correctIndex);
  const graded = !summary.gaveUp && summary.proveTotal > 0;
  const failed = graded && !summary.passed;
  const heading = summary.gaveUp ? 'Session ended' : summary.passed ? 'You proved it' : failed ? 'Not passed yet' : 'Session complete';
  const repeat = nextIsRepeat(summary);
  const next = repeat ? null : summary.nextSession;
  const readiness = summary.readiness ?? null;
  const before = readiness ? readinessValue(readiness.before) : null;
  const after = readiness ? readinessValue(readiness.after) : null;
  const daysLeft = readiness && Number.isFinite(Number(readiness.daysLeft)) ? Number(readiness.daysLeft) : null;

  return (
    <View testID="study-flow-summary">
      <View style={styles.center}>
        <Mascot mood={summary.passed ? 'cheer' : failed ? 'sad' : 'idle'} size={130} />
        <Text style={styles.heroTitle} testID={failed ? 'study-flow-summary-failed' : 'study-flow-summary-heading'}>
          {heading}
        </Text>
        <Text style={styles.heroBody}>
          {summary.gaveUp
            ? 'You stopped early, so this one earns no XP. The plan is still here when you are ready.'
            : `${summary.title} · ${focusedLine(focusedMinutesOf(summary))}.`}
        </Text>
        {graded && (
          <View style={[styles.verdict, summary.passed ? styles.verdictPass : styles.verdictFail]} testID="study-flow-verdict">
            <Ionicons
              name={summary.passed ? 'checkmark-circle' : 'close-circle'}
              size={22}
              color={summary.passed ? Colors.secondary : Colors.error}
            />
            <View style={styles.verdictText}>
              <Text style={[styles.verdictTitle, { color: summary.passed ? Colors.secondaryDark : Colors.error }]}>
                {summary.passed ? 'Passed' : 'Not passed'} · {summary.proveCorrect} of {summary.proveTotal} right
              </Text>
              <Text style={styles.cardExplanation}>{passMarkLine(summary.proveTotal, passMark)}</Text>
            </View>
          </View>
        )}
        {summary.xp > 0 && (
          <View style={styles.xpPill}>
            <Ionicons name="flash" size={18} color={Colors.warningDark} />
            <Text style={styles.xpPillText}>+{summary.xp} XP</Text>
          </View>
        )}
        {summary.passed ? (
          <Text style={styles.note} testID="study-flow-unlock-note">
            {passUnlockLine(enforcement)}
          </Text>
        ) : failed && lockCountdown ? (
          <Text style={styles.note} testID="study-flow-lock-note">
            {failLockNote(enforcement, lockCountdown)}
          </Text>
        ) : null}
      </View>

      {failed && onRetry ? (
        <AppButton title="Retry the quiz" onPress={onRetry} style={styles.cta} testID="study-flow-retry-quiz" />
      ) : null}

      {learnt.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardHeading}>{failed ? 'What you did' : 'What you learnt'}</Text>
          {learnt.map((line, i) => {
            // The exit-quiz line is a result, not an achievement: no green tick on a fail.
            const quizLine = /^exit quiz/i.test(line);
            const bad = failed && quizLine;
            return (
              <View key={i} style={styles.answerRow}>
                <Ionicons
                  name={bad ? 'close-circle' : failed ? 'ellipse' : 'checkmark-circle'}
                  size={bad || !failed ? 18 : 8}
                  color={bad ? Colors.error : failed ? Colors.text.tertiary : Colors.secondary}
                  style={!bad && failed ? styles.dot : undefined}
                />
                <Text style={styles.answerText}>{line}</Text>
              </View>
            );
          })}
          {!summary.gaveUp && summary.streakDays > 0 && (
            <View style={styles.answerRow}>
              <Ionicons name="flame" size={18} color={Colors.warningDark} />
              <Text style={styles.answerText}>
                {summary.streakDays}-day streak. Today counts.
              </Text>
            </View>
          )}
        </View>
      )}

      {readiness && (
        <View style={styles.card}>
          <Text style={styles.cardHeading}>
            {readiness.subject} exam readiness
          </Text>
          {after == null ? (
            <Text style={styles.cardExplanation}>Not scored yet. It fills in as you finish sessions.</Text>
          ) : (
            <>
              <Text style={styles.readiness}>{before == null || before === after ? `${after}%` : `${before}% → ${after}%`}</Text>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${Math.max(3, after)}%` }]} />
              </View>
            </>
          )}
          {daysLeft != null && (
            <Text style={styles.cardExplanation}>
              {daysLeft <= 0 ? 'The exam is today. Good luck.' : `${plural(daysLeft, 'day')} to go.`}
            </Text>
          )}
        </View>
      )}

      {missed.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardHeading}>Worth another look</Text>
          {missed.map((r, i) => (
            <View key={i} style={styles.missed}>
              <Text style={styles.cardQuestion}>{r.question}</Text>
              <View style={styles.answerRow}>
                <Ionicons name="close-circle" size={18} color={Colors.error} />
                <Text style={styles.answerText}>
                  {r.yourIndex != null && r.options?.[r.yourIndex] != null ? `You said: ${r.options[r.yourIndex]}` : 'You did not answer'}
                </Text>
              </View>
              <View style={styles.answerRow}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.secondary} />
                <Text style={[styles.answerText, styles.answerRight]}>Right answer: {r.options?.[r.correctIndex] ?? ''}</Text>
              </View>
              {r.explanation ? <Text style={styles.cardExplanation}>{r.explanation}</Text> : null}
            </View>
          ))}
          {summary.reviewScheduled && (
            <Text style={styles.cardExplanation}>Kito will bring these back tomorrow, in 3 days and in a week.</Text>
          )}
        </View>
      )}

      {next && (
        <View style={styles.card}>
          <Text style={styles.cardHeading}>{next.when === 'tomorrow' ? "Tomorrow's session" : 'Up next'}</Text>
          <Text style={styles.answerText}>
            {next.title} · {next.minutes} min
          </Text>
        </View>
      )}

      {next && next.when !== 'tomorrow' && onNext ? (
        <AppButton
          title="Start the next one"
          variant={failed && onRetry ? 'secondary' : 'primary'}
          onPress={onNext}
          style={failed && onRetry ? styles.ctaSecond : styles.cta}
          testID="study-flow-next"
        />
      ) : null}
      {!summary.gaveUp && !failed && (
        <AppButton title="Share" variant="secondary" onPress={onShare} style={styles.ctaSecond} testID="study-flow-share" />
      )}
      <AppButton title="Done" variant="secondary" onPress={onDone} style={styles.ctaSecond} testID="study-flow-done" />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  kicker: { fontFamily: 'Syne_500Medium', fontSize: 12, letterSpacing: 0.6, color: Colors.primary, marginBottom: Spacing.xs },
  title: { fontFamily: 'Urbanist_700Bold', fontSize: 24, lineHeight: 30, color: Colors.text.primary, marginBottom: Spacing.md },
  body: { fontFamily: 'Syne_400Regular', fontSize: 15, lineHeight: 22, color: Colors.text.secondary, marginBottom: Spacing.md },
  loader: { marginVertical: Spacing.xl },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginTop: Spacing.md,
    gap: 6,
  },
  cardHeading: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  cardQuestion: { fontFamily: 'Urbanist_700Bold', fontSize: 15, lineHeight: 21, color: Colors.text.primary },
  cardExplanation: { fontFamily: 'Syne_400Regular', fontSize: 13, lineHeight: 19, color: Colors.text.secondary },
  answerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  answerText: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 14, lineHeight: 20, color: Colors.text.primary },
  answerRight: { fontFamily: 'Syne_500Medium' },
  missed: { gap: 4, paddingTop: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.ui.divider },
  pointRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  pointDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointNumber: { fontFamily: 'Urbanist_700Bold', fontSize: 13, color: Colors.primaryDark },
  pointText: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 15, lineHeight: 22, color: Colors.text.primary },
  heroTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 28, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.md },
  heroBody: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  // Same tints as the quiz feedback sheet.
  verdictPass: { backgroundColor: '#E9F6EE', borderColor: '#BFE3CD' },
  verdictFail: { backgroundColor: '#FDECEE', borderColor: '#F6C6CB' },
  verdictText: { flex: 1, gap: 2 },
  verdictTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 17 },
  dot: { width: 18, textAlign: 'center', marginTop: 6 },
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
  xpPillText: { fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.warningDark },
  note: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, textAlign: 'center', marginTop: Spacing.sm },
  readiness: { fontFamily: 'Urbanist_700Bold', fontSize: 22, color: Colors.primary },
  bar: { height: 10, borderRadius: 5, backgroundColor: Colors.ui.border, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  cta: { alignSelf: 'stretch', marginTop: Spacing.lg },
  ctaSecond: { alignSelf: 'stretch', marginTop: Spacing.sm },
});
