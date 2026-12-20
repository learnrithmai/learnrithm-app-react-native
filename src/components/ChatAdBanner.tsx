/**
 * ChatAdBanner
 *
 * Renders a Hola AI Ads (TPC / Prebid) placement inside a WebView, mirroring
 * the publisher's reference snippet in `expo/public/test-ad.html`. The HTML is
 * built by the pure `buildAdHtml` helper in `./chatAdHtml` (see that file for
 * why the page is shaped the way it is).
 *
 * The provider's bundle is web-only, so on native (iOS/Android) it runs inside
 * a sandboxed WebView. Beyond rendering the reference snippet, this component
 * only does what a WebView needs that a browser page does not:
 *
 *  - Size itself to the creative via the height reports the page posts back.
 *  - Route ad click-throughs to the system browser and block automatic/script
 *    top-frame redirects so the user isn't kicked out of the app.
 *  - Retry a failed request (WebView load error, or no fill within the grace
 *    window) a bounded number of times by remounting the page — a fresh page is
 *    a fresh auction — before collapsing the dead slot.
 *
 * It deliberately does NOT inject the bundle programmatically, call
 * `window.tpc.requestAd()`, force a slot min-height, or collapse from a fragile
 * innerHTML heuristic — all of those broke ad serving in the previous version.
 *
 * Architecture: `ChatAdBanner` memoizes the HTML for the current conversation
 * context and renders a keyed `AdWebView`. The key makes React remount the
 * WebView whenever the context changes, so each ad request starts from a clean
 * sizing state without resetting state inside an effect.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { holaHashedEmail } from '@/lib/ads/holaIdentity';
import { useAdsConsent } from '@/lib/ads/adsConsent';
import { koahClient } from '@/lib/ads/koah';
import KoahFallbackSlot from '@/components/KoahFallbackSlot';
import { logAdOutcome } from '@/lib/ads/adAnalytics';
import { adMessagesFingerprint, fetchAdIntent } from '@/lib/api/adIntentService';
import {
  areAdsEnabled,
  areAndroidAdsEnabled,
  remoteConfig,
} from '@/services/remoteConfig';
import * as rc from '@/services/remoteConfig';
import {
  buildAdHtml,
  DEFAULT_BUNDLE_URL,
  DEFAULT_PAGE_BASE_URL,
  DEFAULT_ZONE,
  FORCE_FILL_ADS,
  type TpcMessage,
  type TpcSettings,
} from './chatAdHtml';

// Re-exported so existing call sites (`import ChatAdBanner, { TpcMessage } from
// '@/components/ChatAdBanner'`) keep working unchanged.
export { buildAdHtml, type TpcMessage, type TpcSettings };

interface ChatAdBannerProps {
  messages: TpcMessage[];
  chatId?: string;
  /** Hola zone name (see AD_ZONES). */
  placementId?: string;
  bundleUrl?: string;
  /**
   * Minimum banner height (px). Defaults to 0 — the banner collapses completely
   * when no creative renders so there is no blank gap. Once a creative renders,
   * the measured height takes over.
   */
  minVisibleHeight?: number;
  /**
   * Show the "Upgrade to Pro — see zero ads" strip under the creative.
   * Off by default: the ads are kept small and quiet, with no upgrade line.
   */
  showUpgradeNudge?: boolean;
  /**
   * Ceiling for the rendered creative height (and for the pre-auction slot).
   * MAX_HEIGHT (400) stays the hard cap; a smaller maxAdHeight wins. The auth
   * layout passes 150: its docks bracket a Stack of fixed (non-scrollable in
   * two steps) wizard screens, and an uncapped 200-400px creative squeezed
   * the Continue button off-screen on small Android phones.
   */
  maxAdHeight?: number;
  /** Smaller footer banner: scaled-down creative, less space held, low cap. */
  compact?: boolean;
  /**
   * Origin the inline page should run under. Header-bidding bundles check the
   * page hostname against the publisher's allow-list, so this must be the
   * publisher's real site origin (NOT the CDN, NOT about:blank).
   */
  pageBaseUrl?: string;
  /**
   * Adaptive mode (default ON): the backend /ads/intent endpoint phrases the
   * ad context from this conversation (AI-picked topic AND AI-varied wording,
   * so Hola never sees one static string en masse). When resolution fails or
   * comes back unusable, force-fill (FORCE_FILL_MESSAGE) takes over — the
   * banner degrades to the pre-adaptive behavior. Pass `adaptive={false}` to
   * skip the round-trip and always force-fill.
   */
  adaptive?: boolean;
  /**
   * Optional screen/flow hint (e.g. onboarding step) sent to /ads/intent so the
   * AI phrases a screen-relevant ad context. Part of the service cache key, so
   * different screens resolve different (freshly worded) messages.
   */
  context?: string;
  /** No real messages yet → send none to Hola rather than a placeholder. */
  omitEmptyMessages?: boolean;
}

/**
 * The WebView starts at this height so (a) it lays out at all and (b) the SDK
 * sees a visible, measurable slot to bid on. If nothing renders after the grace
 * period the banner collapses to `minVisibleHeight` (0 by default).
 */
const INITIAL_LAYOUT_HEIGHT = 120;
/** How long to keep the slot visible waiting for an auction before collapsing. */
const NO_FILL_GRACE_MS = 6000;
/**
 * How many times a failed request (WebView load error, or no fill within the
 * grace window) is retried by remounting the WebView with a fresh page — a
 * fresh page is a fresh auction. Bounded so a persistently failing placement
 * can't burn auctions in a loop; after the last retry the slot collapses to
 * `minVisibleHeight` exactly as before.
 */
const MAX_LOAD_RETRIES = 2;
/** Guard against a runaway creative blowing up the chat layout. */
const MAX_HEIGHT = 400;
/** The SDK injects a ~20px shell into the placement before/without a creative.
 * Reports below this floor are that shell, not a fill — accepting one locked
 * the slot at a blank 20px strip forever (it also set sawFill, so the no-fill
 * collapse never fired). Real creatives measure >= 100px. */
const MIN_CREATIVE_HEIGHT = 60;
/**
 * Compact docks (onboarding, signup, course creation): the whole creative is
 * scaled down rather than cropped, a smaller space is held while the ad
 * loads, and the slot never grows past COMPACT_MAX_HEIGHT — so the banner
 * stays a footer and cannot push a step's own content or buttons around.
 */
const COMPACT_ZOOM = 0.6;
const COMPACT_INITIAL_HEIGHT = 64;
const COMPACT_MAX_HEIGHT = 92;

/** Shape of the navigation event we actually use (avoids a brittle type import). */
type NavEvent = {
  url: string;
  isTopFrame: boolean;
  navigationType?: string;
};

interface AdWebViewProps {
  html: string;
  /** Hola retries before giving up (0 when Koah takes the next turn). */
  maxRetries?: number;
  placementId: string;
  chatId?: string;
  messageCount: number;
  pageBaseUrl: string;
  minVisibleHeight: number;
  maxAdHeight: number;
  /** Called when the slot gave up waiting and collapsed with no ad. */
  /** Height held for the slot before an ad arrives. */
  initialHeight?: number;
  onEmpty?: () => void;
  /**
   * When true the slot takes no room in the layout until a creative arrives:
   * it waits as an invisible overlay (the page still gets a real, measurable
   * viewport to bid on) and only then becomes part of the column.
   */
  floatUntilFilled?: boolean;
  /** Called once, when the first creative has rendered. */
  onFill?: () => void;
}

/** Inner WebView that owns the per-request sizing lifecycle. Remounted per ad request. */
function AdWebView({
  html,
  placementId,
  chatId,
  messageCount,
  pageBaseUrl,
  minVisibleHeight,
  maxAdHeight,
  initialHeight = INITIAL_LAYOUT_HEIGHT,
  onEmpty,
  floatUntilFilled = false,
  onFill,
  maxRetries = MAX_LOAD_RETRIES,
}: AdWebViewProps) {
  const [filled, setFilled] = useState(false);
  // Both the pre-auction state and any accepted fill respect the caller's cap
  // (MAX_HEIGHT remains the absolute ceiling).
  const [adHeight, setAdHeight] = useState(
    Math.min(initialHeight, maxAdHeight),
  );
  // Load-failure retry counter (see MAX_LOAD_RETRIES). Bumping it remounts the
  // WebView below via `key`, which restarts the page — and with it the auction.
  const [retryCount, setRetryCount] = useState(0);
  // Touched only in handlers/effects (never during render), so the refs rule is
  // satisfied. `sawFill` records whether any creative height has been reported.
  // Deliberately NOT reset on retry: once a creative has rendered, a late load
  // error must not restart the auction over live ad inventory.
  const sawFillRef = useRef(false);

  /**
   * WebView load error (page failed to load). One bounded attempt of the
   * request lifecycle: bumping retryCount remounts the WebView (fresh page =
   * fresh auction). When a creative already rendered, do not retry.
   */
  const handleLoadError = useCallback((e: { nativeEvent: unknown }) => {
    console.error('[ChatAdBanner] WebView error:', e.nativeEvent);
    if (sawFillRef.current) return;
    setRetryCount((c) => (c < maxRetries ? c + 1 : c));
  }, [maxRetries]);

  // Give the auction a grace window to fill before retrying/collapsing an
  // empty slot. The setState here lives in a timer callback (not the effect
  // body), and the effect re-runs per attempt so each retry gets a full window.
  // Only when the retries are exhausted does an unfilled slot collapse to
  // `minVisibleHeight` (the pre-retry behavior).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!sawFillRef.current) {
        if (retryCount < maxRetries) setRetryCount(retryCount + 1);
        else {
          setAdHeight(0);
          onEmpty?.();
        }
      }
    }, NO_FILL_GRACE_MS);
    return () => clearTimeout(timer);
  }, [retryCount, onEmpty, maxRetries]);

  // iOS can fire onShouldStartLoadWithRequest twice for one navigation; remember
  // the last URL we handed off so we don't open the browser twice. Reset on each
  // mount (fresh request) via the component key.
  const lastExternalUrlRef = useRef<string>('');
  // The first top-frame navigation is the inline document itself; allow it.
  const firstNavRef = useRef(true);

  // Route genuine user taps (clicks) to the system browser and block every
  // automatic/script top-frame redirect. Sub-frame loads (iframe creatives) and
  // internal schemes are always allowed.
  const handleShouldStartLoad = useCallback((event: NavEvent): boolean => {
    const { url, isTopFrame, navigationType } = event;

    if (!/^https?:\/\//i.test(url)) return true; // internal schemes
    if (!isTopFrame) return true; // iframe creatives
    if (firstNavRef.current) {
      firstNavRef.current = false; // initial document load
      return true;
    }

    if (navigationType === 'click') {
      if (lastExternalUrlRef.current !== url) {
        lastExternalUrlRef.current = url;
        Linking.openURL(url).catch((err) => {
          console.warn('[ChatAdBanner] Failed to open URL externally:', err);
        });
      }
    } else if (__DEV__) {
      console.log('[ChatAdBanner] blocked auto top-frame nav:', url, `(${navigationType})`);
    }
    return false;
  }, []);

  const handleMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    let msg: { type?: string; height?: number; visualHeight?: number; level?: string; text?: string };
    try {
      msg = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (msg.type === 'tpc_size') {
      const h = msg.height ?? 0;
      if (h >= MIN_CREATIVE_HEIGHT) {
        if (!sawFillRef.current) {
          setFilled(true);
          onFill?.();
        }
        sawFillRef.current = true;
        // Size to what is actually on screen (after the page zoom); the raw
        // height above only decides whether a real creative has arrived.
        const onScreen = msg.visualHeight && msg.visualHeight > 0 ? msg.visualHeight : h;
        setAdHeight(Math.min(onScreen, MAX_HEIGHT, maxAdHeight));
      }
      // Smaller reports (0, or the SDK's ~20px empty shell) are ignored here:
      // the grace timer handles collapse so we don't yank the slot away
      // mid-auction, and the shell must not count as a fill.
    } else if (__DEV__ && msg.type === 'tpc_log') {
      const fn = msg.level === 'error' ? console.error : msg.level === 'warn' ? console.warn : console.log;
      fn(`[ChatAdBanner/${msg.level}] ${msg.text}`);
    } else if (__DEV__ && msg.type === 'tpc_state') {
      console.log(`[ChatAdBanner/state@${(msg as any).tag}]`, JSON.stringify({
        pbjs: (msg as any).pbjs,
        render: (msg as any).render,
        tpc: (msg as any).tpc,
        slotChildren: (msg as any).slotChildren,
        slotHtmlLen: (msg as any).slotHtmlLen,
        vis: (msg as any).vis,
        viewport: (msg as any).viewport,
        doc: (msg as any).doc,
        bodyMinH: (msg as any).bodyMinH,
        bodyH: (msg as any).bodyH,
        resources: (msg as any).resources,
      }));
    }
  }, [maxAdHeight, onFill]);

  const height = Math.max(adHeight, minVisibleHeight);
  const floating = floatUntilFilled && !filled;

  // The WebView is pinned inside a fixed-height wrapper (flex:1) rather than
  // styled with an explicit height. On iOS, RNCWebView participates in Auto
  // Layout via intrinsicContentSize (= content size, 0 until a creative
  // renders); given a bare explicit height, UIKit can override the Yoga frame
  // and collapse the view to ~1px — which zeroes the page viewport, bakes
  // viewportWidth 0 into the imprezia bidder params, and 400s the whole
  // auction (so no creative ever arrives to grow it back). A wrapper with a
  // fixed height + flex:1 child pins all four edges, which Auto Layout
  // respects regardless of content size.
  return (
    <View
      pointerEvents={floating ? 'none' : 'auto'}
      style={[
        styles.webviewWrapper,
        { height },
        floating ? styles.floating : height > 0 && styles.withBorder,
      ]}
    >
      <WebView
        // key=bump-on-retry remounts the native WebView so a failed request
        // restarts from a clean page (and a clean auction). testID encodes the
        // attempt so tests can observe the retry state machine; the first
        // attempt keeps the plain 'ad-webview' id.
        key={retryCount}
        testID={retryCount === 0 ? 'ad-webview' : `ad-webview-retry-${retryCount}`}
        source={{ html, baseUrl: pageBaseUrl }}
      // The prebid bundle is third-party; allow it to load over https.
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        allowsInlineMediaPlayback
        // Transparent so the banner blends with the themed container behind it.
        opaque={false}
        // The app is light-only: never let a phone in dark mode darken the
        // slot (it rendered as a black band above and below light screens).
        forceDarkOn={false}
        style={styles.webviewInner}
        onShouldStartLoadWithRequest={handleShouldStartLoad as any}
        onLoad={() =>
          console.log('[ChatAdBanner] WebView loaded', {
            placementId,
            hasChatId: !!chatId,
            messages: messageCount,
            baseUrl: pageBaseUrl,
          })
        }
        onMessage={handleMessage}
        onError={handleLoadError}
        onHttpError={(e) => console.warn('[ChatAdBanner] HTTP error:', e.nativeEvent)}
      />
    </View>
  );
}

function HolaBanner({
  messages,
  chatId,
  placementId = DEFAULT_ZONE,
  bundleUrl = DEFAULT_BUNDLE_URL,
  minVisibleHeight = 0,
  pageBaseUrl = DEFAULT_PAGE_BASE_URL,
  adaptive = true,
  context,
  /** Show the "Upgrade to Pro — see zero ads" strip under the creative. */
  showUpgradeNudge = false,
  maxAdHeight = MAX_HEIGHT,
  compact = false,
  koahFallback = true,
  omitEmptyMessages = false,
  onEmpty,
  onFill,
  onAllEmpty,
}: ChatAdBannerProps & HolaBannerExtraProps) {
  const router = useRouter();
  // AI intent only where a REAL conversation exists (AI-helper passes chatId).
  // Conversation-less surfaces (onboarding/auth/course docks) send their own
  // screen-context message instead: Hola's adgentek bidder validates the
  // session its SDK synthesizes for us, and a fabricated chatId is refused
  // ("imp has no conversation messages") — that made every dock auction
  // no-fill after the intent path shipped. Force-fill is also blocked by the
  // provider, so the fallback everywhere is the screen's own context message.
  const effectiveAdaptive = adaptive && !!chatId;
  const visible = useAdsVisible();
  const { user } = useAuth();
  const adsConsent = useAdsConsent();
  const hashedEmail = useMemo(
    () => holaHashedEmail(user?.email, user?.country, adsConsent),
    [user?.email, user?.country, adsConsent],
  );


  // Adaptive mode: resolve the conversation-derived ad context exactly once
  // per conversation state (the service caches per chatId + message count).
  // Until it resolves the banner renders nothing; the auction itself takes
  // 5-7s, so the ~0.5s intent round-trip costs nothing perceptible.
  const [intent, setIntent] = useState<TpcMessage | null>(null);
  const [intentResolved, setIntentResolved] = useState(!effectiveAdaptive);
  // Latest messages without re-firing the effect on identity-only changes.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // The conversation "changed" when its turn count OR the content of its
  // latest turns changes (a rolling window keeps the same length).
  const conversationState = `${messages.length}:${adMessagesFingerprint(messages)}`;
  const hasIntentRef = useRef(false);

  useEffect(() => {
    if (!effectiveAdaptive) return;
    let cancelled = false;
    // Hide the banner only while the FIRST message is being resolved. When
    // the conversation moves on, the current ad stays up until the new
    // message arrives (the wait can be several seconds), and a failed
    // refresh keeps the message we already have.
    if (!hasIntentRef.current) setIntentResolved(false);
    fetchAdIntent(messagesRef.current, chatId, context)
      .then((result) => {
        if (cancelled) return;
        if (result) {
          hasIntentRef.current = true;
          setIntent(result);
        } else if (!hasIntentRef.current) {
          setIntent(null);
        }
        setIntentResolved(true);
      })
      .catch(() => {
        // Service already catches internally; belt-and-braces fallback.
        if (cancelled) return;
        if (!hasIntentRef.current) setIntent(null);
        setIntentResolved(true);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveAdaptive, chatId, context, conversationState]);

  // "See zero ads" under a slot that ended up with no ad reads as a mistake,
  // so the strip goes away once the slot has collapsed empty. A new ad
  // request (new html) starts with the strip visible again.
  const [emptyHtml, setEmptyHtml] = useState<string | null>(null);

  const html = useMemo(
    () =>
      buildAdHtml(placementId, bundleUrl, { messages }, {
        dev: __DEV__,
        forceFill: false, // provider blocks synthetic-intent fills (2026-11)
        intent,
        zoom: compact ? COMPACT_ZOOM : undefined,
        hashedEmail,
        omitEmptyMessages,
      }),
    [placementId, bundleUrl, messages, intent, compact, hashedEmail, omitEmptyMessages],
  );

  const slotEmpty = emptyHtml === html;
  // Koah stand-in that never reports: treat it as empty after KOAH_WAIT_MS.
  const [koahFilledHtml, setKoahFilledHtml] = useState<string | null>(null);
  const koahStandIn = slotEmpty && !!koahClient && koahFallback;
  useEffect(() => {
    if (!koahStandIn || koahFilledHtml === html) return;
    const t = setTimeout(() => onAllEmpty?.(), KOAH_WAIT_MS);
    return () => clearTimeout(t);
  }, [koahStandIn, koahFilledHtml, html, onAllEmpty]);
  // One Koah request per Hola request (a new context gets a new Koah ad).
  const koahCacheKey = useMemo(() => `koah-${placementId}-${Date.now().toString(36)}-${html.length}`, [placementId, html]);
  const withKoah = !!koahClient && koahFallback;
  const handleEmpty = useCallback(() => {
    setEmptyHtml(html);
    onEmpty?.();
    // Without a Koah stand-in the spot is now empty for good.
    if (!withKoah) onAllEmpty?.();
  }, [html, onEmpty, onAllEmpty, withKoah]);
  // Compact banners take no room until they have an ad to show.
  const [filledHtml, setFilledHtml] = useState<string | null>(null);
  const handleFill = useCallback(() => {
    setFilledHtml(html);
    onFill?.();
  }, [html, onFill]);
  const waitingForAd = compact && filledHtml !== html;

  // Remote Config switches (`feature_ads`, `feature_ads_android`) and Pro
  // users: checked before the WebView mounts, so no ad request ever fires.
  if (!visible) return null;

  // Adaptive mode still waiting on the intent round-trip — render nothing
  // rather than burn an auction on the fallback context we're about to replace.
  if (!intentResolved) return null;

  // key=html remounts the WebView for each new conversation context, giving every
  // ad request a fresh sizing lifecycle without resetting state in an effect.
  // The upgrade strip sits BELOW the creative, outside the WebView — publisher
  // chrome, never an overlay on the ad (keeps Hola's alteration policy clean).
  // Only free users reach this point (isPro returns null above), so the strip
  // is exactly where it converts.
  return (
    <View>
      <AdWebView
        key={html}
        onEmpty={handleEmpty}
        html={html}
        placementId={placementId}
        chatId={chatId}
        messageCount={messages.length}
        pageBaseUrl={pageBaseUrl}
        minVisibleHeight={minVisibleHeight}
        maxAdHeight={compact ? Math.min(maxAdHeight, COMPACT_MAX_HEIGHT) : maxAdHeight}
        initialHeight={compact ? COMPACT_INITIAL_HEIGHT : undefined}
        floatUntilFilled={compact}
        onFill={handleFill}
        maxRetries={koahClient ? 0 : undefined}
      />
      {/* Mediation: Hola had its turn and came back empty → Koah bids in the
          same slot, with the same on-screen context. */}
      {slotEmpty && koahClient && koahFallback && (
        <KoahFallbackSlot messages={messages} screen={context} cacheKey={koahCacheKey} onNoFill={onAllEmpty} onFill={() => setKoahFilledHtml(html)} />
      )}
      {showUpgradeNudge && !slotEmpty && !waitingForAd && (
        <Pressable
          testID="ad-upgrade-strip"
          onPress={() => router.push('/pricing')}
          style={styles.upgradeStrip}
          accessibilityRole="button"
          accessibilityLabel="Upgrade to Pro and see zero ads"
        >
          <Text style={styles.upgradeText}>⚡ Upgrade to Pro — see zero ads</Text>
        </Pressable>
      )}
    </View>
  );
}


/**
 * Whether ads may show at all: Remote Config `feature_ads` (and
 * `feature_ads_android` on Android) and never for Pro subscribers. The
 * synchronous reads cover the common case; the effect re-reads once config
 * initialisation settles so a console flip applies mid-session.
 */
export function useAdsVisible(): boolean {
  const [adsEnabled, setAdsEnabled] = useState(areAdsEnabled);
  const [androidAdsEnabled, setAndroidAdsEnabled] = useState(areAndroidAdsEnabled);
  const { isPro } = useAuth();
  useEffect(() => {
    let cancelled = false;
    remoteConfig.initialize().finally(() => {
      if (!cancelled) {
        setAdsEnabled(areAdsEnabled());
        setAndroidAdsEnabled(areAndroidAdsEnabled());
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!adsEnabled) return false;
  if (Platform.OS === 'android' && !androidAdsEnabled) return false;
  return !isPro;
}

interface HolaBannerExtraProps {
  /** Off inside the Hola + Koah pair (the pair does its own mediation). */
  koahFallback?: boolean;
  onEmpty?: () => void;
  onFill?: () => void;
  /** Hola came back empty and so did its Koah stand-in (nothing on screen). */
  onAllEmpty?: () => void;
}

/**
 * ChatAdBanner — the app's ad spot.
 *
 * With Koah available it is a PAIR: one Hola ad and one Koah ad, both slim
 * (see AdPair). Without Koah (or with `pair={false}`) it is the single Hola
 * banner, with Koah as its fallback when Hola comes back empty.
 */
export default function ChatAdBanner({ pair = true, ...props }: ChatAdBannerProps & { pair?: boolean }) {
  const { hola, koah } = useAdNetworks();
  const koahOn = !!koahClient && koah;
  if (!hola && !koahOn) return null;
  if (!hola) return <KoahOnlySlot {...props} />;
  if (koahOn && pair) return <AdPair {...props} />;
  return <SingleBanner {...props} koahFallback={koahOn} />;
}

/**
 * Remote Config `feature_ads_hola` / `feature_ads_koah` (both default on), so
 * either network can be switched off from the Firebase console without a
 * release. Re-read once config initialisation settles.
 */
function readAdNetworks(): { hola: boolean; koah: boolean } {
  // A switch that can't be read counts as on (the old behaviour).
  const read = (fn: unknown) => {
    try {
      return typeof fn === 'function' ? fn() !== false : true;
    } catch {
      return true;
    }
  };
  return { hola: read(rc.isHolaEnabled), koah: read(rc.isKoahEnabled) };
}

function useAdNetworks(): { hola: boolean; koah: boolean } {
  const [state, setState] = useState(readAdNetworks);
  useEffect(() => {
    let cancelled = false;
    remoteConfig.initialize().finally(() => {
      if (!cancelled) setState(readAdNetworks());
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

/** Hola switched off: the slot shows a Koah ad alone. */
function KoahOnlySlot(props: ChatAdBannerProps) {
  const visible = useAdsVisible();
  const [cacheKey] = useState(() => `koah-only-${props.placementId ?? 'zone'}-${Date.now().toString(36)}`);
  if (!visible) return null;
  return <KoahFallbackSlot messages={props.messages} screen={props.context} cacheKey={cacheKey} />;
}

function contextKeyFor(props: ChatAdBannerProps): string {
  return `${props.placementId ?? ''}|${props.context ?? ''}|${props.messages.length}:${adMessagesFingerprint(props.messages)}`;
}

/**
 * Bid again when a spot ended up empty: after PAIR_EMPTY_RETRY_MS, at most
 * PAIR_EMPTY_MAX_RETRIES times for the same context (a new context resets it,
 * since it is a new request anyway). Returns the key to mount the spot with
 * (changes per retry → fresh auction) and the callback for "all empty".
 */
function useEmptySpotRetry(contextKey: string): { cellsKey: string; onAllEmpty: () => void } {
  const [retry, setRetry] = useState({ key: contextKey, n: 0 });
  const tries = retry.key === contextKey ? retry.n : 0;
  const [emptyAt, setEmptyAt] = useState<string | null>(null);
  const cellsKey = `${contextKey}#${tries}`;
  useEffect(() => {
    if (emptyAt !== cellsKey || tries >= PAIR_EMPTY_MAX_RETRIES) return;
    const t = setTimeout(() => setRetry({ key: contextKey, n: tries + 1 }), PAIR_EMPTY_RETRY_MS);
    return () => clearTimeout(t);
  }, [emptyAt, cellsKey, contextKey, tries]);
  const onAllEmpty = useCallback(() => setEmptyAt(cellsKey), [cellsKey]);
  return { cellsKey, onAllEmpty };
}

/**
 * The single banner (`pair={false}`, short screens, or no Koah): Hola with
 * Koah as its stand-in, and the same empty-spot retry as the pair, so a
 * single spot never stays empty for a whole screen without bidding again.
 */
function SingleBanner({ koahFallback = true, ...props }: ChatAdBannerProps & { koahFallback?: boolean }) {
  const { cellsKey, onAllEmpty } = useEmptySpotRetry(contextKeyFor(props));
  return <HolaBanner key={cellsKey} {...props} koahFallback={koahFallback} onAllEmpty={onAllEmpty} />;
}

/** Width (dp) the pair needs to sit on one line: Koah's smallest card is
 * 240 dp wide, so two cells plus the gap. Narrower (every phone) → stacked. */
const PAIR_ROW_MIN_WIDTH = 488;
const PAIR_GAP = 8;
type SlotState = 'wait' | 'filled' | 'empty';
let pairTurns = 0;
/** A spot where both networks came back empty bids again after this long… */
const PAIR_EMPTY_RETRY_MS = 30000;
/** …at most this many times for the same screen/context (Hola reads endless
 * re-requests as test traffic). */
const PAIR_EMPTY_MAX_RETRIES = 2;
/** Longest a pair waits for Koah to report a fill or no-fill. */
const KOAH_WAIT_MS = 15000;

/**
 * AdPair — one Hola ad and one Koah ad in the same spot, both slim.
 *
 *  - Each new context (a new chat turn, a new onboarding answer, a new
 *    screen) is a new pair of requests, and the two swap places, so neither
 *    network always has the top/left spot.
 *  - If Hola has no ad, its cell shows a second Koah ad; if Koah has no ad,
 *    its cell runs a second Hola auction. If a cell's stand-in is empty too,
 *    the cell disappears and the other ad keeps the space.
 *  - Nothing takes space until it has an ad (compact Hola floats until
 *    filled; Koah's card wraps its content).
 *  - Side by side when there is room for two Koah cards (tablets), stacked
 *    one above the other on phones.
 */
function AdPair(props: ChatAdBannerProps) {
  const visible = useAdsVisible();
  const contextKey = contextKeyFor(props);
  // Empty-spot retries for THIS context (resets when the context changes,
  // because a new context is a new pair anyway).
  const { cellsKey, onAllEmpty } = useEmptySpotRetry(contextKey);
  if (!visible) return null;
  return (
    <AdPairCells
      key={cellsKey}
      {...props}
      contextKey={contextKey}
      onAllEmpty={onAllEmpty}
    />
  );
}

function AdPairCells(props: ChatAdBannerProps & { contextKey: string; onAllEmpty?: () => void }) {
  const { messages, context, contextKey, onAllEmpty } = props;
  // One turn per mount (the key above remounts per context) → alternate sides.
  const [turn] = useState(() => pairTurns++);
  const [hola, setHola] = useState<SlotState>('wait');
  const [koah, setKoah] = useState<SlotState>('wait');
  const [width, setWidth] = useState(0);
  // Fresh per mount (this component remounts per context).
  const [cacheBase] = useState(() => `koah-${props.placementId ?? 'zone'}-${Date.now().toString(36)}-${contextKey.length}`);

  const holaProps = { ...props, compact: true, koahFallback: false };
  const holaCell =
    hola !== 'empty' ? (
      <HolaBanner
        {...holaProps}
        onFill={() => {
          setHola('filled');
          logAdOutcome('hola', 'filled');
        }}
        onEmpty={() => {
          setHola('empty');
          logAdOutcome('hola', 'empty');
        }}
      />
    ) : koah !== 'empty' ? (
      // Hola had nothing: Koah takes this cell too.
      <KoahFallbackSlot messages={messages} screen={context} cacheKey={`${cacheBase}-b`} />
    ) : null;
  const koahCell =
    koah !== 'empty' ? (
      <KoahFallbackSlot
        messages={messages}
        screen={context}
        cacheKey={`${cacheBase}-a`}
        onFill={() => setKoah('filled')}
        onNoFill={() => setKoah('empty')}
      />
    ) : hola !== 'empty' ? (
      // Koah had nothing: a second Hola auction takes this cell.
      <HolaBanner {...holaProps} />
    ) : null;

  // A Koah card that never reports (stalled request) must not hold the cell
  // forever: after KOAH_WAIT_MS it counts as empty, so a second Hola auction
  // takes the cell and the empty-spot retry can still fire.
  useEffect(() => {
    if (koah !== 'wait') return;
    const t = setTimeout(() => setKoah((k) => (k === 'wait' ? 'empty' : k)), KOAH_WAIT_MS);
    return () => clearTimeout(t);
  }, [koah]);
  const allEmpty = hola === 'empty' && koah === 'empty';
  useEffect(() => {
    if (allEmpty) onAllEmpty?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allEmpty]);
  const row = width >= PAIR_ROW_MIN_WIDTH;
  const holaFirst = turn % 2 === 0;
  const cells = holaFirst ? [holaCell, koahCell] : [koahCell, holaCell];
  return (
    <View
      testID="ad-pair"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.pair, row ? styles.pairRow : styles.pairColumn]}
    >
      {cells.map((cell, i) =>
        cell ? (
          <View key={i} style={row ? styles.pairCellRow : styles.pairCellColumn}>
            {cell}
          </View>
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { width: '100%', gap: PAIR_GAP },
  pairRow: { flexDirection: 'row', alignItems: 'flex-end' },
  pairColumn: { flexDirection: 'column' },
  pairCellRow: { flex: 1, minWidth: 0 },
  pairCellColumn: { width: '100%' },
  // Fixed-height shell the WebView is pinned into (see the return comment in
  // AdWebView): the wrapper carries the measured/animated height, the WebView
  // fills it, so neither Auto Layout nor a missing creative can collapse the
  // frame before the auction runs.
  webviewWrapper: {
    width: '100%',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  webviewInner: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
  // Waiting for an ad: out of the column, unseen, and not catching touches.
  floating: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
  },
  withBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  upgradeStrip: {
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  upgradeText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
});
