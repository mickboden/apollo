// Real materials: the no-key asset pipeline (CC0 photos, models, HDRIs, textures) and the subject-aware crop check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize, isFree, fromCommons, fromOpenverse, parseFocus, matchPolyhaven, polyhavenFiles, usable, urlKey, snippet, creditLine, searchPhotos } from '../scripts/lib/assets.mjs';
import { visibleRegion, shareInside, judgeCrops, readCrops } from '../scripts/lib/crops.mjs';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { COMMANDS } from '../scripts/cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fx = (n) => join(root, 'test/fixtures/crops', n);
const chrome = findChrome();

test('imageSize reads PNG, GIF and JPEG headers', () => {
  assert.deepEqual(imageSize(readFileSync(fx('person.png'))), { type: 'png', width: 2000, height: 1200 });
  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x20, 0x03, 0x58, 0x02]);
  assert.deepEqual(imageSize(gif), { type: 'gif', width: 800, height: 600 });
  // SOI, APP0 (len 4), SOF0 with height 1080, width 1920
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x38, 0x07, 0x80, 0x03, 0, 0, 0, 0]);
  assert.deepEqual(imageSize(jpg), { type: 'jpeg', width: 1920, height: 1080 });
  assert.equal(imageSize(new Uint8Array([1, 2, 3, 4])), null);
});

test('only CC0 and public domain count as free', () => {
  for (const l of ['CC0', 'cc0-1.0', 'Public domain', 'PDM', 'Public Domain Mark']) assert.ok(isFree(l), l);
  for (const l of ['CC BY 4.0', 'CC BY-SA 3.0', '', null, 'BY-NC']) assert.ok(!isFree(l), String(l));
});

test('Commons pages map to candidates, non-free and non-photo files are dropped', () => {
  const page = (lic, mime = 'image/jpeg') => ({ pageid: 7, title: 'File:Balloon.jpg', imageinfo: [{ mime, width: 4000, height: 3000, url: 'https://upload.wikimedia.org/a/b/Balloon.jpg', thumburl: 'https://upload.wikimedia.org/thumb/a/b/Balloon.jpg/1920px-Balloon.jpg?x=1', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Balloon.jpg', extmetadata: { LicenseShortName: { value: lic }, Artist: { value: '<a href="#">Ann</a>' } } }] });
  const c = fromCommons(page('CC0'), 1920);
  assert.equal(c.url, 'https://upload.wikimedia.org/thumb/a/b/Balloon.jpg/1920px-Balloon.jpg');
  assert.equal(c.creator, 'Ann'); assert.equal(c.id, 'wc:7');
  assert.equal(fromCommons(page('CC BY-SA 4.0'), 1920), null);
  assert.equal(fromCommons(page('CC0', 'image/svg+xml'), 1920), null);
  assert.equal(urlKey(c.url), urlKey('https://upload.wikimedia.org/a/b/Balloon.jpg'), 'a thumb and its original are the same file');
  const o = fromOpenverse({ id: 'x', license: 'pdm', url: 'https://x/y.jpg', creator: 'B', title: 'T', width: 3000, height: 2000 });
  assert.equal(o.licence, 'Public Domain Mark'); assert.ok(isFree(o.licence));
});

test('usable needs the real pixels for the size shown', () => {
  assert.equal(usable({ ok: true, width: 3840, height: 2560 }).ok, true);
  assert.match(usable({ ok: true, width: 1200, height: 800 }).why, /1200px wide/);
  assert.match(usable({ ok: true, width: 4000, height: 500 }).why, /short side/);
  assert.equal(usable({ ok: false, why: 'HTTP 404' }).why, 'HTTP 404');
});

test('searchPhotos verifies real sizes, dedupes across sources and rejects small files (no network)', async () => {
  const ov = { results: [{ id: '1', license: 'cc0', url: 'https://a/big.jpg', creator: 'A', title: 'big' }, { id: '2', license: 'cc0', url: 'https://a/small.jpg', creator: 'A', title: 'small' }] };
  const fetchFn = async (u) => ({ ok: true, json: async () => (String(u).includes('openverse') ? ov : { query: { pages: {} } }) });
  const verifyFn = async (c) => ({ ...c, ok: true, width: c.url.includes('big') ? 3000 : 900, height: 2000, cors: true });
  const r = await searchPhotos('balloon flight', { fetchFn, verifyFn, limit: 5 });
  assert.deepEqual(r.candidates.map((c) => c.title), ['big']);
  assert.equal(r.rejected.length, 1);
});

test('Poly Haven: matching by words and tags, glTF texture paths mapped to CDN URLs', () => {
  const idx = { boot_a: { name: 'Leather Boot', tags: ['shoe'], download_count: 5 }, chair: { name: 'Chair', tags: [] }, shoe_b: { name: 'Sneaker', tags: ['shoe', 'leather'], download_count: 1 } };
  assert.deepEqual(matchPolyhaven(idx, 'leather shoe').map((x) => x.id), ['boot_a', 'shoe_b']);
  const files = { gltf: { '1k': { gltf: { url: 'https://dl/x.gltf', size: 10, include: { 'textures/x_diff_1k.jpg': { url: 'https://dl/tex/x_diff_1k.jpg', size: 5 } } } } } };
  assert.deepEqual(polyhavenFiles(files, 'model'), { gltf: 'https://dl/x.gltf', urlMap: { 'textures/x_diff_1k.jpg': 'https://dl/tex/x_diff_1k.jpg' }, size: 15 });
  assert.deepEqual(polyhavenFiles({ hdri: { '1k': { hdr: { url: 'https://dl/s.hdr', size: 3 } } } }, 'hdri'), { hdr: 'https://dl/s.hdr', size: 3, exr: undefined });
});

test('focus boxes parse in percent; snippets carry focus and credit', () => {
  assert.deepEqual(parseFocus('70,5,22,30'), [70, 5, 22, 30]);
  for (const bad of ['', '1,2,3', '90,0,20,10', '0,0,0,10', 'a,b,c,d']) assert.equal(parseFocus(bad), null, bad);
  const a = { kind: 'photo', provider: 'commons', source: 'wikimedia', title: 'Balloon', creator: 'Ann', licence: 'CC0', page: 'https://c/p', url: 'https://u/b.jpg', width: 3840, height: 2560, focus: [10, 20, 30, 40], alt: 'a balloon' };
  const s = snippet(a);
  assert.match(s, /data-focus="10,20,30,40"/); assert.match(s, /data-credit="Ann, CC0"/); assert.match(s, /<!-- Photo: "Balloon" by Ann, CC0, via Wikimedia Commons/);
  assert.match(creditLine(a), /https:\/\/c\/p/);
});

test('visibleRegion and shareInside follow object-fit: cover and object-position', () => {
  // 2000×1200 photo in a 390×844 phone box: cover scales to height, shows a 46% wide strip.
  const mid = visibleRegion({ nw: 2000, nh: 1200, w: 390, h: 844, fit: 'cover', pos: '50% 50%' });
  assert.ok(Math.abs(mid.w - 27.7) < 0.5 && Math.abs(mid.x - 36.1) < 0.5, JSON.stringify(mid));
  const right = visibleRegion({ nw: 2000, nh: 1200, w: 390, h: 844, fit: 'cover', pos: '85% 50%' });
  assert.ok(right.x > 60, JSON.stringify(right));
  assert.deepEqual(visibleRegion({ nw: 100, nh: 100, w: 10, h: 50, fit: 'fill' }), { x: 0, y: 0, w: 100, h: 100 });
  const f = { x: 70, y: 5, w: 22, h: 30 };
  assert.equal(shareInside(f, mid), 0);
  assert.ok(shareInside({ x: 72, y: 5, w: 16, h: 30 }, right) > 0.9);
});

test('judgeCrops: cut subject, unmarked big photo, uncredited photo', () => {
  const m = (o) => ({ src: 'https://x/p.jpg', kind: 'img', nw: 2000, nh: 1200, fit: 'cover', w: 390, h: 844, k: 1, box: { l: 0, t: 0, w: 390, h: 844 }, clip: { l: 0, t: 0, r: 390, b: 844 }, area: 1, sel: 'img', ...o });
  const cut = judgeCrops([[390, [m({ pos: '50% 50%', focus: '70,5,22,30', credited: true })]]]);
  assert.deepEqual(cut.findings.map((f) => f.rule), ['cut-subject']);
  const kept = judgeCrops([[390, [m({ pos: '85% 50%', focus: '72,5,18,30', credited: true })]]]);
  assert.deepEqual(kept.findings, []);
  const bare = judgeCrops([[1440, [m({ w: 1440, h: 900, box: { l: 0, t: 0, w: 1440, h: 900 }, clip: { l: 0, t: 0, r: 1440, b: 900 }, pos: '50% 50%', credited: false })]]]);
  assert.deepEqual(bare.findings.map((f) => f.rule), ['focus-unmarked', 'uncredited-photo']);
});

test('the CLI lists the assets command', () => {
  assert.match(COMMANDS.assets, /CC0/);
  assert.match(COMMANDS.assets, /--focus/);
});

test('crops in Chrome: a centred crop cuts the subject at 390, a crop on the subject keeps it', { skip: !chrome && 'no Chrome' }, async () => {
  const rules = async (f) => (await readCrops(fx(f))).findings.map((x) => x.rule);
  assert.deepEqual(await rules('cut.html'), ['cut-subject']);
  assert.deepEqual(await rules('kept.html'), []);
  assert.deepEqual(await rules('unmarked.html'), ['focus-unmarked', 'uncredited-photo']);
});

test('the docs carry the pipeline: shot list, pick by eye, crop by subject, pinned libraries, real 3D', () => {
  const doc = (p) => readFileSync(join(root, 'skills/director/references', p), 'utf8');
  const img = doc('imagery.md');
  for (const s of ['## The shot list', '## Pick by eye', '## Crop by the subject', 'cli.mjs assets search', 'AI artefacts', 'cut-subject', 'generate_image']) assert.ok(img.includes(s), s);
  const lib = doc('libraries.md');
  for (const s of ['gsap@3.15.1', 'lenis@1.3.30', 'three@0.187.0', 'HDRLoader', 'api.fontshare.com', 'setURLModifier', 'Reduced motion']) assert.ok(lib.includes(s), s);
  assert.match(doc('three-d.md'), /## Real materials first[\s\S]*--kind model/);
  const kit = doc('kit/starter.html');
  for (const s of ['gsap@3.15.1', 'ResizeObserver', 'IntersectionObserver', 'prefers-reduced-motion', 'setURLModifier', 'CC0']) assert.ok(kit.includes(s), s);
});
