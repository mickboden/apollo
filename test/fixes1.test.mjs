// Fixes after round 9: false alarms (covered layers, text behind art, low-res canvases on purpose, pinned
// edges), timing on a busy machine, stray Chrome, Fontshare requests, photo search ranking, fast judging.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { judgeSamples, LIMITS } from '../scripts/lib/scroll.mjs';
import { canvasFindings } from '../scripts/lib/mount.mjs';
import { judgeSeams } from '../scripts/lib/scenes.mjs';
import { timingSlack, parseStrays, cdpTimeoutMs, CDP_TIMEOUT_MS, medianBy } from '../scripts/lib/cdp.mjs';
import { slackLimits, OPENING } from '../scripts/lib/opening.mjs';
import { droppedRule } from '../scripts/lib/motion.mjs';
import { lintFiles } from '../scripts/lib/slop/lint.mjs';
import { queryVariants, quality, jpegComponents, imageSize, snapWidth, commonsOriginal, commonsThumb, normalizeWikimedia, fromCommons, fromUnsplash, fromPexels, searchPhotos, verify } from '../scripts/lib/assets.mjs';
import { isSoftwareGl, sheetFrameWidth, SIZES as LOOK_SIZES, SHEET_MAX_H } from '../evals/judge-look.mjs';

// A sprite layer pinned to the screen, painting a small part of its box, with paint on the words.
const sample = (i, layer) => ({ i, y: i * 400, maxScroll: 4000, step: 400, vw: 1440, vh: 900, flat: 0, chars: 500, layersShowing: true, hidden: [], layers: [layer] });
const sprite = (o = {}) => ({ inView: true, whole: true, opacity: 1, ...o, paint: { share: 0.05, fill: 0.1, pinned: true, onTextPx: 9000, edge: 0, centroid: [700, 450], ...o.paint } });

test('scroll: paint behind the words and a layer covered by an opaque one are not "runs through text"', () => {
  const layers = () => [{ index: 0, selector: '#kite', explicit: false }];
  const over = judgeSamples([0, 1, 2].map((i) => sample(i, sprite())), layers(), { size: 1440 });
  assert.ok(over.some((f) => f.rule === 'layer-off' && /runs through text/.test(f.detail)), 'paint above text is flagged');
  const behind = judgeSamples([0, 1, 2].map((i) => sample(i, sprite({ paint: { above: false } }))), layers(), { size: 1440 });
  assert.deepEqual(behind.filter((f) => /runs through text/.test(f.detail || '')), []);
  const covered = judgeSamples([0, 1, 2].map((i) => sample(i, sprite({ covered: LIMITS.covered + 0.1 }))), layers(), { size: 1440 });
  assert.deepEqual(covered, [], 'frames where the layer is covered do not count as showing');
});

test('mount: a canvas low-res on purpose (pixelated or as low-res when loaded directly) is not "blurred"', () => {
  const c = { id: 'px', cw: 800, ch: 400, bw: 200, bh: 100 };
  assert.match(canvasFindings([c], 'resized')[0]?.detail || '', /blurred/);
  assert.deepEqual(canvasFindings([{ ...c, pixelated: true }], 'resized'), []);
  assert.deepEqual(canvasFindings([c], 'resized', { baseline: [{ id: 'px', cw: 800, ch: 400, bw: 200, bh: 100 }] }), []);
  assert.match(canvasFindings([{ ...c, bw: 400, pixelated: true }], 'resized')[0].detail, /stretched/, 'shape still counts');
});

test('scenes: an edge at the same screen row in a neighbouring shot while the page scrolled is pinned, not a seam', () => {
  const e = (y) => ({ y, share: 1, mean: 120 });
  const shots = [{ y: 0, edges: [e(300)] }, { y: 900, edges: [e(300)] }, { y: 1800, edges: [] }, { y: 2700, edges: [] }, { y: 3600, edges: [] }];
  assert.deepEqual(judgeSeams(shots).cuts, []);
  const real = [{ y: 0, edges: [e(300)] }, { y: 900, edges: [e(600)] }, { y: 1800, edges: [] }, { y: 2700, edges: [] }];
  assert.equal(judgeSeams(real).cuts.length, 2);
  assert.equal(judgeSeams(real).findings[0].rule, 'hard-cut-scenes');
});

test('timing: slack grows with load per CPU, capped; env forces it; median and limits follow', () => {
  assert.equal(timingSlack({ env: {}, avg: 2, n: 4 }).slack, 1);
  assert.equal(timingSlack({ env: {}, avg: 6, n: 4 }).slack, 2);
  assert.equal(timingSlack({ env: {}, avg: 40, n: 4 }).slack, 3);
  assert.deepEqual(timingSlack({ env: { APOLLO_TIMING_SLACK: '1' }, avg: 40, n: 4 }), { load: 10, slack: 1, forced: true });
  assert.equal(medianBy([{ v: 9 }, { v: 1 }, { v: 5 }], (x) => x.v).v, 5);
  assert.equal(slackLimits(OPENING, 1), OPENING);
  const s = slackLimits(OPENING, 2);
  assert.equal(s.blockingMs, OPENING.blockingMs * 2); assert.equal(s.freezeMs, OPENING.freezeMs * 2); assert.ok(s.dropShare <= 0.6);
  assert.equal(droppedRule({ dropped: 3, p95ms: 18, animatingS: 2.2 }), null);
  assert.equal(droppedRule({ dropped: 5, p95ms: 18, animatingS: 2.2 }).rule, 'dropped-frames');
  assert.equal(droppedRule({ dropped: 5, p95ms: 30, animatingS: 2.2 }, 2), null, 'a busy machine gets slack');
});

test('cdp: timeout from the environment, stray Chrome from ps output', () => {
  assert.equal(cdpTimeoutMs({}), CDP_TIMEOUT_MS);
  assert.equal(cdpTimeoutMs({ APOLLO_CDP_TIMEOUT_MS: '90000' }), 90000);
  assert.equal(cdpTimeoutMs({ APOLLO_CDP_TIMEOUT_MS: '5' }), CDP_TIMEOUT_MS);
  const ps = ['101 1 /chrome --headless --user-data-dir=/tmp/apollo-chrome-abc --remote-debugging-port=0',
    '102 101 /chrome --type=renderer --user-data-dir=/tmp/apollo-chrome-abc',
    '103 555 /chrome --user-data-dir=/tmp/apollo-chrome-live',
    '104 1 /chrome --user-data-dir=/var/lib/x/profile'].join('\n');
  const strays = parseStrays(ps, { tmp: '/tmp', exists: (d) => d.endsWith('live'), self: 1 });
  assert.deepEqual(strays.map((s) => s.pid), [101]);
});

test('lint: a Fontshare URL with two families or an "i" weight fails; one family with 401 passes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fs-lint-'));
  const f = (name, href) => { const p = join(dir, name); writeFileSync(p, `<!doctype html><link rel="stylesheet" href="${href}">`); return p; };
  const hits = (p) => lintFiles([p]).filter((x) => x.rule === 'fontshare-multi-family');
  assert.equal(hits(f('two.html', 'https://api.fontshare.com/v2/css?f[]=satoshi@400&f[]=gambetta@400&display=swap')).length, 1);
  assert.equal(hits(f('ital.html', 'https://api.fontshare.com/v2/css?f[]=gambetta@400,400i&display=swap')).length, 1);
  assert.equal(hits(f('ok.html', 'https://api.fontshare.com/v2/css?f[]=gambetta@400,401&display=swap')).length, 0);
});

test('photo search: query variants drop style words, then words from the end, then subject + setting', () => {
  assert.deepEqual(queryVariants('moody close-up of glassblower shaping molten glasses in furnace golden hour'),
    ['glassblower shaping molten glasses furnace', 'glassblower shaping molten glass furnace', 'glassblower shaping molten glass', 'glassblower shaping molten', 'glassblower shaping', 'glassblower furnace']);
  assert.deepEqual(queryVariants('balloon flight'), ['balloon flight', 'balloon']);
  assert.ok(!queryVariants('hot air balloon envelope burner').includes('hot'), 'a short modifier is not searched alone');
  assert.ok(queryVariants('a b c d e f g h i j k l').length <= 6);
  // A long description never falls back to one word or to subject + a generic word.
  for (const q of ['potter hands clay wheel', 'sea kayak bow', 'ceramicist working studio', 'baker shaping dough', 'hands throwing pot wheel']) {
    for (const v of queryVariants(q)) assert.ok(v.split(' ').length >= 2, `${q} -> "${v}" is one word`);
  }
  assert.ok(!queryVariants('potter hands clay wheel').includes('potter wheel'.replace('potter ', 'hand ')), 'no "hand wheel"');
  assert.ok(!queryVariants('sea kayak bow').includes('sea bow'));
  assert.ok(!queryVariants('potter apron').includes('potter'), 'an ambiguous word is not searched alone');
});

test('photo search: quality ranks colour over greyscale, today over a scan, light over heavy, the asked orientation', () => {
  const base = { ok: true, width: 3200, height: 2000, cors: true, title: 'Glassblower at the furnace' };
  const q = (o, opts) => quality({ ...base, ...o }, { minWidth: 1600, ...opts });
  assert.ok(q({}).score > q({ components: 1 }).score); assert.deepEqual(q({ components: 1 }).notes, ['greyscale']);
  assert.ok(q({}).score > q({ title: 'Glassworks, postcard 1910' }).score);
  assert.ok(q({}).score > q({ bytes: 3e6 }).score); assert.match(q({ bytes: 3e6 }).notes[0], /heavy/);
  assert.ok(q({}).score > q({ width: 6000, height: 1500 }).score, 'extreme aspect');
  assert.ok(q({}, { orientation: 'landscape' }).score > q({ width: 2000, height: 3200 }, { orientation: 'landscape' }).score);
  // JPEG with 1 component (greyscale) vs 3 (colour)
  const jpg = (n) => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x38, 0x07, 0x80, n, 0, 0, 0, 0, 0, 0]);
  assert.equal(jpegComponents(jpg(1)), 1); assert.equal(jpegComponents(jpg(3)), 3);
  assert.deepEqual(imageSize(jpg(1)), { type: 'jpeg', width: 1920, height: 1080 });
});

test('photo search: Commons thumbnails at standard widths, originals on upload.wikimedia.org, heavy originals swapped', () => {
  assert.equal(snapWidth(1600), 1920); assert.equal(snapWidth(2400), 3840); assert.equal(snapWidth(1000), 1280); assert.equal(snapWidth(9000), 3840);
  const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Foo_bar.jpg/1920px-Foo_bar.jpg';
  assert.equal(commonsOriginal(thumb), 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Foo_bar.jpg');
  assert.equal(commonsThumb('https://upload.wikimedia.org/wikipedia/commons/a/ab/Foo_bar.jpg', 1600), thumb);
  assert.equal(commonsThumb('https://example.org/a.jpg', 1600), 'https://example.org/a.jpg');
  assert.equal(normalizeWikimedia('https://commons.wikimedia.org/wikipedia/commons/a/ab/X.jpg'), 'https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg');
  const page = (o) => ({ pageid: 1, title: 'File:X.jpg', imageinfo: [{ mime: 'image/jpeg', url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg', thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/1920px-X.jpg', thumbwidth: 1920, descriptionurl: 'd', extmetadata: { LicenseShortName: { value: 'CC0' } }, ...o }] });
  assert.match(fromCommons(page({ width: 4000, height: 3000, size: 2e5 }), 1920).url, /1920px-/);
  assert.match(fromCommons(page({ width: 1920, height: 1280, size: 3e6, thumbwidth: 1920 }), 1920).url, /1920px-/, 'heavy original → thumbnail');
  assert.doesNotMatch(fromCommons(page({ width: 1920, height: 1280, size: 3e5 }), 1920).url, /thumb/);
});

test('photo search: stock only with a key and when asked; licence recorded; bytes read from Content-Range', async () => {
  const us = fromUnsplash({ id: 'u1', urls: { raw: 'https://images.unsplash.com/photo-1?ixid=x' }, user: { name: 'Ann' }, links: { html: 'h' }, width: 5000, height: 3000 });
  assert.equal(us.licence, 'Unsplash License'); assert.match(us.url, /&w=1920&/);
  const px = fromPexels({ id: 7, src: { original: 'https://images.pexels.com/photos/7/p.jpeg' }, photographer: 'Bo', url: 'p', width: 4000, height: 3000 });
  assert.equal(px.licence, 'Pexels License'); assert.match(px.url, /w=1920/);
  const calls = [];
  const fetchFn = async (u) => { calls.push(String(u)); return { ok: true, json: async () => ({ results: [], query: { pages: {} } }) }; };
  const r = await searchPhotos('kiln', { fetchFn, sources: ['openverse', 'unsplash'], verifyFn: async (c) => c });
  assert.ok(r.errors.some((e) => /UNSPLASH_ACCESS_KEY/.test(e)) || process.env.UNSPLASH_ACCESS_KEY);
  assert.ok(!calls.some((u) => u.includes('unsplash')) || process.env.UNSPLASH_ACCESS_KEY, 'no key, no request');
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x07, 0xd0, 0x0b, 0xb8, 3, 0, 0, 0, 0, 0, 0]);
  const v = await verify({ url: 'https://x/y.jpg' }, { fetchFn: async () => ({ ok: true, status: 206, headers: new Map([['content-range', 'bytes 0-131071/2500000'], ['access-control-allow-origin', '*']]), arrayBuffer: async () => jpg.buffer }) });
  assert.equal(v.bytes, 2500000); assert.equal(v.components, 3); assert.equal(v.width, 3000); assert.equal(v.cors, true);
});

test('photo search ranks the best verified candidate first and dedupes rejects across variants', async () => {
  const ov = (q) => ({ results: q.includes('furnace') ? [] : [{ id: 'g', license: 'cc0', url: 'https://a/grey.jpg', title: 'g' }, { id: 'c', license: 'cc0', url: 'https://a/colour.jpg', title: 'c' }, { id: 's', license: 'cc0', url: 'https://a/small.jpg', title: 's' }] });
  const fetchFn = async (u) => ({ ok: true, json: async () => (String(u).includes('openverse') ? ov(decodeURIComponent(String(u))) : { query: { pages: {} } }) });
  const verifyFn = async (c) => ({ ...c, ok: true, width: c.url.includes('small') ? 800 : 3000, height: 2000, components: c.url.includes('grey') ? 1 : 3 });
  const r = await searchPhotos('kiln furnace', { fetchFn, verifyFn, limit: 8 });
  assert.deepEqual(r.candidates.map((c) => c.title), ['c', 'g']);
  assert.equal(r.rejected.length, 1);
  assert.deepEqual(r.variants.map((v) => v.q), ['kiln furnace', 'kiln']);
});

test('judge-look: fast mode only for software WebGL; sheets stay under the height cap', () => {
  assert.ok(isSoftwareGl('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'));
  assert.ok(isSoftwareGl('llvmpipe (LLVM 15.0.7, 256 bits)'));
  assert.ok(!isSoftwareGl('ANGLE (Apple, Apple M2, OpenGL 4.1)'));
  const vp = LOOK_SIZES.phone; const w = sheetFrameWidth({ w: 260, cols: 7, vp, groups: [120] });
  assert.ok(w < 260 && w >= 160);
  const rows = Math.ceil(120 / 7); assert.ok(40 + 30 + rows * (Math.round((w * vp.height) / vp.width) + 26) <= SHEET_MAX_H || w === 160);
  assert.equal(sheetFrameWidth({ w: 470, cols: 4, vp: LOOK_SIZES.desktop, groups: [7, 11] }), 470, 'a normal sheet keeps its size');
});
