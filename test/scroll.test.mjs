import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { judgeSamples, scrubScroll, LIMITS, SIZES } from '../scripts/lib/scroll.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FX = join(here, 'fixtures/scroll');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const out = () => mkdtempSync(join(tmpdir(), 'apollo-scroll-'));
const cli = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();

// One sample: a frame at scroll y with a layer painting `paint` (null = not showing).
const sample = (i, paint, extra = {}) => ({ i, y: i * 500, step: 500, maxScroll: 3000, vw: 1440, vh: 900, chars: 400, hidden: [], flat: 0.5, layersShowing: !!paint, layers: { 0: paint ? { inView: true, whole: true, opacity: 1, paint: { share: 0.02, fill: 0.2, edge: 0, onTextPx: 0, straddle: false, centroid: [1200, 300], pinned: 'fixed', ...paint } } : { inView: false } }, ...extra });
const layer = [{ index: 0, selector: '.kite', explicit: true, pinned: 'fixed' }];

test('judgeSamples: a sprite that holds its place passes', () => {
  const s = [0, 1, 2, 3, 4, 5].map((i) => sample(i, {}));
  assert.deepEqual(judgeSamples(s, layer, { size: 'desktop' }), []);
});

test('judgeSamples: through text, across a seam, cut, sliver, jump and half-faded are each off; most frames off is half-working', () => {
  const s = [
    sample(0, {}),
    sample(1, { onTextPx: LIMITS.coverTextPx + 50 }),
    sample(2, { straddle: true }),
    sample(3, { edge: 0.5 }),
    sample(4, { share: 0.0015 }),
    sample(5, { centroid: [100, 850] }),
  ];
  s[0].layers[0].opacity = 0.3;
  const f = judgeSamples(s, layer, { size: 'phone' });
  const off = f.filter((x) => x.rule === 'layer-off').map((x) => x.detail).join(' | ');
  for (const w of ['runs through text', 'across the seam', 'cut by the frame edge', 'sliver', 'jumps', 'half-faded']) assert.match(off, new RegExp(w), w);
  assert.ok(rules(f).includes('half-working'));
  assert.ok(f.every((x) => x.size === 'phone'));
});

test('judgeSamples: a backdrop or in-flow art may sit behind text; only a moving sprite is held to it', () => {
  const backdrop = [0, 1, 2].map((i) => sample(i, { fill: 0.9, onTextPx: 5000 }));
  assert.deepEqual(judgeSamples(backdrop, layer, { size: 'desktop' }), []);
  const inflow = [0, 1, 2].map((i) => sample(i, { pinned: null, onTextPx: 5000, straddle: true }));
  assert.deepEqual(judgeSamples(inflow, [{ ...layer[0], explicit: false, pinned: null }], { size: 'desktop' }), []);
});

test('judgeSamples: blank frames and reveals that never fire; text still arriving low in the screen is not missing', () => {
  const s = [sample(0, null, { flat: 0.99, chars: 3 }), sample(1, null, { hidden: [{ text: 'A paragraph that never showed', opacity: 0, top: 0.3 }] }), sample(2, null, { hidden: [{ text: 'Arriving at the bottom', opacity: 0, top: 0.85 }] })];
  const f = judgeSamples(s, layer, { size: 'laptop' });
  assert.deepEqual(rules(f), ['empty-frame', 'hidden-content']);
  assert.equal(f.filter((x) => x.rule === 'hidden-content').length, 1);
});

test('sizes cover desktop, laptop and phone', () => {
  assert.deepEqual(SIZES.map((s) => s.width), [1440, 1024, 390]);
});

test('scrubScroll: a pinned sprite in a clear margin passes at every size', { skip, timeout: 120000 }, async () => {
  const dir = out();
  const r = await scrubScroll(join(FX, 'good.html'), { outDir: dir, samples: 6, settleMs: 150, openMs: 400 });
  assert.deepEqual(r.findings, [], JSON.stringify(r.findings, null, 1));
  assert.equal(r.views.length, 3);
  assert.ok(r.views.every((v) => v.layers.some((l) => l.selector === 'div.kite')));
  for (const s of ['desktop', 'laptop', 'phone']) assert.ok(existsSync(join(dir, `sheet-${s}.html`)), s);
});

test('cli scroll: a sprite through the text and a reveal that never fires fail (exit 1) with a contact sheet; bad input exits 2', { skip, timeout: 120000 }, () => {
  const dir = out();
  const r = cli('scroll', join(FX, 'broken.html'), '--samples', '5', '--sizes', 'desktop,phone', '--out', dir);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL layer-off @desktop .*runs through text/);
  assert.match(r.stdout, /FAIL hidden-content/);
  const saved = JSON.parse(readFileSync(join(dir, 'scroll.json'), 'utf8'));
  assert.ok(saved.findings.length > 0);
  assert.match(readFileSync(join(dir, 'sheet-desktop.html'), 'utf8'), /class="off"/);
  assert.equal(cli('scroll').status, 2);
  assert.equal(cli('scroll', join(FX, 'good.html'), '--sizes', 'watch').status, 2);
});
