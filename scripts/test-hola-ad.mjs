#!/usr/bin/env node
/**
 * Hola ad render test — verifies the ad actually FILLS without a simulator.
 *
 * Runs the EXACT HTML that ChatAdBanner shows (built by src/components/chatAdHtml.ts)
 * inside headless Chromium. A WebView is a browser engine, so this is a faithful
 * stand-in for the in-app banner: same page, same Hola prebid bundle, same
 * learnrithm.com origin (the WebView's `baseUrl`).
 *
 * Usage:
 *   npm run test:ad
 *   node scripts/test-hola-ad.mjs --timeout 30000 --verbose
 *
 * PASS = the placement div grows to a real creative (>= 60px, the same floor
 * ChatAdBanner uses to distinguish a fill from the SDK's ~20px empty shell)
 * within the timeout.
 *
 * NOTE: this hits the live Hola auction, so a FAIL can mean "integration
 * broken" OR "no campaigns bidding right now". Diagnostics tell you which:
 * prebid.js loading + bid requests going out + zero console errors + height 0
 * points to no-fill (campaigns), while a bundle load failure or JS errors
 * point to the integration.
 */

import puppeteer from 'puppeteer-core'; // no bundled Chromium download — drives system Chrome

// Import the REAL builder from the app source (Node 24 strips TS types natively),
// so the test can never drift from what the app ships.
const {
  buildAdHtml,
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  DEFAULT_PAGE_BASE_URL,
  FORCE_FILL_ADS,
} = await import(new URL('../src/components/chatAdHtml.ts', import.meta.url));

// --- CLI args ---------------------------------------------------------------

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? Number(args[i + 1]) || fallback : fallback;
}
const TIMEOUT_MS = argValue('timeout', 20_000);
const VERBOSE = args.includes('--verbose') || args.includes('-v');
// Optional custom ad-context message — simulates exactly what the adaptive
// path sends (intent → [intent], force-fill ignored). Lets you live-test
// whether an AI-typical message actually fills, e.g.:
//   node scripts/test-hola-ad.mjs --message "I'm looking for biology textbooks"
const CUSTOM_MESSAGE = args.includes('--message') ? args[args.indexOf('--message') + 1] : null;

// Mirrors ChatAdBanner's MIN_CREATIVE_HEIGHT (not exported there).
const MIN_CREATIVE_HEIGHT = 60;

// A fake path on the real site. Fulfilling this request with the built HTML
// gives the page a learnrithm.com origin — exactly what the WebView's
// `baseUrl: DEFAULT_PAGE_BASE_URL` does — so Hola's publisher allow-list check
// passes the same way it does in the app.
const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__hola_ad_render_test__`;

// --- Instrumentation --------------------------------------------------------

const tpcsrvRequests = [];
const consoleErrors = [];
let bundleStatus = null; // HTTP status of the prebid bundle
let auctionBids = null; // bid count inside the openrtb2/auction response
let auctionBidInfo = '';

// --- Main -------------------------------------------------------------------

const html = buildAdHtml(
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  { messages: [{ role: 'user', content: 'Learnrithm study app' }] },
  {
    dev: false,
    forceFill: FORCE_FILL_ADS, // exactly what ChatAdBanner passes
    intent: CUSTOM_MESSAGE ? { role: 'user', content: CUSTOM_MESSAGE } : null,
  },
);

console.log('⟳ Launching headless Chrome (system install)...');
const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

  page.on('request', (req) => {
    if (/tpcsrv\.com/.test(req.url())) {
      tpcsrvRequests.push(`${req.method()} ${req.url()}`);
      if (VERBOSE) console.log(`   ↗ ${req.method()} ${req.url()}`);
    }
  });
  page.on('response', (res) => {
    if (res.url() === DEFAULT_BUNDLE_URL) bundleStatus = res.status();
    if (VERBOSE && /tpcsrv\.com/.test(res.url())) console.log(`   ↙ ${res.status()} ${res.url()}`);
    // Count real bids inside the OpenRTB auction response so we can tell
    // "no campaign bid" (seatbid empty) apart from "bid won but creative failed".
    if (/openrtb2\/auction/.test(res.url())) {
      res.json().then((body) => {
        const bids = (body.seatbid || []).flatMap((s) => s.bid || []);
        auctionBids = bids.length;
        if (bids.length > 0) {
          // OpenRTB bid.price is CPM-denominated (USD per 1000 impressions).
          auctionBidInfo = bids.map((b) => {
            let host = '';
            try { host = b.nurl ? new URL(b.nurl).host : '(markup)'; } catch { /* malformed nurl */ }
            return `$${b.price ?? '?'} CPM ${b.w || '?'}x${b.h || '?'} ${host}`.trim();
          }).join(' | ');
        }
      }).catch(() => {});
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${err.message}`));

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url() === TEST_URL) {
      req.respond({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: html,
        headers: { 'access-control-allow-origin': '*' },
      });
    } else {
      req.continue();
    }
  });

  console.log(`⟳ Serving buildAdHtml() output at origin ${new URL(TEST_URL).host} (forceFill=${FORCE_FILL_ADS}${CUSTOM_MESSAGE ? ', custom intent' : ''})`);
  await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });

  console.log(`⟳ Waiting for Hola fill (max ${TIMEOUT_MS / 1000}s)...`);
  const start = Date.now();
  let height = 0;
  let creativeSrc = null;
  while (Date.now() - start < TIMEOUT_MS) {
    ({ height, creativeSrc } = await page.evaluate((placementId) => {
      const el = document.getElementById(placementId);
      if (!el) return { height: 0, creativeSrc: null };
      const iframe = el.querySelector('iframe');
      return {
        height: Math.max(el.offsetHeight, el.scrollHeight || 0),
        creativeSrc: iframe ? iframe.src : null,
      };
    }, DEFAULT_PLACEMENT_ID));
    if (height >= MIN_CREATIVE_HEIGHT) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  // --- Verdict ---------------------------------------------------------------

  if (height >= MIN_CREATIVE_HEIGHT) {
    console.log(`\n✅ PASS — ad rendered in ${elapsed}s, height ${height}px`);
    if (creativeSrc) console.log(`   creative: ${creativeSrc}`);
    console.log(`   tpcsrv.com requests: ${tpcsrvRequests.length}, auction bids: ${auctionBids ?? '?'}`);
    if (auctionBidInfo) console.log(`   winning bid: ${auctionBidInfo}`);
    process.exit(0);
  }

  console.log(`\n❌ FAIL — placement still ${height}px after ${TIMEOUT_MS / 1000}s`);
  console.log(`   prebid bundle (${DEFAULT_BUNDLE_URL}):`);
  console.log(`     ${bundleStatus === null ? 'NEVER REQUESTED' : `HTTP ${bundleStatus}`}`);
  console.log(`   auction bids returned: ${auctionBids === null ? 'no auction response captured' : auctionBids === 0 ? '0 — no campaign bid (topic/campaign exhaustion)' : auctionBids}`);
  if (auctionBidInfo) console.log(`     ${auctionBidInfo}`);
  console.log(`   tpcsrv.com requests: ${tpcsrvRequests.length === 0 ? 'NONE — bundle never bid' : tpcsrvRequests.length}`);
  if (tpcsrvRequests.length > 0 && VERBOSE) for (const r of tpcsrvRequests) console.log(`     ${r}`);
  if (consoleErrors.length > 0) {
    console.log(`   console errors/warnings (${consoleErrors.length}):`);
    for (const e of consoleErrors.slice(0, 10)) console.log(`     ${e}`);
  } else {
    console.log('   console errors: none');
  }
  console.log('\n   Diagnosis guide: bundle loaded + requests sent + no errors = auction ran but');
  console.log('   no campaign bid (topic exhaustion — try updating FORCE_FILL_MESSAGE). Bundle');
  console.log('   failed/never requested = integration or network problem.');
  process.exit(1);
} finally {
  await browser.close();
}
