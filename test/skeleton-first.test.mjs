// Owner direction (2026-12-05): narrow and deep. Landing and editorial pages start from the best-fitting rated
// whole-page skeleton, adapted; every section from rated stock or judged 5+; the page passes only when every
// stretch scores 5+ at 1440, 1024 and 390 on a fresh judge, and a stretch under 5 is rebuilt from stock, never
// overridden. More time (60 min plan), real minutes reported.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startProgress, startSkeleton, recordStretches, parseStretch, addOverride, addProgress, verifyProgress, readProgress, formatProgress, STRETCH_PASS, REQUIRED_GATES } from '../scripts/lib/progress.mjs';
import { pageKind, budgetFor, planFor } from '../scripts/lib/timebudget.mjs';
import { pickSource, pickPatterns, roleOf, skeletonKind, loadPatterns } from '../scripts/lib/patterns.mjs';
import { judgeBrief } from '../scripts/lib/judgebrief.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'apollo-sk-'));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', cwd, env: process.env });
const at = (m) => new Date(Date.parse('2026-12-05T10:00:00.000Z') + m * 60000).toISOString();
// a library copy with two skeletons (one landing, one editorial) made from existing pattern folders
function libWithSkeletons() {
  const d = tmp(); const lib = join(d, 'lib');
  cpSync(join(root, 'skills/screens/patterns'), lib, { recursive: true });
  const mk = (src, name, extra) => {
    cpSync(join(lib, src), join(lib, name), { recursive: true });
    const f = join(lib, name, 'pattern.json'); const m = JSON.parse(readFileSync(f, 'utf8'));
    Object.assign(m, { name, family: 'skeletons', rating: { by: 'judge', score: 5, scale: 7, status: 'kept' } }, extra);
    writeFileSync(f, JSON.stringify(m));
  };
  mk('product-shelf', 'skeleton-product-launch', { slots: ['skeleton-product-launch'], types: ['landing'], tags: ['product launch', 'ceramics', 'shop'] });
  mk('atlas-pacing', 'skeleton-editorial-longread', { slots: ['skeleton-editorial-longread'], types: ['editorial'], tags: ['long read', 'scroll story'] });
  mk('panel-stack', 'skeleton-portfolio-draft', { slots: ['skeleton-portfolio'], types: ['portfolio'], rating: { by: 'judge', score: 4, scale: 7, status: 'candidate' } });
  return { d, lib };
}

test('page kinds and the 60-minute plan: landing and editorial types only', () => {
  assert.equal(pageKind('landing'), 'landing'); assert.equal(pageKind('product'), 'landing'); assert.equal(pageKind('brand'), 'landing');
  assert.equal(pageKind('editorial'), 'editorial'); assert.equal(pageKind('portfolio'), 'editorial');
  assert.equal(pageKind('dashboard'), null); assert.equal(pageKind(undefined), null);
  assert.equal(budgetFor('New', { kind: 'landing' }), 60); assert.equal(budgetFor('New', {}), 40);
  assert.ok(planFor('New', { kind: 'editorial' }).some(([s]) => s === 'stretches'));
  const d = tmp();
  const s = startProgress(d, { lane: 'new', request: 'a dripper page', type: 'product', now: at(0) });
  assert.equal(s.kind, 'landing'); assert.equal(s.budgetMin, 60);
  assert.equal(startProgress(tmp(), { lane: 'new', request: 'a settings screen', type: 'settings' }).kind, undefined);
});

test('skeletons: role from the factory family, kind from types/slots, pick --skeleton lists rated ones of the kind, pick --brief skips them', () => {
  const { lib } = libWithSkeletons();
  const all = loadPatterns(lib);
  const sk = all.find((p) => p.name === 'skeleton-product-launch');
  assert.equal(roleOf(sk), 'skeleton'); assert.equal(skeletonKind(sk), 'landing');
  assert.equal(skeletonKind(all.find((p) => p.name === 'skeleton-editorial-longread')), 'editorial');
  const landing = pickSource('a ceramics product launch', { role: 'skeleton', type: 'product', dir: lib });
  assert.deepEqual(landing.map((x) => x.name), ['skeleton-product-launch']);
  assert.ok(landing.skipped.some((x) => x.name === 'skeleton-editorial-longread' && /editorial skeleton/.test(x.why)));
  const ed = pickSource('', { role: 'skeleton', type: 'portfolio', dir: lib });
  assert.deepEqual(ed.map((x) => x.name), ['skeleton-editorial-longread'], 'a judge-4 candidate skeleton is not a start');
  assert.ok(!pickSource('a scroll story', { dir: lib }).some((x) => x.role === 'skeleton'), 'a skeleton is not a move source');
  const picks = pickPatterns('a ceramics product launch shop', { type: 'product', dir: lib });
  assert.ok(!picks.some((x) => x.name.startsWith('skeleton-')));
  const r = cli(tmp(), 'patterns', 'pick', '--skeleton', '--brief', 'ceramics launch', '--type', 'landing', '--dir', lib);
  assert.equal(r.status, 0); assert.match(r.stdout, /skeleton-product-launch/); assert.match(r.stdout, /skeleton start --from <name>/);
  assert.match(cli(tmp(), 'patterns', 'pick', '--skeleton', '--type', 'landing').stdout, /No rated skeleton for landing/);
});

test('skeleton start: --from a rated skeleton of the kind; --none refused while the library has one', () => {
  const { lib } = libWithSkeletons();
  const d = tmp();
  cli(d, 'progress', 'start', '--lane', 'new', '--type', 'landing', '--request', 'a dripper landing page');
  assert.match(cli(d, 'skeleton', 'start', '--from', 'atlas-pacing', '--dir', lib).stderr, /not a whole-page skeleton/);
  assert.match(cli(d, 'skeleton', 'start', '--from', 'skeleton-editorial-longread', '--dir', lib).stderr, /editorial skeleton; this run is a landing page/);
  assert.match(cli(d, 'skeleton', 'start', '--from', 'skeleton-portfolio-draft', '--dir', lib).stderr, /rated 5 or kept at 4/);
  assert.match(cli(d, 'skeleton', 'start', '--none', 'I would rather build my own page', '--dir', lib).stderr, /never from scratch/);
  const ok = cli(d, 'skeleton', 'start', '--from', 'skeleton-product-launch', '--dir', lib);
  assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /5\+ at 1440, 1024 and 390/);
  assert.equal(readProgress(d).skeleton.name, 'skeleton-product-launch');
  // with no skeleton in the library, --none with a reason is recorded
  const e = tmp();
  cli(e, 'progress', 'start', '--lane', 'new', '--type', 'editorial', '--request', 'a long read');
  assert.equal(cli(e, 'skeleton', 'start', '--none', 'the library has no editorial skeleton yet').status, 0);
  assert.match(readProgress(e).gates.skeleton.result, /none in the library/);
});

test('stretches: three sizes per stretch, pass only at 5 everywhere, never overridden, verify needs skeleton + stretches (not joins)', () => {
  assert.deepEqual(parseStretch('hero (skeleton-product-launch)=5/5/4: crop').scores, { 1440: 5, 1024: 5, 390: 4 });
  assert.equal(parseStretch('footer=6/5/5').from, null);
  assert.throws(() => parseStretch('hero=5'), /1440\/1024\/390/);
  const d = tmp();
  startProgress(d, { lane: 'new', request: 'a dripper page', type: 'product', now: at(0) });
  startSkeleton(d, { from: { name: 'skeleton-product-launch', score: 5 }, now: at(3) });
  assert.throws(() => recordStretches(d, { stretches: ['hero=5/5/4'] }), /give its flaw/);
  let r = recordStretches(d, { file: 'index.html', stretches: ['hero (skeleton-product-launch)=5/5/4: the phone crop cuts the foot', 'shop (micro-motion)=5/5/5', 'footer (own)=6/5/5'], now: at(40) });
  assert.equal(r.weakest, 4); assert.deepEqual(r.weak.map((x) => x.name), ['hero']); assert.equal(STRETCH_PASS, 5);
  assert.throws(() => addOverride(d, { gate: 'stretches', finding: 'failed: hero', reason: 'the phone crop is a small thing nobody sees', now: at(41) }), /never overridden.*stock/);
  assert.throws(() => addOverride(d, { gate: 'self-judge', finding: 'hero crop on the phone', reason: 'the phone crop is a small thing nobody sees', now: at(41) }), /never overridden/);
  addProgress(d, { phase: 'gates', gates: ['lint=passed', 'render=passed', 'first-screen=passed', 'density=passed', 'finish=passed', 'mount=passed', 'self-judge=score 5; flaws: crop', 'move=passed (score 5)'], now: at(42) });
  let v = verifyProgress(d);
  assert.ok(v.some((x) => x.rule === 'stretch-under-5' && !x.note), JSON.stringify(v));
  assert.ok(!v.some((x) => /joins has no recorded result/.test(x.detail)), 'stretches replace joins on these pages');
  r = recordStretches(d, { file: 'index.html', stretches: ['hero (skeleton-product-launch)=5/5/5', 'shop (micro-motion)=5/5/5', 'footer (own)=6/5/5'], now: at(50) });
  assert.equal(r.round, 2); assert.deepEqual(r.weak, []);
  v = verifyProgress(d);
  assert.deepEqual(v.filter((x) => !x.note).map((x) => x.rule), [], JSON.stringify(v));
  assert.match(formatProgress(readProgress(d), at(51)), /## Stretches \(round 2, weakest 5[\s\S]*hero \(skeleton-product-launch\): 5\/5\/5/);
  // a page with no kind keeps joins and does not need stretches
  const e = tmp(); startProgress(e, { lane: 'new', request: 'an app', type: 'settings' });
  const ve = verifyProgress(e).map((x) => x.detail).join('\n');
  assert.match(ve, /joins has no recorded result/); assert.doesNotMatch(ve, /stretches has no/);
  assert.deepEqual(REQUIRED_GATES.New.includes('stretches'), false);
});

test('stretches CLI exit 1 under 5, PASS at 5; judge-brief has a Stretches mode at three sizes', () => {
  const d = tmp();
  cli(d, 'progress', 'start', '--lane', 'new', '--type', 'editorial', '--request', 'a long read');
  const a = cli(d, 'stretches', 'record', '--file', 'index.html', '--stretch', 'opening (own)=5/4/3: type cramped at 390');
  assert.equal(a.status, 1); assert.match(a.stdout, /FAIL stretch-under-5: opening 5\/4\/3/);
  const b = cli(d, 'stretches', 'record', '--file', 'index.html', '--stretch', 'opening (own)=5/5/5');
  assert.equal(b.status, 0); assert.match(b.stdout, /^PASS stretches round 2/m);
  writeFileSync(join(d, 'index.html'), '<html></html>');
  const t = judgeBrief({ mode: 'stretches', page: join(d, 'index.html'), request: 'a long read', task: 'read to the end', out: join(tmp(), 'j') });
  assert.match(t, /Stretches mode/); assert.match(t, /first screen included/); assert.match(t, /1440, 1024 and 390/); assert.match(t, /judge-stretches\.json/);
});

test('docs: skeleton first, the done rule, 60-minute plan, Stretches mode', () => {
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const lane = read('skills/director/references/lanes/new.md');
  for (const re of [/## 3a\. Skeleton first/, /patterns pick --skeleton/, /skeleton start --from/, /## 7d\. Stretches: the done rule/, /never overridden/, /stretches record/]) assert.match(lane, re);
  assert.match(read('agents/judge.md'), /## Stretches mode/);
  assert.match(read('skills/director/references/time.md'), /stretches judged 46 · rebuild from stock 58 · hand-over 60/);
  assert.match(read('skills/director/references/gates.md'), /## Stretches \(landing and editorial pages\)/);
  assert.match(read('skills/director/references/compose.md'), /start from a skeleton/);
});

test('proof v4 control fixes: density knows the skeleton-first kinds; verify finds build files relative to the project folder', async () => {
  const { resolveType } = await import('../scripts/lib/density.mjs');
  const { PAGE_KINDS } = await import('../scripts/lib/timebudget.mjs');
  for (const [kind, types] of Object.entries(PAGE_KINDS)) for (const t of types) {
    const r = resolveType(t);
    assert.ok(r === kind || (kind === 'landing' && r === 'product') || (kind === 'editorial' && r === 'portfolio'), `${t} -> ${r}`);
  }
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { startProgress, verifyProgress } = await import('../scripts/lib/progress.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'vfiles-'));
  startProgress(dir, { lane: 'New', request: 'a brand page', type: 'brand' });
  writeFileSync(join(dir, 'index.html'), '<p>x</p>');
  const f = verifyProgress(dir, { files: ['index.html'] });
  assert.ok(!f.some((x) => x.rule === 'file-missing'), JSON.stringify(f));
  assert.ok(verifyProgress(dir, { files: ['nope.html'] }).some((x) => x.rule === 'file-missing'));
  const missing = f.filter((x) => x.rule === 'gate-missing').map((x) => x.detail.split(' ')[0]);
  assert.ok(!missing.includes('self-judge') && !missing.includes('joins') && missing.includes('stretches') && missing.includes('skeleton'), missing.join(','));
});
