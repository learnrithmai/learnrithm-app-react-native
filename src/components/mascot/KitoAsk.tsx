/**
 * KitoAsk — an optional Kito check-in on a screen (lesson, quiz result,
 * dashboard).
 *
 *  1. Kito asks one short question about what is on screen, written fresh by
 *     the AI (POST /onboarding-chat/opener with { kind, topic }).
 *  2. The student may answer; Kito's short AI reply follows (up to 20s).
 *
 * The real exchange is handed to the screen (onExchange) for its ads, as a
 * conversation: Kito's question, the student's answer, Kito's reply. The
 * fixed fallback line is never included. Nothing blocks the screen: the card
 * can be ignored.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiClient from '@/lib/api/client';
import MascotSays from '@/components/mascot/MascotSays';
import type { TpcMessage } from '@/components/chatAdHtml';
import { PAIR_WAIT_MS } from '@/lib/ads/onboardingChat';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

/** Never throws synchronously (a missing client must not crash the screen). */
function safePost(path: string, body: unknown, timeout: number): Promise<{ data?: any } | undefined> {
  try {
    return Promise.resolve(apiClient.post(path, body, { timeout }));
  } catch (e) {
    return Promise.reject(e);
  }
}
export type KitoAskKind = 'lesson' | 'result' | 'dashboard';

const OPENER_TIMEOUT_MS = 10000;
const REPLY_TIMEOUT_MS = 20000;
const FALLBACK_REPLY = 'Nice. Keep going, you are doing well.';
const FALLBACK_QUESTIONS: Record<KitoAskKind, string[]> = {
  lesson: ['What is the main idea of this lesson, in your own words?', 'Which part of this lesson would you like explained again?'],
  result: ['Which question felt hardest to you?', 'What would you like to review from this quiz?'],
  dashboard: ['What do you want to study today?', 'What topic should we work on today?'],
};
const PLACEHOLDERS: Record<KitoAskKind, string> = {
  lesson: 'Type your answer…',
  result: 'e.g. the questions on cell division',
  dashboard: 'e.g. revise algebra for my test',
};

export default function KitoAsk({
  kind,
  topic,
  onExchange,
}: {
  kind: KitoAskKind;
  /** What the student is looking at (lesson title, quiz topic and score). */
  topic?: string;
  onExchange: (messages: TpcMessage[]) => void;
}) {
  const [question, setQuestion] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const askedFor = useRef<string | null>(null);

  useEffect(() => {
    const key = `${kind}|${topic ?? ''}`;
    if (askedFor.current === key) return;
    askedFor.current = key;
    setQuestion(null);
    setAnswer(null);
    setReply(null);
    setDraft('');
    let cancelled = false;
    safePost('/onboarding-chat/opener', { kind, topic }, OPENER_TIMEOUT_MS)
      .then((res) => (typeof res?.data?.question === 'string' ? res.data.question.trim() : ''))
      .catch(() => '')
      .then((q: string) => {
        if (cancelled) return;
        const pool = FALLBACK_QUESTIONS[kind];
        setQuestion(q || pool[Math.floor(Math.random() * pool.length)]);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, topic]);

  const send = () => {
    const text = draft.trim().slice(0, 300);
    if (!question || text.length < 2 || answer) return;
    setAnswer(text);
    // The ad gets the complete pair: Kito's reply is waited for up to
    // PAIR_WAIT_MS; if it is slower, the pair goes out with the question and
    // answer only, and the late reply does not trigger a second request.
    let sent = false;
    const sendExchange = (ai: string) => {
      if (sent) return;
      sent = true;
      const turns: TpcMessage[] = [
        { role: 'assistant', content: question },
        { role: 'user', content: text },
      ];
      if (ai) turns.push({ role: 'assistant', content: ai });
      onExchange(turns);
    };
    const waitTimer = setTimeout(() => sendExchange(''), PAIR_WAIT_MS);
    safePost('/onboarding-chat/reply', { turns: [{ question, answer: text }] }, REPLY_TIMEOUT_MS)
      .then((res) => (typeof res?.data?.reply === 'string' ? res.data.reply.trim() : ''))
      .catch(() => '')
      .then((ai: string) => {
        clearTimeout(waitTimer);
        setReply(ai || FALLBACK_REPLY);
        sendExchange(ai);
      });
  };

  if (!question) return null;
  return (
    <View style={styles.card} testID="kito-ask">
      <MascotSays text={question} mood={reply ? 'cheer' : 'talk'} style={styles.mascot} />
      {!answer ? (
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder={PLACEHOLDERS[kind]}
            placeholderTextColor={Colors.text.tertiary}
            maxLength={300}
            returnKeyType="send"
            onSubmitEditing={send}
            testID="kito-ask-input"
          />
          <TouchableOpacity
            style={[styles.send, draft.trim().length < 2 && styles.sendDisabled]}
            onPress={send}
            disabled={draft.trim().length < 2}
            accessibilityRole="button"
            accessibilityLabel="Send answer to Kito"
          >
            <Text style={styles.sendText}>Send</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.chat}>
          <View style={styles.studentBubble}>
            <Text style={styles.studentText}>{answer}</Text>
          </View>
          <View style={styles.kitoBubble}>
            <Text style={styles.kitoText}>{reply ?? '•••'}</Text>
          </View>
        </View>
      )}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: 15,
    color: Colors.text.primary,
  },
  send: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  sendDisabled: { opacity: 0.5 },
  sendText: { color: '#FFFFFF', fontWeight: '600' },
  chat: { gap: Spacing.xs },
  studentBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  studentText: { color: '#FFFFFF', fontSize: 15 },
  kitoBubble: {
    alignSelf: 'flex-start',
    maxWidth: '90%',
    backgroundColor: Colors.background.primary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    borderBottomLeftRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  kitoText: { color: Colors.text.primary, fontSize: 15, lineHeight: 21 },
});
