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
import { Linking, Platform, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { Colors } from '@/styles/theme';
import {
  ANDROID_ADS_ENABLED,
  buildAdHtml,
  DEFAULT_BUNDLE_URL,
  DEFAULT_PAGE_BASE_URL,
  DEFAULT_PLACEMENT_ID,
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
  userId?: string;
  placementId?: string;
  bundleUrl?: string;
  settings?: TpcSettings;
  /**
   * Minimum banner height (px). Defaults to 0 — the banner collapses completely
   * when no creative renders so there is no blank gap. Once a creative renders,
   * the measured height takes over.
   */
  minVisibleHeight?: number;
  /**
   * Origin the inline page should run under. Header-bidding bundles check the
   * page hostname against the publisher's allow-list, so this must be the
   * publisher's real site origin (NOT the CDN, NOT about:blank).
   */
  pageBaseUrl?: string;
}

/**
 * The WebView starts at this height so (a) it lays out at all and (b) the SDK
 * sees a visible, measurable slot to bid on. If nothing renders after the grace
 * period the banner collapses to `minVisibleHeight` (0 by default).
 */
const INITIAL_LAYOUT_HEIGHT = 120;
/** How long to keep the slot visible waiting for an auction before collapsing. */
const NO_FILL_GRACE_MS = 6000;
/** Guard against a runaway creative blowing up the chat layout. */
const MAX_HEIGHT = 400;
/** The SDK injects a ~20px shell into the placement before/without a creative.
 * Reports below this floor are that shell, not a fill — accepting one locked
 * the slot at a blank 20px strip forever (it also set sawFill, so the no-fill
 * collapse never fired). Real creatives measure >= 100px. */
const MIN_CREATIVE_HEIGHT = 60;

/** Shape of the navigation event we actually use (avoids a brittle type import). */
type NavEvent = {
  url: string;
  isTopFrame: boolean;
  navigationType?: string;
};

interface AdWebViewProps {
  html: string;
  placementId: string;
  chatId?: string;
  messageCount: number;
  pageBaseUrl: string;
  minVisibleHeight: number;
}

/** Inner WebView that owns the per-request sizing lifecycle. Remounted per ad request. */
function AdWebView({
  html,
  placementId,
  chatId,
  messageCount,
  pageBaseUrl,
  minVisibleHeight,
}: AdWebViewProps) {
  const [adHeight, setAdHeight] = useState(INITIAL_LAYOUT_HEIGHT);
  // Touched only in handlers/effects (never during render), so the refs rule is
  // satisfied. `sawFill` records whether any creative height has been reported.
  const sawFillRef = useRef(false);

  // Give the auction a grace window to fill before collapsing an empty slot.
  // The setState here lives in a timer callback (not the effect body).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!sawFillRef.current) setAdHeight(0);
    }, NO_FILL_GRACE_MS);
    return () => clearTimeout(timer);
  }, []);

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
    let msg: { type?: string; height?: number; level?: string; text?: string };
    try {
      msg = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }

    if (msg.type === 'tpc_size') {
      const h = msg.height ?? 0;
      if (h >= MIN_CREATIVE_HEIGHT) {
        sawFillRef.current = true;
        setAdHeight(Math.min(h, MAX_HEIGHT));
      }
      // Smaller reports (0, or the SDK's ~20px empty shell) are ignored here:
      // the grace timer handles collapse so we don't yank the slot away
      // mid-auction, and the shell must not count as a fill.
    } else if (__DEV__ && msg.type === 'tpc_log') {
      const fn = msg.level === 'error' ? console.error : msg.level === 'warn' ? console.warn : console.log;
      fn(`[ChatAdBanner/${msg.level}] ${msg.text}`);
    }
  }, []);

  const height = Math.max(adHeight, minVisibleHeight);

  return (
    <WebView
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
      style={[styles.webview, { height }, height > 0 && styles.withBorder]}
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
      onError={(e) => console.error('[ChatAdBanner] WebView error:', e.nativeEvent)}
      onHttpError={(e) => console.warn('[ChatAdBanner] HTTP error:', e.nativeEvent)}
    />
  );
}

export default function ChatAdBanner({
  messages,
  chatId,
  userId,
  placementId = DEFAULT_PLACEMENT_ID,
  bundleUrl = DEFAULT_BUNDLE_URL,
  settings,
  minVisibleHeight = 0,
  pageBaseUrl = DEFAULT_PAGE_BASE_URL,
}: ChatAdBannerProps) {
  const html = useMemo(
    () =>
      buildAdHtml(placementId, bundleUrl, { messages, chatId, userId }, {
        settings,
        dev: __DEV__,
        forceFill: FORCE_FILL_ADS,
      }),
    [placementId, bundleUrl, messages, chatId, userId, settings],
  );

  // Android kill-switch (see ANDROID_ADS_ENABLED). Returns before the WebView
  // mounts, so no ad request is ever made there. iOS and web are unaffected.
  if (Platform.OS === 'android' && !ANDROID_ADS_ENABLED) return null;

  // key=html remounts the WebView for each new conversation context, giving every
  // ad request a fresh sizing lifecycle without resetting state in an effect.
  return (
    <AdWebView
      key={html}
      html={html}
      placementId={placementId}
      chatId={chatId}
      messageCount={messages.length}
      pageBaseUrl={pageBaseUrl}
      minVisibleHeight={minVisibleHeight}
    />
  );
}

const styles = StyleSheet.create({
  webview: {
    width: '100%',
    backgroundColor: 'transparent',
  },
  withBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
});
