import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { judgeFinish, nearMisses, clusters, measureFinish } from '../scripts/lib/finish.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FX = join(here, 'fixtures/finish');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const cli = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();
const clean = { radii: { 8: { n: 6, eg: [] } }, shadows: [], rhythm: [], blocks: [], sizes: { 13: 80, 17: 900, 32: 60 }, images: [], states: { hover: 3, focus: 2, active: 0, transitions: 4, controls: 9 } };

test('clusters and near misses', () => {
  assert.deepEqual(clusters([96, 98, 140, 141, 24]), [24, 97, 141]);
  const blocks = [...Array(6)].map((_, i) => ({ sel: 'p', x: 24, y: i * 50 })).concat([{ sel: 'p.off', x: 30, y: 400 }, { sel: 'li', x: 64, y: 500 }]);
  assert.deepEqual(nearMisses(blocks).map((b) => b.sel), ['p.off'], 'six pixels off is a miss; forty is a clear indent');
});

test('judgeFinish: a consistent page passes; each kind of sloppiness is named', () => {
  assert.deepEqual(judgeFinish(clean, { width: 1440 }), []);
  const m = {
    ...clean,
    radii: { 4: { n: 2, eg: [] }, 10: { n: 3, eg: [] }, 16: { n: 1, eg: [] }, 22: { n: 4, eg: [] } },
    shadows: [{ shadow: 'a', n: 1, eg: ['x'] }, { shadow: 'b', n: 1, eg: ['y'] }, { shadow: 'c', n: 1, eg: ['z'] }],
    rhythm: [400, 72, 120, 24, 180, 0].map((pad) => ({ sel: 'section', pad })),
    blocks: [...Array(12)].map(() => ({ sel: 'p', x: 24, y: 0 })).concat([30, 30, 33, 33, 35].map((x) => ({ sel: 'p.off', x, y: 0 }))),
    sizes: { 13: 50, 14: 50, 15: 50, 16: 900 },
    images: [{ src: 'a.jpg', stretch: 0.2, scale: 1, w: 300 }, { src: 'b.jpg', stretch: 0, scale: 3, w: 400 }],
    states: { hover: 0, focus: 0, active: 0, transitions: 0, controls: 12 },
  };
  assert.deepEqual(rules(judgeFinish(m, { width: 390 })), ['image-stretched', 'image-upscaled', 'near-miss-edges', 'no-states', 'radius-mix', 'section-rhythm', 'shadow-mix', 'type-steps']);
});

test('judgeFinish: the opening and closing sections and full-bleed starts do not count against the rhythm', () => {
  const m = { ...clean, rhythm: [456, 88, 117, 118, 118, 0].map((pad) => ({ sel: 's', pad })) };
  assert.deepEqual(judgeFinish(m, { width: 1440 }), []);
});

test('measureFinish: the consistent fixture passes at 1440 and 390', { skip, timeout: 60000 }, async () => {
  const r = await measureFinish(join(FX, 'good.html'), { settleMs: 300 });
  assert.deepEqual(r.findings, [], JSON.stringify(r.findings, null, 1));
  assert.deepEqual(r.views.map((v) => v.width), [1440, 390]);
});

test('cli finish: the sloppy fixture fails every rule (exit 1) and saves finish.json; no target exits 2', { skip, timeout: 60000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'apollo-finish-'));
  const r = cli('finish', join(FX, 'sloppy.html'), '--out', dir);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  for (const rule of ['radius-mix', 'shadow-mix', 'section-rhythm', 'near-miss-edges', 'type-steps', 'image-stretched', 'image-upscaled', 'no-states']) assert.match(r.stdout, new RegExp(`FAIL ${rule} @1440`), rule);
  assert.ok(JSON.parse(readFileSync(join(dir, 'finish.json'), 'utf8')).findings.length >= 8);
  assert.equal(cli('finish').status, 2);
});
