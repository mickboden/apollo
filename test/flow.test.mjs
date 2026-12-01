import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome, TargetError } from '../scripts/lib/cdp.mjs';
import { walkFlow, parseStep, loadFlowSpec, MIN_TOUCH } from '../scripts/lib/flow.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FX = join(here, 'fixtures/flow');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const out = () => mkdtempSync(join(tmpdir(), 'apollo-flow-'));
const cli = (env, ...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, ...env } });

test('parseStep reads objects and shorthand, rejects junk', () => {
  assert.deepEqual(parseStep('click #book', 0), { do: 'click', target: '#book', label: 'click #book', primary: false });
  assert.deepEqual(parseStep('type #q = lighthouse', 0), { do: 'type', target: '#q', label: 'type #q', primary: false, text: 'lighthouse' });
  assert.equal(parseStep({ expect: '#done' }, 0).do, 'expect');
  assert.equal(parseStep({ do: 'tap', target: '#x', primary: true }, 0).do, 'click');
  assert.throws(() => parseStep('wiggle #x', 0), TargetError);
  assert.throws(() => parseStep({ do: 'click' }, 0), TargetError);
  assert.equal(MIN_TOUCH, 44);
});

test('loadFlowSpec needs steps', () => {
  const d = out();
  writeFileSync(join(d, 'empty.json'), '{"steps": []}');
  assert.throws(() => loadFlowSpec(join(d, 'empty.json')), /non-empty/);
  const spec = loadFlowSpec(join(FX, 'good-flow.json'));
  assert.equal(spec.steps.length, 4);
  assert.equal(spec.app, true);
});

test('a native phone flow walks end to end: tab bar, thumb-reach primary, outcome', { skip, timeout: 60000 }, async () => {
  const spec = loadFlowSpec(join(FX, 'good-flow.json'));
  const r = await walkFlow(join(FX, 'good-app.html'), { ...spec, outDir: out() });
  assert.deepEqual(r.findings, []);
  assert.equal(r.completed, true);
  assert.deepEqual(r.tabBar.items.map((i) => i.name), ['Explore', 'Trips', 'Saved', 'Profile']);
  for (const s of r.steps) assert.ok(existsSync(s.shot), s.shot);
});

test('a polished-but-broken phone page fails: no tab bar, buried start, primary out of reach, dead end', { skip, timeout: 60000 }, async () => {
  const spec = loadFlowSpec(join(FX, 'bad-flow.json'));
  const r = await walkFlow(join(FX, 'bad-app.html'), { ...spec, outDir: out() });
  const rules = r.findings.map((f) => f.rule);
  for (const want of ['no-tab-bar', 'buried-start', 'out-of-reach', 'small-target', 'no-effect']) assert.ok(rules.includes(want), `${want} in ${rules}`);
  assert.equal(r.completed, false);
});

test('a missing step stops the walk; too many taps and no outcome are findings', { skip, timeout: 60000 }, async () => {
  const r = await walkFlow(join(FX, 'good-app.html'), { steps: ['click #stay-1', 'click #d1', 'click #nope'], maxTaps: 2, outDir: out() });
  const rules = r.findings.map((f) => f.rule);
  assert.ok(rules.includes('missing-step'), rules);
  assert.ok(rules.includes('too-many-steps'), rules);
  assert.ok(rules.includes('no-outcome'), rules);
});

test('cli flow: exit 0 clean with flow.json, 1 on findings, 2 without steps or Chrome', { skip, timeout: 90000 }, () => {
  const d = out();
  const ok = cli({}, 'flow', join(FX, 'good-app.html'), '--steps', join(FX, 'good-flow.json'), '--out', d);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.ok(JSON.parse(readFileSync(join(d, 'flow.json'), 'utf8')).completed);
  const bad = cli({}, 'flow', join(FX, 'bad-app.html'), '--steps', join(FX, 'bad-flow.json'), '--out', out());
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAIL no-tab-bar/);
  assert.equal(cli({}, 'flow', join(FX, 'good-app.html')).status, 2);
});

test('cli flow without Chrome → exit 2, not run', () => {
  const r = cli({ CHROME_PATH: '/nonexistent' }, 'flow', join(FX, 'good-app.html'), '--steps', join(FX, 'good-flow.json'), '--out', out());
  assert.equal(r.status, 2);
  assert.match(r.stderr, /flow not run/);
});

test('a tap that scrolls to a section counts; a late effect of the last tap is not credited to a dead button', { skip, timeout: 60000 }, async () => {
  const r1 = await walkFlow(join(FX, 'timing-app.html'), { steps: ['click #jump'], outDir: out() });
  assert.ok(!r1.findings.some((f) => f.rule === 'no-effect'), JSON.stringify(r1.findings));
  const r2 = await walkFlow(join(FX, 'timing-app.html'), { steps: ['click #hold', 'click #dead'], outDir: out() });
  const dead = r2.findings.find((f) => f.rule === 'no-effect');
  assert.ok(dead, JSON.stringify(r2.findings));
  assert.equal(dead.label, 'click #dead');
  assert.ok(!r2.findings.some((f) => f.rule === 'no-effect' && f.label === 'click #hold'), 'the slow hold still counts for its own tap');
});
