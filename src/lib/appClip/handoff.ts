/**
 * "Try without installing" hand-off into the full app.
 *
 * iOS: the App Clip (targets/clip) leaves a JSON string in the shared App
 * Group — the community redeem code from the link/QR that opened it and the
 * 5-question quiz the learner answered. On first launch the full app reads it
 * once here, then:
 *  - the quiz goes into the existing onboarding carry-over
 *    (services/onboardingQuizCarryOver), so it is saved to the learner's quiz
 *    history as soon as they have an account;
 *  - the redeem code is kept until they are signed in, then redeemed through
 *    the same backend endpoint the web /redeem/<code> page uses.
 *
 * Android (no Instant Apps any more) and plain links reach the same pending
 * code through stashRedeemCode: the /redeem/<code> route (App Links) and
 * AppsFlyer deferred deep links (services/deepLinkRouter).
 *
 * Everything is best-effort and never throws: a binary without the native
 * bridge, Android, web and tests simply find nothing.
 */
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_GROUP } from '@/lib/widgets/constants';
import { getIosExtensionStorage } from '@/lib/widgets/native';
import {
  ONBOARDING_QUIZ_KEY,
  flushOnboardingQuiz,
  storeOnboardingQuiz,
  type OnboardingQuizAnswer,
  type OnboardingQuizRecord,
} from '@/services/onboardingQuizCarryOver';

/** Must match clipHandoffKey in targets/clip/ClipModel.swift. */
export const APP_CLIP_HANDOFF_KEY = 'appClipHandoff';
export const PENDING_REDEEM_KEY = 'lr_pending_redeem_code';
export const REDEEM_ENDPOINT = '/subscriptions/redeem-community-code';

/** A hand-off or pending code older than this is ignored. */
export const HANDOFF_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_QUESTIONS = 20;

export interface AppClipHandoff {
  redeemCode?: string;
  quiz?: OnboardingQuizRecord;
  ts: number;
}

export type RedeemSource = 'app-clip' | 'link' | 'deferred-link';

export function cleanRedeemCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  try {
    value = decodeURIComponent(value).trim();
  } catch {
    // malformed percent-encoding: judge the raw value
  }
  return CODE_PATTERN.test(value) ? value : null;
}

function cleanAnswers(raw: unknown): OnboardingQuizAnswer[] {
  if (!Array.isArray(raw)) return [];
  const out: OnboardingQuizAnswer[] = [];
  for (const item of raw.slice(0, MAX_QUESTIONS)) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const options = Array.isArray(a.options) ? a.options.filter((o): o is string => typeof o === 'string') : [];
    const correct = a.correctAnswer;
    const user = a.userAnswer;
    if (typeof a.question !== 'string' || !a.question.trim()) continue;
    if (options.length < 2 || options.length !== (a.options as unknown[]).length) continue;
    if (typeof correct !== 'number' || !Number.isInteger(correct) || correct < 0 || correct >= options.length) continue;
    if (typeof user !== 'number' || !Number.isInteger(user) || user < 0 || user >= options.length) continue;
    out.push({
      id: typeof a.id === 'string' || typeof a.id === 'number' ? a.id : `clip-${out.length}`,
      question: a.question,
      options,
      correctAnswer: correct,
      userAnswer: user,
      explanation: typeof a.explanation === 'string' ? a.explanation : '',
    });
  }
  return out;
}

/** Validate the App Group string. Returns null for anything unusable. */
export function parseAppClipHandoff(raw: unknown, now: number = Date.now()): AppClipHandoff | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let data: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    data = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  const ts = typeof data.ts === 'number' && Number.isFinite(data.ts) ? data.ts : 0;
  if (!ts || now - ts > HANDOFF_MAX_AGE_MS) return null;

  const result: AppClipHandoff = { ts };
  const code = cleanRedeemCode(data.redeemCode);
  if (code) result.redeemCode = code;

  if (data.quiz && typeof data.quiz === 'object') {
    const q = data.quiz as Record<string, unknown>;
    const answers = cleanAnswers(q.answers);
    if (answers.length) {
      const subject = typeof q.subject === 'string' && q.subject.trim() ? q.subject.trim().slice(0, 60) : 'General knowledge';
      result.quiz = { subject, answers };
    }
  }
  return result.redeemCode || result.quiz ? result : null;
}

/**
 * Read the clip's hand-off from the App Group and remove it, so it is acted
 * on exactly once. Null when there is none (the usual case).
 */
export function readAppClipHandoff(now: number = Date.now()): AppClipHandoff | null {
  try {
    const Storage = getIosExtensionStorage();
    if (!Storage) return null;
    const storage = new Storage(APP_GROUP);
    if (typeof storage.get !== 'function') return null;
    const raw = storage.get(APP_CLIP_HANDOFF_KEY);
    if (raw == null) return null;
    if (typeof storage.remove === 'function') storage.remove(APP_CLIP_HANDOFF_KEY);
    else storage.set(APP_CLIP_HANDOFF_KEY, undefined);
    return parseAppClipHandoff(raw, now);
  } catch (e) {
    console.warn('[appClip] hand-off read failed:', e);
    return null;
  }
}

/** Keep a redeem code until the learner is signed in. */
export async function stashRedeemCode(raw: unknown, source: RedeemSource): Promise<boolean> {
  const code = cleanRedeemCode(raw);
  if (!code) return false;
  try {
    await AsyncStorage.setItem(PENDING_REDEEM_KEY, JSON.stringify({ code, source, ts: Date.now() }));
    return true;
  } catch (e) {
    console.warn('[appClip] could not keep redeem code:', e);
    return false;
  }
}

export async function peekPendingRedeemCode(now: number = Date.now()): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_REDEEM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: unknown; ts?: unknown };
    const code = cleanRedeemCode(parsed?.code);
    const ts = typeof parsed?.ts === 'number' ? parsed.ts : 0;
    if (!code || !ts || now - ts > HANDOFF_MAX_AGE_MS) {
      await AsyncStorage.removeItem(PENDING_REDEEM_KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

/** `learnrithm://redeem/<code>` → the code; anything else → null. */
export function redeemCodeFromRoute(route: string | null | undefined): string | null {
  if (!route) return null;
  const match = /^\/?redeem\/([^/?#]+)/.exec(route.trim());
  return match ? cleanRedeemCode(match[1]) : null;
}

let consumed = false;

/**
 * Move the clip's hand-off into the app's own storage. Safe to call on every
 * launch: after the first read the App Group key is gone.
 */
export async function consumeAppClipHandoff(): Promise<{ redeemCode: boolean; quiz: boolean }> {
  const done = { redeemCode: false, quiz: false };
  if (consumed) return done;
  consumed = true;
  const handoff = readAppClipHandoff();
  if (!handoff) return done;
  if (handoff.redeemCode) {
    done.redeemCode = await stashRedeemCode(handoff.redeemCode, 'app-clip');
  }
  if (handoff.quiz) {
    try {
      // A quiz answered inside the app itself wins over the clip's.
      const existing = await AsyncStorage.getItem(ONBOARDING_QUIZ_KEY);
      if (!existing) {
        await storeOnboardingQuiz(handoff.quiz);
        done.quiz = true;
      }
    } catch (e) {
      console.warn('[appClip] could not keep clip quiz:', e);
    }
  }
  return done;
}

export type RedeemOutcome =
  | { status: 'none' }
  | { status: 'success'; communityName: string }
  /** The backend refused the code for good; it has been dropped. */
  | { status: 'rejected'; code?: string; title: string; message: string }
  /** Network/server trouble or no session yet; the code is kept for later. */
  | { status: 'retry' };

const REJECTIONS: Record<string, { title: string; message: string }> = {
  ALREADY_REDEEMED: {
    title: 'Already redeemed',
    message: "You've already redeemed a community code. There's nothing more to claim with this one.",
  },
  INVALID_CODE: {
    title: 'Code not recognized',
    message: "This code doesn't exist or isn't valid. Ask your community for the link again.",
  },
  CODE_INACTIVE: {
    title: 'Code not active',
    message: "This community code isn't active right now. Reach out to your community for help.",
  },
  CODE_EXPIRED: {
    title: 'Code expired',
    message: 'This community code has expired and can no longer be redeemed.',
  },
};

let claiming: Promise<RedeemOutcome> | null = null;

async function claim(): Promise<RedeemOutcome> {
  const code = await peekPendingRedeemCode();
  if (!code) return { status: 'none' };
  try {
    // Lazy: the API client pulls in the whole networking stack.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const apiClient = (require('@/lib/api/client') as typeof import('@/lib/api/client')).default;
    const { data } = await apiClient.post(REDEEM_ENDPOINT, { code });
    if (data?.success === true) {
      await AsyncStorage.removeItem(PENDING_REDEEM_KEY);
      const name = typeof data?.community?.name === 'string' && data.community.name ? data.community.name : 'your community';
      return { status: 'success', communityName: name };
    }
    return { status: 'retry' };
  } catch (err) {
    const response = (err as { response?: { status?: number; data?: { code?: unknown } } })?.response;
    const status = response?.status ?? 0;
    const errorCode = typeof response?.data?.code === 'string' ? response.data.code : undefined;
    // Only a definite "no" from the backend drops the code. Offline, 5xx,
    // 401 (session not ready) and 429 keep it for the next attempt.
    const known = errorCode ? REJECTIONS[errorCode] : undefined;
    if (known || (status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429)) {
      await AsyncStorage.removeItem(PENDING_REDEEM_KEY).catch(() => {});
      return {
        status: 'rejected',
        code: errorCode,
        ...(known ?? { title: "Couldn't redeem this code", message: 'This community code could not be redeemed.' }),
      };
    }
    return { status: 'retry' };
  }
}

/**
 * Redeem the pending code for the signed-in learner. One request at a time —
 * a second POST would hit the code's own ALREADY_REDEEMED check.
 */
export function claimPendingRedeemCode(): Promise<RedeemOutcome> {
  if (!claiming) {
    claiming = claim().finally(() => {
      claiming = null;
    });
  }
  return claiming;
}

function announce(outcome: RedeemOutcome): void {
  if (outcome.status === 'success') {
    Alert.alert("You're on Pro", `Welcome to ${outcome.communityName}. Your free year of Learnrithm Pro is active.`);
  } else if (outcome.status === 'rejected') {
    Alert.alert(outcome.title, outcome.message);
  }
}

/**
 * Boot hook (root layout): pull in the clip's hand-off, and once the learner
 * is signed in save the clip quiz and redeem the pending code. Never throws.
 */
export async function runAppClipHandoff(isAuthenticated: boolean): Promise<RedeemOutcome> {
  try {
    const moved = await consumeAppClipHandoff();
    if (!isAuthenticated) return { status: 'none' };
    // Existing account: nothing else will flush the clip quiz, so do it now.
    if (moved.quiz) void flushOnboardingQuiz();
    const outcome = await claimPendingRedeemCode();
    announce(outcome);
    return outcome;
  } catch (e) {
    console.warn('[appClip] hand-off failed:', e);
    return { status: 'none' };
  }
}

/** Test seam. */
export function __resetAppClipHandoffForTests(): void {
  consumed = false;
  claiming = null;
}
