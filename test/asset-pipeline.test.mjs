// The asset pipeline: licences, metadata flags, series, grading caps and LUT, lab verdicts, manifest v2,
// slot markup, model fit, the image-generation hook, AVIF args; in Chrome: the lab flags an enlarged image and
// writes graded WebP renditions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { licenceClass, licenceOk, shareAlike, metadataFlags, slotPlan, SLOTS } from '../scripts/lib/sources.mjs';
import { seriesKey, applyVision, visionBrief } from '../scripts/lib/fill.mjs';
import { gradeTarget, gradeParams, buildLut, spread, predict, MAX_SHIFT, LOOKS } from '../scripts/lib/grade.mjs';
import { labVerdict, avifArgs, widthsFor, findAvifEncoder, openLab, analyse, processImage } from '../scripts/lib/imagelab.mjs';
import { validateEntry, entryFromCandidate, focusInCrop, upsert, picture, applyToHtml, listSlots, sourceType, readManifest, writeManifest, SOURCE_TYPES } from '../scripts/lib/manifest.mjs';
import { modelFit, headNoun, stageHtml, presetInline } from '../scripts/lib/stage.mjs';
import { genConfig, fillTemplate, generate, genPrompt, GEN_REFUSED_SLOTS } from '../scripts/lib/imagegen.mjs';
import { findChrome } from '../scripts/lib/cdp.mjs';

test('licences: CC0/PD free, CC BY/BY-SA attribution, NC/ND refused; policies', () => {
  assert.equal(licenceClass('CC0'), 'free');
  assert.equal(licenceClass('Public domain'), 'free');
  assert.equal(licenceClass('CC BY-SA 4.0'), 'attribution');
  assert.equal(licenceClass('CC BY 2.0'), 'attribution');
  assert.equal(licenceClass('CC BY-NC 2.0'), null);
  assert.equal(licenceClass('CC BY-ND 4.0'), null);
  assert.equal(licenceOk({ licence: 'CC BY-SA 4.0' }, 'open'), true);
  assert.equal(licenceOk({ licence: 'CC BY-SA 4.0' }, 'free'), false);
  assert.equal(licenceOk({ licence: 'Unsplash License', provider: 'openverse' }, 'open'), false);
  assert.equal(shareAlike('CC BY-SA 3.0'), true);
  assert.equal(shareAlike('CC BY 3.0'), false);
});

test('metadata flags: watermark and agency words, rawpixel 1300, generated; a clean record passes', () => {
  assert.ok(metadataFlags({ title: 'Vase, Shutterstock preview' }).length);
  assert.ok(metadataFlags({ title: 'x', url: 'https://images.rawpixel.com/image_1300/abc.jpg' }).length);
  assert.ok(metadataFlags({ title: 'AI-generated coast' }).length);
  assert.deepEqual(metadataFlags({ title: 'Potter at the wheel, Gdansk', url: 'https://upload.wikimedia.org/a.jpg' }), []);
});

test('series: numbered frames of one sitting share a key', () => {
  assert.equal(seriesKey({ title: 'Pottery at Ballydehob 24.jpg' }), seriesKey({ title: 'Pottery at Ballydehob 25.jpg' }));
  assert.notEqual(seriesKey({ title: 'Raku firing' }), seriesKey({ title: 'Clay texture' }));
});

test('slots: presets exist, NASA leads only for space subjects', () => {
  for (const s of ['hero-product', 'texture', 'portrait', 'landscape', 'detail']) assert.ok(SLOTS[s].minWidth >= 1200, s);
  assert.equal(slotPlan('landscape', 'aurora over fjord').sources[0], 'nasa');
  assert.notEqual(slotPlan('landscape', 'tidal flats').sources[0], 'nasa');
  assert.throws(() => slotPlan('banner', 'x'), /unknown slot/);
});

test('grade: white balance capped, saturation bounded, the set spread narrows', () => {
  const set = [{ a: 2, b: 22, C: 28, L50: 55, sdL: 20, L2: 4, L98: 96 }, { a: -1, b: -6, C: 10, L50: 60, sdL: 22, L2: 2, L98: 98 }, { a: 1, b: 8, C: 18, L50: 50, sdL: 18, L2: 6, L98: 94 }];
  for (const look of Object.keys(LOOKS)) {
    const t = gradeTarget(set, { look });
    for (const s of set) {
      const p = gradeParams(s, t);
      assert.ok(Math.abs(p.da) <= MAX_SHIFT && Math.abs(p.db) <= MAX_SHIFT, `${look}: wb ${p.da},${p.db}`);
      if (LOOKS[look].sat) { const m = p.sat / LOOKS[look].sat; assert.ok(m >= 0.8 - 1e-3 && m <= 1.2 + 1e-3, `${look}: sat match ${m}`); }
    }
  }
  const t = gradeTarget(set, { look: 'natural' });
  const after = set.map((s) => predict(s, gradeParams(s, t)));
  assert.ok(spread(after).b < spread(set).b, `b* spread ${spread(set).b} → ${spread(after).b}`);
});

test('grade: a neutral set graded natural is close to identity', () => {
  const set = [{ a: 0, b: 0, C: 15, L50: 50, sdL: 20, L2: 3, L98: 97 }, { a: 0, b: 0, C: 15, L50: 50, sdL: 20, L2: 3, L98: 97 }];
  const p = gradeParams(set[0], gradeTarget(set, { look: 'natural' }));
  const lut = buildLut(p, 9);
  assert.equal(lut.length, 9 * 9 * 9 * 3);
  let worst = 0;
  for (let i = 0; i < 9 ** 3; i++) {
    const r = (i % 9) * 255 / 8, g = (Math.floor(i / 9) % 9) * 255 / 8, b = Math.floor(i / 81) * 255 / 8;
    worst = Math.max(worst, Math.abs(lut[i * 3] - r), Math.abs(lut[i * 3 + 1] - g), Math.abs(lut[i * 3 + 2] - b));
  }
  assert.ok(worst < 30, `max channel move ${worst}`);
});

test('lab verdict: small, enlarged, soft, framed, grey and dim are named; a good photo passes', () => {
  const good = { width: 2400, height: 1600, upscale: 0.55, detail: 2.4, edges: {}, C: 14, L50: 50, sdL: 20, L2: 3, L98: 96 };
  assert.deepEqual(labVerdict(good).why, []);
  assert.match(labVerdict({ ...good, width: 1000 }).why.join(), /low-res/);
  assert.match(labVerdict({ ...good, upscale: 0.39, detail: 1.3 }).why.join(), /upscaled/);
  assert.match(labVerdict({ ...good, detail: 1.2 }).why.join(), /soft/);
  assert.match(labVerdict({ ...good, edges: { left: 0.05, top: 0.05 } }).why.join(), /border/);
  assert.match(labVerdict({ ...good, C: 1 }).why.join(), /greyscale/);
  assert.match(labVerdict({ ...good, L50: 10, sdL: 8 }).why.join(), /dim/);
});

test('vision: only on-subject, unflagged, 4+ candidates pass; the brief names the record command', () => {
  const fill = { id: 'hands', slot: 'detail', subject: 'potter hands', plan: { shot: 'tight' }, candidates: [1, 2, 3].map((n) => ({ n, status: 'pending-vision', file: `/x/${n}.jpg`, licence: 'CC0', title: 't', lab: { width: 2000, height: 1500 } })) };
  assert.match(visionBrief(fill), /assets vision hands --record/);
  assert.doesNotMatch(visionBrief(fill), /world/i);
  assert.match(visionBrief({ ...fill, world: 'North Sea coast, overcast' }), /The page's world: North Sea coast/);
  assert.match(visionBrief(fill), /"crop":""/);
  applyVision(fill, [{ n: 1, onSubject: true, score: 5 }, { n: 2, onSubject: true, watermark: true, score: 6 }, { n: 3, onSubject: false, score: 4 }]);
  const by = Object.fromEntries(fill.candidates.map((c) => [c.n, c]));
  assert.equal(by[1].status, 'passed');
  assert.deepEqual(by[2].visionWhy, ['watermark']);
  assert.deepEqual(by[3].visionWhy, ['off-subject']);
  assert.equal(fill.candidates[0].n, 1);
});

test('manifest: entries from candidates validate; source types; upsert replaces a role; round trip', () => {
  const root = mkdtempSync(join(tmpdir(), 'apollo-man-'));
  const e = entryFromCandidate(root, { id: 'wc:1', provider: 'commons', licence: 'CC BY-SA 4.0', title: 'Hands', creator: 'A', file: join(root, '.apollo/assets/raw/a.jpg'), width: 2000, height: 1500, slot: 'detail' }, { role: 'hands', alt: 'Hands centring clay' });
  assert.equal(e.raw, '.apollo/assets/raw/a.jpg');
  assert.equal(e.attributionRequired, true);
  assert.equal(e.shareAlike, true);
  assert.deepEqual(validateEntry(e), []);
  assert.ok(validateEntry({ id: 'x', kind: 'sequence', source: 'blender' }).includes('frames.pattern missing'));
  assert.deepEqual(validateEntry({ id: 'blender:hero', kind: 'photo', source: 'blender', alt: 'x', raw: 'r.png' }), []);
  assert.ok(SOURCE_TYPES.includes('blender'));
  assert.equal(sourceType({ provider: 'unsplash' }), 'stock');
  assert.equal(sourceType({ provider: 'polyhaven', kind: 'model' }), 'library');
  const m = upsert(upsert({ assets: [] }, e), { ...e, id: 'wc:2' });
  assert.equal(m.assets.length, 1); assert.equal(m.assets[0].id, 'wc:2');
  writeManifest(root, m);
  assert.equal(readManifest(root).version, 2);
  assert.equal(readManifest(root).assets[0].role, 'hands');
});

const built = { id: 'wc:1', role: 'hero', slot: 'hero-product', provider: 'commons', title: 'Vase', creator: 'A', licence: 'CC0', alt: 'A grey vase', focus: [20, 10, 60, 80], files: [{ width: 1024, height: 683, webp: 'assets/img/hero-1024.webp', avif: 'assets/img/hero-1024.avif' }, { width: 1600, height: 1067, webp: 'assets/img/hero-1600.webp' }] };
test('focus: given in percent of the original photo, kept in percent of the cropped picture', () => {
  assert.deepEqual(focusInCrop([20, 28, 18, 55], null), [20, 28, 18, 55]);
  assert.deepEqual(focusInCrop([50, 50, 10, 10], [50, 50, 50, 50]), [0, 0, 20, 20]);
  assert.deepEqual(focusInCrop([0, 0, 100, 100], [25, 25, 50, 50]), [0, 0, 100, 100], 'clamped into the crop');
  const e = entryFromCandidate('/tmp', { id: 'x', licence: 'CC0', url: 'u', file: '/tmp/x.jpg', vision: { focus: '40,40,20,20' } }, { crop: [20, 20, 60, 60] });
  assert.deepEqual(e.focus, [33.3, 33.3, 33.3, 33.3]);
});

test('picture: avif and webp sources, focus, credit, product mark, paths relative to the page', () => {
  const html = picture(built, { pageDir: '/p/site', root: '/p' });
  assert.match(html, /<source type="image\/avif" srcset="\.\.\/assets\/img\/hero-1024\.avif 1024w"/);
  assert.match(html, /hero-1600\.webp 1600w/);
  assert.match(html, /data-focus="20,10,60,80"/);
  assert.match(html, /object-position:50% 50%/);
  assert.match(html, /data-product/);
  assert.match(html, /data-credit="A, CC0"/);
});

test('slots: listed from markup and filled in place; missing roles reported', () => {
  const page = '<main><img data-slot="hero-product" data-slot-id="hero" data-subject="stoneware vase" class="h" sizes="50vw"><figure data-slot="detail" data-slot-id="hands" data-subject="potter hands"></figure></main>';
  const s = listSlots(page);
  assert.deepEqual(s.map((x) => [x.id, x.slot, x.subject]), [['hero', 'hero-product', 'stoneware vase'], ['hands', 'detail', 'potter hands']]);
  const r = applyToHtml(page, { assets: [built] }, { pageDir: '/p', root: '/p' });
  assert.deepEqual(r.filled, ['hero']); assert.deepEqual(r.missing, ['hands']);
  assert.match(r.html, /<picture data-slot-id="hero">/);
  assert.match(r.html, /class="h"/);
  assert.match(r.html, /sizes="50vw"/);
});

test('model fit: same kind exact, same family closest, otherwise none', () => {
  assert.equal(headNoun('Handthrown stoneware vases'), 'vase');
  assert.equal(modelFit('stoneware vase', { title: 'Ceramic Vase 01' }).fit, 'exact');
  assert.equal(modelFit('stoneware jug', { title: 'Antique Ceramic Vase' }).fit, 'closest');
  assert.equal(modelFit('sea kayak', { title: 'Ceramic Vase 01' }).fit, 'none');
});

test('stage page: preset inlined (no exports left), importmap pinned, config passed', () => {
  assert.doesNotMatch(presetInline(), /^export /m);
  const html = stageHtml({ model: 'https://x/v.gltf', urlMap: { 'a.jpg': 'https://x/a.jpg' }, credits: ['“Vase”, A, CC0'] });
  assert.match(html, /three@0\.187\.0/);
  assert.match(html, /function mountStage/);
  assert.match(html, /"model":"https:\/\/x\/v\.gltf"/);
  assert.match(html, /<!-- “Vase”, A, CC0 -->/);
  // a scan's surface is art-directed through options (tint, roughness, clearcoat glaze, a rim light)
  assert.match(presetInline(), /function restyle\(obj/);
  const styled = stageHtml({ model: 'https://x/v.gltf', options: { rim: 0.8, material: { tint: '#9c9a86', clearcoat: 0.2 } } });
  assert.match(styled, /"rim":0\.8,"material":\{"tint":"#9c9a86","clearcoat":0\.2\}/);
});

test('image generation: off by default, config per provider, refused slots, template quoting', async () => {
  assert.equal(genConfig({}).ok, false);
  assert.equal(genConfig({ APOLLO_IMAGE_PROVIDER: 'openai' }).ok, false);
  assert.equal(genConfig({ APOLLO_IMAGE_PROVIDER: 'openai', OPENAI_API_KEY: 'k' }).model, 'gpt-image-1');
  assert.equal(genConfig({ APOLLO_IMAGE_PROVIDER: 'command', APOLLO_IMAGE_COMMAND: 'x {out}' }).ok, true);
  assert.equal(fillTemplate('gen {prompt} -o {out}', { prompt: "it's", out: '/t/a.png' }), `gen 'it'\\''s' -o '/t/a.png'`);
  assert.match(genPrompt('wet sand', 'texture'), /no text/);
  for (const slot of GEN_REFUSED_SLOTS) await assert.rejects(generate({ subject: 'x', slot, out: '/tmp/x.png', env: { APOLLO_IMAGE_PROVIDER: 'command', APOLLO_IMAGE_COMMAND: 'true' } }), /refused/);
  const dir = mkdtempSync(join(tmpdir(), 'apollo-gen-'));
  const r = await generate({ subject: 'wet sand', slot: 'texture', out: join(dir, 'g.png'), env: { APOLLO_IMAGE_PROVIDER: 'command', APOLLO_IMAGE_COMMAND: 'printf png > {out}' } });
  assert.match(r.id, /^gen:/); assert.equal(readFileSync(r.file, 'utf8'), 'png');
});

test('avif args and widths', () => {
  assert.equal(avifArgs('avifenc', 'a.png', 'a.avif')[0], 'avifenc');
  const [cmd, args] = avifArgs('ffmpeg-aom', 'a.png', 'a.avif');
  assert.equal(cmd, 'ffmpeg'); assert.ok(args.includes('libaom-av1')); assert.ok(args.includes('bt709'));
  assert.deepEqual(widthsFor(1800), [640, 1024, 1600, 1800]);
  assert.deepEqual(widthsFor(3000, { max: 1600 }), [640, 1024, 1600]);
  assert.equal(findAvifEncoder({ run: () => ({ status: 1 }) }), null);
});

// A BMP (Chrome decodes it natively; no image library needed).
function bmp(w, h, px) {
  const row = Math.ceil(w * 3 / 4) * 4; const buf = Buffer.alloc(54 + row * h);
  buf.write('BM'); buf.writeUInt32LE(buf.length, 2); buf.writeUInt32LE(54, 10); buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(w, 18); buf.writeInt32LE(h, 22); buf.writeUInt16LE(1, 26); buf.writeUInt16LE(24, 28); buf.writeUInt32LE(row * h, 34);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = px(x, h - 1 - y); const o = 54 + y * row + x * 3; buf[o] = b; buf[o + 1] = g; buf[o + 2] = r; }
  return buf;
}
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const skip = findChrome(process.env) ? false : 'Chrome not installed';
test('lab (Chrome): an enlarged image is flagged, a sharp one is not; processImage writes graded WebP', { skip, timeout: 90000 }, async () => {
  const W = 1800, H = 1200, s = 6;
  const sharp = bmp(W, H, (x, y) => { const n = rnd() * 120; return [70 + n + x / 30, 60 + n, 40 + n * 0.6]; });
  const small = Array.from({ length: (W / s + 2) * (H / s + 2) }, () => rnd() * 120);
  const at = (i, j) => small[j * (W / s + 2) + i];
  const enlarged = bmp(W, H, (x, y) => { const fx = x / s, fy = y / s, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j; const n = at(i, j) * (1 - u) * (1 - v) + at(i + 1, j) * u * (1 - v) + at(i, j + 1) * (1 - u) * v + at(i + 1, j + 1) * u * v; return [70 + n + x / 30, 60 + n, 40 + n * 0.6]; });
  const lab = await openLab();
  try {
    const a = await analyse(lab, sharp, { atWidth: 1800 });
    const b = await analyse(lab, enlarged, { atWidth: 1800 });
    assert.equal(a.width, 1800);
    assert.ok(!labVerdict(a).why.some((w) => /upscaled|soft/.test(w)), `sharp: ${labVerdict(a).why}`);
    assert.ok(labVerdict(b).why.some((w) => /upscaled|soft/.test(w)), `enlarged: r2/r4 ${b.upscale} detail ${b.detail}`);
    const out = mkdtempSync(join(tmpdir(), 'apollo-lab-'));
    const t = gradeTarget([a], { look: 'warm' });
    const r = await processImage(lab, sharp, { lut: buildLut(gradeParams(a, t)), widths: widthsFor(1800, { max: 1600 }), outDir: out, name: 'x', avif: null });
    assert.deepEqual(r.files.map((f) => f.width), [640, 1024, 1600]);
    for (const f of r.files) assert.ok(existsSync(f.webp) && readFileSync(f.webp).subarray(8, 12).toString() === 'WEBP');
  } finally { await lab.close(); }
});
