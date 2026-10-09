/**
 * Ad Intent Service
 *
 * Asks the backend (POST /ads/intent) to phrase the ad-targeting message for
 * the Hola banner — the AI both picks the topic AND words the sentence, so
 * every request carries fresh phrasing (no static strings en masse). The
 * backend runs one token-lean gpt-4o-mini call (~150 tokens); this module
 * makes sure the app asks at most once per conversation state:
 *
 *  - Cached per `${chatId}:${messageCount}` — React re-renders / banner
 *    remounts for the same conversation state never re-fire the call.
 *  - In-flight dedup so concurrent renders share one request.
 *  - 2.5s timeout; ANY failure resolves to null → ChatAdBanner falls back to
 *    force-fill, so this service can never be the reason a banner breaks.
 */
import apiClient from './client';
import { intentMessageFromResponse, type TpcMessage } from '@/components/chatAdHtml';

const INTENT_TIMEOUT_MS = 2500;
/** Tail of the conversation sent for intent extraction (backend caps at 12). */
const MAX_TURNS_SENT = 6;
const MAX_CONTENT_CHARS = 300;
/** Optional screen hint sent along (backend caps at 120). */
const MAX_CONTEXT_CHARS = 120;
const CACHE_MAX = 50;

const cache = new Map<string, TpcMessage | null>();
const inflight = new Map<string, Promise<TpcMessage | null>>();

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
  const key = `${chatId ?? 'anon'}:${messages.length}:${context ?? ''}`;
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
    .then((res) => remember(key, intentMessageFromResponse(res.data?.message)))
    .catch(() => remember(key, null))
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

function remember(key: string, value: TpcMessage | null): TpcMessage | null {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}
