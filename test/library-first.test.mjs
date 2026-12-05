// Compose proof v3 decisions (2026-12-05): the core move starts from a library pattern rated 5 (or kept at 4), the
// library is whatever is in it (new folders picked at once, no names by hand), a join under 3 is never overridden
// (rebuilt from a section pattern or cut), and every judge in the job is fresh-context (judge-brief).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startProgress, startMove, recordMove, moveVerdict, recordJoins, addOverride, ProgressError, JOIN_FLOOR } from '../scripts/lib/progress.mjs';
import { pickSource, pickPatterns, admitted, adaptable, roleOf, loadPatterns, validatePattern } from '../scripts/lib/patterns.mjs';
import { judgeBrief } from '../scripts/lib/judgebrief.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-lf-'));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', cwd, env: process.env });
const at = (m) => new Date(Date.parse('2026-12-05T10:00:00.000Z') + m * 60000).toISOString();
const libCopy = () => { const d = tmp(); const lib = join(d, 'lib'); cpSync(join(root, 'skills/screens/patterns'), lib, { recursive: true }); return { d, lib }; };
const setRating = (lib, name, rating, layout) => { const f = join(lib, name, 'pattern.json'); const m = JSON.parse(readFileSync(f, 'utf8')); m.rating = rating; if (layout) Object.assign(m.contract.layout, layout); writeFileSync(f, JSON.stringify(m)); };

test('admitted and adaptable: rater kept, judge 5+ admitted, a judge 4 is a candidate; sources are 5 or kept 4', () => {
  assert.ok(admitted({ rating: { by: 'rater', score: 4, status: 'kept' } }));
  assert.ok(admitted({ rating: { by: 'judge', score: 5, status: 'offered' } }));
  assert.ok(admitted({ rating: { by: 'judge', score: 5, status: 'admitted' } }));
  assert.ok(!admitted({ rating: { by: 'judge', score: 4, status: 'candidate' } }));
  assert.ok(!admitted({ rating: { by: 'rater', score: 6, status: 'rejected' } }));
  assert.ok(adaptable({ rating: { score: 5, status: 'offered' } }));
  assert.ok(adaptable({ rating: { score: 4, status: 'kept' } }));
  assert.ok(!adaptable({ rating: { score: 4, status: 'candidate' } }));
  assert.ok(!adaptable({ rating: { score: 5, status: 'kept' }, noAutoPick: 'x' }));
});

test('pick --move lists every adaptable move pattern, fit first; candidates left out with why; product UI quiet only', () => {
  const list = pickSource('the route and the light changing through the day, a scroll story');
  assert.ok(list.length >= 5);
  assert.ok(list.every((x) => x.role === 'move' || x.role === 'first-screen'));
  assert.ok(list.every((x) => x.rating >= 5 || x.status === 'kept'));
  assert.ok(list[0].score > 0 && list[0].score >= list[list.length - 1].score);
  assert.ok(list.skipped.some((x) => x.name === 'section-transitions' && /rated 5 or kept at 4/.test(x.why)));
  assert.ok(!list.some((x) => x.name === 'micro-motion'), 'a quiet pattern is a section, not a move');
  const ui = pickSource('a settings screen', { type: 'settings' });
  assert.ok(ui.every((x) => loadPatterns().find((p) => p.name === x.name).meta.contract.layout.productUi));
  const sec = pickSource('the shop list and add to bag', { role: 'section' });
  assert.ok(sec.some((x) => x.name === 'product-shelf') && sec.some((x) => x.name === 'micro-motion'));
  assert.ok(sec.every((x) => x.role === 'section'));
});

test('the library is whatever is in it: a new folder a judge admitted at 5 is a move source and picked at once; role from layout.role', () => {
  const { lib } = libCopy();
  cpSync(join(lib, 'object-morph'), join(lib, 'tide-route'), { recursive: true });
  const f = join(lib, 'tide-route', 'pattern.json'); const m = JSON.parse(readFileSync(f, 'utf8'));
  Object.assign(m, { name: 'tide-route', tags: ['ferry route', 'mail boat'], rating: { by: 'judge', score: 5, status: 'admitted' } }); m.contract.layout.role = 'move'; writeFileSync(f, JSON.stringify(m));
  const list = pickSource('the mail boat crosses on its ferry route', { dir: lib });
  assert.equal(list[0].name, 'tide-route');
  assert.equal(roleOf(loadPatterns(lib).find((p) => p.name === 'tide-route')), 'move');
  assert.ok(pickPatterns('a mail boat on its ferry route', { dir: lib }).some((x) => x.name === 'tide-route'));
  const v = validatePattern(loadPatterns(lib).find((p) => p.name === 'tide-route'));
  assert.ok(!v.some((x) => /rating/.test(x)), `admitted is a valid status: ${v.join('; ')}`);
  setRating(lib, 'product-shelf', { by: 'rater', score: 5, status: 'kept' }, { role: 'section', signature: true });
  assert.equal(roleOf(loadPatterns(lib).find((p) => p.name === 'product-shelf')), 'section');
  // product-UI messages name the quiet patterns from the library, not by hand
  setRating(lib, 'micro-motion', { by: 'rater', score: 4, status: 'kept' }, { productUi: false });
  const picks = pickPatterns('a settings screen with a scroll story', { type: 'settings', dir: lib });
  assert.ok(picks.skipped.some((x) => /quiet patterns \(panel-stack\)/.test(x.why)), picks.skipped.map((x) => x.why).join('\n'));
});

test('move start: --from a library source or --scratch with a reason; the verdict advises adapting the source', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'island mail boat story', now: at(0) });
  assert.throws(() => startMove(d, { name: 'route-light', what: 'the route and the light', now: at(2) }), /--from <pattern>/);
  assert.throws(() => startMove(d, { name: 'route-light', what: 'x', scratch: 'none', now: at(2) }), /in a sentence/);
  startMove(d, { name: 'route-light', what: 'the route and the light', from: { name: 'atlas-pacing', status: 'kept', score: 5 }, now: at(2) });
  let v = recordMove(d, { file: 'm1.html', score: 4, flaws: 'the light is a crossfade|boat small', now: at(6) });
  assert.match(v.advice, /adapting atlas-pacing/);
  v = recordMove(d, { file: 'm2.html', score: 4, flaws: 'the light is still a crossfade|wake', now: at(9) });
  assert.match(v.advice, /go back to how atlas-pacing does it/);
  assert.match(moveVerdict({ from: { name: 'atlas-pacing' }, startedAt: at(0), tries: [{ file: 'a', score: 4, flaws: ['lag'] }] }, { now: at(13) }).advice, /fall back to atlas-pacing adapted plainly/);
  v = recordMove(d, { file: 'm3.html', score: 5, flaws: '', now: at(11) });
  assert.match(v.advice, /only if it became a new move, not a re-skin/);
  // CLI: unknown or not adaptable sources refused; a source is recorded
  const c = tmp();
  cli(c, 'progress', 'start', '--lane', 'new', '--request', 'a dripper page');
  assert.equal(cli(c, 'move', 'start', '--name', 'g', '--what', 'glaze', '--from', 'nope').status, 2);
  assert.match(cli(c, 'move', 'start', '--name', 'g', '--what', 'glaze', '--from', 'section-transitions').stderr, /rated 5 or kept at 4/);
  const ok = cli(c, 'move', 'start', '--name', 'g', '--what', 'the glaze changes', '--from', 'object-morph');
  assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /started from object-morph \(kept 5\)/);
  assert.match(cli(c, 'move', 'show').stdout, /\(from object-morph\)/);
  const pk = cli(c, 'patterns', 'pick', '--move', 'the glaze changes on a ceramic dripper');
  assert.equal(pk.status, 0); assert.match(pk.stdout, /move start --from <name>/);
  assert.match(cli(c, 'patterns', 'pick', '--section', 'the shop list').stdout, /never overridden/);
});

test('a join under 3 is never overridden: rebuilt from a library section pattern or cut; at 3 a written override still works', () => {
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'a dripper page', now: at(0) });
  recordJoins(d, { file: 'p.html', stretches: ['shop=2: three stock cards', 'footer=4'], now: at(30) });
  assert.equal(JOIN_FLOOR, 3);
  assert.throws(() => addOverride(d, { gate: 'joins', finding: 'failed: shop 2', reason: 'the shop is plain on purpose for this brand', now: at(31) }), /never overridden.*patterns pick --section/);
  assert.throws(() => addOverride(d, { gate: 'self-judge', finding: 'the shop section is three stock cards', reason: 'there was no time left for the shop', now: at(31) }), /never overridden/);
  recordJoins(d, { file: 'p.html', stretches: ['shop=3: plain cards in the page type', 'footer=4'], now: at(33) });
  addOverride(d, { gate: 'joins', finding: 'failed: shop 3', reason: 'out of budget; handed over with the shop named as the weakest stretch', now: at(34) });
  const r = cli(d, 'joins', 'record', '--stretch', 'shop=2: three stock cards');
  assert.match(r.stdout, /patterns pick --section/);
});

test('judge-brief: page, request and core task only, output outside the build, no history', () => {
  const d = tmp();
  writeFileSync(join(d, 'index.html'), '<html></html>');
  const t = judgeBrief({ mode: 'solo', page: join(d, 'index.html'), request: 'a dripper shop page', task: 'pick a glaze and size, add to bag', out: join(tmpdir(), 'jb-x') });
  assert.match(t, /Solo mode/); assert.match(t, /Request: a dripper shop page/); assert.match(t, /judge-solo\.json/);
  assert.match(t, /not REPORT\.md, PROGRESS\.md, \.design\//);
  assert.doesNotMatch(t, /score \d|polish loop|try \d/i);
  assert.throws(() => judgeBrief({ mode: 'solo', page: join(d, 'index.html'), request: 'r', task: 't', out: join(d, 'judge') }), /outside the build/);
  assert.throws(() => judgeBrief({ mode: 'pick', page: 'p', request: 'r', task: 't', out: 'o' }), /--mode/);
  assert.match(judgeBrief({ mode: 'move', page: join(d, 'index.html'), request: 'r', task: 't', out: join(tmpdir(), 'jb-y') }), /Move mode[\s\S]*judge-move\.json[\s\S]*--motion/);
  assert.match(judgeBrief({ mode: 'joins', page: join(d, 'index.html'), request: 'r', task: 't', out: join(tmpdir(), 'jb-z'), stretches: ['shop', 'footer'] }), /shop, footer/);
  const o = join(tmp(), 'j');
  const r = cli(d, 'judge-brief', '--mode', 'solo', '--page', 'index.html', '--request', 'a page', '--task', 'book', '--out', o);
  assert.equal(r.status, 0, r.stderr); assert.ok(existsSync(join(o, 'BRIEF.md')));
});

test('docs: library-first move, parallel builder at minute 2, fresh judges, joins under 3, no hand-named library', () => {
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const lane = read('skills/director/references/lanes/new.md');
  for (const re of [/patterns pick --move/, /--from <pattern>/, /--scratch/, /minute 2/, /judge-brief/, /fresh-context/, /patterns pick --section/, /under \*\*3\*\* is never overridden/]) assert.match(lane, re);
  assert.match(read('skills/director/references/gates.md'), /Fresh context, every time/);
  assert.match(read('skills/director/references/time.md'), /parallel move builder starts it at minute 2/);
  assert.match(read('agents/judge.md'), /You are a fresh judge/);
  for (const f of ['skills/director/references/compose.md', 'skills/director/references/lanes/new.md', 'skills/director/references/lanes/refine.md', 'skills/director/SKILL.md', 'skills/screens/SKILL.md', 'agents/screens.md']) {
    assert.doesNotMatch(read(f), /`micro-motion` or `panel-stack`|`opening-2s`, `hero-3d-objects` and `painted-canvas-ui` own it/, f);
  }
  assert.doesNotMatch(read('scripts/lib/patterns.mjs'), /quiet patterns \(micro-motion, panel-stack\)/);
});
