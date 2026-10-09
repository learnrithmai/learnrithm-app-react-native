#!/usr/bin/env node
// Loads the ad page at chat-banner size (414 wide) and, once a creative
// renders, dumps its internal anatomy: the slot's DOM tree with each node's
// rendered height, so an oversized fill can be attributed (image? paddings?
// spacers?) before deciding how to compress it.
import puppeteer from 'puppeteer-core';

const { buildAdHtml, DEFAULT_PLACEMENT_ID, DEFAULT_BUNDLE_URL, DEFAULT_PAGE_BASE_URL } =
  await import('/Users/tech/Desktop/app-learnrithm/expo/src/components/chatAdHtml.ts');

const html = buildAdHtml(
  DEFAULT_PLACEMENT_ID,
  DEFAULT_BUNDLE_URL,
  { messages: [{ role: 'user', content: "I'm looking for new shoes" }] },
  { dev: true, forceFill: true },
);
const TEST_URL = `${DEFAULT_PAGE_BASE_URL}__anatomy__`;

const browser = await puppeteer.launch({ headless: true, channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 414, height: 341 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url() === TEST_URL) {
      req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html, headers: { 'access-control-allow-origin': '*' } });
    } else req.continue();
  });
  await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });

  // Wait until the placement has rendered children (or 20s).
  await page.waitForFunction(
    (id) => { const el = document.getElementById(id); return el && el.childElementCount > 0; },
    { timeout: 20000 },
    DEFAULT_PLACEMENT_ID,
  ).catch(() => {});
  await new Promise((r) => setTimeout(r, 3000));

  const anatomy = await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return { error: 'no slot' };
    function tree(node, depth) {
      if (depth > 5 || !node) return null;
      const cs = getComputedStyle(node);
      const kids = Array.from(node.children).map((c) => tree(c, depth + 1)).filter(Boolean);
      return {
        tag: node.tagName.toLowerCase(),
        cls: (node.className || '').toString().slice(0, 60),
        h: Math.round(node.getBoundingClientRect().height),
        w: Math.round(node.getBoundingClientRect().width),
        mt: cs.marginTop, mb: cs.marginBottom, pt: cs.paddingTop, pb: cs.paddingBottom,
        kids,
      };
    }
    const imgs = Array.from(el.querySelectorAll('img')).map((i) => ({
      src: i.src.slice(0, 80), natural: `${i.naturalWidth}x${i.naturalHeight}`,
      rendered: `${Math.round(i.getBoundingClientRect().width)}x${Math.round(i.getBoundingClientRect().height)}`,
      cs: `h=${getComputedStyle(i).height} maxH=${getComputedStyle(i).maxHeight} fit=${getComputedStyle(i).objectFit}`,
    }));
    return { slotH: Math.round(el.getBoundingClientRect().height), tree: tree(el, 0), imgs };
  }, DEFAULT_PLACEMENT_ID);

  console.log(JSON.stringify(anatomy, null, 1).slice(0, 4500));
} finally {
  await browser.close();
}
