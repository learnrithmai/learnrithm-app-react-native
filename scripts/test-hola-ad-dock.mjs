#!/usr/bin/env node
/**
 * AdDock dual-fill test — verifies Hola fills TWO placements simultaneously,
 * the way AdDock renders them (two WebViews = two separate documents, each
 * running its own auction, mounted at the same time).
 *
 * Each attempt opens two headless-Chrome pages at once, serves each with the
 * EXACT ChatAdBanner HTML (built by src/components/chatAdHtml.ts, mirroring
 * the WebView's learnrithm.com baseUrl) but a DIFFERENT intent message —
 * slot A = screen-context style, slot B = persistent generic. PASS = both
 * placements grow a real creative (>= 60px) in the same attempt.
 *
 * Fills are probabilistic (~50-65% each), so the script retries: up to
 --attempts fresh page-pairs. Usage:
 *
 *   node scripts/test-hola-ad-dock.mjs
 *   node scripts/test-hola-ad-dock.mjs --attempts 5 --timeout 20000 --verbose
 */

import puppeteer from 'puppeteer-core'; // system Chrome, no bundled download

const { buildAdHtml, DEFAULT_PLACEMENT_ID, DEFAULT_BUNDLE_URL, DEFAULT_PAGE_BASE_URL, FORCE_FILL_ADS } = await import(
  new URL('../src/components/chatAdHtml.ts', import.meta.url)
);

// --- CLI args ---------------------------------------------------------------

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? Number(args[i + 1]) || fallback : fallback;
}
const ATTEMPTS = argValue('attempts', 3);
const TIMEOUT_MS = argValue('timeout', 20_000);
const VERBOSE = args.includes('--verbose') || args.includes('-v');

const MIN_CREATIVE_HEIGHT = 60; // ChatAdBanner parity
const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__hola_ad_render_test__`;

// Slot A (per-screen context) and slot B (persistent generic) messages — both
// verified-filling topics, different from each other, like the real dock.
const SLOT_MESSAGES = [
  { role: 'user', content: 'Any good backpacks you would recommend for school?' },
  { role: 'user', content: "I'm looking for new shoes" },
];

const htmls = SLOT_MESSAGES.map((intent) =>
  buildAdHtml(DEFAULT_PLACEMENT_ID, DEFAULT_BUNDLE_URL, { messages: [intent] }, {
    dev: false,
    forceFill: FORCE_FILL_ADS,
    intent,
  }),
);

// --- One attempt: two pages, mounted "simultaneously" ------------------------

async function runAttempt(browser, attempt) {
  const pages = await Promise.all([browser.newPage(), browser.newPage()]);
  const slots = [];

  for (const page of pages) {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const slot = { height: 0, bids: null, bidInfo: '', consoleErrors: [] };
    slots.push(slot);

    page.on('response', (res) => {
      if (/openrtb2\/auction/.test(res.url())) {
        res.json().then((body) => {
          const bids = (body.seatbid || []).flatMap((s) => s.bid || []);
          slot.bids = bids.length;
          if (bids.length > 0) {
            slot.bidInfo = bids.map((b) => `$${b.price ?? '?'} CPM`).join(' | ');
          }
        }).catch(() => {});
      }
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') slot.consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => slot.consoleErrors.push(err.message));

    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url() === TEST_URL) {
        req.respond({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: htmls[slots.indexOf(slot)],
          headers: { 'access-control-allow-origin': '*' },
        });
      } else {
        req.continue();
      }
    });
  }

  // Mount both "WebViews" at the same instant, like the dock does.
  const start = Date.now();
  await Promise.all(pages.map((p) => p.goto(TEST_URL, { waitUntil: 'domcontentloaded' })));

  const readHeights = () =>
    Promise.all(pages.map((p) =>
      p.evaluate((placementId) => {
        const el = document.getElementById(placementId);
        if (!el) return 0;
        return Math.max(el.offsetHeight, el.scrollHeight || 0);
      }, DEFAULT_PLACEMENT_ID)
    ));

  let heights = [0, 0];
  while (Date.now() - start < TIMEOUT_MS) {
    heights = await readHeights();
    if (heights.every((h) => h >= MIN_CREATIVE_HEIGHT)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  for (const page of pages) await page.close();

  slots.forEach((slot, i) => {
    slot.height = heights[i];
    slot.filled = heights[i] >= MIN_CREATIVE_HEIGHT;
  });

  console.log(`  attempt ${attempt}: A=${slots[0].filled ? 'FILL' : 'no-fill'} (${heights[0]}px) / B=${slots[1].filled ? 'FILL' : 'no-fill'} (${heights[1]}px) in ${elapsed}s` +
    `  [bids A:${slots[0].bids ?? '?'} ${slots[0].bidInfo} | B:${slots[1].bids ?? '?'} ${slots[1].bidInfo}]`);
  if (VERBOSE) {
    slots.forEach((s, i) => s.consoleErrors.forEach((e) => console.log(`    slot ${i} error: ${e}`)));
  }
  return slots;
}

// --- Main --------------------------------------------------------------------

console.log(`⟳ AdDock dual-fill test: ${ATTEMPTS} attempts × 2 simultaneous placements (max ${TIMEOUT_MS / 1000}s each)`);
const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
try {
  let sawDualFill = false;
  let dualFillAttempt = 0;
  for (let i = 1; i <= ATTEMPTS && !sawDualFill; i++) {
    const slots = await runAttempt(browser, i);
    if (slots.every((s) => s.filled)) {
      sawDualFill = true;
      dualFillAttempt = i;
    }
  }

  if (sawDualFill) {
    console.log(`\n✅ PASS — both placements filled simultaneously (attempt ${dualFillAttempt}/${ATTEMPTS})`);
    console.log('   The dock\'s two WebViews can each win a bid at the same time — 2 slots/screen is viable.');
    process.exit(0);
  }

  console.log(`\n❌ FAIL — no attempt filled BOTH placements (${ATTEMPTS} attempts)`);
  console.log('   Single fills may still have occurred (probabilistic); a persistent one-sided');
  console.log('   failure would mean Hola caps one win per device/session — check bids above.');
  process.exit(1);
} finally {
  await browser.close();
}
