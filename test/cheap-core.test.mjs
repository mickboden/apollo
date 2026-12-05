// Round 10 owner decision: cheap core material (a primitive or plastic 3D model, clipart or an icon grid, faked or
// stand-in photos, a muddy recolour) caps a page at 2, however big the idea, for every Apollo judge: the blind judge, the
// self-judge (polish record), the move judge (move record), critic-bar (progress bar) and the pattern factory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capCheapCore, cheapCoreOf, CHEAP_CORE_CAP, uncappedAtEqual } from '../scripts/lib/caps.mjs';
import { judgeToAi, mergeOrders } from '../evals/lib/judge.mjs';
import { recordVersion, readPolish } from '../scripts/lib/polish.mjs';
import { startProgress, startMove, recordMove, addBar, readProgress } from '../scripts/lib/progress.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-cheap-'));
const at = (m) => new Date(Date.parse('2026-12-05T10:00:00.000Z') + m * 60000).toISOString();
const side = (score, cheapCore) => ({ score, issues: [], ...(cheapCore !== undefined && { cheapCore }) });

test('capCheapCore: a named cheap material caps at 2; empty, none and no leave the score', () => {
  assert.equal(CHEAP_CORE_CAP, 2);
  assert.deepEqual(capCheapCore(4, 'hull is a plastic banana'), { score: 2, capped: true, cheap: 'hull is a plastic banana' });
  assert.equal(capCheapCore(1, 'clipart').capped, false);
  for (const v of ['', 'none', 'No', null, undefined, false, []]) assert.equal(capCheapCore(4, v).score, 4, String(v));
  assert.equal(cheapCoreOf(['icon grid', '', 'recoloured stock photo']), 'icon grid; recoloured stock photo');
});

test('judgeToAi: the cap pulls a cheap winner under the cleaner page, which then wins (round 10, 02)', () => {
  const ai = judgeToAi({ winner: 'B', A: side(2), B: side(3, 'bag is a box, hull a plastic banana') });
  assert.equal(ai.B.score, 2); assert.equal(ai.B.cheapCore, 'bag is a box, hull a plastic banana');
  assert.equal(ai.winner, 'A', 'at an equal score the uncapped page wins'); assert.equal(ai.bothWeak, true);
  const flip = judgeToAi({ winner: 'A', A: side(4, 'map is a grid of identical boat icons'), B: side(3) });
  assert.equal(flip.winner, 'B'); assert.equal(flip.A.score, 2); assert.equal(flip.bothWeak, false);
  const none = judgeToAi({ winner: 'A', bothWeak: false, A: side(4, ''), B: side(3) });
  assert.equal(none.A.score, 4); assert.equal(none.winner, 'A'); assert.equal(none.A.cheapCore, undefined);
});

test('mergeOrders: cheap material named in either order caps the merged score (no 2 + 4 → 3)', () => {
  const first = { case: 'c', winner: 'A', note: 'n', A: side(4, 'clipart kites'), B: side(3) };
  const swapped = { case: 'c', winner: 'B', note: 'n', A: side(3), B: side(4) }; // its B is the key's A, not flagged
  const m = mergeOrders(first, swapped);
  assert.equal(m.A.score, 2); assert.equal(m.A.cheapCore, 'clipart kites'); assert.equal(m.B.score, 3);
  assert.equal(m.winner, 'B', 'the uncapped, cleaner page wins'); assert.equal(m.bothWeak, false);
});

test('polish record --cheap, move record --cheap and progress bar --cheap cap at 2 and say why', () => {
  const d = tmp(); const page = join(d, 'index.html'); writeFileSync(page, '<p>x</p>');
  const { state } = recordVersion(d, { file: page, score: 4, flaws: 'a|b|c', cheap: 'primitive 3D kayak' });
  const v = state.versions.at(-1);
  assert.equal(v.score, 2); assert.equal(v.cheap, 'primitive 3D kayak'); assert.equal(v.judged, 4); assert.match(v.flaws[0], /cheap core material/);
  assert.equal(readPolish(d).versions[0].score, 2);
  startProgress(d, { lane: 'new', request: 'kayak launch page', now: at(0) });
  addBar(d, { score: 5, cheap: 'recoloured stock photo of the farm', now: at(5) });
  const b = readProgress(d).bars.at(-1);
  assert.equal(b.score, 2); assert.match(b.gap, /cheap core material/);
  startMove(d, { name: 'unfold', what: 'the kayak unfolds on scroll', scratch: 'no library pattern unfolds a folding boat', now: at(6) });
  const mv = recordMove(d, { file: 'm.html', score: 5, flaws: 'fine tuning', cheap: 'hull is a plastic banana', now: at(8) });
  assert.equal(mv.status, 'iterate'); assert.equal(mv.best.score, 2);
});

test('cli: polish record --cheap prints the cap', () => {
  const d = tmp(); const page = join(d, 'index.html'); writeFileSync(page, '<p>x</p>');
  const r = spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), 'polish', 'record', '--project', d, '--file', page, '--score', '4', '--flaws', 'a|b|c', '--cheap', 'clipart fruit'], { encoding: 'utf8' });
  assert.match(r.stdout, /recorded at 2 \(capped from 4: cheap core material, clipart fruit\)/);
});

test('uncappedAtEqual: only at an equal score, only capped against uncapped', () => {
  assert.equal(uncappedAtEqual({ score: 2, capped: true }, { score: 2 }), 'B');
  assert.equal(uncappedAtEqual({ score: 2 }, { score: 2, cheapCore: 'stand-in photo of a harbour' }), 'A');
  assert.equal(uncappedAtEqual({ score: 2, cheapCore: 'none' }, { score: 2 }), null);
  assert.equal(uncappedAtEqual({ score: 2, capped: true }, { score: 2, capped: true }), null);
  assert.equal(uncappedAtEqual({ score: 2, capped: true }, { score: 3 }), null);
});

test('mergeOrders: equal merged scores are a tie, even when both orders pick the same page', () => {
  const first = { case: 'c', winner: 'A', note: 'n', A: side(3), B: side(3) };
  const swapped = { case: 'c', winner: 'B', note: 'n', A: side(3), B: side(3) }; // its B is the key's A
  const m = mergeOrders(first, swapped);
  assert.equal(m.A.score, 3); assert.equal(m.B.score, 3); assert.equal(m.winner, 'tie');
});

test('mergeOrders: at an equal merged score the uncapped page wins (round 10, 02)', () => {
  const first = { case: 'c', winner: 'A', note: 'n', A: side(2), B: side(3, 'hull is a plastic banana') };
  const swapped = { case: 'c', winner: 'A', note: 'n', A: side(3), B: side(2) }; // its A is the key's B
  const m = mergeOrders(first, swapped);
  assert.equal(m.A.score, 2); assert.equal(m.B.score, 2); assert.equal(m.winner, 'A'); assert.equal(m.bothWeak, true);
  const r = mergeOrders({ ...first, winner: 'B' }, { ...swapped, winner: 'A' });
  assert.equal(r.winner, 'A', 'agreeing on the capped page does not beat the rule');
});

test('judgeToAi: one order at an equal score sends a capped winner to the uncapped page', () => {
  const ai = judgeToAi({ winner: 'A', A: side(3, 'faked photo of the founder'), B: side(2) });
  assert.equal(ai.A.score, 2); assert.equal(ai.winner, 'B');
  const real = judgeToAi({ winner: 'A', A: side(4, ''), B: side(3) });
  assert.equal(real.winner, 'A', 'real photos with one grade are not flagged, so nothing changes');
});
