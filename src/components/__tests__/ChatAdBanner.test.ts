/// <reference types="jest" />
/**
 * ChatAdBanner — HTML builder regression test.
 *
 * The Hola AI (TPC / Prebid) integration only renders reliably when the page
 * mirrors the publisher's reference snippet (`expo/public/test-ad.html`):
 *
 *   <script>window.tpc = { settings, data };</script>
 *   <script async src=".../prebid.js"></script>
 *   <div id="tpc-learnrithm-ad"></div>
 *
 * These tests lock that contract so the component never drifts back toward
 * programmatic injection / manual requestAd() calls that broke ad serving.
 */
import { buildAdHtml, TpcMessage } from '@/components/chatAdHtml';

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

  it('declares the bundle with a plain <script async src> tag (not programmatic)', () => {
    expect(html).toContain(`<script async src="${BUNDLE}"></script>`);
    // Must NOT inject the bundle via createElement('script') — that diverged from
    // the reference page and broke ad serving.
    expect(html).not.toMatch(/createElement\(['"]script['"]\)/);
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
