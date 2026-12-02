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
