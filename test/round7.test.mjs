// Round-7 method fixes, from the rater's blind round-6 notes: "typical sloppy colours" and "looks like
// one prompt" (palette), a night-train scroll page with no signature motion (motion dials), a
// hand-made notebook that never looked made, dim and soft photographs, a timid signature, a kind
// critic-bar and a laggy opening.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { hexToRgb, matchDefaults, defaultsInHexes, compareGuess, accentFrom, judgePalette, AI_DEFAULTS } from '../scripts/lib/palette.mjs';
import { parseDirection, checkDirection, checkPaletteSource } from '../scripts/lib/style.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const skipChrome = findChrome(process.env) ? false : 'Chrome not installed';
const cliRun = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const FX = join(here, 'fixtures/round7');
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();
const doc = (p) => readFileSync(join(here, '..', p), 'utf8');
const ids = (g, a) => matchDefaults(hexToRgb(g), hexToRgb(a)).map((d) => d.id);

// --- palette ---------------------------------------------------------------------------------
test('palette: the round-6 default pairs match the AI-default list; sourced and status palettes do not', () => {
  assert.ok(AI_DEFAULTS.length <= 8, 'kept short');
  assert.deepEqual(ids('#F5F6F8', '#1F5BFF'), ['white-electric-blue'], 'r6-02 laundry app');
  assert.deepEqual(ids('#F8F4EE', '#5F6B3A'), ['cream-olive'], 'r6-05 notebook');
  assert.deepEqual(ids('#FEFEFE', '#C4531B'), ['white-orange'], 'r6-07 bike shop');
  assert.deepEqual(ids('#0D1123', '#F2A65A'), ['dark-amber'], 'r6-01 night train');
  assert.ok(ids('#F4EFE6', '#B4552A').includes('cream-terracotta'), 'r6-07 baseline');
  assert.deepEqual(ids('#0B0A10', '#FF5B4F'), [], 'r6-04 synth red: not on the list');
  assert.deepEqual(ids('#F4F5F1', '#2C5C88'), [], 'r6-06 muted slate blue');
  assert.deepEqual(ids('#E9E4D6', '#0F6B5C'), [], 'a sampled ferry green on a sand ground');
});

test('palette: the accent is the heaviest single colour, and a status set on a data screen is not the accent', () => {
  const s = (hex, w) => ({ c: hexToRgb(hex), w });
  const a = accentFrom([s('#C4531B', 10), s('#E07A3A', 2), s('#7A3A1E', 3), s('#0D1123', 50)], { ground: hexToRgb('#FFFFFF') });
  assert.deepEqual(a.accent, hexToRgb('#C4531B'));
  assert.equal(a.family, 'orange');
  const d = accentFrom([s('#D9453B', 5), s('#E8A33A', 5), s('#3FAE6A', 5), s('#86CDD3', 6)], { ground: hexToRgb('#0A0D12'), data: true });
  assert.equal(d.statusSet, true);
  assert.equal(d.family, 'teal');
});

test('palette: a page matching the blind guess is predictable; a different one is not', () => {
  const page = { ground: hexToRgb('#F8F4EE'), accent: hexToRgb('#5F6B3A'), groundHex: '#F8F4EE', accentHex: '#5F6B3A' };
  assert.equal(compareGuess(page, ['#F5EFE4', '#6B7A3E']).predictable, true);
  assert.equal(compareGuess(page, ['#1B2A2F', '#C02A2A']).predictable, false);
  assert.deepEqual(rules(judgePalette(page, { guess: ['#F5EFE4', '#6B7A3E'] })), ['default-palette', 'predictable-palette']);
  assert.deepEqual(judgePalette(page, { excuse: true }), [], "the brand's own colours");
});

test('direction: PALETTE-SOURCE is required and concrete; a default pair in COLOUR fails unless the brand gave it', () => {
  const base = parseDirection(readFileSync(join(here, 'fixtures/style/directions/lawfirm.md'), 'utf8'));
  assert.deepEqual(checkPaletteSource(base), []);
  assert.deepEqual(rules(checkPaletteSource({ ...base, 'PALETTE-SOURCE': '' })), ['direction-palette-source']);
  assert.deepEqual(rules(checkPaletteSource({ ...base, 'PALETTE-SOURCE': 'warm and earthy, trustworthy' })), ['direction-palette-source']);
  assert.deepEqual(rules(checkPaletteSource({ ...base, 'PALETTE-SOURCE': 'on-brand' })), ['direction-palette-source']);
  const blue = { ...base, COLOUR: 'cool grey ground #F5F6F8, ink #111111, one electric blue #1F5BFF for actions' };
  assert.deepEqual(rules(checkPaletteSource(blue)), ['direction-default-palette']);
  assert.deepEqual(checkPaletteSource({ ...blue, ASSETS: 'the brand colours: #1F5BFF on #F5F6F8, from the logo' }), [], 'brand-given');
  assert.deepEqual(rules(checkDirection({ ...base, 'PALETTE-SOURCE': '' })), ['direction-palette-source']);
  assert.deepEqual(defaultsInHexes(['#2B2220', '#FFC93C'], { ground: 'light' }), [], 'on a light page the near-black is ink, not a ground');
});

test('cli palette: an AI-default page fails, a sourced page passes, a guess page makes it predictable', { skip: skipChrome, timeout: 90000 }, () => {
  const bad = cliRun('palette', join(FX, 'default-blue.html'));
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /default-palette/);
  const good = cliRun('palette', join(FX, 'sourced.html'));
  assert.equal(good.status, 0, good.stdout + good.stderr);
  const same = cliRun('palette', join(FX, 'sourced.html'), '--guess-page', join(FX, 'sourced.html'));
  assert.equal(same.status, 1);
  assert.match(same.stdout, /predictable-palette/);
  assert.equal(cliRun('palette').status, 2);
});

// --- motion: dial words, signature, seams ------------------------------------------------------
import { normaliseDial } from '../scripts/lib/profiles.mjs';
import { checkMotionDirection } from '../scripts/lib/style.mjs';
import { judgeSignature, judgeSeams } from '../scripts/lib/scenes.mjs';

test('dials: cinematic, journey and scroll story mean showcase; an unknown value is an error, not calm', () => {
  for (const w of ['cinematic', 'journey', 'scroll story', 'Scrollytelling', 'filmic']) assert.equal(normaliseDial('motion', w).value, 'showcase', w);
  assert.equal(normaliseDial('motion', 'calm').value, 'calm');
  assert.match(normaliseDial('motion', 'wild').error, /invalid dial value motion: wild/);
  const r = cliRun('motion', join(FX, 'sourced.html'), '--dial', 'wild');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /invalid dial value/);
});

test('direction: a cinematic brief needs the showcase dial, a SIGNATURE-MOTION and designed TRANSITIONS', () => {
  const f = { MOOD: 'night to dawn, cinematic', SUBJECT: 'a night train from Amsterdam to Barcelona', MOTION: 'calm, exact and quiet' };
  assert.deepEqual(rules(checkMotionDirection(f, { dial: 'calm' })), ['direction-motion-dial', 'direction-signature-motion', 'direction-transitions']);
  const good = { ...f, MOTION: 'cinematic and scroll-driven', 'SIGNATURE-MOTION': 'the train crosses the route map from Amsterdam to Barcelona as you scroll through the night',
    TRANSITIONS: 'each scene hands over through the train window: a mask wipe on the window frame, then a pinned cross-fade from night to dawn' };
  assert.deepEqual(checkMotionDirection(good, { dial: 'showcase' }), []);
  assert.deepEqual(rules(checkMotionDirection({ ...good, TRANSITIONS: 'fade-ins on scroll' }, { dial: 'showcase' })), ['direction-transitions']);
  assert.deepEqual(rules(checkMotionDirection({ ...good, 'SIGNATURE-MOTION': 'nice motion' }, { dial: 'showcase' })), ['direction-signature-motion']);
  assert.deepEqual(checkMotionDirection({ MOOD: 'calm, light', MOTION: 'calm' }, { dial: 'calm' }), [], 'not a story');
});

test('scenes: a one-shot or fixed layer is not a signature; a scrubbed object over the story is; hard seams count, fixed chrome does not', () => {
  const el = (o) => ({ area: 0.3, top: 100, w: 600, h: 300, t: 'none', o: '1', clip: 'none', tag: 'div', sel: 'div.train', anim: 0, ...o });
  const stops = (f) => [0, 1000, 2000, 3000, 4000].map((y, i) => ({ y, els: { 1: f(i, y) } }));
  assert.equal(judgeSignature(stops(() => el({})), { maxScroll: 4000 }).findings.length, 1, 'fixed and still');
  assert.equal(judgeSignature(stops((i) => el({ area: 1, o: String(i / 4) })), { maxScroll: 4000 }).findings.length, 1, 'a sky that fades');
  assert.deepEqual(judgeSignature(stops((i) => el({ t: `matrix(1,0,0,1,${i * 200},0)` })), { maxScroll: 4000 }).findings, [], 'scrubbed transform');
  assert.deepEqual(judgeSignature(stops((i, y) => el({ top: 100 - y * 0.4 })), { maxScroll: 4000 }).findings, [], 'parallax');
  assert.equal(judgeSignature(stops((i, y) => el({ top: 100 - y })), { maxScroll: 4000 }).findings.length, 1, 'normal flow');
  assert.deepEqual(judgeSignature(stops(() => el({ tag: 'canvas', area: 1 })), { maxScroll: 4000, pixels: { 1: 0.2 } }).findings, [], 'real-time canvas');
  const shots = [0, 450, 900, 1350].map((y) => ({ y, edges: [{ y: 32, share: 1, mean: 200 }] }));
  assert.deepEqual(judgeSeams(shots, { scale: 0.5 }).cuts, [], 'a header edge in every shot is chrome');
  shots[1].edges.push({ y: 200, share: 0.95, mean: 150 }); shots[2].edges.push({ y: 300, share: 0.95, mean: 150 });
  assert.deepEqual(rules(judgeSeams(shots, { scale: 0.5 }).findings), ['hard-cut-scenes']);
});

test('cli scenes: hard-cut sections with nothing moving are notes (exit 0), and fail only with --strict; a scrubbed signature over a gradient passes', { skip: skipChrome, timeout: 120000 }, () => {
  const bad = cliRun('scenes', join(FX, 'story-hardcut.html'));
  assert.equal(bad.status, 0, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /NOTE no-signature-motion/);
  assert.match(bad.stdout, /NOTE hard-cut-scenes/);
  const strict = cliRun('scenes', join(FX, 'story-hardcut.html'), '--strict');
  assert.equal(strict.status, 1, strict.stdout + strict.stderr);
  assert.match(strict.stdout, /FAIL no-signature-motion/);
  const good = cliRun('scenes', join(FX, 'story-signature.html'));
  assert.equal(good.status, 0, good.stdout + good.stderr);
  assert.match(good.stdout, /div#train \(marked\)/);
});

// --- hand-made: repeat-gap, toolkit, stock period faces ------------------------------------------
import { judgeRepeats, isRepeat, isMethodChange, addBar, startProgress, verifyProgress } from '../scripts/lib/progress.mjs';
import { handStroke, handFilters } from '../scripts/lib/handmade.mjs';
import { checkTone } from '../scripts/lib/style.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

test('repeat-gap: replaying round 6, the notebook (4, 4, 4) polished on the third loop; the synth (3, 5) did not repeat', () => {
  const v = JSON.parse(doc('evals/creative/rounds/round-6/run/critic-bar-verdicts.json')).criticBar;
  const bars = (k) => v[k].history.map((h) => ({ score: h.score, gap: h.gap }));
  const nb = judgeRepeats(bars('r6-05-handmade-product'));
  assert.ok(nb.some((f) => f.rule === 'repeat-gap' && !f.pending), 'loop 3 repeated without a method change');
  assert.deepEqual(judgeRepeats(bars('r6-04-expressive-3d')), []);
  const fixed = bars('r6-05-handmade-product'); fixed[2].method = 'replaced the CSS notebook with a photographed bookcloth texture and the paint filter';
  assert.ok(!judgeRepeats(fixed).some((f) => !f.pending), 'a recorded method change clears the past repeat');
  assert.equal(isRepeat({ score: 4, kind: 'imagery' }, { score: 5, kind: 'imagery' }), true, 'same kind');
  assert.equal(isRepeat({ score: 5 }, { score: 6 }), false, 'a pass is not a repeat');
  assert.equal(isMethodChange('polished the outline more'), false);
});

test('progress bar: a repeated gap with no method change fails verify', () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-r7-'));
  startProgress(dir, { lane: 'New', request: 'a hand-bound notebook page' });
  addBar(dir, { score: 4, gap: 'the notebook never looks like a real made object', kind: 'product-as-object' });
  addBar(dir, { score: 4, gap: 'the notebook is still a flat outline', kind: 'product-as-object' });
  addBar(dir, { score: 4, gap: 'no readable weave or board edge', kind: 'product-as-object' });
  assert.ok(verifyProgress(dir).some((f) => f.rule === 'repeat-gap'));
  const r = cliRun('progress', 'bar', '--project', dir, '--score', '9');
  assert.equal(r.status, 2);
});

test('hand-made toolkit: a pressure stroke is a filled, tapered path; the filters are the round-5 set', () => {
  const d = handStroke([[0, 0], [100, 20], [200, 0]], { width: 6 });
  assert.match(d, /^M[\d. -]+( L[\d. -]+)+ Z$/);
  assert.equal(handStroke([[0, 0], [100, 20], [200, 0]], { width: 6, seed: 3 }), handStroke([[0, 0], [100, 20], [200, 0]], { width: 6, seed: 3 }), 'seeded');
  const f = handFilters({ ink: '#3A2A1A' });
  for (const id of ['paint', 'crayon', 'rough', 'stamp']) assert.match(f, new RegExp(`<filter id="${id}"`));
  assert.match(f, /#3A2A1A/);
  assert.match(cliRun('handmade', 'stroke', '0,0 50,10 100,0').stdout, /<path d="M/);
});

test('direction: hand-made work set in a stock "old book" face fails; hand lettering or a brand face passes', () => {
  const nb = { MOOD: 'feel made by hand, tactile', IMAGERY: 'hand-made, painted bookcloth', TYPE: 'IM Fell English for the display line, Source Serif for text' };
  assert.ok(rules(checkTone(nb)).includes('direction-stock-period-face'));
  assert.ok(!rules(checkTone({ ...nb, TYPE: 'hand-lettered display line traced to SVG; IM Fell English small caps for labels' })).includes('direction-stock-period-face'));
  assert.ok(!rules(checkTone({ ...nb, TYPE: 'Alegreya for text, display line lettered by hand' })).includes('direction-stock-period-face'));
});

// --- images ----------------------------------------------------------------------------------
test('imagery: the round-6 photos as measured: night train fails dim, soft, past native and mixed grade; the bike shop passes', async () => {
  const { judgeImagery } = await import('../scripts/lib/imagery.mjs');
  const P = (src, area, L, sdL, detail, scale, b, C, product = false) => ({ src, area, L, sdL, detail, scale, b, C, product });
  const train = [P('t1', 1, 29.2, 29.6, 1.21, 0.9, 11.4, 17.7), P('t2', 1, 40, 23.3, 4.23, 0.92, -1.7, 13.7), P('t3', 1, 25, 13.2, 2.42, 1.08, 1.7, 8.1),
    P('t4', 1, 40.3, 35.7, 0.45, 1.11, 22.9, 25.1), P('t5', 1, 39, 33.6, 1.49, 1.22, -6.1, 9.3), P('t6', 1, 81, 14.8, 4.62, 0.9, -6.5, 7.8)];
  assert.deepEqual(rules(judgeImagery(train)), ['dim-photo', 'low-detail-photo', 'mixed-grade', 'past-native']);
  const bikes = [P('b1', 1, 56, 34.7, 2.72, 1, 4, 11.3), P('b2', 0.73, 42.1, 23, 2.56, 0.9, 2.2, 6.5), P('b3', 0.21, 63.9, 18.6, 16.18, 0.56, 13.8, 14.2),
    P('b4', 0.21, 69.1, 19.9, 12.65, 0.56, 14.9, 17.5), P('b5', 0.2, 35.8, 24.6, 3.05, 0.67, 9.8, 13.4)];
  assert.deepEqual(judgeImagery(bikes), [], 'the photos the rater praised');
  assert.deepEqual(rules(judgeImagery([P('p', 0.5, 30, 12, 3, 0.8, 5, 10, true)])), ['dim-photo', 'weak-product-photo'], 'a weak product photo is its own fail');
});

test('cli imagery: a dim, blown-up product photo and a mixed set fail; bright, sharp, one-grade photos pass', { skip: skipChrome, timeout: 90000 }, () => {
  const bad = cliRun('imagery', join(FX, 'photos-weak.html'));
  assert.equal(bad.status, 1, bad.stderr);
  for (const r of ['low-detail-photo', 'past-native', 'weak-product-photo', 'mixed-grade']) assert.match(bad.stdout, new RegExp(`FAIL ${r}`), r);
  assert.match(bad.stdout, /NOTE dim-photo/, 'dim-photo is a note since the round-3..8 prune');
  const good = cliRun('imagery', join(FX, 'photos-good.html'));
  assert.equal(good.status, 0, good.stdout + good.stderr);
});

test('finish: a photo drawn past its native width fails image-upscaled (round 7 lowered 1.6× to 1.05×)', async () => {
  const { LIMITS } = await import('../scripts/lib/finish.mjs');
  assert.equal(LIMITS.upscale, 1.05);
  assert.match(doc('skills/director/references/imagery.md'), /## Photo quality[\s\S]*## The product photo[\s\S]*## One grade/);
});

// --- signature -------------------------------------------------------------------------------
test('signature: six porthole thumbnails are timid; the synth stage and the wind-farm plan are at hero scale', async () => {
  const { judgeSignature: judge } = await import('../scripts/lib/signature.mjs');
  const doors = Array.from({ length: 6 }, () => ({ sel: 'span.door', area: 0.012, w: 64, h: 64 }));
  assert.deepEqual(rules(judge(doors).findings), ['timid-signature'], 'r6-02 portholes');
  assert.deepEqual(judge([{ sel: 'canvas#stage', area: 1, w: 1440, h: 900 }]).findings, [], 'r6-04 ring');
  assert.deepEqual(judge([{ sel: 'svg#plan', area: 0.27, w: 952, h: 364 }]).findings, [], 'r6-03 plan with the boats');
  assert.deepEqual(rules(judge([{ sel: 'div.sig', area: 0, w: 900, h: 600 }]).findings), ['timid-signature'], 'below the fold');
});

test('cli signature: a thumbnail signature fails, a hero one passes, nothing marked is not run', { skip: skipChrome, timeout: 60000 }, () => {
  const f = join(FX, 'signature.html');
  const small = cliRun('signature', f, '--sel', '.thumb');
  assert.equal(small.status, 1, small.stdout + small.stderr); assert.match(small.stdout, /FAIL timid-signature/);
  const big = cliRun('signature', f);
  assert.equal(big.status, 0, big.stdout + big.stderr);
  assert.equal(cliRun('signature', f, '--sel', '.nothing').status, 2);
});

// --- critic-bar recalibration ----------------------------------------------------------------
test('critic-bar: round-6 caps, the top-tier neighbour above 4, and a gap kind from the progress list', async () => {
  const { GAP_KINDS } = await import('../scripts/lib/progress.mjs');
  const b = doc('agents/critic-bar.md'); const cal = doc('skills/director/references/bar/calibration.md');
  for (const s of ['0b. **Apply the caps**', 'top-tier neighbour', 'caps applied:', 'weak-product-photo', 'repeat-gap', 'timid-signature', 'default-palette', 'story-motion-missing']) assert.ok(b.includes(s), `critic-bar: ${s}`);
  const kinds = b.match(/gap kind: <([^>]+)>/)[1].split('|').map((k) => k.trim());
  assert.deepEqual(kinds, GAP_KINDS, 'the Return format lists exactly the progress gap kinds');
  assert.match(cal, /## Round 6: verdicts[\s\S]*critic-bar 4\.86, rater 3\.29/);
  for (const cap of [/looks like one prompt.*\*\*3\*\*/, /Fine but not special.*\*\*3\*\*/, /nothing moves past the opening.*\*\*3\*\*/, /timid signature.*\*\*4\*\*/]) assert.match(cal, cap);
});

// --- opening and sound -----------------------------------------------------------------------
test('opening: a steady 60fps opening passes; long tasks, a freeze or a third of frames dropped fail', async () => {
  const { judgeOpening } = await import('../scripts/lib/opening.mjs');
  const steady = Array.from({ length: 140 }, (_, i) => 100 + i * 16.7);
  assert.deepEqual(judgeOpening({ frames: steady, tasks: [], paint: 100 }).findings, []);
  const r604 = Array.from({ length: 50 }, (_, i) => 100 + i * 40); // r6-04 at 4× CPU: ~50 of 120 frames
  assert.deepEqual(rules(judgeOpening({ frames: r604, tasks: [{ start: 300, dur: 76 }], paint: 100 }).findings), ['opening-jank']);
  const freeze = [...steady.slice(0, 30), ...steady.slice(42)];
  assert.match(judgeOpening({ frames: freeze, tasks: [], paint: 100 }).findings[0].detail, /freeze/);
  const blocked = judgeOpening({ frames: steady, tasks: [{ start: 200, dur: 140 }, { start: 600, dur: 130 }], paint: 100 });
  assert.equal(blocked.blockingMs, 170); assert.equal(blocked.findings.length, 1);
  assert.deepEqual(judgeOpening({ frames: steady, tasks: [{ start: 2500, dur: 400 }], paint: 100 }).findings, [], 'after the window does not count');
});

test('cli motion --opening: a page that burns the main thread on load fails; a still page passes', { skip: skipChrome, timeout: 120000 }, () => {
  const bad = cliRun('motion', join(FX, 'opening-heavy.html'), '--opening', '--runs', '1');
  assert.equal(bad.status, 1, bad.stdout + bad.stderr); assert.match(bad.stdout, /FAIL opening-jank/);
  const good = cliRun('motion', join(FX, 'signature.html'), '--opening', '--runs', '1');
  assert.equal(good.status, 0, good.stdout + good.stderr);
});

test('three-d.md: a smooth opening and designed voices (filtered, enveloped, some space)', () => {
  const t = doc('skills/director/references/three-d.md');
  assert.match(t, /### A smooth opening[\s\S]*--opening/);
  for (const s of ['Filter it.', 'Envelope everything.', 'Give it some space.', 'Leave headroom.']) assert.ok(t.includes(s), s);
});

// --- slop list and CLI -----------------------------------------------------------------------
test('round-7 rules are in the slop list, and the new commands are listed and need a target', () => {
  const ids = JSON.parse(doc('scripts/lib/slop/rules.json')).map((r) => r.id);
  for (const id of ['default-palette', 'predictable-palette', 'no-signature-motion', 'hard-cut-scenes', 'repeat-gap', 'timid-signature', 'weak-photo', 'opening-jank']) assert.ok(ids.includes(id), id);
  const help = cliRun('--help');
  for (const c of ['palette', 'scenes', 'imagery', 'signature', 'handmade']) assert.match(help.stdout + help.stderr, new RegExp(`\\n  ${c} `), c);
  for (const c of ['imagery', 'signature', 'scenes']) assert.equal(cliRun(c).status, 2, `${c} with no target`);
});
