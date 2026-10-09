#!/usr/bin/env node
// Loads the EXACT dev-mode ad HTML (dev:true) in headless Chrome with a
// ReactNativeWebView stub, then reports what the diagnostic script posted —
// and any page error. Proves/disproves that devLogScript works at runtime.
import puppeteer from 'puppeteer-core';

const { buildAdHtml, DEFAULT_PLACEMENT_ID, DEFAULT_BUNDLE_URL, DEFAULT_PAGE_BASE_URL } =
  await import('/Users/tech/Desktop/app-learnrithm/expo/src/components/chatAdHtml.ts');

const html = buildAdHtml(
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  { messages: [{ role: 'user', content: "I'm looking for new shoes" }] },
  { dev: true, forceFill: true },
);

const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__devlog_check__`;
const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(`[console.error] ${m.text()}`); });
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
  await new Promise((r) => setTimeout(r, 10000));

  const msgs = await page.evaluate(() => window.__msgs);
  console.log(`posts captured: ${msgs.length}`);
  for (const m of msgs.slice(0, 25)) {
    console.log(JSON.stringify(m).slice(0, 300));
  }
  console.log(`\npage errors: ${pageErrors.length ? '' : '(none)'}`);
  for (const e of pageErrors.slice(0, 5)) console.log('  ' + e);
} finally {
  await browser.close();
}
