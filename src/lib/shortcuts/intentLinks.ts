/**
 * Siri / Shortcuts hand-off (iOS). An App Intent that opens the app stores
 * its deep link in the App Group (targets/widgets/_shared/LearnrithmIntents.swift);
 * this reads it once the app is active, clears it, and returns the route.
 */
import { APP_GROUP } from '@/lib/widgets/constants';
import { getIosExtensionStorage } from '@/lib/widgets/native';
import { PENDING_INTENT_LINK_KEY, PENDING_INTENT_MAX_AGE_MS } from './constants';
import { deepLinkToRoute } from './routes';

/** Pure: stored JSON → route, or null when missing, stale or not ours. */
export function parsePendingIntentLink(raw: string | null | undefined, now: number = Date.now()): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const at = Number(parsed?.at);
    if (!Number.isFinite(at) || now - at > PENDING_INTENT_MAX_AGE_MS || at - now > 60_000) return null;
    return deepLinkToRoute(parsed?.url);
  } catch {
    return null;
  }
}

/** Reads and clears the pending link. Null on Android, web and older binaries. */
export function consumePendingIntentRoute(now: number = Date.now()): string | null {
  const ExtensionStorage = getIosExtensionStorage();
  if (!ExtensionStorage) return null;
  try {
    const storage = new ExtensionStorage(APP_GROUP) as any;
    if (typeof storage.get !== 'function') return null;
    const raw = storage.get(PENDING_INTENT_LINK_KEY);
    if (!raw) return null;
    if (typeof storage.remove === 'function') storage.remove(PENDING_INTENT_LINK_KEY);
    else storage.set(PENDING_INTENT_LINK_KEY, undefined);
    return parsePendingIntentLink(raw, now);
  } catch {
    return null;
  }
}
