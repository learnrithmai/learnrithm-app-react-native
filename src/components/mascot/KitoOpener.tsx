/**
 * KitoOpener — Kito's first question on screens that have no chat yet
 * (Welcome, AuthChoice), so the very first ad request already carries a real
 * exchange instead of a fixed placeholder line.
 *
 *  - Kito asks "What brings you to Learnrithm?" (AI-reworded via
 *    POST /onboarding-chat/opener kind 'step'; the plain question if that
 *    fails) with four tap answers.
 *  - Until the student taps, the dock sends Kito's question as the opening
 *    assistant turn (setFlowOpener). A tap records the answer in the signup
 *    chat (and the onboarding chat, for students who go that way); Kito's AI
 *    reply follows and the dock bids with the complete pair.
 *  - Once answered, the card shows the exchange (KitoChatRecap).
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import {
  recordOnboardingAnswer,
  setFlowOpener,
  useOnboardingChat,
} from '@/lib/ads/onboardingChat';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

export const OPENER_QUESTION = 'What brings you to Learnrithm?';
export const OPENER_CHOICES = ['Exam prep', 'Homework help', 'Learn a new skill', 'Just exploring'];
const OPENER_TIMEOUT_MS = 6000;

/** Asked once per app session (Welcome and AuthChoice share it). */
let askedQuestion: string | null = null;

function fetchOpener(): Promise<string> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const apiClient = require('@/lib/api/client').default;
    return Promise.resolve(
      apiClient.post('/onboarding-chat/opener', { kind: 'step', topic: OPENER_QUESTION, context: [] }, { timeout: OPENER_TIMEOUT_MS }),
    )
      .then((res: any) => (typeof res?.data?.question === 'string' ? res.data.question.trim() : ''))
      .catch(() => '');
  } catch {
    return Promise.resolve('');
  }
}

export default function KitoOpener() {
  const turns = useOnboardingChat('signup');
  const answered = turns.length > 0;
  const [question, setQuestion] = useState<string>(askedQuestion ?? OPENER_QUESTION);

  useEffect(() => {
    if (answered || askedQuestion) return;
    askedQuestion = OPENER_QUESTION;
    let cancelled = false;
    fetchOpener().then((q) => {
      if (cancelled || !q) return;
      askedQuestion = q;
      setQuestion(q);
    });
    return () => {
      cancelled = true;
    };
  }, [answered]);

  useEffect(() => {
    if (!answered) setFlowOpener('signup', question);
  }, [answered, question]);

  const choose = (choice: string) => {
    setFlowOpener('signup', null);
    recordOnboardingAnswer(question, choice, { flow: 'signup' });
    recordOnboardingAnswer(question, choice, { flow: 'onboarding' });
  };

  if (answered) return <KitoChatRecap flow="signup" />;
  return (
    <View style={styles.card} testID="kito-opener">
      <MascotSays text={question} mood="talk" style={styles.mascot} />
      <View style={styles.choices}>
        {OPENER_CHOICES.map((c) => (
          <TouchableOpacity
            key={c}
            style={styles.choice}
            onPress={() => choose(c)}
            accessibilityRole="button"
            accessibilityLabel={c}
            testID={`kito-opener-${c}`}
          >
            <Text style={styles.choiceText}>{c}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  mascot: { marginBottom: Spacing.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  choiceText: { color: Colors.primary, fontWeight: '600', fontSize: 14 },
});
