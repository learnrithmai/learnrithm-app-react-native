/**
 * Attribution-link → in-app route bridge.
 *
 * Jerry assignment emails now link to our own domain,
 *   https://app.learnrithm.com/assignments/<id>
 * (Universal/App Links — the OS delivers the URL to expo-router natively).
 * They previously used an AppsFlyer OneLink,
 *   https://onelink.to/eja4uz?deep_link_value=learnrithm://assignments/<id>
 * — attribution always worked (installs were counted), but the payload was
 * dropped inside the app: appsflyerService fires onDeepLink/onConversionData
 * into listeners that nobody ever registered, so tapping the link after
 * downloading just opened the app at home.
 *
 * This module registers both listeners, extracts the deep-link target, and
 * navigates via expo-router's imperative router once the session exists
 * (a fresh install may land before sign-in — the target is held and retried,
 * never navigated while unauthenticated). Non-blocking, fully swallowed.
 * It still covers AppsFlyer-attributed traffic (ads etc.) that routes
 * through AppsFlyer links.
 */
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { appsFlyerService } from './appsflyer';

const log = (msg: string): void => console.log(`[DeepLink] ${msg}`);
const warn = (msg: string): void => console.warn(`[DeepLink] ${msg}`);

const AUTH_TOKEN_KEY = 'auth_access_token';
const PENDING_KEY = 'pending_deep_link_route';
const AUTH_POLL_MS = 1_500;
const AUTH_POLL_MAX_TRIES = 20; // ~30s per attempt
const ALLOWED_SCHEME = 'learnrithm';

/** Extract the deep-link target string from any AppsFlyer payload shape. */
export function parseDeepLinkPayload(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;

  const candidates: unknown[] = [d.deep_link_value, d.af_dp];
  if (d.data && typeof d.data === 'object') candidates.push((d.data as Record<string, unknown>).deep_link_value);
  if (typeof d.data === 'string') {
    try {
      const parsed = JSON.parse(d.data) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') candidates.push(parsed.deep_link_value);
    } catch {
      // data as a plain string is handled by the candidates push below
      candidates.push(d.data);
    }
  }

  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return null;
}

/** Map a deep-link URI to an in-app route. Only the app's own scheme is
 *  accepted — a foreign link must never navigate. */
export function mapToRoute(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith(`${ALLOWED_SCHEME}://`)) {
    const path = trimmed.slice(`${ALLOWED_SCHEME}://`.length).replace(/^\/+/, '');
    if (!path) return null;
    return `/${path}`;
  }
  return null;
}

/** Resolve the in-app route from an AppsFlyer payload, or null. */
function routeFromPayload(data: unknown): string | null {
  return mapToRoute(parseDeepLinkPayload(data));
}

async function hasSession(): Promise<boolean> {
  try {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    return Boolean(token && token.trim());
  } catch {
    return false;
  }
}

let lastNavigatedRoute: string | null = null;

/** Poll for a session (splash/sign-in), then push the route exactly once. */
async function navigateWhenReady(route: string): Promise<void> {
  if (route === lastNavigatedRoute) return;
  // Claim SYNCHRONOUSLY before any await — UDL and deferred conversion can
  // both fire for one click, and two concurrent polls would each pass a
  // check-then-set guard (found by the dedupe test).
  lastNavigatedRoute = route;
  for (let i = 0; i < AUTH_POLL_MAX_TRIES; i++) {
    if (await hasSession()) {
      lastNavigatedRoute = route;
      try {
        router.push(route as never);
        log(`navigated to ${route}`);
      } catch (err) {
        warn(`navigation to ${route} failed: ${err instanceof Error ? err.message : err}`);
      }
      return;
    }
    await new Promise((r) => setTimeout(r, AUTH_POLL_MS));
  }
  // Don't lose the target: a deferred-email user may take longer than one
  // attempt to download → sign up → reach a session. Persist it; the next
  // app open resumes (resumePendingDeepLink on attach).
  try {
    await AsyncStorage.setItem(PENDING_KEY, route);
    warn(`no session yet — ${route} saved for next launch`);
  } catch (err) {
    warn(`could not persist pending route: ${err instanceof Error ? err.message : err}`);
  }
}

/**
 * A community redeem link (deep_link_value=learnrithm://redeem/<code>, e.g.
 * the Android "get the app" link on the web redeem page) is not a screen to
 * open: keep the code now, so it survives sign-up, and let the root layout
 * redeem it once the learner is signed in (lib/appClip/handoff).
 */
function holdRedeemRoute(route: string, source: 'link' | 'deferred-link'): boolean {
  const match = /^\/redeem\/([^/?#]+)/.exec(route);
  if (!match) return false;
  try {
    // Lazy: only a redeem link needs it, and it keeps this module light.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const handoff = require('@/lib/appClip/handoff') as typeof import('@/lib/appClip/handoff');
    void handoff.stashRedeemCode(match[1], source).then(async (kept) => {
      // Already signed in (link tapped with the app installed): redeem now.
      if (kept && (await hasSession())) await handoff.runAppClipHandoff(true);
    });
    log('redeem code kept for sign-in');
  } catch (err) {
    warn(`could not keep redeem code: ${err instanceof Error ? err.message : err}`);
  }
  // Never a screen to push, even when the code turned out unusable.
  return true;
}

let attached = false;

/**
 * Hold a deep-link route for a student who tapped it BEFORE signing in
 * (BUG-023: a cold universal-link / scheme open of
 * `learnrithm://assignments/<id>` mounts the target screen directly, so the
 * navigateWhenReady hold in this module never sees that tap). The screen calls
 * this when it finds no session; the pending route is consumed by
 * `attachAppsFlyerDeepLinkRouting` on the next launch, once the session exists.
 * Never throws.
 */
export async function holdPendingRoute(route: string): Promise<void> {
  if (!route || !route.trim()) return;
  try {
    await AsyncStorage.setItem(PENDING_KEY, route.trim());
    log(`${route} held for the next launch (no session yet)`);
  } catch (err) {
    warn(`could not hold pending route: ${err instanceof Error ? err.message : err}`);
  }
}

/** Register the AppsFlyer listeners. Idempotent — safe to call from boot. */
export function attachAppsFlyerDeepLinkRouting(): void {
  if (attached) return;
  attached = true;

  // A previous launch saved a target the student never reached (email →
  // download → sign-up took longer than one attempt). Resume it now — the
  // session is usually restored by the time boot reaches here.
  void (async () => {
    try {
      const saved = await AsyncStorage.getItem(PENDING_KEY);
      if (saved) {
        await AsyncStorage.removeItem(PENDING_KEY);
        lastNavigatedRoute = null; // fresh attempt, the old claim is stale
        await navigateWhenReady(saved);
      }
    } catch (err) {
      warn(`pending deep link resume failed: ${err instanceof Error ? err.message : err}`);
    }
  })();

  // App opened via an OneLink click (installed case + click-again case)
  appsFlyerService.onDeepLink((data: unknown) => {
    const route = routeFromPayload(data);
    if (route && !holdRedeemRoute(route, 'link')) void navigateWhenReady(route);
  });

  // Deferred deep link: the click happened BEFORE install (email → store →
  // first launch). Only meaningful on first launch.
  appsFlyerService.onConversionData((data: unknown) => {
    const d = data as { is_first_launch?: boolean } | null;
    if (!d?.is_first_launch) return;
    const route = routeFromPayload(data);
    if (route && !holdRedeemRoute(route, 'deferred-link')) void navigateWhenReady(route);
  });

  log('AppsFlyer deep-link routing attached');
}

/** Test hook: reset module-level dedupe/attachment state. */
export function resetForTests(): void {
  attached = false;
  lastNavigatedRoute = null;
}
