/**
 * Ad Intent Service
 *
 * Asks the backend (POST /ads/intent) to phrase the ad-targeting message for
 * the Hola banner — the AI both picks the topic AND words the sentence, so
 * every request carries fresh phrasing (no static strings en masse). The
 * backend runs one token-lean gpt-4o-mini call (~150 tokens); this module
 * makes sure the app asks at most once per conversation state:
 *
 *  - Cached per conversation state (chat id, turn count, a fingerprint of
 *    the latest turns, screen hint) — React re-renders / banner remounts for
 *    the same state never re-fire the call, and two different conversations
 *    of the same length can no longer share an answer.
 *  - In-flight dedup so concurrent renders share one request.
 *  - 10s timeout; ANY failure resolves to null → ChatAdBanner falls back to
 *    force-fill, so this service can never be the reason a banner breaks.
 *  - Only a real answer is cached. A failure or an empty answer is NOT
 *    remembered: it used to be, so one slow response left that screen
 *    without an AI message for the rest of the app session.
 */
import apiClient from './client';
import { intentMessageFromResponse, type TpcMessage } from '@/components/chatAdHtml';

/**
 * How long to wait for the backend. It answers most screens from a ready
 * queue in well under a second; a real conversation needs one model call,
 * which has taken up to ~9s. 2.5s cut most of those off (owner decision
 * 2026-11-24: 10s).
 */
const INTENT_TIMEOUT_MS = 10000;
/** Tail of the conversation sent for intent extraction (backend caps at 12). */
const MAX_TURNS_SENT = 6;
const MAX_CONTENT_CHARS = 300;
/** Optional screen hint sent along (backend caps at 120). */
const MAX_CONTEXT_CHARS = 120;
const CACHE_MAX = 50;

const cache = new Map<string, TpcMessage>();
const inflight = new Map<string, Promise<TpcMessage | null>>();

/**
 * Short, stable fingerprint of the turns that would be sent (djb2). Part of
 * the cache key, and what ChatAdBanner watches to know the conversation
 * moved on: a rolling window of the last few turns keeps the same LENGTH
 * while its content changes.
 */
export function adMessagesFingerprint(messages: TpcMessage[]): string {
  let hash = 5381;
  for (const m of messages.slice(-MAX_TURNS_SENT)) {
    const text = `${m.role}:${m.content.slice(0, MAX_CONTENT_CHARS)}|`;
    for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}

/**
 * Resolves the ad-context message for this conversation state, or null when
 * there is no commercial angle (or the call failed). Cached — safe to call
 * from render-adjacent code as long as the conversation state is stable.
 *
 * `context` is an optional screen hint (e.g. onboarding step); it participates
 * in the cache key so different screens get different AI-phrased messages.
 */
export async function fetchAdIntent(
  messages: TpcMessage[],
  chatId?: string,
  context?: string,
): Promise<TpcMessage | null> {
  const key = `${chatId ?? 'anon'}:${messages.length}:${adMessagesFingerprint(messages)}:${context ?? ''}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const running = inflight.get(key);
  if (running) return running;

  const promise = apiClient
    .post(
      '/ads/intent',
      {
        messages: messages
          .slice(-MAX_TURNS_SENT)
          .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CONTENT_CHARS) })),
        ...(context ? { context: context.slice(0, MAX_CONTEXT_CHARS) } : {}),
      },
      { timeout: INTENT_TIMEOUT_MS },
    )
    .then((res) => {
      const message = intentMessageFromResponse(res.data?.message);
      return message ? remember(key, message) : null;
    })
    .catch(() => null)
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

function remember(key: string, value: TpcMessage): TpcMessage {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}
