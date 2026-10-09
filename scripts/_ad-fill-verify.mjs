#!/usr/bin/env node
// Local (no-device) proof for the dashboard ad fix: loads the EXACT dev-mode
// ad HTML in headless Chrome at the two viewports that matter —
//
//   366x1   the collapsed WebView frame the dashboard produces today
//           (iOS intrinsic-size override) → TPC bakes viewport 0/1 into
//           imprezia's deviceContext → PBS rejects the auction (HTTP 400).
//   366x120 the frame the fixed-height wrapper pins → viewport is real →
//           the auction should return 200 with bids and render a creative.
//
// Pass = second run posts RES 200 and a tpc_size >= 60 (creative rendered).
import puppeteer from 'puppeteer-core';

const { buildAdHtml, DEFAULT_PLACEMENT_ID, DEFAULT_BUNDLE_URL, DEFAULT_PAGE_BASE_URL } =
  await import('/Users/tech/Desktop/app-learnrithm/expo/src/components/chatAdHtml.ts');

const html = buildAdHtml(
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  { messages: [{ role: 'user', content: "I'm looking for new shoes" }] },
  { dev: true, forceFill: true },
);

const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__fill_verify__`;

async function runPass(browser, { width, height }) {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.evaluateOnNewDocument(() => {
    window.__msgs = [];
    window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) };
  });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url() === TEST_URL) {
      req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html, headers: { 'access-control-allow-origin': '*' } });
    } else req.continue();
  });
  await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 12000));

  const msgs = await page.evaluate(() => window.__msgs);
  await page.close();

  const res = msgs.filter((m) => m.type === 'tpc_log' && /^RES \d+/.test(m.text)).map((m) => m.text.slice(0, 120));
  const sizes = msgs.filter((m) => m.type === 'tpc_size').map((m) => m.height);
  const state = msgs.filter((m) => m.type === 'tpc_state').at(-1);
  const reqs = msgs.filter((m) => m.type === 'tpc_log' && m.text.startsWith('REQ ')).map((m) => {
    const vp = /"vpw":(\d+),"vph":(\d+)/.exec(m.text) || /viewportWidth":(\d+),"viewportHeight":(\d+)/.exec(m.text);
    return vp ? `vpw=${vp[1]} vph=${vp[2]} / devCtx=${vp[1]}x${vp[2]}` : m.text.slice(0, 80);
  });
  return { res, sizes, state, reqs, pageErrors };
}

const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
try {
  for (const [label, vp] of [['BEFORE (collapsed frame today)', { width: 366, height: 1 }], ['AFTER (fixed-height wrapper)', { width: 366, height: 120 }]]) {
    console.log(`\n=== ${label} — viewport ${vp.width}x${vp.height} ===`);
    const r = await runPass(browser, vp);
    console.log(`auction responses: ${r.res.length ? '' : '(none captured)'}`);
    for (const x of r.res) console.log('  ' + x);
    console.log(`tpc_size reports: ${JSON.stringify(r.sizes)}`);
    if (r.reqs.length) console.log(`auction req viewport: ${r.reqs[0]}`);
    if (r.state) console.log(`final state: ${JSON.stringify(r.state).slice(0, 220)}`);
    if (r.pageErrors.length) console.log(`page errors: ${r.pageErrors.slice(0, 3).join(' | ')}`);
    const ok = r.res.some((x) => x.startsWith('RES 200')) && r.sizes.some((h) => h >= 60);
    console.log(`=> ${ok ? 'FILL ✔' : 'no fill'}`);
  }
} finally {
  await browser.close();
}
