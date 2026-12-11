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

const PLACEMENT = 'tpc-learnrithm-helper';
const BUNDLE = 'https://s3.tpcsrv.com/clients/learnrithm/prebid.js';

const sampleMessages: TpcMessage[] = [
  { role: 'user', content: "I'm stuck on quadratic equations" },
];

/** Pull the requestAd payload back out of the generated HTML. */
function extractRequest(html: string): { zone: string; rowLabel: string; messages: any[] } {
  const m = html.match(/var req = (\{[\s\S]*?\});\n/);
  if (!m) throw new Error('requestAd payload not found in HTML');
  return JSON.parse(m[1]);
}

describe('buildAdHtml (Hola integration update)', () => {
  const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages });

  it('injects the bundle async, gated on a real layout (no blind inject)', () => {
    expect(html).toMatch(/createElement\(['"]script['"]\)/);
    expect(html).toContain(`s.src = ${JSON.stringify(BUNDLE)};`);
    expect(html).toMatch(/s\.async\s*=\s*true/);
    const gate = html.indexOf('window.innerHeight > 0');
    const inject = html.indexOf("document.createElement('script')");
    expect(gate).toBeGreaterThan(-1);
    expect(inject).toBeGreaterThan(gate);
    expect(html).toMatch(/tries < 60/);
  });

  it('renders one container named after the zone', () => {
    expect(html).toContain(`<div id="${PLACEMENT}"></div>`);
    expect(html).not.toContain('id="tpc-learnrithm-ad"');
  });

  it('calls window.tpc.requestAd once the script is ready, with zone, label and messages', () => {
    expect(html).toMatch(/window\.tpc\.requestAd\(req\)/);
    expect(html).toMatch(/pbjs\.que/);
    const req = extractRequest(html);
    expect(req.zone).toBe(PLACEMENT);
    expect(req.rowLabel).toBe('Sponsored');
    expect(req.messages).toEqual(sampleMessages);
  });

  it('sends no settings overrides and does not preset window.tpc', () => {
    expect(html).not.toMatch(/adDisplaySeconds|adMaxRefresh/);
    expect(html).not.toMatch(/window\.tpc\s*=/);
  });

  it('makes a fresh random chatId in the page and never sends a user id', () => {
    expect(html).toMatch(/req\.chatId = /);
    expect(html).toMatch(/randomUUID/);
    expect(html).not.toMatch(/userId|sessionId/);
    expect(extractRequest(html)).not.toHaveProperty('chatId');
  });
});

describe('buildAdHtml (messages)', () => {
  it('falls back to a neutral user message when none are provided', () => {
    const req = extractRequest(buildAdHtml(PLACEMENT, BUNDLE, { messages: [] }));
    expect(req.messages.length).toBe(1);
    expect(req.messages[0].role).toBe('user');
  });
});

describe('buildAdHtml (adaptive intent)', () => {
  const intent: TpcMessage = { role: 'user', content: "I'm looking for running shoes" };

  it('prefers an explicit intent over force-fill and the conversation', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: true,
      intent,
    });
    expect(extractRequest(html).messages).toEqual([intent]);
  });

  it('falls back to static force-fill when the intent is unusable (backend down / junk)', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: true,
      intent: null,
    });
    expect(extractRequest(html).messages).toEqual([FORCE_FILL_MESSAGE]);
  });

  it('ignores a null intent when force-fill is off (true conversation-aware mode)', () => {
    const html = buildAdHtml(PLACEMENT, BUNDLE, { messages: sampleMessages }, {
      forceFill: false,
      intent: null,
    });
    expect(extractRequest(html).messages).toEqual(sampleMessages);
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
