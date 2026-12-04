// Round 8: the hidden-mount and resize gate (round 7's WebGL page came up blank in the rater's hidden frame),
// the strict judge and critic-bar scale, the AI-patterns checklist and the self-judge gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { judgeMount, canvasFindings, measureMount } from '../scripts/lib/mount.mjs';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { COMMANDS } from '../scripts/cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = (p) => readFileSync(join(root, p), 'utf8');
const fx = (n) => join(root, 'test/fixtures/mount', n);
const chrome = findChrome();

test('mount: a page that is blank or frozen after a hidden start fails; one that recovers passes', () => {
  const direct = { ink: 0.4, detail: 0.3, diff: 2 };
  assert.deepEqual(judgeMount({ direct, mounted: { ink: 0.05, detail: 0.02, diff: 0 }, resized: { ink: 0.4, detail: 0.3 } }).map((f) => f.rule), ['hidden-mount-blank', 'hidden-mount-frozen']);
  assert.deepEqual(judgeMount({ direct, mounted: { ink: 0.38, detail: 0.3, diff: 1.8 }, resized: { ink: 0.4, detail: 0.3 } }), []);
  assert.deepEqual(judgeMount({ direct: { ink: 0.5, detail: 0.4, diff: 0.1 }, mounted: { ink: 0.5, detail: 0.4, diff: 0 }, resized: { ink: 0.5, detail: 0.4 }, expectMotion: true }).map((f) => f.rule), ['no-early-motion']);
  assert.deepEqual(judgeMount({ direct: { ink: 0.5, detail: 0.4, diff: 0.1 }, mounted: { ink: 0.5, detail: 0.4, diff: 0 }, resized: { ink: 0.5, detail: 0.4 } }), [], 'no motion asked, a still page is fine');
});

test('mount: a canvas whose backing store kept its old size or shape fails canvas-not-resized', () => {
  assert.deepEqual(canvasFindings([{ id: 'stage', cw: 1440, ch: 900, bw: 390, bh: 844 }], 'after a resize').map((f) => f.rule), ['canvas-not-resized']);
  assert.deepEqual(canvasFindings([{ id: 'stage', cw: 1440, ch: 900, bw: 0, bh: 0 }], 'after a hidden start').map((f) => f.rule), ['canvas-not-resized']);
  assert.deepEqual(canvasFindings([{ id: 'stage', cw: 1440, ch: 900, bw: 2880, bh: 1800 }], 'x'), []);
  assert.deepEqual(canvasFindings([{ id: 'low-res-on-purpose', cw: 1440, ch: 900, bw: 720, bh: 450 }], 'x'), [], 'half resolution with the right shape is a choice');
});

test('mount: the CLI lists the gate', () => {
  assert.match(COMMANDS.mount, /hidden/);
});

test('mount in Chrome: the measure-once canvas fails after a hidden start, the ResizeObserver canvas passes', { skip: !chrome && 'no Chrome' }, async () => {
  const bad = await measureMount(fx('bad.html'), { width: 1024, height: 768 });
  const rules = bad.findings.map((f) => f.rule);
  assert.ok(rules.includes('hidden-mount-blank'), JSON.stringify(bad, null, 1));
  assert.ok(rules.includes('canvas-not-resized'), rules.join(','));
  const good = await measureMount(fx('good.html'), { width: 1024, height: 768, expectMotion: true });
  assert.deepEqual(good.findings, [], JSON.stringify(good, null, 1));
});

test('judge and critic-bar share the strict scale: start at 3, caps, broken motion, both weak at 2 or less, a neighbour for 5', () => {
  const j = doc('agents/judge.md');
  for (const re of [/Start every side at 3/, /One or two of them cap the side at 3\. Three or more cap it at 2/, /\*\*Floor:\*\*/, /both sides score 2 or less/, /5 or more needs a named neighbour/, /cli\.mjs mount/, /ai-patterns\.md/, /Round 7/]) assert.match(j, re);
  const c = doc('agents/critic-bar.md');
  for (const re of [/two points too kind/, /Start at 3 and earn upward/, /one or two cap the score at 3; three/, /List the flaws first/, /flaws:/, /cli\.mjs mount/]) assert.match(c, re);
  assert.match(doc('skills/director/references/bar/calibration.md'), /Round 7: verdicts/);
});

test('the AI-patterns checklist exists and the Refine rule removes patterns instead of tidying them', () => {
  const a = doc('skills/director/references/ai-patterns.md');
  assert.match(a, /two or more/i);
  assert.match(a, /remove/);
  assert.match(a, /Crossfades instead of animation/);
});
