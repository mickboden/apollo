// Round 10: the judge favoured whichever page it read as A (18 of 24 picks over rounds 7–10, no ties against the
// rater's 5). Each case is now judged in both orders and merged; see mergeOrders in evals/lib/judge.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mergeOrders, unswapJudge, readJudges, applyPrefill } from '../evals/lib/judge.mjs';

const j = (winner, a, b, extra = {}) => ({ case: 'c', winner, bothWeak: false, note: 'n', A: { score: a, issues: [] }, B: { score: b, issues: [] }, ...extra });

test('unswapJudge maps the swapped folder back to the key sides', () => {
  const u = unswapJudge(j('A', 4, 2));
  assert.equal(u.winner, 'B'); assert.equal(u.A.score, 2); assert.equal(u.B.score, 4); assert.match(u.note, /swapped/);
});

test('mergeOrders: both orders pick the same page → it stands; scores are the mean rounded down', () => {
  const m = mergeOrders(j('A', 4, 2), j('B', 2, 3)); // swapped judge picked its B = the key's A
  assert.equal(m.winner, 'A'); assert.equal(m.A.score, 3); assert.equal(m.B.score, 2);
});

test('mergeOrders: each order picks the page it read first → tie (round 10, case 02: A 3/2 then the swapped A 3/2)', () => {
  const m = mergeOrders(j('A', 3, 2), j('A', 3, 2));
  assert.equal(m.winner, 'tie'); assert.equal(m.A.score, 2); assert.equal(m.B.score, 2); assert.equal(m.bothWeak, true); assert.equal(m.confidence, 'low');
  assert.match(m.note, /order check/);
});

test('mergeOrders: the winner never scores below the loser', () => {
  assert.equal(mergeOrders(j('A', 3, 3), j('B', 3, 3)).winner, 'tie'); // equal merged scores are a tie (owner decision)
  const n = mergeOrders(j('A', 2, 4), j('B', 3, 2)); // both pick key-A, but it merges to 2 against 3
  assert.equal(n.A.score, 2); assert.equal(n.B.score, 3); assert.equal(n.winner, 'tie');
});

test('readJudges merges <case> and <case>.swap folders and marks single-order cases', () => {
  const d = mkdtempSync(join(tmpdir(), 'jd-'));
  for (const [f, v] of [['x', j('A', 4, 3, { case: 'x' })], ['x.swap', j('A', 4, 3, { case: 'x' })], ['y', j('B', 2, 3, { case: 'y' })]]) { mkdirSync(join(d, f)); writeFileSync(join(d, f, 'judge.json'), JSON.stringify(v)); }
  const r = readJudges(d);
  assert.deepEqual(Object.keys(r).sort(), ['x', 'y']);
  assert.equal(r.x.orderChecked, true); assert.equal(r.x.winner, 'tie'); assert.equal(r.x.A.score, 3); assert.equal(r.x.B.score, 3);
  assert.equal(r.y.orderChecked, false); assert.equal(r.y.winner, 'B');
  const data = { scale: 7, cases: [{ id: 'x' }, { id: 'y' }] }; applyPrefill(data, r);
  assert.deepEqual(data.prefill, { source: 'judge', cases: 2, orderChecked: 1 });
});

test('judge-folders writes each case twice with A and B exchanged', async () => {
  const { judgeFolders } = await import('../evals/judge-folders.mjs');
  const root = mkdtempSync(join(tmpdir(), 'run-'));
  for (const arm of ['new', 'old']) { mkdirSync(join(root, 'arms', arm, 'k1'), { recursive: true }); writeFileSync(join(root, 'arms', arm, 'k1', 'index.html'), `<p>${arm}</p>`); }
  mkdirSync(join(root, 'cases', 'k1'), { recursive: true }); writeFileSync(join(root, 'cases', 'k1', 'prompt.md'), 'Make a page.\n\nFacts:\n- One fact.\n\nOutput rules:\n- x\n');
  writeFileSync(join(root, 'sheets-key.json'), JSON.stringify({ seed: 1, arms: ['new', 'old'], sides: { k1: { A: 'new', B: 'old' } } }));
  const out = join(root, 'judges'); const made = judgeFolders(root, out);
  assert.equal(made.length, 2);
  assert.match(readFileSync(join(out, 'k1', 'A.html'), 'utf8'), /new/); assert.match(readFileSync(join(out, 'k1.swap', 'A.html'), 'utf8'), /old/);
  assert.ok(existsSync(join(out, 'k1.swap', 'brief.md'))); assert.match(readFileSync(join(out, 'k1', 'brief.md'), 'utf8'), /One fact/);
});
