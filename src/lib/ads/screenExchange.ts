/**
 * One Kito exchange per screen visit (league, streak, achievements, exams,
 * study-session summary, graded assignment, scan-notes).
 *
 * Kito asks ONE short question written by the AI from the screen's real data
 * (POST /onboarding-chat/opener { kind, data }); the student taps a chip or
 * types; Kito's AI reply comes from POST /onboarding-chat/reply
 * { kind, data, turns }. The answered exchange is remembered per screen per
 * day, so a second visit that day shows it again instead of asking anew.
 *
 * The ad slot only ever gets [student's turn, Kito's AI reply]: nothing before
 * the student answers, nothing when the reply failed (the fixed fallback line
 * is never sent).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TpcMessage } from '@/components/chatAdHtml';

export type KitoScreenKind =
  | 'league'
  | 'streak'
  | 'achievements'
  | 'exam'
  | 'study_summary'
  | 'assignment_result'
  | 'scan';

export type ScreenData = Record<string, string | number | boolean | null | undefined>;

export interface ScreenExchange {
  question: string;
  answer: string;
  /** Kito's reply (AI, or the fallback line when `ai` is false). */
  reply: string;
  /** True only when the reply was written by the AI. */
  ai: boolean;
  /** Local day (YYYY-MM-DD) the exchange happened. */
  day: string;
}

export const OPENER_TIMEOUT_MS = 10000;
export const REPLY_TIMEOUT_MS = 20000;
export const SCREEN_FALLBACK_REPLY = 'Good plan. Take it one step at a time.';
const KEY_PREFIX = 'kito_screen_exchange_v1_';

export function dayKey(now: number = Date.now()): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Drop empty values; keep the payload flat and small (the backend caps it too). */
export function cleanScreenData(data: ScreenData): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(data)) {
    if (Object.keys(out).length >= 12) break;
    if (v === null || v === undefined || v === '') continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[k] = typeof v === 'string' ? v.slice(0, 80) : v;
  }
  return out;
}

/** The exchange as ad messages: only after a real AI reply. */
export function exchangeAdMessages(ex: ScreenExchange | null | undefined): TpcMessage[] {
  if (!ex || !ex.ai || !ex.answer || !ex.reply) return [];
  return [
    { role: 'user', content: ex.answer },
    { role: 'assistant', content: ex.reply },
  ];
}

/** Today's answered exchange for this screen, or null (other day, none, unreadable). */
/** Storage key: per screen, plus an optional item id (one assignment, not every one). */
export function exchangeKey(kind: KitoScreenKind, scope?: string | null): string {
  return KEY_PREFIX + kind + (scope ? `_${String(scope).slice(0, 64)}` : '');
}

export async function loadTodayExchange(
  kind: KitoScreenKind,
  now: number = Date.now(),
  scope?: string | null,
): Promise<ScreenExchange | null> {
  try {
    const raw = await AsyncStorage.getItem(exchangeKey(kind, scope));
    if (!raw) return null;
    const ex = JSON.parse(raw) as ScreenExchange;
    if (!ex || ex.day !== dayKey(now) || typeof ex.answer !== 'string' || typeof ex.reply !== 'string') return null;
    return ex;
  } catch {
    return null;
  }
}

export async function saveExchange(kind: KitoScreenKind, ex: ScreenExchange, scope?: string | null): Promise<void> {
  try {
    await AsyncStorage.setItem(exchangeKey(kind, scope), JSON.stringify(ex));
  } catch {
    // Per-day memory is a convenience; never break the screen.
  }
}

/** Never throws synchronously (a missing client must not crash the screen). */
function safePost(path: string, body: unknown, timeout: number): Promise<{ data?: any } | undefined> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const apiClient = require('@/lib/api/client').default;
    return Promise.resolve(apiClient.post(path, body, { timeout }));
  } catch (e) {
    return Promise.reject(e);
  }
}

/** Kito's AI question for the screen, or null (caller uses its fixed question). */
export function fetchScreenQuestion(kind: KitoScreenKind, data: ScreenData): Promise<string | null> {
  return safePost('/onboarding-chat/opener', { kind, data: cleanScreenData(data) }, OPENER_TIMEOUT_MS)
    .then((res) => (typeof res?.data?.question === 'string' && res.data.question.trim() ? res.data.question.trim() : null))
    .catch(() => null);
}

/** Kito's AI reply to the student's answer, or null on failure/timeout. */
export function fetchScreenReply(
  kind: KitoScreenKind,
  data: ScreenData,
  question: string,
  answer: string,
): Promise<string | null> {
  return safePost(
    '/onboarding-chat/reply',
    { kind, data: cleanScreenData(data), turns: [{ question, answer }] },
    REPLY_TIMEOUT_MS,
  )
    .then((res) => (typeof res?.data?.reply === 'string' && res.data.reply.trim() ? res.data.reply.trim() : null))
    .catch(() => null);
}
