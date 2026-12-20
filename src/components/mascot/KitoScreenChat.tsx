/**
 * KitoScreenChat — one short Kito exchange near the top of a screen.
 *
 * Kito asks ONE question written by the AI from the screen's real data
 * (league gap, streak, next badge, next exam, session summary, grade, scan).
 * The student answers with one tap on a chip or types; Kito's AI reply
 * follows, with an optional action button. Nothing blocks the screen and
 * nothing is sent on the student's behalf.
 *
 * The exchange goes to the screen's ad slot through `onMessages` as
 * [student's turn, Kito's AI reply], only once that reply exists. An answered
 * exchange is remembered per screen per day and shown again on later visits
 * (and passed to the ad again: it is real).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import MascotSays from '@/components/mascot/MascotSays';
import type { TpcMessage } from '@/components/chatAdHtml';
import { haptic } from '@/lib/haptics';
import {
  dayKey,
  exchangeAdMessages,
  fetchScreenQuestion,
  fetchScreenReply,
  loadTodayExchange,
  saveExchange,
  SCREEN_FALLBACK_REPLY,
  type KitoScreenKind,
  type ScreenData,
  type ScreenExchange,
} from '@/lib/ads/screenExchange';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

export interface KitoScreenAction {
  label: string;
  onPress: () => void;
}

export default function KitoScreenChat({
  kind,
  data,
  fallbackQuestion,
  chips,
  action,
  onMessages,
  placeholder = 'Or type your answer…',
  scope,
}: {
  /** Optional item id, so each assignment gets its own exchange. */
  scope?: string | null;
  kind: KitoScreenKind;
  /** The screen's real data; null while it is loading (Kito waits). */
  data: ScreenData | null;
  /** Shown when the AI question is unavailable. */
  fallbackQuestion: string;
  /** 2–3 one-tap answers. */
  chips: string[];
  /** Optional button under Kito's reply. */
  action?: KitoScreenAction;
  onMessages: (messages: TpcMessage[]) => void;
  placeholder?: string;
}) {
  const [stored, setStored] = useState<ScreenExchange | null | undefined>(undefined); // undefined = loading
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const asked = useRef(false);
  const dataRef = useRef<ScreenData | null>(data);
  dataRef.current = data;
  const onMessagesRef = useRef(onMessages);
  onMessagesRef.current = onMessages;
  const fallbackRef = useRef(fallbackQuestion);
  fallbackRef.current = fallbackQuestion;

  // Today's exchange for this screen, if any.
  useEffect(() => {
    let cancelled = false;
    loadTodayExchange(kind, Date.now(), scope).then((ex) => {
      if (cancelled) return;
      setStored(ex);
      if (ex) {
        setQuestion(ex.question);
        setAnswer(ex.answer);
        setReply(ex.reply);
        onMessagesRef.current(exchangeAdMessages(ex));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [kind, scope]);

  // One question per visit, once the data is there.
  const ready = data !== null && stored === null;
  useEffect(() => {
    if (!ready || asked.current) return;
    asked.current = true;
    let cancelled = false;
    fetchScreenQuestion(kind, dataRef.current ?? {}).then((q) => {
      if (!cancelled) setQuestion(q || fallbackRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, kind]);

  const send = (raw: string) => {
    const text = raw.trim().slice(0, 300);
    if (!question || text.length < 2 || answer) return;
    haptic.select();
    setAnswer(text);
    const q = question;
    fetchScreenReply(kind, dataRef.current ?? {}, q, text).then((ai) => {
      setReply(ai || SCREEN_FALLBACK_REPLY);
      if (!ai) return; // no AI reply: nothing for the ad, nothing remembered
      const ex: ScreenExchange = { question: q, answer: text, reply: ai, ai: true, day: dayKey() };
      saveExchange(kind, ex, scope);
      onMessagesRef.current(exchangeAdMessages(ex));
    });
  };

  const chipList = useMemo(() => chips.filter(Boolean).slice(0, 3), [chips]);

  if (!question) return null;
  return (
    <View style={styles.card} testID={`kito-screen-${kind}`}>
      <MascotSays text={question} mood={reply ? 'cheer' : 'talk'} style={styles.mascot} />
      {!answer ? (
        <>
          <View style={styles.chips}>
            {chipList.map((c) => (
              <TouchableOpacity
                key={c}
                style={styles.chip}
                onPress={() => send(c)}
                accessibilityRole="button"
                accessibilityLabel={c}
                testID="kito-screen-chip"
              >
                <Text style={styles.chipText}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder={placeholder}
              placeholderTextColor={Colors.text.tertiary}
              maxLength={300}
              returnKeyType="send"
              onSubmitEditing={() => send(draft)}
              testID="kito-screen-input"
            />
            <TouchableOpacity
              style={[styles.send, draft.trim().length < 2 && styles.sendDisabled]}
              onPress={() => send(draft)}
              disabled={draft.trim().length < 2}
              accessibilityRole="button"
              accessibilityLabel="Send answer to Kito"
              testID="kito-screen-send"
            >
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.chat}>
          <View style={styles.studentBubble}>
            <Text style={styles.studentText}>{answer}</Text>
          </View>
          <View style={styles.kitoBubble}>
            <Text style={styles.kitoText} accessibilityLabel={reply ? undefined : 'Kito is typing'}>
              {reply ?? '•••'}
            </Text>
          </View>
          {reply && action ? (
            <TouchableOpacity
              style={styles.action}
              onPress={() => {
                haptic.tap();
                action.onPress();
              }}
              accessibilityRole="button"
              testID="kito-screen-action"
            >
              <Text style={styles.actionText}>{action.label}</Text>
            </TouchableOpacity>
          ) : null}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },
  chip: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.primary,
  },
  chipText: { color: Colors.primary, fontSize: 14, fontWeight: '600' },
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
  action: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  actionText: { color: '#FFFFFF', fontWeight: '600' },
});
