/**
 * Real conversations for the ad networks on non-chat screens.
 *
 * Koah earns more on `conversation` context than on `article`, and Hola wants
 * real user messages, never one fixed placeholder. Each helper here builds a
 * conversation ONLY from what really happened on screen:
 *  - quiz / lesson question: the question shown (assistant), the option the
 *    student picked (user, verbatim), and the feedback shown (assistant)
 *  - quiz result: the score screen the student is looking at
 * Nothing is invented. Before the student has done anything, the helpers
 * return [] and the spot sends no message (Koah then gets the article).
 */
import { useEffect, useRef, useState } from 'react';
import type { TpcMessage } from '@/components/chatAdHtml';

export interface AnsweredQuestion {
  question: string;
  options?: string[];
  chosen: string;
  correct: boolean;
  /** What the screen showed after answering (explanation / correct answer). */
  feedback?: string;
}

const clip = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n);

/** Last answered questions (oldest first) → assistant/user/assistant turns. */
export function questionAdMessages(answered: AnsweredQuestion[], keep = 2): TpcMessage[] {
  const out: TpcMessage[] = [];
  for (const a of answered.slice(-keep)) {
    if (!a.question?.trim() || !a.chosen?.trim()) continue;
    const opts = a.options?.length ? `\n${a.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('\n')}` : '';
    out.push({ role: 'assistant', content: clip(a.question, 400) + opts.slice(0, 400) });
    out.push({ role: 'user', content: clip(a.chosen, 300) });
    const verdict = a.correct ? 'Correct.' : 'Not quite.';
    out.push({ role: 'assistant', content: clip(`${verdict} ${a.feedback ?? ''}`, 600) });
  }
  return out;
}

/**
 * The quiz before the first answer: the question on screen as Kito's opening
 * turn (with its options), so the spot is never empty. Replaced by
 * questionAdMessages the moment the student picks an option.
 */
export function questionOpenerAdMessages(question?: string, options?: string[]): TpcMessage[] {
  if (!question?.trim()) return [];
  const opts = options?.length ? `\n${options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('\n')}` : '';
  return [{ role: 'assistant', content: clip(question, 400) + opts.slice(0, 400) }];
}

/**
 * `value`, but changes are applied no sooner than `holdMs` after the last
 * applied change (the latest value wins once the hold ends), so an ad on
 * screen is seen before a new answer replaces it.
 */
export function useHeldValue<T>(value: T, holdMs: number): T {
  const [held, setHeld] = useState(value);
  const lastApplied = useRef(0);
  useEffect(() => {
    if (value === held) return;
    const wait = Math.max(0, lastApplied.current + holdMs - Date.now());
    const t = setTimeout(() => {
      lastApplied.current = Date.now();
      setHeld(value);
    }, wait);
    return () => clearTimeout(t);
  }, [value, held, holdMs]);
  return held;
}

/** An ad stays at least this long before a new answer replaces it. */
export const MIN_AD_ON_SCREEN_MS = 5000;
