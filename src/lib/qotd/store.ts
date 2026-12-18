/**
 * Question of the day — one shared, persisted state for the dashboard card,
 * the notification-action handler and (via listeners) the widgets.
 * JS-only: AsyncStorage + the fetch client. No native modules.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { answerQuestionOfTheDay, getQuestionOfTheDay } from './api';
import type { QotdAnswerResult, QotdQuestion, QotdState } from './types';

export const QOTD_STORAGE_KEY = 'qotd_state_v1';

type Listener = (state: QotdState | null) => void;
const listeners = new Set<Listener>();

export function onQotdChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(state: QotdState | null) {
  listeners.forEach((l) => {
    try {
      l(state);
    } catch {
      /* a listener must never break answering */
    }
  });
}

export function localDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function loadQotdState(): Promise<QotdState | null> {
  try {
    const raw = await AsyncStorage.getItem(QOTD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QotdState;
    return parsed?.question?.id && Array.isArray(parsed.question.options) ? parsed : null;
  } catch {
    return null;
  }
}

async function save(state: QotdState): Promise<void> {
  try {
    await AsyncStorage.setItem(QOTD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — state still reaches listeners */
  }
  emit(state);
}

/** Sign-out: the next user must not see this user's question. */
export async function clearQotdState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(QOTD_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  emit(null);
}

function fromServer(question: QotdQuestion, previous: QotdState | null): QotdState {
  const state: QotdState = { dayKey: localDayKey(), question };
  if (question.answered && typeof question.correctIndex === 'number') {
    const kept = previous?.question.id === question.id ? previous.result : undefined;
    state.result = {
      correct: Boolean(question.correct),
      correctIndex: question.correctIndex,
      explanation: question.explanation ?? '',
      answerIndex: question.answerIndex ?? kept?.answerIndex ?? -1,
      streakDays: kept?.streakDays ?? 0,
      xpAwarded: kept?.xpAwarded ?? 0,
    };
  }
  return state;
}

/**
 * Today's question. Uses the stored copy for the rest of the local day unless
 * `force` (the card refreshes on focus so an answer given from a notification
 * or widget on another device shows up).
 */
export async function fetchQotd(opts: { force?: boolean } = {}): Promise<QotdState | null> {
  const stored = await loadQotdState();
  if (!opts.force && stored && stored.dayKey === localDayKey()) return stored;
  const question = await getQuestionOfTheDay();
  if (!question) return null;
  const state = fromServer(question, stored);
  await save(state);
  // Answered somewhere this JS never saw (the iOS widget answers natively,
  // or another device): it still counts for today's achievements.
  const knewAnswer = stored?.question.id === state.question.id && Boolean(stored.result);
  if (state.result && !knewAnswer) reportQotdAnswered();
  return state;
}

/**
 * Achievements: an answered question of the day. Every JS answer path (in-app
 * card, notification buttons, Android widget) goes through submitQotdAnswer;
 * the achievements engine counts a day once, so repeats are harmless.
 */
function reportQotdAnswered(): void {
  try {
    // Lazy: this store also runs in headless tasks before the app UI exists.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { reportProgress } = require('@/lib/achievements/store');
    Promise.resolve(reportProgress({ type: 'qotd_answered' })).catch(() => {});
  } catch {
    /* achievements are never allowed to break answering */
  }
}

/** Remember a question that arrived another way (push payload). */
export async function rememberQuestion(question: QotdQuestion): Promise<QotdState> {
  const stored = await loadQotdState();
  if (stored?.question.id === question.id) return stored;
  const state: QotdState = { dayKey: localDayKey(), question };
  await save(state);
  return state;
}

/** Answer and persist the verdict. Throws QotdApiError on failure. */
export async function submitQotdAnswer(
  id: string,
  answerIndex: number,
  known?: Partial<QotdQuestion>
): Promise<{ state: QotdState; result: QotdAnswerResult }> {
  const result = await answerQuestionOfTheDay(id, answerIndex);
  const stored = await loadQotdState();
  const base: QotdQuestion =
    stored?.question.id === id
      ? stored.question
      : { id, question: known?.question ?? '', options: known?.options ?? [], topic: known?.topic ?? '' };
  const state: QotdState = {
    dayKey: stored?.question.id === id ? stored.dayKey : localDayKey(),
    question: { ...base, answered: true },
    // The first answer is the one that counts; a replay keeps the stored pick.
    result: {
      ...result,
      answerIndex: result.alreadyAnswered ? stored?.result?.answerIndex ?? answerIndex : answerIndex,
    },
  };
  await save(state);
  reportQotdAnswered();
  return { state, result };
}
