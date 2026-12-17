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

/** Never throws synchronously (a missing client must not crash the screen). */
function safePost(path: string, body: unknown, timeout: number): Promise<{ data?: any } | undefined> {
  try {
    // Loaded on first use: keeps the API client (and its heavy import chain)
    // out of every screen that merely records an answer.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const apiClient = require('@/lib/api/client').default;
    return Promise.resolve(apiClient.post(path, body, { timeout }));
  } catch (e) {
    return Promise.reject(e);
  }
}

/** Separate chats: onboarding, and course creation (a fresh chat each course). */
export type KitoFlow = 'onboarding' | 'course';
const EMPTY: KitoTurn[] = [];
const flows: Record<KitoFlow, KitoTurn[]> = { onboarding: EMPTY, course: EMPTY };
const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Read-only: a flow's current transcript (for tests and callers outside React). */
export function getOnboardingTurns(flow: KitoFlow = 'onboarding'): KitoTurn[] {
  return flows[flow];
}

/** Start a flow over (onboarding restarted, a new course started). */
export function resetOnboardingChat(flow: KitoFlow = 'onboarding') {
  flows[flow] = EMPTY;
  emit();
}

/**
 * Record the student's answer to a step and fetch Kito's reply in the
 * background. Re-answering the same question replaces that turn.
 * `private` answers (their name) are shown in the chat but never sent to
 * the backend or the ad networks.
 */
export function recordOnboardingAnswer(
  question: string,
  answer: string,
  opts: { private?: boolean; reply?: string; flow?: KitoFlow } = {},
) {
  const flow = opts.flow ?? 'onboarding';
  const a = opts.private ? answer.trim() : scrub(answer);
  if (!question || !a) return;
  const turn: KitoTurn = { question, answer: a, ...(opts.private ? { private: true } : {}) };
  flows[flow] = [...flows[flow].filter((t) => t.question !== question), turn].slice(-MAX_TURNS);
  emit();

  if (opts.private) {
    setReply(flow, turn, opts.reply ?? KITO_FALLBACK_REPLY);
    return;
  }
  const history = flows[flow].filter((t) => !t.private).map(({ question: q, answer: ans }) => ({ question: q, answer: ans }));
  safePost('/onboarding-chat/reply', { turns: history }, REPLY_TIMEOUT_MS)
    .then((res) => {
      const reply = typeof res?.data?.reply === 'string' && res.data.reply.trim() ? res.data.reply.trim() : null;
      setReply(flow, turn, reply ?? KITO_FALLBACK_REPLY);
    })
    .catch(() => setReply(flow, turn, KITO_FALLBACK_REPLY));
}

function setReply(flow: KitoFlow, turn: KitoTurn, reply: string) {
  if (!flows[flow].includes(turn)) return; // replaced meanwhile
  const updated = { ...turn, reply };
  flows[flow] = flows[flow].map((t) => (t === turn ? updated : t));
  emit();
}

export function useOnboardingChat(flow: KitoFlow = 'onboarding'): KitoTurn[] {
  const get = () => flows[flow];
  return useSyncExternalStore(subscribe, get, get);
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
