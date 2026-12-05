// Mechanics of library patterns that a composed page relies on, checked in Chrome:
// writing-column binds each sidenote to its reference by key (never by order), and atlas-pacing keeps
// words on screen through its handovers (no run of blank frames between scenes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAT = join(root, 'skills/screens/patterns');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('writing-column: each sidenote sits by its own reference, bound by data-note or href, never by order', { skip, timeout: 60000 }, async () => {
  const wc = pathToFileURL(join(PAT, 'writing-column')).href;
  const filler = 'The vane swings with every wave that rolls the boat and every eddy shed by the sail. '.repeat(6);
  // notes in the opposite order to their references; ref 2 has no data-note (href only); one note has no ref
  const html = `<!doctype html><html><head><link rel="stylesheet" href="${wc}/pattern.css"></head><body>
  <div class="wc-page"><main class="wc-layout"><article class="wc-column"><div class="wc-prose">
  <p>${filler}<a class="wc-ref" id="r1" href="#note-a" data-note="a">1</a></p>
  <p>${filler}</p><p>${filler}</p>
  <p>${filler}<a class="wc-ref" id="r2" href="#note-b">2</a></p>
  <p>${filler}</p><p>${filler}</p>
  <aside class="wc-note" id="note-free"><b>*</b>A note no reference names.</aside>
  <aside class="wc-note" id="note-b"><b>2</b>Second note, bound by its href only.</aside>
  <aside class="wc-note" id="note-a" data-for="a"><b>1</b>First note, bound by data-note.</aside>
  <p>${filler}</p></div></article></main></div>
  <script src="${wc}/pattern.js"></script><script>initWritingColumn({ notesMin: 1000 });</script></body></html>`;
  const file = join(mkdtempSync(join(tmpdir(), 'wc-')), 'p.html');
  writeFileSync(file, html);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(file).href);
    await wait(400);
    const r = await page.eval(`(() => { const t = (s) => document.querySelector(s).getBoundingClientRect().top;
      return { margin: document.querySelector('.wc-column').classList.contains('wc-notes-margin'), r1: t('#r1'), r2: t('#r2'), a: t('#note-a'), b: t('#note-b'), free: t('#note-free'),
        bottomB: document.querySelector('#note-b').getBoundingClientRect().bottom }; })()`);
    assert.ok(r.margin, 'notes are in the margin at 1440');
    assert.ok(Math.abs(r.a - r.r1) < 12, `note a sits by ref 1 (${r.a} vs ${r.r1})`);
    assert.ok(Math.abs(r.b - r.r2) < 12, `note b sits by ref 2 (${r.b} vs ${r.r2})`);
    assert.ok(r.free >= r.bottomB, 'the unbound note keeps its own place in the text, below note b, never stacked on another note');
  } finally { await browser.close(); }
});

test('atlas-pacing: words stay on screen through the handovers (few wordless scroll positions)', { skip, timeout: 120000 }, async (t) => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(join(PAT, 'atlas-pacing/demo.html')).href);
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    await wait(2500);
    if (!(await ev('return !!(window.gsap && window.ScrollTrigger)'))) { t.skip('GSAP not reachable (offline)'); return; }
    await ev("dispatchEvent(new WheelEvent('wheel')); return 1");
    await wait(800);
    const [top, end] = await ev("const r = document.querySelector('.ap'); return [r.offsetTop, r.offsetTop + r.offsetHeight - innerHeight]");
    const n = 30, out = [];
    for (let i = 0; i <= n; i++) {
      await ev(`window.scrollTo(0, ${top + (end - top) * i / n}); return 1`);
      await wait(1300);
      out.push(await ev(`return [...document.querySelectorAll('.ap-stage .ap-chi, .ap-stage .ap-li, .ap-stage .ap-rise')].filter((e) => {
        const cs = getComputedStyle(e), r = e.getBoundingClientRect(), sc = e.closest('.ap-scene');
        return +cs.opacity > 0.5 && cs.visibility !== 'hidden' && getComputedStyle(sc).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight && r.width > 0; }).length`));
    }
    const empty = out.filter((v) => v === 0).length;
    // before the fix about a third of the track (22 of 61 positions) showed a picture and no words
    assert.ok(empty <= Math.ceil((n + 1) * 0.15), `wordless positions ${empty}/${n + 1}: ${out.join(',')}`);
  } finally { await browser.close(); }
});
