import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { SCROLL_THROUGH, settle } from '../evals/lib/shoot.mjs';

const skip = findChrome(process.env) ? false : 'Chrome not installed';

test('settle scrolls instantly, so the whole page is visited even with scroll-behavior: smooth', () => {
  assert.match(SCROLL_THROUGH, /behavior: 'instant'/);
  assert.doesNotMatch(SCROLL_THROUGH, /scrollTo\(0,/, 'a plain scrollTo(0, y) is smoothed by scroll-behavior: smooth and barely moves');
});

// A smooth-scrolling page whose last section only appears when it scrolls into view.
const PAGE = `<!doctype html><html style="scroll-behavior:smooth"><head><meta name="viewport" content="width=device-width"><style>
body{margin:0} section{height:1200px;border-bottom:1px solid #ccc} .reveal{opacity:0} .reveal.in{opacity:1}
</style></head><body><section>one</section><section>two</section><section>three</section><section>four</section>
<section id="last" class="reveal">last</section>
<script>new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); window.__revealed = true; } })).observe(document.getElementById('last'));</script>
</body></html>`;

test('settle fires scroll reveals at the bottom of a smooth-scrolling page and ends at the top', { skip, timeout: 60000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-settle-'));
  const file = join(dir, 'smooth.html');
  writeFileSync(file, PAGE);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(file).href);
    await settle(page, { maxMs: 2000, minMs: 200 });
    assert.equal(await page.eval('window.__revealed === true'), true, 'the reveal at the bottom never fired');
    assert.equal(await page.eval('Math.round(scrollY)'), 0, 'settle must leave the page at the top');
  } finally { await browser.close(); }
});
