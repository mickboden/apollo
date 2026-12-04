// Round-4 fixes: the failures of blind round 3 (overload, core task, data colour, tone,
// image-level motion, fine-tuning, Fix lift, a lenient bar critic) must not come back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintFiles, loadRules } from '../scripts/lib/slop/lint.mjs';
import { BASE_DIALS } from '../scripts/lib/profiles.mjs';

const dir = mkdtempSync(join(tmpdir(), 'apollo-r4-'));
const write = (name, content) => { const p = join(dir, name); writeFileSync(p, content); return p; };
const hits = (file, dials = BASE_DIALS) => lintFiles([file], { dials }).filter((f) => f.rule === 'ambient-loop');

test('ambient-loop: infinite animations, marquees and tickers fail on calm and still screens', () => {
  assert.equal(hits(write('t1.css', '.strip span { animation: run 8s linear infinite; }')).length, 1);
  assert.equal(hits(write('t2.css', '.dot { animation-iteration-count: infinite; }')).length, 1);
  assert.equal(hits(write('t3.html', '<div class="live ticker">Booked</div>')).length, 1);
  assert.equal(hits(write('t4.html', '<marquee>News</marquee>')).length, 1);
  assert.equal(hits(write('t5.css', '.x { animation: run 8s linear infinite; }'), { ...BASE_DIALS, motion: 'still' }).length, 1);
});

test('ambient-loop: spinners, finite animations and showcase pages pass', () => {
  assert.equal(hits(write('s1.css', '.spinner { animation: spin 1s linear infinite; }')).length, 0);
  assert.equal(hits(write('s2.css', '.in { animation: rise 240ms ease-out 1; }')).length, 0);
  assert.equal(hits(write('s3.css', '.beam { animation: sweep 6s linear infinite; }'), { ...BASE_DIALS, motion: 'showcase' }).length, 0);
  assert.equal(hits(write('s4.css', '.beam { animation: sweep 6s linear infinite; }'), { ...BASE_DIALS, motion: 'expressive' }).length, 0);
});

test('round-3 failure rules exist as critic rules with a fail severity', () => {
  const byId = Object.fromEntries(loadRules().map((r) => [r.id, r]));
  // ambient-loop became a warning in the round-3..8 prune (density's ambient-motion still fails on data screens).
  for (const id of ['overload', 'core-task-buried', 'not-native-phone', 'monochrome-data', 'literal-personality-copy', 'reveal-only-motion', 'unchanged-fix', 'unfinished-finish', 'ambient-loop']) {
    assert.ok(byId[id], id);
    assert.equal(byId[id].severity, id === 'ambient-loop' ? 'warn' : 'fail', id);
    assert.ok(['critic', 'both'].includes(byId[id].detect), id);
  }
});

// Docs and wiring: the new passes are referenced where the lanes, gates and agents need them.
import { readFileSync, existsSync } from 'node:fs';
import { barFiles } from '../scripts/lib/bar.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const doc = (p) => readFileSync(join(ROOT, p), 'utf8');
const REF = 'skills/director/references/';

test('round-4 references exist and carry their core rules', () => {
  const r = doc(REF + 'restraint.md');
  for (const s of ['focal point', 'cut list', 'cli.mjs density', 'base-taste.md §0', 'less sloppy', 'change <before> <after> --weak']) assert.ok(r.includes(s), `restraint: ${s}`);
  const c = doc(REF + 'core-task.md');
  for (const s of ['bottom tab bar', 'Thumb zone', '44px', 'Sheets', 'cli.mjs flow', '--app', 'never overridable', 'critic-bar` cannot pass', 'lighthouse']) assert.ok(c.includes(s), `core-task: ${s}`);
  const f = doc(REF + 'finish.md');
  for (const s of ['45–75 characters', '1.4–1.6', 'text-wrap: pretty', 'text-wrap: balance', 'spacing scale', 'Micro-animations']) assert.ok(f.includes(s), `finish: ${s}`);
  const k = doc(REF + 'bar/calibration.md');
  for (const s of ['overload', 'literal-personality-copy', 'not-native-phone', 'monochrome-data', 'unchanged-fix', 'unfinished-finish', 'reveal-only-motion', 'top tier']) assert.ok(k.includes(s), `calibration: ${s}`);
  assert.ok(!barFiles().includes('calibration.md'), 'calibration is not a bar type');
});

test('the restraint budgets match the density gate limits', async () => {
  const { LIMITS } = await import('../scripts/lib/density.mjs');
  const r = doc(REF + 'restraint.md');
  for (const t of ['dashboard', 'email', 'app']) assert.match(r, new RegExp(`\\| ${t}[^|]*\\| ${LIMITS[t].fold[0]} / ${LIMITS[t].fold[1]} \\| ${LIMITS[t].page} \\|`), t);
});

test('copy tone, data-dense colour signal and image-level motion are written down', () => {
  assert.match(doc(REF + 'copy.md'), /## Tone[\s\S]*your soil takes the stage[\s\S]*imagery and hierarchy/);
  assert.match(doc(REF + 'density.md'), /## Data-dense screens[\s\S]*Colour as signal[\s\S]*No ambient motion[\s\S]*cli\.mjs density/);
  const m = doc(REF + 'motion-standard.md');
  assert.match(m, /## Image-level motion[\s\S]*Parallax inside the frame[\s\S]*Mask reveal[\s\S]*Push-in[\s\S]*Pen-line draw[\s\S]*Product turn/);
  assert.match(m, /No ambient motion on dense or all-day screens/);
  assert.match(doc(REF + 'imagery.md'), /Image-level motion/);
  assert.match(doc(REF + 'bar/dashboard.md'), /\*\*Colour as signal\.\*\*/);
  assert.match(doc(REF + 'bar/email.md'), /\*\*Character through imagery and hierarchy\.\*\*/);
});

test('lanes: new/refine/explore run the passes, fix lifts a weak start page, tweak stays light', () => {
  const lane = (n) => doc(`${REF}lanes/${n}.md`);
  const n = lane('new');
  assert.match(n, /core task/i);
  // Since the round-3..8 prune: hard passes (flow, mount, scroll, imagery), then checks (density, finish), then advisory (quiet pass), all before the bar.
  const order = ['**Hard:**', 'cli.mjs flow', 'cli.mjs mount', '**Check:**', 'cli.mjs density', 'cli.mjs finish', '**Advisory:**', 'restraint.md'].map((s) => n.indexOf(s));
  assert.ok(order.every((i) => i > 0) && order.every((i, k) => k === 0 || i > order[k - 1]), 'hard → check → advisory');
  assert.ok(n.indexOf('cli.mjs finish') < n.indexOf('then the **bar check**'), 'finish before the bar');
  assert.match(n, /don't cut toward plain/);
  assert.match(lane('refine'), /restraint\.md[\s\S]*change <before> <after> --weak/);
  assert.match(lane('explore'), /restraint\.md/);
  assert.match(lane('fix'), /Start-page check[\s\S]*below the bar[\s\S]*--weak/);
  assert.doesNotMatch(lane('tweak'), /restraint\.md|finish\.md|core-task\.md|cli\.mjs (flow|density|change)/);
});

test('gates: round-4 passes in order, hard gates never overridable, calibration read by the bar check', () => {
  const g = doc(REF + 'gates.md');
  for (const cmd of ['flow', 'density', 'change']) assert.match(g, new RegExp(`cli\\.mjs ${cmd} `), cmd);
  assert.match(g, /\*\*Hard: block the hand-over\.\*\*[\s\S]*\*\*Check: fix it, or override it in writing\.\*\*[\s\S]*\*\*Advisory: notes/);
  assert.match(g, /## Passes by lane[\s\S]*\*\*Never overridable:\*\*/);
  assert.match(g, /Never override:[^\n]*\*\*flow\*\* failure[^\n]*minimal-diff/);
  assert.match(g, /bar\/calibration\.md/);
  assert.match(g, /\| Fix \| only when the start page was below the bar/);
});

test('SKILL.md and agents are wired to the new passes', () => {
  const s = doc('skills/director/SKILL.md');
  for (const p of ['restraint.md', 'core-task.md', 'finish.md', 'bar/calibration.md']) assert.ok(s.includes(`references/${p}`), p);
  assert.match(s, /core task can't be walked/);
  const bar = doc('agents/critic-bar.md');
  for (const s2 of ['calibration.md', 'flow.json', 'never overridable', 'not-native-phone', 'monochrome-data', 'literal-personality-copy', 'unchanged-fix', 'unfinished-finish', 'automatic fails']) assert.ok(bar.includes(s2), `critic-bar: ${s2}`);
  assert.match(doc('agents/critic-slop.md'), /literal-personality-copy[\s\S]*overload[\s\S]*monochrome-data/);
  assert.match(doc('agents/critic-break.md'), /cli\.mjs flow/);
  assert.match(doc('agents/critic-motion.md'), /reveal-only-motion[\s\S]*ambient-loop/);
  assert.match(doc('agents/motion.md'), /Image-level motion/);
  const sc = doc('agents/screens.md');
  for (const s2 of ['Core task first', 'Phone-native', 'Colour as signal', 'Quiet pass', 'Finish pass', 'cli.mjs flow', 'cli.mjs density']) assert.ok(sc.includes(s2), `screens: ${s2}`);
  for (const f of ['quieter.md', 'distill.md']) assert.match(doc(`skills/screens/reference/${f}`), /restraint\.md/, f);
  assert.match(doc('skills/screens/reference/polish.md'), /finish\.md/);
  assert.ok(existsSync(join(ROOT, REF, 'core-task.md')));
});
