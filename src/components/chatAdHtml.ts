/**
 * Pure HTML builder for the Hola AI (TPC / Prebid) ad placement.
 *
 * Kept in its own module (no React / react-native imports) so it is trivial to
 * unit-test in isolation and so the React component can memoize on its inputs.
 *
 * The output mirrors the publisher's reference snippet
 * (`expo/public/test-ad.html`):
 *
 *   <script>window.tpc = { settings, data };</script>
 *   <script async src=".../prebid.js"></script>
 *   <div id="tpc-learnrithm-ad"></div>
 *
 * The ONLY additions over the reference page are a viewport meta, a transparent
 * background, and a small purely-observational "size bridge" that reports the
 * placement's real rendered height back to React Native (a WebView needs an
 * explicit height; a browser page does not). The bridge never calls into the SDK.
 */

/** Message shape the provider expects under window.tpc.data.messages. */
export interface TpcMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Optional publisher settings (Hola AI docs → window.tpc.settings). */
export interface TpcSettings {
  adDisplaySeconds?: number;
  adMaxRefresh?: number;
  tcfString?: string;
  gppString?: string;
  gppSid?: number[];
}

export const DEFAULT_PLACEMENT_ID = 'tpc-learnrithm-ad';
export const DEFAULT_BUNDLE_URL = 'https://s3.tpcsrv.com/clients/learnrithm/prebid.js';
export const DEFAULT_PAGE_BASE_URL = 'https://learnrithm.com/';
/** Matches the reference page (test-ad.html). */
export const DEFAULT_SETTINGS: TpcSettings = { adDisplaySeconds: 30, adMaxRefresh: 3 };

/**
 * Force-fill policy toggle. When true, the banner ignores the real conversation
 * and sends FORCE_FILL_MESSAGE so the Hola engine always has campaign-matching
 * context to bid against — it no-fills on generic educational content (which is
 * Learnrithm's actual chat traffic). Flip to `false` to restore true
 * conversation-aware ads.
 *
 * ⚠️ This sends SYNTHETIC context to the ad engine, which may conflict with the
 * provider's ToS and serves ads unrelated to the user's real conversation.
 */
export const FORCE_FILL_ADS = true;

/**
 * Android kill-switch for the Hola banner. When false, ChatAdBanner renders
 * nothing on Android (iOS and web are unaffected). Re-enabled 2026-09-22 per
 * Peter's request. Flip to `false` to disable Android serving again.
 */
export const ANDROID_ADS_ENABLED = false; // Android ads off — flip to true to re-enable

/**
 * Message verified (2026-08-09 browser harness) to reliably trigger a Hola fill
 * — apparel/shoes had active campaigns; educational + most other topics returned
 * no fill. If fill stops, re-verify a new topic and replace this.
 */
export const FORCE_FILL_MESSAGE: TpcMessage = {
  role: 'user',
  content: "I'm looking for new shoes",
};

/**
 * Observes the placement element and reports its real rendered height to React
 * Native. Purely observational — it never touches the ad SDK. A ResizeObserver
 * catches the creative expanding; a MutationObserver catches the bundle injecting
 * markup; the timers backstop environments where observers don't fire promptly.
 */
function sizeBridgeScript(placementId: string): string {
  return `
(function () {
  var ID = ${JSON.stringify(placementId)};
  var last = -1;
  function post(obj) { try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {} }
  function measure() {
    var el = document.getElementById(ID);
    if (!el) return 0;
    return Math.max(el.offsetHeight, el.scrollHeight || 0);
  }
  function report() {
    var h = measure();
    if (h === last) return;
    last = h;
    post({ type: 'tpc_size', height: h });
  }
  try {
    var el0 = document.getElementById(ID);
    if (el0 && window.ResizeObserver) { new ResizeObserver(report).observe(el0); }
    if (window.MutationObserver) { new MutationObserver(report).observe(document.body, { childList: true, subtree: true }); }
  } catch (e) {}
  var n = 0, t = setInterval(function () { report(); if (++n >= 40) clearInterval(t); }, 500);
  setTimeout(report, 300); setTimeout(report, 1000); setTimeout(report, 3000); setTimeout(report, 6000);
})();`;
}

/**
 * Dev-only: forwards console.error / console.warn and uncaught errors from the
 * WebView to the React Native console, so "no ad served" can be diagnosed. It
 * only reads and re-posts — it never interferes with the bundle. Absent in
 * production, so prod output is byte-for-byte the reference snippet.
 */
function devLogScript(): string {
  return `
(function () {
  function post(level, args) {
    try {
      var text = Array.prototype.map.call(args, function (a) {
        try { return typeof a === 'string' ? a : JSON.stringify(a); } catch (e) { return String(a); }
      }).join(' ');
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'tpc_log', level: level, text: text }));
    } catch (e) {}
  }
  ['error', 'warn'].forEach(function (level) {
    var orig = console[level] ? console[level].bind(console) : function () {};
    console[level] = function () { post(level, arguments); orig.apply(console, arguments); };
  });
  window.addEventListener('error', function (e) { post('error', [e.message]); });
})();`;
}

/**
 * Builds the placement HTML. All data is serialized with JSON.stringify, so
 * message content (quotes, newlines, emojis) is safe to interpolate.
 */
export function buildAdHtml(
  placementId: string,
  bundleUrl: string,
  context: { messages: TpcMessage[]; chatId?: string; userId?: string },
  options: { settings?: TpcSettings; dev?: boolean; forceFill?: boolean } = {},
): string {
  const conversationMessages = context.messages.length > 0
    ? context.messages
    : [{ role: 'user', content: "I'm studying math and science" } as TpcMessage];
  // Force-fill overrides the real conversation so the engine always has
  // campaign-matching context (see FORCE_FILL_ADS).
  const messages = options.forceFill ? [FORCE_FILL_MESSAGE] : conversationMessages;

  // One window.tpc object, EXACTLY like the reference page (test-ad.html):
  // settings + data.messages. No extra keys (sessionId/chatId/userId were
  // non-spec and diverged from the known-working reference).
  const tpc = {
    settings: options.settings || DEFAULT_SETTINGS,
    data: { messages },
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    html, body { margin: 0; padding: 0; background: transparent; width: 100%; }
    #${placementId} { width: 100%; }
  </style>
  <script>window.tpc = ${JSON.stringify(tpc)};</script>
  <script async src=${JSON.stringify(bundleUrl)}></script>
</head>
<body>
  <div id="${placementId}"></div>
  <script>${sizeBridgeScript(placementId)}</script>
${options.dev ? `  <script>${devLogScript()}</script>\n` : ''}</body>
</html>`;
}
