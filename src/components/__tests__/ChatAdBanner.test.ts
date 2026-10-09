/// <reference types="jest" />
/**
 * ChatAdBanner — HTML builder regression test.
 *
 * The Hola AI (TPC / Prebid) integration renders `window.tpc = { settings,
 * data }` inline, then injects the prebid bundle ASYNC but GATED: the
 * injection waits until the frame layout is real (placement width > 0, body
 * height > 0, innerHeight > 0). A blind inject into a collapsed frame bakes
 * viewportHeight:0 into imprezia's bidder params and 400s the whole auction
 * (2026-10-08 fix).
 *
 * These tests lock that contract: gated async injection, single window.tpc
 * literal, reference-page settings, no manual requestAd()/refreshAd() calls.
 */
import {
  adMessageFromIntent,
  buildAdHtml,
  FORCE_FILL_MESSAGE,
  intentMessageFromResponse,
  TpcMessage,
} from '@/components/chatAdHtml';

const PLACEMENT = 'tpc-learnrithm-ad';
const BUNDLE = 'https://s3.tpcsrv.com/clients/learnrithm/prebid.js';

const sampleMessages: TpcMessage[] = [
  { role: 'user', content: "I'm stuck on quadratic equations" },
];

/** Pull the `window.tpc = {...}` object back out of the generated HTML. */
function extractTpc(html: string): { settings: any; data: any } {
  const m = html.match(/window\.tpc\s*=\s*(\{[\s\S]*?\})\s*;\s*<\/script>/);
  if (!m) throw new Error('window.tpc assignment not found in HTML');
  return JSON.parse(m[1]);
}

describe('buildAdHtml (mirrors test-ad.html)', () => {
  const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages });

  it('injects the bundle async, gated on a real layout (no blind inject)', () => {
    expect(html).toMatch(/createElement\(['"]script['"]\)/);
    expect(html).toContain(`s.src = ${JSON.stringify(BUNDLE)};`);
    expect(html).toMatch(/s\.async\s*=\s*true/);
    // The inject must sit behind the layout gate (placement width > 0, body
    // height > 0, innerHeight > 0) so a collapsed frame can't bake
    // viewportHeight:0 into imprezia's deviceContext and 400 the auction.
    const gate = html.indexOf('window.innerHeight > 0');
    const inject = html.indexOf("document.createElement('script')");
    expect(gate).toBeGreaterThan(-1);
    expect(inject).toBeGreaterThan(gate);
    // Retries are bounded — the boot loop gives up instead of spinning forever.
    expect(html).toMatch(/tries < 60/);
  });

  it('sets window.tpc as a single object literal containing settings + data', () => {
    const tpc = extractTpc(html);
    expect(tpc.settings).toEqual({ adDisplaySeconds: 30, adMaxRefresh: 3 });
    expect(Array.isArray(tpc.data.messages)).toBe(true);
    // Must not reassign window.tpc piecewise (window.tpc = window.tpc || {}).
    expect(html).not.toContain('window.tpc = window.tpc || {}');
  });

  it('uses the same default settings as the reference page', () => {
    expect(html).toMatch(/"adDisplaySeconds":\s*30/);
    expect(html).toMatch(/"adMaxRefresh":\s*3/);
    // The old broken defaults must not come back.
    expect(html).not.toMatch(/adDisplaySeconds":\s*3600/);
    expect(html).not.toMatch(/adMaxRefresh":\s*0\b/);
  });

  it('renders the bare placement div', () => {
    expect(html).toContain(`<div id="${PLACEMENT}"></div>`);
  });

  it('injects the conversation messages into window.tpc.data', () => {
    const tpc = extractTpc(html);
    expect(tpc.data.messages).toEqual(sampleMessages);
  });

  it('does NOT manually drive the SDK (no requestAd / refreshAd calls)', () => {
    expect(html).not.toMatch(/\.requestAd\s*\(/);
    expect(html).not.toMatch(/\.refreshAd\s*\(/);
  });
});

describe('buildAdHtml (overrides)', () => {
  it('respects explicit settings overrides', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      settings: { adDisplaySeconds: 60, adMaxRefresh: 5 },
    });
    const tpc = extractTpc(html);
    expect(tpc.settings).toEqual({ adDisplaySeconds: 60, adMaxRefresh: 5 });
  });

  it('falls back to a neutral user message when none are provided', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: [] });
    const tpc = extractTpc(html);
    expect(tpc.data.messages.length).toBe(1);
    expect(tpc.data.messages[0].role).toBe('user');
  });
});

describe('buildAdHtml (adaptive intent)', () => {
  const intent: TpcMessage = { role: 'user', content: "I'm looking for running shoes" };

  it('prefers an explicit intent over force-fill and the conversation', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: true,
      intent,
    });
    const tpc = extractTpc(html);
    expect(tpc.data.messages).toEqual([intent]);
  });

  it('falls back to static force-fill when the intent is unusable (backend down / junk)', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: true,
      intent: null,
    });
    const tpc = extractTpc(html);
    expect(tpc.data.messages).toEqual([FORCE_FILL_MESSAGE]);
  });

  it('ignores a null intent when force-fill is off (true conversation-aware mode)', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: false,
      intent: null,
    });
    const tpc = extractTpc(html);
    expect(tpc.data.messages).toEqual(sampleMessages);
  });
});

describe('intentMessageFromResponse / adMessageFromIntent (AI-phrased response → message)', () => {
  it('accepts the AI-written sentence verbatim (no client-side re-phrasing)', () => {
    expect(intentMessageFromResponse("Any good running shoes you'd recommend?")).toEqual({
      role: 'user',
      content: "Any good running shoes you'd recommend?",
    });
  });

  it('returns null for junk / empty messages (→ force-fill fallback)', () => {
    expect(intentMessageFromResponse(null)).toBeNull();
    expect(intentMessageFromResponse(undefined)).toBeNull();
    expect(intentMessageFromResponse(42)).toBeNull();
    expect(intentMessageFromResponse('   ')).toBeNull();
    expect(intentMessageFromResponse('')).toBeNull();
  });

  it('flattens newlines and trims (message must stay a one-liner in the JSON payload)', () => {
    expect(adMessageFromIntent('  I need\nnew shoes\r\nfor gym ')).toEqual({
      role: 'user',
      content: 'I need new shoes for gym',
    });
  });

  it('caps runaway messages at 140 chars', () => {
    const msg = adMessageFromIntent('x'.repeat(500));
    expect(msg?.content.length).toBe(140);
  });
});

describe('FORCE_FILL_MESSAGE (last-resort static fallback)', () => {
  it('stays on the only verified-filling topic (shoes/sneakers)', () => {
    // The 2026-08-09 harness verified ONLY apparel/shoes topics fill. This
    // static message is used only when the AI intent path is unavailable.
    expect(FORCE_FILL_MESSAGE.content).toMatch(/shoe|sneaker/i);
    expect(FORCE_FILL_MESSAGE.role).toBe('user');
  });
});
