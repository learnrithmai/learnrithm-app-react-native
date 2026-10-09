#!/usr/bin/env node
/**
 * Quiz ad chain test — proves the ENTIRE quiz-bank pipeline fills, end to end:
 *
 *   quiz context → /ads/intent prompt (the REAL production prompt, imported
 *   from backend/src/lib/adIntentPrompt.ts) → gpt-4o-mini writes the sentence
 *   → dead-category guard → buildAdHtml(intent) → live Hola auction → bids.
 *
 * This is exactly what ChatAdBanner does on quiz/[quizId], lesson, results,
 * and the generation screens — same prompt module, same builder, same auction.
 *
 * Usage:
 *   npm run test:ad:quiz
 *   node scripts/test-hola-quiz-chain.mjs --topic "algebra" --context "user is reading a lesson about photosynthesis"
 *
 * PASS = the AI produced a fill-safe sentence AND the placement rendered a
 * real creative (>= 60px) with >= 1 counted auction bid. The auction is live,
 * so a run with 0 bids can be campaign exhaustion — rerun before diagnosing
 * (fills are probabilistic).
 *
 * The OpenAI key is read from backend/.env (OPENAI_API_KEY, optional
 * OPENAI_BASE_URL) and never printed.
 */

import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core'; // no bundled Chromium — drives system Chrome

// The REAL production prompt, extracted VERBATIM from the backend source.
// (backend's package.json is CJS, so Node would misparse its .ts as CommonJS
// if imported — extraction keeps zero drift without fighting module detection.)
// The small builders below mirror backend/src/lib/adIntentPrompt.ts; their
// behavior is pinned by backend/tests/controllers/adsIntentController.spec.ts.
function extractFromPromptModule() {
  const src = readFileSync(new URL('../../backend/src/lib/adIntentPrompt.ts', import.meta.url), 'utf8');
  const promptMatch = src.match(/export const SYSTEM_PROMPT = `([^`]*)`;/);
  const regexMatch = src.match(/export const DEAD_CATEGORY_RE = (\/[^;]*\/i);/);
  if (!promptMatch || !regexMatch || !promptMatch[1].includes('must ALWAYS come from these categories')) {
    throw new Error('Could not extract SYSTEM_PROMPT / DEAD_CATEGORY_RE from backend/src/lib/adIntentPrompt.ts — module moved or renamed; fix the extraction.');
  }
  return { SYSTEM_PROMPT: promptMatch[1], DEAD_CATEGORY_RE: new RegExp(regexMatch[1].slice(1, -2), 'i') };
}
const { SYSTEM_PROMPT, DEAD_CATEGORY_RE } = extractFromPromptModule();

// Mirrors of adIntentPrompt.ts builders (tiny; behavior pinned by backend tests).
const MAX_CONTEXT_CHARS = 120;
const MAX_MESSAGE_CHARS = 140;
const sanitizeContext = (raw) =>
  typeof raw === 'string' && raw.replace(/[\r\n]+/g, ' ').trim()
    ? raw.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_CONTEXT_CHARS)
    : null;
const buildIntentPrompt = (messages, context) => {
  const transcript = messages.map((m) => `${m.role}: ${m.content}`).join('\n');
  return context ? `${transcript}\nContext: the user is currently on: ${context}` : transcript;
};
const sanitizeModelMessage = (raw) => {
  if (typeof raw !== 'string') return null;
  const flat = raw.replace(/[\r\n]+/g, ' ').trim();
  if (!flat || DEAD_CATEGORY_RE.test(flat)) return null;
  return flat.slice(0, MAX_MESSAGE_CHARS);
};

// The REAL ad-page builder (same module ChatAdBanner uses).
const {
  buildAdHtml,
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  DEFAULT_PAGE_BASE_URL,
} = await import(new URL('../src/components/chatAdHtml.ts', import.meta.url));

// --- CLI args ---------------------------------------------------------------

const args = process.argv.slice(2);
function argValue(name) {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : null;
}
const TOPIC = argValue('topic') || 'algebra';
// Default context = exactly what quiz/[quizId].tsx sends for its bank.
const CONTEXT = argValue('context') || `user is answering quiz questions on ${TOPIC}`;
// The fixed message payload every dock/bank banner sends.
const AD_MESSAGES = [{ role: 'user', content: 'Learnrithm study app' }];

const TIMEOUT_MS = Number(argValue('timeout')) || 20_000;
const MIN_CREATIVE_HEIGHT = 60; // mirrors ChatAdBanner's floor

// --- Stage 0: credentials (never printed) ------------------------------------

let apiKey = null;
let baseUrl = null;
try {
  for (const line of readFileSync(new URL('../../backend/.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*(OPENAI_API_KEY|OPENAI_BASE_URL)\s*=\s*"?([^"\r\n]*)"?/);
    if (!m) continue;
    if (m[1] === 'OPENAI_API_KEY') apiKey = m[2] || null;
    if (m[1] === 'OPENAI_BASE_URL') baseUrl = m[2] || null;
  }
} catch { /* no backend/.env — reported below */ }

// --- Stage 1: the intent call (mirrors AdIntentHandler) ----------------------

async function fetchIntent() {
  if (!apiKey) return { message: null, error: 'OPENAI_API_KEY not found in backend/.env' };
  const prompt = buildIntentPrompt(AD_MESSAGES, sanitizeContext(CONTEXT));
  try {
    const res = await fetch(`${baseUrl || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.8,
        max_tokens: 60,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { message: null, error: `OpenAI HTTP ${res.status}` };
    const body = await res.json();
    const parsed = JSON.parse(body.choices?.[0]?.message?.content ?? '{}');
    // Same guard the controller runs: drift → null (client would force-fill).
    return { message: sanitizeModelMessage(parsed.message), error: null };
  } catch (err) {
    return { message: null, error: `intent call failed: ${err.message}` };
  }
}

// --- Stage 2: the auction (mirrors test-hola-ad.mjs) --------------------------

const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__hola_ad_render_test__`;
const consoleErrors = [];
let bundleStatus = null;
let auctionBids = null;
let auctionBidInfo = '';

async function runAuction(intentMessage) {
  const html = buildAdHtml(
    DEFAULT_PLACEMENT_ID,
    DEFAULT_BUNDLE_URL,
    { messages: AD_MESSAGES },
    { dev: false, forceFill: false, intent: { role: 'user', content: intentMessage } },
  );

  const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    // HOLA_UA=<string> impersonates a device user-agent (e.g. the iOS
    // WKWebView UA the in-app banner really sends) to isolate UA-based
    // campaign targeting from other device factors.
    if (process.env.HOLA_UA) await page.setUserAgent(process.env.HOLA_UA);
    page.on('response', (res) => {
      if (res.url() === DEFAULT_BUNDLE_URL) bundleStatus = res.status();
      if (/openrtb2\/auction/.test(res.url())) {
        res.json().then((body) => {
          const bids = (body.seatbid || []).flatMap((s) => s.bid || []);
          auctionBids = bids.length;
          if (bids.length > 0) {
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
      } else if (process.env.HOLA_BLOCK_SYNC && /cookie_sync/.test(req.url())) {
        // Simulate a cookieless WKWebView (iOS ITP blocks third-party sync):
        // abort the sync request so the auction carries no user id.
        req.abort('failed');
      } else {
        req.continue();
      }
    });

    await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });
    const start = Date.now();
    let height = 0;
    let size = null;
    while (Date.now() - start < TIMEOUT_MS) {
      ({ height, ...size } = await page.evaluate((placementId) => {
        const el = document.getElementById(placementId);
        if (!el) return { height: 0 };
        const iframe = el.querySelector('iframe');
        const card = el.querySelector('.tpc-ad');
        return {
          height: Math.max(el.offsetHeight, el.scrollHeight || 0),
          // Real rendered boxes: the creative iframe, the SDK card around it,
          // and whether anything overflows horizontally (would mean the
          // in-app banner is clipped or scrollable).
          iframe: iframe ? { w: iframe.clientWidth, h: iframe.clientHeight } : null,
          card: card ? { w: card.clientWidth, h: card.clientHeight } : null,
          slotW: el.clientWidth,
          children: Array.from(el.children).map((c) => `${c.tagName.toLowerCase()}${c.className ? `.${String(c.className).split(' ')[0]}` : ''} ${c.clientWidth}x${c.clientHeight}`).join(' | ') || '(empty)',
          overflowX: el.scrollWidth > el.clientWidth + 1,
          pageOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          viewportW: window.innerWidth,
        };
      }, DEFAULT_PLACEMENT_ID));
      if (height >= MIN_CREATIVE_HEIGHT) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    return { height, size, elapsed: ((Date.now() - start) / 1000).toFixed(1) };
  } finally {
    await browser.close();
  }
}

// --- Main ---------------------------------------------------------------------

console.log('⟳ Quiz ad chain test — quiz context → AI intent → live auction');
console.log(`   context sent to the prompt: "${CONTEXT}"`);

const intent = await fetchIntent();
console.log(`\n[1/2] /ads/intent stage`);
if (intent.error) {
  console.log(`   ❌ ${intent.error}`);
  process.exit(1);
}
if (!intent.message) {
  console.log('   ❌ AI output was nulled by the fill guard (dead-category drift or junk) —');
  console.log('      in the app this degrades to the static force-fill sentence, which DOES fill.');
  process.exit(1);
}
console.log(`   ✅ AI intent: "${intent.message}"`);

console.log(`\n[2/2] auction stage (intent fed into buildAdHtml, live Hola bid request)`);
const { height, size, elapsed } = await runAuction(intent.message);
console.log(`   placement height ${height}px in ${elapsed}s, bundle HTTP ${bundleStatus ?? 'NEVER REQUESTED'}, auction bids: ${auctionBids ?? '?'}`);
if (size?.iframe) console.log(`   creative iframe: ${size.iframe.w}x${size.iframe.h}px` + (size.card ? `, sdk card: ${size.card.w}x${size.card.h}px` : ''));
console.log(`   slot box: ${size?.slotW ?? '?'}px wide, inner children: ${size?.children ?? '?'}`);
console.log(`   overflow: banner ${size?.overflowX ? 'YES (clipped!)' : 'no'}, page ${size?.pageOverflowX ? 'YES' : 'no'} (viewport ${size?.viewportW}px)`);
if (auctionBidInfo) console.log(`   winning bid: ${auctionBidInfo}`);

const filled = height >= MIN_CREATIVE_HEIGHT && (auctionBids ?? 0) > 0;
console.log(`\n${filled ? '✅ PASS' : '❌ FAIL'} — quiz pipeline ${filled ? 'fills with real bids' : 'did not fill this run'}`);
if (!filled) {
  console.log('   0 bids on a live auction is often campaign exhaustion — RERUN before diagnosing.');
  if (consoleErrors.length > 0) for (const e of consoleErrors.slice(0, 5)) console.log(`   ${e}`);
}
process.exit(filled ? 0 : 1);
