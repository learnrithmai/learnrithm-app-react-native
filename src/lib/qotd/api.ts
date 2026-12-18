/**
 * Question of the day API — plain fetch, no axios client.
 *
 * It has to run where the app UI does not: the notification-action handler
 * (app woken in the background) and the Android widget's headless task. So it
 * reads the session token straight from AsyncStorage (the same key the API
 * client uses), refreshes it once on a 401 and never navigates or shows UI.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QotdAnswerResult, QotdQuestion } from './types';

export const QOTD_API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
const ACCESS_TOKEN_KEY = 'auth_access_token';
const DEFAULT_TIMEOUT_MS = 20_000;

export class QotdApiError extends Error {
  constructor(
    public kind: 'auth' | 'network' | 'timeout' | 'server',
    public status = 0,
    public code?: string
  ) {
    super(`qotd ${kind}${status ? ` ${status}` : ''}`);
  }
}

async function refreshSession(): Promise<boolean> {
  try {
    // Lazy: the auth service pulls in the full API client.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { authService } = require('../api/authService');
    const result = await authService.refreshTokensDetailed();
    return result?.outcome === 'refreshed';
  } catch {
    return false;
  }
}

export async function authedRequest<T>(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number } = {},
  allowRefresh = true
): Promise<T> {
  const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
  if (!token) throw new QotdApiError('auth', 401);

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), init.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${QOTD_API_BASE}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller?.signal,
    });
  } catch (error: any) {
    throw new QotdApiError(error?.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) {
    if (allowRefresh && (await refreshSession())) return authedRequest<T>(path, init, false);
    throw new QotdApiError('auth', 401);
  }
  let json: any = null;
  try {
    json = await response.json();
  } catch {
    /* empty / non-JSON body */
  }
  if (!response.ok) throw new QotdApiError('server', response.status, json?.code);
  return json as T;
}

function isQuestion(q: any): q is QotdQuestion {
  return (
    !!q &&
    typeof q.id === 'string' &&
    typeof q.question === 'string' &&
    Array.isArray(q.options) &&
    q.options.length === 4
  );
}

/** Today's question, or null when the server has nothing to ask yet (404). */
export async function getQuestionOfTheDay(): Promise<QotdQuestion | null> {
  try {
    const q = await authedRequest<QotdQuestion>('/quiz/question-of-the-day');
    return isQuestion(q) ? q : null;
  } catch (error) {
    if (error instanceof QotdApiError && error.status === 404) return null;
    throw error;
  }
}

export async function answerQuestionOfTheDay(id: string, answerIndex: number): Promise<QotdAnswerResult> {
  const r = await authedRequest<QotdAnswerResult>('/quiz/question-of-the-day/answer', {
    method: 'POST',
    body: { id, answerIndex },
  });
  return {
    correct: Boolean(r?.correct),
    correctIndex: Number(r?.correctIndex ?? 0),
    explanation: typeof r?.explanation === 'string' ? r.explanation : '',
    streakDays: Number(r?.streakDays ?? 0),
    xpAwarded: Number(r?.xpAwarded ?? 0),
    alreadyAnswered: Boolean(r?.alreadyAnswered),
  };
}
