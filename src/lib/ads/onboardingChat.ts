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
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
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
  /** When the answer was recorded (ms), for the pair wait in the ad docks. */
  at?: number;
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

/**
 * Separate chats: onboarding, course creation (a fresh chat each course), and
 * the signup wizard (plus its Welcome / AuthChoice opener).
 */
export type KitoFlow = 'onboarding' | 'course' | 'signup';
const EMPTY: KitoTurn[] = [];
const flows: Record<KitoFlow, KitoTurn[]> = { onboarding: EMPTY, course: EMPTY, signup: EMPTY };
const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The question Kito has asked on screen but the student has not answered yet
 * (Welcome / AuthChoice opener). Until the first answer the dock sends it as
 * the opening assistant turn, so the first request already carries Kito's
 * real words rather than nothing or a fixed line.
 */
const openers: Record<KitoFlow, string | null> = { onboarding: null, course: null, signup: null };
export function setFlowOpener(flow: KitoFlow, question: string | null) {
  if (openers[flow] === question) return;
  openers[flow] = question;
  emit();
}
export function getFlowOpener(flow: KitoFlow): string | null {
  return openers[flow];
}

/** Read-only: a flow's current transcript (for tests and callers outside React). */
export function getOnboardingTurns(flow: KitoFlow = 'onboarding'): KitoTurn[] {
  return flows[flow];
}

/** Start a flow over (onboarding restarted, a new course started). */
export function resetOnboardingChat(flow: KitoFlow = 'onboarding') {
  flows[flow] = EMPTY;
  openers[flow] = null;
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
  const turn: KitoTurn = { question, answer: a, at: Date.now(), ...(opts.private ? { private: true } : {}) };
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

/** Exact age → a band, so the exact age is never stored or sent. */
export function ageBand(age: number | string): string | null {
  const n = typeof age === 'number' ? age : parseInt(String(age), 10);
  if (!Number.isFinite(n) || n < 5 || n > 100) return null;
  if (n <= 12) return 'Under 13';
  if (n <= 15) return '13–15';
  if (n <= 18) return '16–18';
  if (n <= 24) return '19–24';
  if (n <= 34) return '25–34';
  if (n <= 49) return '35–49';
  return '50+';
}

/** How long a dock waits for Kito's reply before bidding with the answer alone. */
export const PAIR_WAIT_MS = 3000;

const turnKey = (t: KitoTurn) => `${t.question}\u0000${t.answer}`;

/**
 * Ad messages that only ever carry COMPLETE pairs:
 *  - the latest answer without Kito's reply yet is held back (the previous
 *    messages are used) until the reply arrives or `waitMs` has passed;
 *  - after the wait it goes out as question + answer, and that turn is
 *    remembered in `sentWithoutReply` so a reply arriving later does NOT
 *    change the messages (no second request for the same answer).
 * `retryAt` is when the caller should call again (a held-back turn's wait ends).
 */
export function pairedAdMessages(
  list: KitoTurn[],
  now: number,
  sentWithoutReply: Set<string>,
  waitMs = PAIR_WAIT_MS,
): { messages: TpcMessage[]; retryAt: number | null } {
  let retryAt: number | null = null;
  const ready: KitoTurn[] = [];
  for (const t of list) {
    if (t.private) continue;
    const key = turnKey(t);
    if (sentWithoutReply.has(key)) {
      ready.push({ ...t, reply: undefined });
    } else if (t.reply !== undefined) {
      ready.push(t);
    } else {
      const due = (t.at ?? 0) + waitMs;
      if (now >= due) {
        sentWithoutReply.add(key);
        ready.push(t);
      } else {
        retryAt = retryAt === null ? due : Math.min(retryAt, due);
      }
    }
  }
  return { messages: onboardingAdMessages(ready), retryAt };
}

/**
 * A flow's transcript for its ad dock, complete pairs only (see
 * pairedAdMessages). The array identity only changes when the content does.
 */
export function usePairedChatAdMessages(flow: KitoFlow | null): TpcMessage[] {
  const chat = useOnboardingChat(flow ?? 'onboarding');
  const getOpener = () => (flow ? openers[flow] : null);
  const opener = useSyncExternalStore(subscribe, getOpener, getOpener);
  const list = flow ? chat : EMPTY;
  // Turns already sent without a reply (mutable set, one per mounted dock).
  const [sent] = useState(() => new Set<string>());
  // Clock for the pair wait: advanced by a timer when a held-back turn is due.
  const [now, setNow] = useState(() => Date.now());
  const { messages, retryAt } = useMemo(() => pairedAdMessages(list, now, sent), [list, now, sent]);
  useEffect(() => {
    if (retryAt === null) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(0, retryAt - Date.now()) + 10);
    return () => clearTimeout(t);
  }, [retryAt]);
  const out: TpcMessage[] = messages.length || !opener ? messages : [{ role: 'assistant', content: opener }];
  const json = JSON.stringify(out);
  // Same content → same array identity (no new ad request).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => out, [json]);
}
