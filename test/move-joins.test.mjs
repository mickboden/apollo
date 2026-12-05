// Compose proof v2 (2026-12-05): the signature move built first and judged alone, the joins judged, one picture
// per variant (no recolours), overrides never silent, and judged moves offered to the library.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { startProgress, startMove, recordMove, moveVerdict, recordJoins, addOverride, addProgress, verifyProgress, MOVE, JOIN_PASS, ProgressError } from '../scripts/lib/progress.mjs';
import { recoloredGroups, variantFinding, VARIANTS } from '../scripts/lib/variants.mjs';
import { offerPattern, addPattern, pickPatterns, validatePattern, loadPatterns } from '../scripts/lib/patterns.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-move-'));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', cwd, env: process.env });
const chrome = findChrome(process.env) ? false : 'Chrome not installed';
const at = (m) => new Date(Date.parse('2026-12-05T10:00:00.000Z') + m * 60000).toISOString();

// a synthetic 16×16 picture: a lit cone with a highlight, plus grain
const N = 16;
const picture = (seed = 1) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: N * N }, (_, i) => { const x = i % N, y = Math.floor(i / N); const inCone = Math.abs(x - 8) < 1 + y * 0.4; return (inCone ? 85 - 3 * Math.max(0, x - 8) : 40) + 6 * r(); }); };
const img = (file, Y, L, a, b, w = 400, h = 300) => ({ file, w, h, Y, L, a, b });

test('recolored-variant: a tinted copy is flagged, a different picture and an identical copy are not', () => {
  const base = picture(3);
  const tinted = base.map((v) => v * 0.7 + 4); // a monotone tone curve: every pixel keeps its rank
  const other = picture(11).map((v, i) => (i % 5 === 0 ? 100 - v : v * 0.5 + (i % N) * 3));
  const r = recoloredGroups([img('white.png', base, 70, 0, 2), img('celadon.png', tinted, 58, -12, 8), img('bowl.png', other, 40, 6, 12)]);
  assert.deepEqual(r.groups, [['celadon.png', 'white.png']]);
  assert.ok(r.pairs[0].lum >= VARIANTS.lum && r.pairs[0].edge >= VARIANTS.edge);
  assert.deepEqual(recoloredGroups([img('a.png', base, 70, 0, 2), img('a-2x.png', base, 70, 0, 2)]).groups, [], 'the same picture twice is a size copy, not a recolour');
  assert.deepEqual(recoloredGroups([img('a.png', base, 70, 0, 2), img('b.png', tinted, 50, -12, 8, 300, 400)]).groups, [], 'another aspect is another picture');
  const f = variantFinding(r.groups);
  assert.equal(f[0].rule, 'recolored-variant'); assert.match(f[0].detail, /celadon\.png \+ .*white\.png/);
  assert.deepEqual(variantFinding([]), []);
});

test('imagery CLI fails recolored-variant on a page with one picture recoloured per glaze', { skip: chrome, timeout: 90000 }, () => {
  const r = cli(root, 'imagery', join(root, 'test/fixtures/variants/index.html'));
  assert.equal(r.status, 1, r.stderr);
  const line = r.stdout.split('\n').find((l) => l.startsWith('FAIL recolored-variant'));
  assert.ok(line, r.stdout);
  assert.match(line, /glaze-celadon\.png \+ variants\/glaze-white\.png/); assert.doesNotMatch(line, /bowl-iron/);
});

test('signature move: open, iterate (change method on a repeated flaw), ready at 5, time box at 12 min', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'island mail boat story', now: at(0) });
  assert.throws(() => recordMove(d, { file: 'm.html', score: 4, flaws: 'x', now: at(1) }), ProgressError, 'start first');
  assert.throws(() => startMove(d, { name: 'Route Light', what: 'x', now: at(1) }), /slug/);
  startMove(d, { name: 'route-light', what: 'the route and the light through the day', now: at(7) });
  assert.equal(moveVerdict({ tries: [] }).status, 'open');
  assert.throws(() => recordMove(d, { file: 'm1.html', score: 3, now: at(10) }), /--flaws/);
  let v = recordMove(d, { file: 'm1.html', score: 3, flaws: 'the sky light is one crossfade|boat too small', now: at(10) });
  assert.equal(v.status, 'iterate'); assert.doesNotMatch(v.advice, /change method/);
  v = recordMove(d, { file: 'm2.html', score: 4, flaws: 'the sky light is still a crossfade at noon|wake flat', now: at(14) });
  assert.equal(v.status, 'iterate'); assert.match(v.advice, /change method/);
  v = recordMove(d, { file: 'm3.html', score: 5, flaws: 'fine tuning: dusk timing', now: at(18) });
  assert.equal(v.status, 'ready'); assert.match(v.advice, /patterns offer m3\.html --name route-light --score 5/);
  assert.equal(MOVE.pass, 5); assert.equal(MOVE.boxMin, 12);
  const m = { startedAt: at(0), tries: [{ file: 'a', score: 4, flaws: ['lag'] }] };
  assert.equal(moveVerdict(m, { now: at(13) }).status, 'time-box');
  assert.match(moveVerdict(m, { now: at(13) }).advice, /override --gate move/);
});

test('joins: a stretch under 4 fails the gate and caps the page one above it; the format is checked', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'a dripper page', now: at(0) });
  assert.throws(() => recordJoins(d, { stretches: [] }), /at least one/);
  assert.throws(() => recordJoins(d, { stretches: ['timetable 3'] }), /name=score/);
  assert.throws(() => recordJoins(d, { stretches: ['timetable=3'] }), /give its flaw/);
  let r = recordJoins(d, { file: 'p.html', stretches: ['timetable=3: a stock table under a dark band', 'footer=4'], now: at(30) });
  assert.equal(r.weakest, 3); assert.equal(r.cap, 4); assert.deepEqual(r.weak.map((x) => x.name), ['timetable']);
  assert.equal(JOIN_PASS, 4);
  assert.match(verifyProgress(d).map((x) => x.detail).join('\n'), /joins: "failed: timetable 3/);
  r = recordJoins(d, { file: 'p.html', stretches: ['timetable=4: plain but in the page type', 'footer=5'], now: at(32) });
  assert.deepEqual(r.weak, []);
  const c = cli(d, 'joins', 'record', '--stretch', 'shop=2: three stock cards', '--stretch', 'specs=5');
  assert.equal(c.status, 1); assert.match(c.stdout, /FAIL join-weak: shop 2/); assert.match(c.stdout, /at most 3/);
});

test('move CLI: exit 1 under 5, 0 at 5; verify needs move and joins on New', () => {
  const d = tmp();
  assert.equal(cli(d, 'progress', 'start', '--lane', 'new', '--request', 'a dripper page').status, 0);
  const v0 = cli(d, 'progress', 'verify');
  assert.match(v0.stdout, /move has no recorded result; record it with `move start`/); assert.match(v0.stdout, /joins has no recorded result/);
  assert.equal(cli(d, 'move', 'start', '--name', 'glaze-change', '--what', 'the glaze changes on the cup').status, 0);
  const a = cli(d, 'move', 'record', '--file', 'm1.html', '--score', '4', '--flaws', 'glaze swap is a fade|lag');
  assert.equal(a.status, 1); assert.match(a.stdout, /^ITERATE/);
  const b = cli(d, 'move', 'record', '--file', 'm2.html', '--score', '5');
  assert.equal(b.status, 0); assert.match(b.stdout, /^READY/);
  assert.match(cli(d, 'move', 'show').stdout, /try 2: 5/);
});

test('overrides are never silent: breakers refused, page budgets need a full reason, verify lists each one', () => {
  const d = tmp();
  startProgress(d, { lane: 'fix', request: 'fix a page', now: at(0) });
  assert.throws(() => addOverride(d, { gate: 'patterns', finding: 'two-lenis: 2 Lenis instances', reason: 'they scroll different panes on purpose here' }), /never overridden/);
  assert.throws(() => addOverride(d, { gate: 'compose', finding: 'duplicate-id: #top', reason: 'the second one is hidden on phones anyway' }), /never overridden/);
  assert.throws(() => addOverride(d, { gate: 'patterns', finding: 'pin-slow: atlas-pacing 277vh per beat', reason: 'the story needs it' }), /8\+ words/);
  addOverride(d, { gate: 'patterns', finding: 'pin-slow: atlas-pacing 277vh per beat', reason: 'the dawn beat holds the harbour light for two screens because the brief is the light changing', now: at(5) });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'change=passed', 'mount=passed'], now: at(6) });
  const r = cli(d, 'progress', 'verify');
  assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /List each override in the hand-over/); assert.match(r.stdout, /pin-slow: atlas-pacing 277vh per beat" because the dawn beat/);
});

test('patterns offer: a judged move becomes a library-format folder, offered, kept out of pick until the rater scores it', () => {
  const d = tmp();
  writeFileSync(join(d, 'move.html'), '<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{background:#1a2b3c;color:#f0e0c0;font-family:"Fraunces",serif}</style></head><body><h1>The boat leaves Hallo at six</h1><p>Light moves across the sound as the day turns.</p><p>The mail comes ashore at Rønne by noon.</p></body></html>');
  assert.throws(() => offerPattern(join(d, 'move.html'), { name: 'route-light', score: 4, out: join(d, 'off') }), /only at 5/);
  const r = offerPattern(join(d, 'move.html'), { name: 'route-light', score: 5, out: join(d, 'off') });
  for (const f of ['demo.html', 'README.md', 'pattern.css', 'pattern.js', 'pattern.json']) assert.ok(existsSync(join(r.dir, f)), f);
  const meta = JSON.parse(readFileSync(join(r.dir, 'pattern.json'), 'utf8'));
  assert.deepEqual([meta.rating.by, meta.rating.status, meta.rating.score], ['judge', 'offered', 5]);
  assert.ok(meta.fingerprint.copy.length >= 3 && meta.fingerprint.colors.includes('#1a2b3c'));
  assert.match(readFileSync(join(r.dir, 'demo.html'), 'utf8'), /data-pattern="route-light"/);
  assert.ok(r.problems.some((p) => /reduced-motion/.test(p)), 'validate names what is still missing');
  assert.ok(!r.problems.some((p) => /rating/.test(p)), 'offered at 5 is a valid rating');
  const add = addPattern(r.dir, { dir: join(d, 'lib') });
  assert.equal(add.added, false); assert.ok(add.problems.some((p) => /TODO/.test(p)));
  // offered patterns are never auto-picked and rank last; a judge "offered" under 5 is invalid
  const lib = loadPatterns();
  const p = lib.find((x) => x.name === 'micro-motion');
  const bad = { ...p, meta: { ...p.meta, rating: { by: 'judge', score: 4, status: 'offered' } } };
  assert.ok(validatePattern(bad).some((x) => /offered/.test(x)));
  const before = pickPatterns('a shop product page with add to bag', { type: 'product' });
  assert.ok(before.some((x) => x.name === 'micro-motion'));
});

test('patterns offer CLI and pick skip offered patterns (a library copy with micro-motion offered)', () => {
  const d = tmp();
  const lib = join(d, 'lib');
  spawnSync('cp', ['-r', join(root, 'skills/screens/patterns'), lib]);
  const f = join(lib, 'micro-motion', 'pattern.json');
  const m = JSON.parse(readFileSync(f, 'utf8')); m.rating = { by: 'judge', score: 5, status: 'offered' }; writeFileSync(f, JSON.stringify(m));
  const picks = pickPatterns('a shop product page with add to bag', { type: 'product', dir: lib });
  assert.ok(!picks.some((x) => x.name === 'micro-motion'));
  assert.match(picks.skipped.map((x) => `${x.name}: ${x.why}`).join('\n'), /micro-motion: offered by a judge, awaiting the rater/);
  assert.ok(pickPatterns('a shop product page with add to bag', { type: 'product', dir: lib, all: true }).some((x) => x.name === 'micro-motion'));
  writeFileSync(join(d, 'm.html'), '<html><body><p>one two three four five six</p></body></html>');
  const r = cli(d, 'patterns', 'offer', 'm.html', '--name', 'glaze-change', '--score', '5', '--out', 'offered');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /offered; out of auto-pick/); assert.match(r.stdout, /Before `patterns add`/);
  assert.equal(cli(d, 'patterns', 'add', 'offered/glaze-change', '--dir', lib).status, 1);
});

test('docs: the new flow is wired (lane, judge modes, gates, imagery, compose, time)', () => {
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const lane = read('skills/director/references/lanes/new.md');
  for (const re of [/## 3c\. Imagery secured before the build/, /## 4b\. Signature move first/, /## 7c\. Joins pass/, /move start/, /move record/, /joins record/, /patterns offer/, /Never recolour/]) assert.match(lane, re);
  const judge = read('agents/judge.md');
  assert.match(judge, /## Move mode/); assert.match(judge, /judge-move\.json/); assert.match(judge, /## Joins mode/); assert.match(judge, /judge-joins\.json/);
  assert.match(read('skills/director/references/lanes/refine.md'), /joins record/);
  assert.match(read('skills/director/references/gates.md'), /recolored-variant/);
  assert.match(read('skills/director/references/imagery.md'), /recolored-variant/);
  assert.match(read('skills/director/references/compose.md'), /never silent/i);
  assert.match(read('skills/director/references/time.md'), /signature move 19/);
});
