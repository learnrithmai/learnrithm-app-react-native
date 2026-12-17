/**
 * Pure HTML builder for one Hola AI ad zone, following Hola's "Learnrithm ad
 * integration update":
 *
 *   <div id="<zone>"></div>
 *   <script async src=".../prebid.js"></script>
 *   window.tpc.requestAd({ zone, rowLabel, chatId, messages })
 *
 * The container is a named zone (no old tpc-learnrithm-ad container), there
 * are no window.tpc.settings overrides (Hola's script owns refresh), and each
 * request carries a fresh random chatId made inside the page. No user or
 * account id is ever sent.
 *
 * Kept free of React imports so it is easy to unit-test. The only additions
 * over Hola's snippet are a viewport meta, a transparent background, and a
 * purely observational "size bridge" that reports the rendered height back to
 * React Native (a WebView needs an explicit height).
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

/** Hola zone names used in the app. Each WebView holds one container. */
export const AD_ZONES = {
  helper: 'tpc-learnrithm-helper',
  quizTop: 'tpc-learnrithm-quiz-top',
  quizBottom: 'tpc-learnrithm-quiz-bottom',
  dashboard: 'tpc-learnrithm-dashboard',
  course: 'tpc-learnrithm-course',
  setup: 'tpc-learnrithm-setup',
} as const;
export const DEFAULT_ZONE = AD_ZONES.setup;
export const DEFAULT_BUNDLE_URL = 'https://s3.tpcsrv.com/clients/learnrithm/prebid.js';
export const DEFAULT_PAGE_BASE_URL = 'https://learnrithm.com/';

/**
 * Force-fill policy toggle. When true (and no explicit `intent` is passed),
 * the banner sends a message from FORCE_FILL_POOL so the Hola engine always
 * has campaign-matching context to bid against — it no-fills on generic
 * educational content (which is Learnrithm's actual chat traffic).
 *
 * Since 2026-10-07 this is also the FALLBACK for adaptive mode
 * (`buildAdHtml`'s `intent` option): when the backend /ads/intent call finds
 * no commercial angle or fails, the intent is null and force-fill takes over.
 * Conversational screens (AI helper) pass `adaptive` and get real
 * conversation-derived intent; non-conversational slots (HolaAdSlot) stay
 * pure force-fill.
 *
 * ⚠️ Force-fill sends SYNTHETIC context to the ad engine, which may conflict
 * with the provider's ToS and serves ads unrelated to the user's real
 * conversation.
 */
export const FORCE_FILL_ADS = true;

/**
 * Builds the ad-context message from the backend /ads/intent response. The
 * AI phrases the message server-side (fresh wording every call — no client
 * templates). Returns null when unusable — the caller falls back to
 * force-fill.
 */
export function intentMessageFromResponse(
  message: unknown,
): TpcMessage | null {
  return adMessageFromIntent(message);
}

/**
 * Force-fill message used ONLY when the AI intent path is unavailable
 * (backend unreachable / timed out / returned junk). Phrasing variety in the
 * normal path comes from the backend AI itself (POST /ads/intent returns a
 * freshly-worded message every call); this static string is the last resort,
 * so it stays on the one topic ever verified to fill (2026-08-09 harness:
 * apparel/shoes campaigns; most other topics no-fill).
 */
export const FORCE_FILL_MESSAGE: TpcMessage = {
  role: 'user',
  content: "I'm looking for new shoes",
};

/**
 * Validates an AI-generated ad message from the backend /ads/intent response
 * (already sanitized server-side; belt-and-braces on the client). Returns
 * null for anything unusable — the caller then falls back to force-fill.
 */
export function adMessageFromIntent(message: unknown): TpcMessage | null {
  if (typeof message !== 'string') return null;
  const flattened = message.replace(/[\r\n]+/g, ' ').trim();
  if (!flattened) return null;
  return { role: 'user', content: flattened.slice(0, 140) };
}

/**
 * Observes the placement element and reports its real rendered height to React
 * Native. Purely observational — it never touches the ad SDK. A ResizeObserver
 * catches the creative expanding; a MutationObserver catches the bundle injecting
 * markup; the timers backstop environments where observers don't fire promptly.
 */
function sizeBridgeScript(placementId: string, zoom: number): string {
  return `
(function () {
  var ID = ${JSON.stringify(placementId)};
  var ZOOM = ${JSON.stringify(zoom)};
  var last = -1;
  function post(obj) { try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } catch (e) {} }
  function measure() {
    var el = document.getElementById(ID);
    if (!el) return 0;
    return Math.max(el.offsetHeight, el.scrollHeight || 0);
  }
  // On-screen height after the page zoom. offsetHeight is the unzoomed
  // layout height on some engines, which made the slot reserve ~40% more
  // room than the shrunk banner used (a blank band under each ad). A rect
  // that already reflects the zoom is used as is; one that doesn't is scaled.
  function visual(h) {
    var el = document.getElementById(ID);
    if (!el || ZOOM === 1) return h;
    var r = el.getBoundingClientRect().height;
    var o = el.offsetHeight;
    // html and body both carry the zoom, so it applies twice.
    var eff = ZOOM * ZOOM;
    return Math.abs(r - o) < 1 ? Math.ceil(h * eff) : Math.ceil(r + (h - o) * eff);
  }
  function report() {
    var h = measure();
    if (h === last) return;
    last = h;
    post({ type: 'tpc_size', height: h, visualHeight: visual(h) });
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
function devLogScript(placementId: string): string {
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
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var orig = console[level] ? console[level].bind(console) : function () {};
    console[level] = function () { post(level, arguments); orig.apply(console, arguments); };
  });
  window.addEventListener('error', function (e) { post('error', [e.message]); });

  // One-shot device-side state dump: did the bundle fetch, did it execute,
  // and did anything land in the slot. Turns "0 ads, zero logs" into a
  // definite answer (network vs execution vs no-bid vs render).
  function dump(tag) {
    try {
      var el = document.getElementById(${JSON.stringify(placementId)});
      var res = (performance.getEntriesByType('resource') || []).filter(function (r) {
        return r.name.indexOf('tpcsrv') !== -1 || r.name.indexOf('prebid') !== -1;
      }).map(function (r) { return r.name.split('/').pop() + ' ' + r.decodedBodySize + 'B ' + Math.round(r.duration) + 'ms'; });
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'tpc_state', tag: tag,
        pbjs: typeof window.pbjs, render: typeof window.render,
        tpc: typeof window.tpc,
        slotChildren: el ? el.childElementCount : -1,
        slotHtmlLen: el ? el.innerHTML.length : -1,
        vis: document.visibilityState,
        viewport: (window.innerWidth || 0) + 'x' + (window.innerHeight || 0),
        doc: (document.documentElement.clientWidth || 0) + 'x' + (document.documentElement.clientHeight || 0),
        bodyMinH: (function () { try { return getComputedStyle(document.body).minHeight; } catch (e) { return '?'; } })(),
        bodyH: (function () { try { return Math.round(document.body.getBoundingClientRect().height); } catch (e) { return -1; } })(),
        resources: res,
      }));
    } catch (e) {}
  }
  setTimeout(function () { dump('3s'); }, 3000);
  setTimeout(function () { dump('8s'); }, 8000);

  // Capture the live auction call itself — request body's targeting-critical
  // fields and the raw response head — so a device-side no-bid can be traced
  // to its reason (geo, device, site, or an outright error).
  // NB: new RegExp (not a /literal/) — inside this template literal a backslash
  // would be consumed by the template itself, emitting an unterminated regex.
  var AUCTION_RE = new RegExp('openrtb2/auction|cookie_sync');
  function summarizeReq(raw) {
    try {
      var b = JSON.parse(raw);
      return JSON.stringify({
        site: b.site ? (b.site.page || b.site.domain || 'obj') : undefined,
        app: b.app ? 'present' : undefined,
        user: b.user ? Object.keys(b.user).join(',') : undefined,
        device: b.device ? {
          ua: (b.device.ua || '').slice(0, 60),
          w: b.device.w, h: b.device.h,
          geo: b.device.geo ? JSON.stringify(b.device.geo).slice(0, 80) : undefined,
          connection: b.device.connectiontype,
        } : undefined,
        tmax: b.tmax,
      }).slice(0, 500);
    } catch (e) { return ('unparsed:' + String(raw).slice(0, 120)); }
  }
  var _of = window.fetch;
  if (_of) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (!AUCTION_RE.test(url)) return _of.apply(this, arguments);
      // Prebid may pass a Request object (body inside it) instead of (url, init).
      var bodyP;
      try {
        if (init && typeof init.body === 'string') bodyP = Promise.resolve(init.body);
        else if (input && typeof input.clone === 'function') bodyP = input.clone().text();
        else bodyP = Promise.resolve('');
      } catch (e) { bodyP = Promise.resolve(''); }
      bodyP.then(function (raw) {
        post('log', ['REQ ' + url.slice(0, 90) + ' ' + summarizeReq(raw)]);
        if (raw) post('log', ['REQFULL ' + raw.slice(0, 6000)]);
      }).catch(function () {});
      return _of.apply(this, arguments).then(function (res) {
        var clone = res.clone();
        clone.text().then(function (t) { post('log', ['RES ' + res.status + ' ' + t.slice(0, 400)]); }).catch(function () {});
        return res;
      });
    };
  }
  var _xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    this.__au = AUCTION_RE.test(String(u)) ? String(u) : null;
    return _xo.apply(this, arguments);
  };
  var _xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body) {
    var self = this;
    if (self.__au) {
      post('log', ['REQ ' + self.__au.slice(0, 90) + ' ' + summarizeReq(String(body || ''))]);
      self.addEventListener('load', function () {
        var t = ''; try { t = (self.responseText || '').slice(0, 400); } catch (e) {}
        post('log', ['RES ' + self.status + ' ' + t]);
      });
      self.addEventListener('error', function () { post('error', ['XHR network error for ' + self.__au.slice(0, 90)]); });
    }
    return _xs.apply(this, arguments);
  };
})();`;
}

/**
 * Builds the placement HTML. All data is serialized with JSON.stringify, so
 * message content (quotes, newlines, emojis) is safe to interpolate.
 */
export function buildAdHtml(
  placementId: string,
  bundleUrl: string,
  context: { messages: TpcMessage[] },
  options: {
    /** Label Hola prints above the ad. */
    rowLabel?: string;
    dev?: boolean;
    forceFill?: boolean;
    intent?: TpcMessage | null;
    /** Page zoom for the whole creative (default 0.8). Compact docks pass less. */
    zoom?: number;
    /** SHA-256 of the signed-in user's email (lib/ads/holaIdentity). */
    hashedEmail?: string;
    /** With no real messages, send none (Hola's guidance) instead of a placeholder. */
    omitEmptyMessages?: boolean;
  } = {},
): string {
  const conversationMessages = context.messages.length > 0
    ? context.messages
    : [{ role: 'user', content: "I'm studying math and science" } as TpcMessage];
  // Precedence: explicit AI intent (adaptive mode) → force-fill → real
  // conversation. A null intent (backend unreachable / returned junk) falls
  // through to force-fill when it is on.
  const messages = options.intent
    ? [options.intent]
    : options.forceFill
      ? [FORCE_FILL_MESSAGE]
      : conversationMessages;

  const omit = !!options.omitEmptyMessages && context.messages.length === 0 && !options.intent && !options.forceFill;
  const request: Record<string, unknown> = { zone: placementId, rowLabel: options.rowLabel || 'Sponsored', ...(omit ? {} : { messages }) };
  // Hola's bundle drops anything that isn't a 64-char hex hash; so do we.
  if (options.hashedEmail && /^[0-9a-f]{64}$/.test(options.hashedEmail)) request.hashedEmail = options.hashedEmail;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>
    /* Pre-fill, WKWebView + loadHTMLString can expose a 0px layout viewport
     even when the native frame is real — and the TPC bundle bakes that
     viewport into imprezia's bidder params, where PBS validates
     viewportWidth >= 1: a 0x0 viewport rejects the ENTIRE auction with HTTP
     400. (Chrome derives a real viewport from the frame, so this never
     reproduces in desktop tests.) An explicit px min-height gives the page a
     real layout height before any creative arrives; once one renders, its
     measured height wins and the excess is invisible (transparent,
     non-scrollable, clipped by the fixed-height wrapper in ChatAdBanner —
     which is the fix for the native side of this same failure). */
    /* Ad shrink knob: uniform page zoom so the whole creative (text, image,
       CTA) renders ~20% smaller without clipping anything. zoom (not
       transform) is layout-affecting, so the size observer's measured height
       follows automatically and the native wrapper shrinks to match. Tuning:
       0.8 keeps text and tap targets usable; below ~0.75 CTR suffers. Set
       to 1 to revert to the creative's natural size. */
    /* Light-only app: stop a dark-mode phone from darkening the slot. */
    :root { color-scheme: only light; }
    html, body { margin: 0; padding: 0; background: transparent; width: 100%; min-height: 250px; zoom: ${options.zoom ?? 0.8}; }
    #${placementId} { width: 100%; }
    /* Image-bearing native fills render ~340px tall on a phone-width slot
       (3:2 asset at full width ≈ 250px alone) — too much chrome in-chat.
       Clamping the image (crop, not scale — no distortion) keeps the label,
       title, body and CTA fully visible while capping the fill at roughly
       200px. Sizing-only: links, content and tracking are untouched. */
    #${placementId} img { max-height: 150px; object-fit: cover; }
  </style>
  <script>
  /* Inject the TPC bundle only once the placement has a real box. Auctioning
     from a 0px frame bakes viewportWidth:0 into imprezia's bidder params and
     PBS rejects the ENTIRE auction with HTTP 400 (the WebView frame-collapse
     failure of 2026-10-08 — still seen as ~3% residual 400s on rotation
     remounts even after the native wrapper fix). Each retry usually wins,
     but every 400 is a wasted ad request that inflates the no-fill
     denominator on the publisher dashboard. */
  (function () {
    var ID = ${JSON.stringify(placementId)};
    var tries = 0;
    (function boot() {
      var el = document.getElementById(ID);
      var r = el && el.getBoundingClientRect();
      var bodyH = document.body && document.body.getBoundingClientRect().height;
      // The empty placement div is 0-height by design (the creative grows it),
      // so the gate is on the LAYOUT being real, not on the creative: width
      // > 0 catches display:none frames, body height > 0 catches the
      // collapsed-viewport case, and innerHeight > 0 matches what the bundle
      // bakes into imprezia's deviceContext (a not-yet-laid-out frame reads
      // viewportHeight:0 there and 400s the whole auction — body min-height
      // alone reads >0 even when the frame box is still 0).
      if (r && r.width > 0 && bodyH > 0 && window.innerHeight > 0) {
        var s = document.createElement('script');
        s.async = true;
        s.src = ${JSON.stringify(bundleUrl)};
        s.onload = function () {
          // Hola's bundle defines requestAd inside its own pbjs queue entry;
          // ours runs after it.
          var pbjs = (window.pbjs = window.pbjs || {});
          (pbjs.que = pbjs.que || []).push(function () {
            if (!window.tpc || typeof window.tpc.requestAd !== 'function') return;
            var req = ${JSON.stringify(request)};
            // A fresh random id for every request, made here and kept only in
            // this page's memory. Never a user or account id.
            req.chatId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
              : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
            try { window.tpc.requestAd(req); } catch (e) {}
          });
        };
        document.head.appendChild(s);
        return;
      }
      if (++tries < 60) setTimeout(boot, 50);
    })();
  })();
  </script>
</head>
<body>
  <div id="${placementId}"></div>
  <script>${sizeBridgeScript(placementId, options.zoom ?? 0.8)}</script>
${options.dev ? `  <script>${devLogScript(placementId)}</script>\n` : ''}</body>
</html>`;
}
