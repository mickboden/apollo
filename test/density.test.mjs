import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { measureDensity, judge, hueFamily, resolveType, LIMITS, VERBOSE } from '../scripts/lib/density.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FX = join(here, 'fixtures/density');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const out = () => mkdtempSync(join(tmpdir(), 'apollo-density-'));
const cli = (env, ...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, ...env } });
const rules = (r) => [...new Set(r.findings.map((f) => f.rule))].sort();

test('hue families, type aliases and budgets', () => {
  assert.equal(hueFamily(0), 'red');
  assert.equal(hueFamily(30), 'orange');
  assert.equal(hueFamily(120), 'green');
  assert.equal(hueFamily(220), 'blue');
  assert.equal(resolveType('mobile-screen'), 'app');
  assert.equal(resolveType('app-home'), 'dashboard');
  assert.equal(resolveType('nonsense'), null);
  for (const t of ['dashboard', 'dataviz']) assert.ok(LIMITS[t].signal && LIMITS[t].still, t);
  assert.ok(LIMITS.app.still, 'phone app screens stay still');
  assert.ok(!LIMITS.landing.still, 'expressive pages may have a signature loop');
  assert.ok(LIMITS.app.fold[1] <= 18, 'a phone screen shows little at once');
});

test('judge: monochrome data, ambient motion and overload on a data screen; a note only on a landing', () => {
  const m = { fold: 114, pageItems: 200, screens: 1, sizes: [[22, 1], [13, 1]], families: ['a'], chroma: [30, 31, 32, 28], prose: [], anims: [{ name: 'run', target: '.ticker' }], moved: [] };
  const d = judge(m, { type: 'dashboard', width: 1440, phone: false }).findings.map((f) => f.rule).sort();
  assert.deepEqual(d, ['ambient-motion', 'fold-overload', 'monochrome-data', 'page-overload']);
  const l = judge({ ...m, fold: 5, pageItems: 20 }, { type: 'landing', width: 1440, phone: false }).findings.map((f) => f.rule);
  assert.deepEqual(l, ['ambient-motion-note']);
  const sig = judge({ ...m, fold: 20, pageItems: 40, anims: [], chroma: [0, 2, 40, 41, 120, 121] }, { type: 'dashboard', width: 1440, phone: false }).findings;
  assert.deepEqual(sig, []);
});

test('quiet landing → within budget', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'quiet-landing.html'), { type: 'landing', outDir: out() });
  assert.deepEqual(r.findings, []);
  assert.equal(r.views.length, 2);
});

test('loud dashboard → fold overload, monochrome data, ambient ticker', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'loud-dashboard.html'), { type: 'dashboard', widths: [1440], outDir: out() });
  assert.ok(rules(r).includes('monochrome-data'));
  assert.ok(rules(r).includes('ambient-motion'));
  assert.ok(rules(r).includes('fold-overload'));
});

test('signal dashboard → status colours count as signal, no findings', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'signal-dashboard.html'), { type: 'dashboard', widths: [1440], outDir: out() });
  assert.deepEqual(r.findings, []);
  assert.ok(r.views[0].signalFamilies.length >= 3, r.views[0].signalFamilies);
});

test('sloppy type → too many sizes, long measure, tight leading', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'sloppy-type.html'), { type: 'landing', widths: [1440], outDir: out() });
  assert.deepEqual(rules(r), ['leading-tight', 'measure-long', 'type-sizes']);
});

test('cli density: 0 within budget, 1 on findings with density.json, 2 on unknown type or no Chrome', { skip, timeout: 90000 }, () => {
  assert.equal(cli({}, 'density', join(FX, 'quiet-landing.html'), '--type', 'landing', '--out', out()).status, 0);
  const d = out();
  const bad = cli({}, 'density', join(FX, 'loud-dashboard.html'), '--type', 'dashboard', '--out', d);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAIL monochrome-data/);
  assert.ok(JSON.parse(readFileSync(join(d, 'density.json'), 'utf8')).findings.length);
  assert.equal(cli({}, 'density', join(FX, 'quiet-landing.html'), '--type', 'spaceship').status, 2);
});

test('cli density without Chrome → exit 2', () => {
  const r = cli({ CHROME_PATH: '/nonexistent' }, 'density', join(FX, 'quiet-landing.html'), '--type', 'landing', '--out', out());
  assert.equal(r.status, 2);
  assert.match(r.stderr, /density not run/);
});

test('an opening marked data-motion="opening" plays once and is not ambient motion', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'opening-app.html'), { type: 'app', widths: [390], outDir: out() });
  assert.ok(!rules(r).includes('ambient-motion'), JSON.stringify(r.findings));
});

test('judge: size follows importance: a hero-sized picture among peers on a utility phone screen fails; a landing or a peer-sized list passes', () => {
  const base = { vw: 390, vh: 844, fold: 10, pageItems: 20, screens: 1, sizes: [[17, 1]], families: ['a'], chroma: [], prose: [], anims: [], moved: [] };
  const media = [{ sel: 'img.drill', area: 350 * 197, top: 230 }, { sel: 'img.t', area: 56 * 56, top: 500 }, { sel: 'img.t', area: 56 * 56, top: 580 }, { sel: 'img.t', area: 56 * 56, top: 660 }];
  const rules = (type, m, phone = true) => judge({ ...base, media: m }, { type, width: phone ? 390 : 1440, phone }).findings.map((f) => f.rule);
  assert.deepEqual(rules('app', media), ['oversized-media']);
  assert.deepEqual(rules('app', media, false), [], 'desktop has room for a feature');
  assert.deepEqual(rules('landing', media), [], 'an expressive page may lead with a picture');
  assert.deepEqual(rules('app', media.map((x) => ({ ...x, area: 56 * 56 }))), []);
  assert.ok(LIMITS.dashboard.fold[0] <= 48 && LIMITS.dashboard.page <= 90, 'round 4: 56 fold items and 95 on the page was still too much');
});

// Round 5: a well-rated dashboard, "still some stuff too verbose". Helper sentences where labels would do.
test('judge: helper sentences on a data screen are a note at 3, a fail at 5 in the first screen; landings are not judged', () => {
  const base = { fold: 20, pageItems: 40, screens: 1, sizes: [[22, 1], [13, 1]], families: ['a'], chroma: [0, 2, 40, 41, 120, 121], prose: [], anims: [], moved: [] };
  const h = (n, fold) => [...Array(n)].map((_, i) => ({ sel: 'p.hint', words: 12, text: `A sentence that explains what the tile above it shows ${i}`, fold: i < fold }));
  const r = (helpers, type = 'dashboard') => judge({ ...base, helpers }, { type, width: 1440, phone: false }).findings.map((f) => f.rule);
  assert.deepEqual(r(h(2, 2)), []);
  assert.deepEqual(r(h(4, 2)), ['verbose-copy-note'], 'the round-5 dashboard: four, two in the first screen');
  assert.deepEqual(r(h(6, 5)), ['verbose-copy']);
  assert.deepEqual(r(h(8, 0)), ['verbose-copy']);
  assert.deepEqual(r(h(6, 0), 'settings'), ['verbose-copy-note']);
  assert.deepEqual(r(h(8, 8), 'landing'), [], 'marketing copy is judged elsewhere');
  assert.deepEqual(VERBOSE, { note: 3, fold: 5, page: 8 });
});

test('verbose dashboard → six helper sentences under six tiles fail verbose-copy', { skip, timeout: 60000 }, async () => {
  const r = await measureDensity(join(FX, 'verbose-dashboard.html'), { type: 'dashboard', widths: [1440], outDir: out() });
  assert.ok(rules(r).includes('verbose-copy'), JSON.stringify(r.findings));
  assert.equal(r.views[0].helpers.length, 6);
  const quiet = await measureDensity(join(FX, 'signal-dashboard.html'), { type: 'dashboard', widths: [1440], outDir: out() });
  assert.ok(!rules(quiet).some((x) => x.startsWith('verbose')), JSON.stringify(quiet.findings));
});

test('type budget: a composed pattern\'s ladder counts as one scale; its own ladder must still fit', async () => {
  const { judge: dj, typeBudget } = await import('../scripts/lib/density.mjs');
  const base = { fold: 10, pageItems: 40, screens: 3, families: ['a'], chroma: [], prose: [], anims: [], moved: [] };
  const all = [64, 46, 32, 24, 19, 16, 15, 13, 12, 11];
  const sizes = all.map((s) => [s, 10]);
  // without scales (old measurements) every distinct size counts: 10 > 6
  assert.ok(dj({ ...base, sizes }, { type: 'editorial', width: 1440 }).findings.some((f) => f.rule === 'type-sizes'));
  // page 5 sizes + atlas-pacing ladder + writing-column ladder: 5 + 2 = 7 > 6 fails ...
  const scales = { '': [46, 24, 16, 13, 12], 'atlas-pacing': [64, 19, 13], 'writing-column': [32, 15, 11] };
  assert.deepEqual(typeBudget({ sizes, scales }).count, 7);
  const f7 = dj({ ...base, sizes, scales }, { type: 'editorial', width: 1440 }).findings.filter((f) => f.rule === 'type-sizes');
  assert.equal(f7.length, 1);
  assert.match(f7[0].detail, /counting each pattern's ladder as one scale/);
  // ... page 4 sizes + two ladders = 6 passes, though 10 distinct sizes are painted
  const s6 = { '': [46, 24, 16, 12], 'atlas-pacing': [64, 19, 13], 'writing-column': [32, 15, 11] };
  assert.equal(dj({ ...base, sizes, scales: s6 }, { type: 'editorial', width: 1440 }).findings.filter((f) => f.rule === 'type-sizes').length, 0);
  // a ladder wholly inside the page's own sizes adds nothing
  assert.equal(typeBudget({ sizes, scales: { '': [46, 24, 16, 12], quiet: [24, 16] } }).count, 4);
  // a pattern whose own ladder is over budget fails on its own
  const fat = { '': [16], loud: [80, 64, 48, 40, 32, 24, 18, 14] };
  assert.ok(dj({ ...base, sizes, scales: fat }, { type: 'editorial', width: 1440 }).findings.some((f) => f.rule === 'type-sizes' && /pattern loud uses 8/.test(f.detail)));
});
