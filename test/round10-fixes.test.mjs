// Round 10 pipeline fixes: the arms' reported contradictions and CLI bugs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startProgress, addProgress, verifyProgress, readProgress } from '../scripts/lib/progress.mjs';
import { recordVersion, restoreBest, verifyPolish, readPolish } from '../scripts/lib/polish.mjs';
import { calmType } from '../scripts/lib/mount.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-r10-'));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', cwd });
const T = (m) => `2026-01-01T10:${String(m).padStart(2, '0')}:00.000Z`;
const GATES = ['lint=passed', 'render=passed', 'first-screen=passed', 'density=passed', 'finish=passed', 'mount=passed', 'move=passed (score 5)', 'joins=passed (weakest 4)'];

function page(d, name, body) { const f = join(d, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `<!doctype html><p>${body}</p>`); return f; }

test('progress verify: a flat-score polish stop turns a self-judge at 3 into a hand-over note, not a failure', () => {
  const d = tmp(); const f = page(d, 'out/index.html', 'v1');
  startProgress(d, { lane: 'new', request: 'Poster', now: new Date().toISOString() });
  addProgress(d, { phase: 'gates', gates: [...GATES, 'self-judge=score 3; flaws: a, b, c'] });
  assert.deepEqual(verifyProgress(d).map((x) => x.rule), ['self-judge-low']);
  assert.ok(!verifyProgress(d)[0].note, 'without a polish stop it still fails');
  recordVersion(d, { file: f, score: 3, flaws: 'a|b|c' });
  writeFileSync(f, '<!doctype html><p>v2</p>');
  recordVersion(d, { file: f, score: 3, flaws: 'a|b|d' });
  addProgress(d, { phase: 'polish', gates: ['self-judge=score 3; flaws: a, b, d'] });
  const v = verifyProgress(d);
  assert.deepEqual(v.map((x) => [x.rule, !!x.note]), [['self-judge-low', true]]);
  assert.match(v[0].detail, /flat score/);
  const r = cli(d, 'progress', 'verify');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /NOTE self-judge-low/);
});

test('progress verify: New and Refine no longer need a bar; "skipped" is no result; a failed bar after a stop is a note', () => {
  const d = tmp(); const f = page(d, 'out/index.html', 'x');
  startProgress(d, { lane: 'new', request: 'App', now: new Date().toISOString() });
  addProgress(d, { phase: 'gates', gates: [...GATES, 'self-judge=score 4', 'bar=skipped'] });
  assert.deepEqual(verifyProgress(d), []);
  addProgress(d, { phase: 'gates', gates: ['bar=failed: score 3: flat cards'] });
  assert.deepEqual(verifyProgress(d).map((x) => x.rule), ['bar-failed']);
  recordVersion(d, { file: f, score: 4, flaws: 'a|b|c' }); recordVersion(d, { file: f, score: 4, flaws: 'a|b|c' });
  assert.deepEqual(verifyProgress(d).map((x) => [x.rule, !!x.note]), [['bar-failed', true]]);
});

test('progress verify: an over-budget run with a judged snapshot counts as a stop', () => {
  const d = tmp(); const f = page(d, 'out/index.html', 'x');
  startProgress(d, { lane: 'new', request: 'Site', now: T(0) });
  addProgress(d, { phase: 'gates', gates: [...GATES, 'self-judge=score 2; flaws: a, b, c'], now: T(50) });
  recordVersion(d, { file: f, score: 2, flaws: 'a|b|c' });
  assert.deepEqual(verifyProgress(d, { now: T(55) }).map((x) => [x.rule, !!x.note]), [['self-judge-low', true]]);
});

test('progress add: a gate on its own needs no --phase and keeps the current phase', () => {
  const d = tmp();
  startProgress(d, { lane: 'fix', request: 'Fix' });
  addProgress(d, { phase: 'build' });
  const r = cli(d, 'progress', 'add', '--gate', 'lint=passed');
  assert.equal(r.status, 0, r.stderr);
  const s = readProgress(d); assert.equal(s.phase, 'build'); assert.equal(s.gates.lint.result, 'passed');
  assert.equal(cli(d, 'progress', 'add').status, 2);
});

test('progress done: refuses while verify fails; --force needs --note and logs the failures', () => {
  const d = tmp();
  startProgress(d, { lane: 'fix', request: 'Fix' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed'] });
  let r = cli(d, 'progress', 'done');
  assert.equal(r.status, 1); assert.match(r.stdout, /not marked as handed over/);
  assert.equal(readProgress(d).status, 'running');
  assert.equal(cli(d, 'progress', 'done', '--force').status, 2);
  r = cli(d, 'progress', 'done', '--force', '--note', 'owner asked for the page as it is');
  assert.equal(r.status, 0, r.stderr);
  const s = readProgress(d); assert.equal(s.status, 'done'); assert.match(s.log.at(-1).note, /handed over with: gate-missing/);
  const e = tmp(); startProgress(e, { lane: 'tweak', request: 'T' }); addProgress(e, { phase: 'gates', gates: ['lint=passed', 'render=passed'] });
  assert.equal(cli(e, 'progress', 'done').status, 0);
});

test('polish restore writes to the deliverable (--page), not the judged copy', () => {
  const d = tmp(); const out = page(d, 'out/index.html', 'best'); const j1 = page(d, 'judge1/index.html', 'best');
  recordVersion(d, { file: j1, page: out, score: 4, flaws: 'a|b|c' });
  writeFileSync(out, '<!doctype html><p>worse</p>'); const j2 = page(d, 'judge2/index.html', 'worse');
  recordVersion(d, { file: j2, page: out, score: 3, flaws: 'a|b|c' });
  const b = restoreBest(d, {});
  assert.equal(b.target, out);
  assert.match(readFileSync(out, 'utf8'), /best/);
  assert.match(readFileSync(j2, 'utf8'), /worse/);
  assert.deepEqual(verifyPolish(d, {}), []);
  // Old records without --page: an out/ path among them is the deliverable.
  const e = tmp(); const o2 = page(e, 'out/index.html', 'one'); recordVersion(e, { file: o2, score: 4, flaws: 'a|b|c' });
  const c = page(e, 'judge2/index.html', 'two'); recordVersion(e, { file: c, score: 3, flaws: 'a|b|c' });
  writeFileSync(o2, 'changed'); assert.equal(restoreBest(e, {}).target, o2); assert.match(readFileSync(o2, 'utf8'), /one/);
  assert.equal(readPolish(e).versions.length, 2);
});

test('mount: product UI and apps skip no-early-motion; gates pass the type on', async () => {
  for (const t of ['app', 'dashboard', 'settings', 'dataviz', 'mobile', 'form', 'tool']) assert.ok(calmType(t), t);
  for (const t of ['landing', 'poster', 'editorial', 'portfolio', undefined]) assert.ok(!calmType(t), String(t));
  assert.ok(calmType(undefined, { app: true }));
  const { planGates } = await import('../scripts/lib/commands/gates.mjs');
  const m = planGates('new', { file: 'x.html', type: 'app', out: '/tmp/o' }).find((g) => g.name === 'mount');
  assert.deepEqual(m.argv.slice(0, 5), ['mount', 'x.html', '--motion', '--type', 'app']);
});

test('gates: a lane with density stops up front without --type instead of skipping it quietly', () => {
  const d = tmp(); const f = page(d, 'p.html', 'x');
  const r = cli(d, 'gates', f, '--lane', 'new');
  assert.equal(r.status, 2); assert.match(r.stderr, /density gate needs --type/);
});

test('render: rotated display letters, SVG map labels and a scroller under a hint bar are not findings; a bare tag is named', { skip: (await import('../scripts/lib/cdp.mjs')).findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const { renderMatrix } = await import('../scripts/lib/render.mjs');
  const r = await renderMatrix(join(root, 'test/fixtures/render/r10-false-alarms.html'), { outDir: tmp(), themes: ['light'], zoom: [], widths: [390, 1440] });
  assert.deepEqual(r.findings.filter((f) => f.rule !== 'small-target').map((f) => `${f.rule}@${f.width} ${f.selector}`), []);
  const o = await renderMatrix(join(root, 'test/fixtures/render/overflow.html'), { outDir: tmp(), themes: ['light'], zoom: [], widths: [390] });
  assert.ok(o.findings.some((f) => f.rule === 'text-overflow' && /"/.test(f.detail)), 'the finding quotes the text');
});
