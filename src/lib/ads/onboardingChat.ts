/**
 * Onboarding chat with Kito.
 *
 * Each onboarding step is a chat turn: Kito asks the step's question, the
 * student answers (taps a choice or types), and Kito replies with one short
 * line written by the backend (POST /onboarding-chat/reply). The next screen
 * shows that exchange at the top (KitoChatRecap), so the chat carries on
 * across the screens.
 *
 * The same transcript is the ad context on onboarding (AdDock): only what
 * Kito really asked, what the student really chose or typed, and what Kito
 * really replied. Nothing is invented, and before the first answer there is
 * no message at all.
 *
 * Module-level store (no provider), kept for the app session.
 */
import { useSyncExternalStore } from 'react';
import apiClient from '@/lib/api/client';
import type { TpcMessage } from '@/components/chatAdHtml';

export interface KitoTurn {
  /** What Kito asked on that step. */
  question: string;
  /** What the student chose or typed. */
  answer: string;
  /** Kito's reply: undefined while loading, then the AI line or the fallback. */
  reply?: string;
  /** Shown in the chat only; never sent to the backend or ad networks. */
  private?: boolean;
}

/** Shown when the AI reply fails or takes longer than 20 seconds. Onboarding never waits on it. */
export const KITO_FALLBACK_REPLY = 'Got it. That helps me build your plan.';
const REPLY_TIMEOUT_MS = 20000;
const MAX_TURNS = 12;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PHONE = /\+?\d[\d\s().-]{6,}\d/g;
function scrub(text: string): string {
  return text.replace(EMAIL, '').replace(PHONE, '').replace(/\s+/g, ' ').trim();
}

let turns: KitoTurn[] = [];
const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function getTurns() {
  return turns;
}

/** Read-only: the current transcript (for tests and callers outside React). */
export function getOnboardingTurns(): KitoTurn[] {
  return turns;
}

/** Start over (e.g. onboarding restarted). */
export function resetOnboardingChat() {
  turns = [];
  emit();
}

/**
 * Record the student's answer to a step and fetch Kito's reply in the
 * background. Re-answering the same question replaces that turn.
 * `private` answers (their name) are shown in the chat but never sent to
 * the backend or the ad networks.
 */
export function recordOnboardingAnswer(question: string, answer: string, opts: { private?: boolean; reply?: string } = {}) {
  const a = opts.private ? answer.trim() : scrub(answer);
  if (!question || !a) return;
  const turn: KitoTurn = { question, answer: a, ...(opts.private ? { private: true } : {}) };
  turns = [...turns.filter((t) => t.question !== question), turn].slice(-MAX_TURNS);
  emit();

  if (opts.private) {
    setReply(turn, opts.reply ?? KITO_FALLBACK_REPLY);
    return;
  }
  const history = turns.filter((t) => !t.private).map(({ question: q, answer: ans }) => ({ question: q, answer: ans }));
  apiClient
    .post('/onboarding-chat/reply', { turns: history }, { timeout: REPLY_TIMEOUT_MS })
    .then((res) => {
      const reply = typeof res?.data?.reply === 'string' && res.data.reply.trim() ? res.data.reply.trim() : null;
      setReply(turn, reply ?? KITO_FALLBACK_REPLY);
    })
    .catch(() => setReply(turn, KITO_FALLBACK_REPLY));
}

function setReply(turn: KitoTurn, reply: string) {
  if (!turns.includes(turn)) return; // replaced meanwhile
  const updated = { ...turn, reply };
  turns = turns.map((t) => (t === turn ? updated : t));
  emit();
}

export function useOnboardingChat(): KitoTurn[] {
  return useSyncExternalStore(subscribe, getTurns, getTurns);
}

/**
 * The transcript as ad-network messages: Kito's question, the student's
 * answer, Kito's reply (once it has arrived). Private answers are left out.
 * Empty before the first answer.
 */
export function onboardingAdMessages(list: KitoTurn[]): TpcMessage[] {
  const out: TpcMessage[] = [];
  for (const t of list) {
    if (t.private) continue;
    out.push({ role: 'assistant', content: t.question });
    out.push({ role: 'user', content: t.answer });
    if (t.reply && t.reply !== KITO_FALLBACK_REPLY) out.push({ role: 'assistant', content: t.reply });
  }
  return out.slice(-12);
}
