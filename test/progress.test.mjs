import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startProgress, addProgress, addOverride, finishProgress, readProgress, formatProgress, clearProgress, verifyProgress, REQUIRED_GATES, ProgressError } from '../scripts/lib/progress.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-prog-'));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), 'progress', ...a], { encoding: 'utf8', cwd });

test('start → add → override → done keeps lane, phase, pick, gates, findings, next and elapsed time', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'A calm home screen for the ops team', budget: 20, now: '2026-01-01T10:00:00.000Z' });
  addProgress(d, { phase: 'concepts', pick: 'B, with the week line from A', next: 'write the contract', now: '2026-01-01T10:12:00.000Z' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=failed: 1 overlap'], findings: ['overlap .nav × p.last @390', 'focus ring clipped on .row'], loop: 1, now: '2026-01-01T10:30:00.000Z' });
  addProgress(d, { phase: 'fix-loop', resolved: ['focus ring'], gates: ['render=failed: 1 overlap'], now: '2026-01-01T10:35:00.000Z' });
  addOverride(d, { gate: 'render', finding: 'overlap .nav × p.last @390', reason: 'fixed bottom bar; content has matching bottom padding', now: '2026-01-01T10:36:00.000Z' });
  const s = readProgress(d);
  assert.equal(s.lane, 'New');
  assert.equal(s.phase, 'fix-loop');
  assert.equal(s.pick, 'B, with the week line from A');
  assert.equal(s.next, 'write the contract');
  assert.equal(s.loop, 1);
  assert.equal(s.gates.lint.result, 'passed');
  assert.deepEqual(s.findings, []);
  assert.equal(s.overrides.length, 1);
  assert.equal(s.log.at(-1).elapsedMin, 36);
  const md = readFileSync(join(d, '.design/progress.md'), 'utf8');
  assert.match(md, /Lane:\*\* New/);
  assert.match(md, /Overrides \(state each in the hand-over\)/);
  assert.match(md, /matching bottom padding/);
  finishProgress(d, { now: '2026-01-01T10:40:00.000Z' });
  assert.equal(readProgress(d).status, 'done');
  assert.match(formatProgress(readProgress(d)), /finished/);
});

test('elapsed time warns past twice the estimate', () => {
  const s = { status: 'running', lane: 'New', request: 'x', budgetMin: 10, startedAt: '2026-01-01T10:00:00Z', updatedAt: '2026-01-01T10:00:00Z', phase: 'build', loop: 0, gates: {}, findings: [], overrides: [], log: [] };
  assert.match(formatProgress(s, '2026-01-01T10:25:00Z'), /25 min of a 10 min estimate \(past twice/);
});

test('bad input is refused with a helpful message', () => {
  const d = tmp();
  assert.throws(() => addProgress(d, { phase: 'build' }), /no run in progress/);
  assert.throws(() => startProgress(d, { lane: 'Polish', request: 'x' }), /must be one of/);
  startProgress(d, { lane: 'Fix', request: 'nav stutters' });
  assert.throws(() => addProgress(d, { phase: 'gates', gates: ['render'] }), /name=result/);
  assert.throws(() => addOverride(d, { gate: 'render', finding: 'x', reason: 'fine' }), /in a sentence/);
  assert.throws(() => addOverride(d, { gate: 'render', finding: 'x' }), ProgressError);
});

test('a new start keeps the previous run as progress.prev.json; clear removes the state', () => {
  const d = tmp();
  startProgress(d, { lane: 'Tweak', request: 'one' });
  startProgress(d, { lane: 'Refine', request: 'two' });
  assert.equal(readProgress(d).request, 'two');
  assert.equal(JSON.parse(readFileSync(join(d, '.design/progress.prev.json'), 'utf8')).request, 'one');
  assert.equal(clearProgress(d), true);
  assert.equal(readProgress(d), null);
});

test('a corrupt progress file is reported, not crashed on', () => {
  const d = tmp(); mkdirSync(join(d, '.design')); writeFileSync(join(d, '.design/progress.json'), '{"lane": ');
  assert.throws(() => readProgress(d), /not valid JSON/);
  const r = cli(d, 'show');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /progress clear/);
});

test('cli: repeatable --gate/--finding flags, show --json, and "no run" output', () => {
  const d = tmp();
  assert.match(cli(d, 'show').stdout, /No run in progress/);
  assert.equal(cli(d, 'start', '--lane', 'Refine', '--request', 'calmer settings page', '--budget', '15').status, 0);
  const r = cli(d, 'add', '--phase', 'gates', '--gate', 'lint=passed', '--gate', 'render=failed: 2 findings', '--finding', 'a', '--finding', 'b', '--next', 'fix loop 1');
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(cli(d, 'show', '--json').stdout);
  assert.deepEqual(Object.keys(s.gates), ['lint', 'render']);
  assert.deepEqual(s.findings, ['a', 'b']);
  assert.match(cli(d, 'show').stdout, /Next:\*\* fix loop 1/);
  assert.equal(cli(d, 'override', '--gate', 'render', '--finding', 'a', '--reason', 'decorative overlap the design intends').status, 0);
  assert.equal(cli(d, 'frob').status, 2);
  assert.ok(existsSync(join(d, '.design/progress.md')));
});

test('verify: a New run needs lint, render, first-screen, density, finish, mount and self-judge; bar is no longer required (round 10)', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'Poster site', now: '2026-01-01T10:00:00.000Z' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'signature=passed', 'density=within budget', 'finish=passed', 'mount=passed', 'self-judge=score 4; flaws: small type', 'move=passed (score 5)', 'joins=passed (weakest 4)'], now: '2026-01-01T10:20:00.000Z' });
  const f = verifyProgress(d);
  assert.deepEqual(f.map((x) => x.rule), ['gate-missing']);
  assert.match(f[0].detail, /first-screen has no recorded result/);
  addProgress(d, { phase: 'gates', gates: ['first-screen=passed'], now: '2026-01-01T10:21:00.000Z' });
  assert.deepEqual(verifyProgress(d).map((x) => x.rule), []);
  assert.deepEqual(REQUIRED_GATES.New, ['lint', 'render', 'first-screen', 'density', 'finish', 'mount', 'self-judge', 'move', 'joins']);
  assert.ok(REQUIRED_GATES.Explore.includes('bar'));
  assert.ok(REQUIRED_GATES.Refine.includes('joins') && !REQUIRED_GATES.Refine.includes('move'));
  assert.ok(REQUIRED_GATES.Refine.includes('change'));
  for (const lane of ['New', 'Refine', 'Explore']) assert.ok(REQUIRED_GATES[lane].includes('first-screen'), lane);
  assert.ok(!REQUIRED_GATES.Fix.includes('first-screen') && !REQUIRED_GATES.Tweak.includes('first-screen'));
});

test('verify: a failed bar fails until fixed or overridden; a clean run passes', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'Poster site', now: '2026-01-01T10:00:00.000Z' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'first-screen=passed', 'signature=passed', 'density=passed', 'finish=failed: shadow-mix @390', 'mount=passed', 'self-judge=score 5', 'move=passed (score 5)', 'joins=passed (weakest 4)', 'bar=fail: half-working motion'], now: '2026-01-01T10:20:00.000Z' });
  assert.deepEqual(verifyProgress(d).map((x) => x.rule).sort(), ['bar-failed', 'gate-failed']);
  addOverride(d, { gate: 'finish', finding: 'shadow-mix @390', reason: 'third shadow is the focus ring of the input, a state not a surface', now: '2026-01-01T10:21:00.000Z' });
  assert.deepEqual(verifyProgress(d).map((x) => x.rule), ['bar-failed']);
  addProgress(d, { phase: 'fix-loop', gates: ['bar=pass'], now: '2026-01-01T10:30:00.000Z' });
  assert.deepEqual(verifyProgress(d), []);
});

test('verify: a bar verdict older than the last build change is stale', () => {
  const d = tmp();
  startProgress(d, { lane: 'fix', request: 'Fix the nav overlap', now: '2026-01-01T10:00:00.000Z' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'change=passed', 'mount=passed', 'bar=pass'], now: '2026-01-01T10:20:00.000Z' });
  const times = { 'index.html': Date.parse('2026-01-01T10:25:00.000Z'), 'style.css': Date.parse('2026-01-01T10:10:00.000Z') };
  const mtime = (f) => { if (!(f in times)) throw new Error('ENOENT'); return times[f]; };
  const f = verifyProgress(d, { files: ['index.html', 'style.css', 'gone.js'], mtime });
  const rules = f.map((x) => x.rule);
  assert.ok(rules.includes('stale-bar'));
  assert.ok(rules.includes('stale-gate'));
  assert.ok(rules.includes('file-missing'));
  assert.match(f.find((x) => x.rule === 'stale-bar').detail, /index\.html/);
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'change=passed', 'mount=passed', 'bar=pass'], now: '2026-01-01T10:26:00.000Z' });
  assert.deepEqual(verifyProgress(d, { files: ['index.html', 'style.css'], mtime }), []);
  assert.deepEqual(verifyProgress(d, { require: ['scroll'] }).map((x) => x.rule), ['gate-missing']);
});

test('progress verify CLI: 1 on findings, 0 when ready, 2 with no run', () => {
  const d = tmp();
  assert.equal(cli(d, 'verify').status, 2);
  assert.equal(cli(d, 'start', '--lane', 'fix', '--request', 'Fix the nav').status, 0);
  const bad = cli(d, 'verify');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAIL gate-missing/);
  assert.equal(cli(d, 'add', '--phase', 'gates', '--gate', 'lint=passed', '--gate', 'render=passed', '--gate', 'change=passed', '--gate', 'mount=passed').status, 0);
  writeFileSync(join(d, 'old.html'), '<p>x</p>');
  const ok = cli(d, 'verify', '--json');
  assert.equal(ok.status, 0);
  assert.deepEqual(JSON.parse(ok.stdout).findings, []);
  const stale = spawnSync('sh', ['-c', `sleep 1.2; touch "${join(d, 'new.html')}"`]);
  assert.equal(stale.status, 0);
  const r = cli(d, 'verify', '--files', 'new.html');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /stale-gate/);
});

test('verify: self-judge passes at 4 or more; at 3 or less it needs another loop or an override with the flaws', async () => {
  const { selfJudgeScore, SELF_JUDGE_PASS } = await import('../scripts/lib/progress.mjs');
  assert.equal(SELF_JUDGE_PASS, 4);
  assert.equal(selfJudgeScore('score 3; flaws: crossfades, small type, stock photo'), 3);
  assert.equal(selfJudgeScore('4/7 clean'), 4);
  assert.equal(selfJudgeScore('looks fine'), null);
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'Poster site', now: '2026-01-01T10:00:00.000Z' });
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'first-screen=passed', 'signature=passed', 'density=passed', 'finish=passed', 'mount=passed', 'bar=pass', 'move=passed (score 5)', 'joins=passed (weakest 4)', 'self-judge=score 3; flaws: crossfades'], now: '2026-01-01T10:20:00.000Z' });
  const f = verifyProgress(d);
  assert.deepEqual(f.map((x) => x.rule), ['self-judge-low']);
  assert.match(f[0].detail, /top three flaws/);
  addOverride(d, { gate: 'self-judge', finding: 'score 3', reason: 'craft loops used up; handed over at 3 with flaws: crossfades, small type, stock photo', now: '2026-01-01T10:21:00.000Z' });
  assert.deepEqual(verifyProgress(d), []);
  assert.ok(REQUIRED_GATES.Refine.includes('mount') && REQUIRED_GATES.Fix.includes('mount') && REQUIRED_GATES.New.includes('self-judge'));
});
