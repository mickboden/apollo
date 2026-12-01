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
  for (const id of ['overload', 'core-task-buried', 'not-native-phone', 'monochrome-data', 'literal-personality-copy', 'reveal-only-motion', 'unchanged-fix', 'unfinished-finish', 'ambient-loop']) {
    assert.ok(byId[id], id);
    assert.equal(byId[id].severity, 'fail', id);
    assert.ok(['critic', 'both'].includes(byId[id].detect), id);
  }
});
