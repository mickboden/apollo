import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPatterns, PATTERNS_DIR } from '../scripts/lib/patterns.mjs';
import { coverage, factoryProblems, parsePresets, promote, recordJudge, scaffold } from '../scripts/lib/factory.mjs';
import { admitDecision, ADMIT_BASE, calibrate, novelty, offerFromJob, pickSpotChecks, principlesMarkdown, scoutAdd, scoutRank, whyItWorks } from '../scripts/lib/admit.mjs';
import { galleryData, galleryHtml, parseGalleryExport } from '../evals/lib/pattern-gallery.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIB = join(root, 'test', 'fixtures', 'patterns', 'lib');
const tmp = (p) => mkdtempSync(join(tmpdir(), p));
const cfg = { ...ADMIT_BASE, history: [] };

// A staged copy of the fixture pattern under a new name, with presets, a family/slot and a Why it works section.
function staged(dir, name = 'tide-copy', extra = {}) {
  cpSync(join(LIB, 'tide-wipe'), join(dir, name), { recursive: true });
  const pj = join(dir, name, 'pattern.json');
  const m = JSON.parse(readFileSync(pj, 'utf8'));
  Object.assign(m, { name, family: 'scroll', slots: ['route-scroll'], presets: [{ id: 'a', label: 'A', theme: 'light', brief: 'calm' }, { id: 'b', label: 'B', theme: 'dark', brief: 'loud' }] }, extra);
  writeFileSync(pj, JSON.stringify(m, null, 2));
  const html = readFileSync(join(dir, name, 'demo.html'), 'utf8').replace(/data-pattern="tide-wipe"/, `data-pattern="${name}"`);
  writeFileSync(join(dir, name, 'demo.html'), html);
  const rp = join(dir, name, 'README.md');
  writeFileSync(rp, readFileSync(rp, 'utf8') + '\n## Why it works\n- **Principle:** the tide is the transition.\n- **Surprise:** the wipe follows the water line.\n- **Generic version it avoids:** a cross-fade.\n');
  return loadPatterns(dir).find((p) => p.name === name);
}

test('factory: presets parse, scaffold has the Why it works section and fails the checklist until filled', () => {
  assert.deepEqual(parsePresets('x:light,y:dark').map((p) => p.theme), ['light', 'dark']);
  const d = tmp('fac-');
  const r = scaffold('test-move', { dir: d, family: 'sections', slot: 'faq-index', presets: 'one:light,two:dark' });
  assert.ok(existsSync(join(r.dir, 'demo.html')));
  const readme = readFileSync(join(r.dir, 'README.md'), 'utf8');
  assert.match(readme, /^## Why it works/m);
  const probs = factoryProblems(loadPatterns(d)[0]);
  assert.ok(probs.some((p) => /Why it works/.test(p)), 'placeholder principle does not count');
  assert.equal(whyItWorks('## Why it works\n- **Principle:** one material carries the page\n- **Surprise:** x\n').principle, 'one material carries the page');
});

test('admission: gates, generic, surprise, thresholds', () => {
  const d = tmp('adm-');
  const p = staged(d);
  const lib = [];
  assert.equal(admitDecision(p, { score: 6, surprise: 'x' }, { gates: { ok: false, problems: ['mount a'] }, lib, config: cfg }).status, 'dropped');
  const gen = admitDecision(p, { score: 5, surprise: 'x', aiLook: ['three equal cards'] }, { lib, config: cfg });
  assert.equal(gen.status, 'dropped'); assert.match(gen.reason, /generic/);
  const noSur = admitDecision(p, { score: 5, surprise: '' }, { lib, config: cfg });
  assert.equal(noSur.status, 'candidate'); assert.equal(noSur.score, 4, 'no surprise caps a 5 at 4');
  assert.equal(admitDecision(p, { score: 5, surprise: 'the wipe follows the water', aiLook: [] }, { lib, config: cfg }).status, 'kept');
  assert.equal(admitDecision(p, { score: 3, surprise: 'x' }, { lib, config: cfg }).status, 'dropped');
  assert.equal(admitDecision(p, { score: 5, surprise: 'x' }, { lib, config: { ...cfg, keptMin: 6, candidateMin: 5 } }).status, 'candidate', 'tightened thresholds');
});

test('novelty: a near copy of a library pattern merges as a variant; the real library has no close pairs', () => {
  const d = tmp('nov-');
  const p = staged(d);
  const libDir = tmp('nlib-'); cpSync(join(LIB, 'tide-wipe'), join(libDir, 'tide-wipe'), { recursive: true });
  const m = JSON.parse(readFileSync(join(libDir, 'tide-wipe', 'pattern.json'), 'utf8'));
  writeFileSync(join(libDir, 'tide-wipe', 'pattern.json'), JSON.stringify({ ...m, family: 'scroll', slots: ['route-scroll'] }));
  const n = novelty(p, { lib: loadPatterns(libDir) });
  assert.equal(n.variantOf, 'tide-wipe');
  assert.equal(admitDecision(p, { score: 5, surprise: 'x' }, { lib: loadPatterns(libDir), config: cfg }).status, 'variant');
  for (const q of loadPatterns(PATTERNS_DIR)) assert.equal(novelty(q).variantOf, null, `${q.name} is not a variant of another library pattern`);
});

test('record and promote: ledger lines, kept into the library, variant into the parent, dropped refused', () => {
  const d = tmp('rec-'), libDir = tmp('rlib-'), ledger = join(tmp('led-'), 'patterns.jsonl');
  const p = staged(d, 'tide-new');
  const jf = join(d, 'j.json');
  writeFileSync(jf, JSON.stringify({ score: 5, surprise: 'water line wipe', aiLook: [], note: 'fine tuning needed' }));
  const l = recordJudge(p, { file: jf, batch: 't', ledger, gates: { ok: true }, lib: [], config: cfg });
  assert.equal(l.status, 'kept'); assert.equal(l.admit, 'kept');
  const r = promote('tide-new', { from: d, to: libDir, batch: 't', ledger });
  assert.ok(existsSync(join(r.dst, 'pattern.json')));
  assert.deepEqual(r.problems, []);
  // the same pattern again under another name is a variant of the admitted one
  const q = staged(d, 'tide-again');
  const l2 = recordJudge(q, { file: jf, batch: 't', ledger, gates: { ok: true }, lib: loadPatterns(libDir), config: cfg });
  assert.equal(l2.admit, 'variant'); assert.equal(l2.variantOf, 'tide-new');
  const r2 = promote('tide-again', { from: d, to: libDir, batch: 't', ledger });
  assert.ok(existsSync(join(libDir, 'tide-new', 'variants', 'tide-again', 'demo.html')));
  assert.equal(JSON.parse(readFileSync(join(libDir, 'tide-new', 'pattern.json'), 'utf8')).variants[0].name, 'tide-again');
  assert.equal(r2.variantOf, 'tide-new');
  const z = staged(d, 'tide-low');
  writeFileSync(jf, JSON.stringify({ score: 3, flaws: ['cheap photo'] }));
  const l3 = recordJudge(z, { file: jf, batch: 't', ledger, gates: { ok: true }, lib: [], config: cfg });
  assert.equal(l3.status, 'dropped'); assert.match(l3.reason, /cheap photo/);
  assert.throws(() => promote('tide-low', { from: d, to: libDir, ledger }), /not admitted/);
  assert.equal(readFileSync(ledger, 'utf8').trim().split('\n').length, 5);
});

test('spot checks and calibration: seeded picks, kind judge tightens, rater demotes', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const s1 = pickSpotChecks(names, { n: 5, seed: '1', dropped: ['h'] });
  assert.equal(s1.length, 5); assert.deepEqual(s1, pickSpotChecks(names, { n: 5, seed: '1', dropped: ['h'] })); assert.ok(s1.includes('h'), 'one dropped pattern is checked');
  const fair = calibrate([{ name: 'x', score: 5, judge: 5 }, { name: 'y', score: 4, judge: 4 }], { config: cfg, lib: [], batch: '1' });
  assert.equal(fair.tightened, false); assert.equal(fair.keptMin, 5);
  const kind = calibrate([{ name: 'x', score: 4, judge: 5 }, { name: 'y', score: 3, judge: 5 }], { config: cfg, lib: [{ name: 'x', meta: { rating: { status: 'kept' } } }, { name: 'y', meta: { rating: { status: 'kept' } } }], batch: '1' });
  assert.equal(kind.offset, 1.5); assert.equal(kind.tightened, true); assert.equal(kind.keptMin, 6); assert.equal(kind.candidateMin, 5);
  assert.deepEqual(kind.demote.map((d) => [d.name, d.to]), [['x', 'candidate'], ['y', 'dropped']]);
});

test('scout queue: ranked by coverage gaps; a job move is offered only at 5 alone', () => {
  const q = { items: [] };
  scoutAdd(q, { move: 'year scrub', slot: 'year-scrub' });
  scoutAdd(q, { move: 'another grid scene', slot: 'grid-paced-scenes' });
  assert.equal(scoutAdd(q, { move: 'year scrub' }).added, false);
  const ranked = scoutRank(q, coverage());
  assert.equal(ranked[0].id, 'year-scrub', 'an open slot outranks a filled one');
  assert.equal(offerFromJob(q, { judge: { signature: { move: 'flock lifts', score: 4 } } }).offered, false);
  assert.equal(offerFromJob(q, { judge: { signature: { move: 'flock lifts', score: 5 } }, page: 'x.html' }).offered, true);
  assert.equal(q.items.at(-1).source.kind, 'job');
});

test('principles: every library pattern has a Why it works note and principles.md is current', () => {
  const r = principlesMarkdown(loadPatterns(PATTERNS_DIR));
  assert.deepEqual(r.missing, []);
  assert.match(r.md, /When no pattern fits: invent the move/);
  assert.equal(readFileSync(join(PATTERNS_DIR, 'principles.md'), 'utf8'), r.md, 'run patterns principles --write');
  for (const f of ['skills/director/references/compose.md', 'skills/director/references/lanes/new.md', 'skills/director/references/lanes/refine.md', 'skills/director/SKILL.md']) assert.match(readFileSync(join(root, f), 'utf8'), /principles\.md/, `${f} sends New/Refine to principles.md`);
  assert.match(readFileSync(join(root, 'agents/judge.md'), 'utf8'), /surprise/);
});

test('gallery: presets become views, judge pre-fill, spot checks first; unconfirmed blue scores parse as unconfirmed', () => {
  const d = tmp('gal-');
  const p = staged(d, 'tide-g', { judge: { score: 5, note: 'fine tuning needed', surprise: 'x' }, admit: { status: 'kept', reason: 'r' } });
  staged(d, 'tide-h');
  const data = galleryData({ dir: d, id: 't', spot: ['tide-h'] });
  assert.equal(data.patterns[0].name, 'tide-h', 'spot checks first');
  const g = data.patterns.find((x) => x.name === p.name);
  assert.deepEqual(g.presets.map((x) => x.id), ['a', 'b']);
  assert.equal(g.judge.score, 5);
  const html = galleryHtml(data);
  assert.match(html, /judge, not confirmed/); assert.match(html, /keysOf/);
  const v = parseGalleryExport('## tide-g\njudge: 5\nscore: 5 (judge, not confirmed)\nverdict: keep (judge, not confirmed)\ncomment:\n\n## tide-h\nspot: yes\njudge: 4\nscore: 3\nverdict: drop\ncomment: cheap\n');
  assert.equal(v['tide-g'].confirmed, false); assert.equal(v['tide-g'].judge, 5); assert.equal(v['tide-g'].verdict, 'keep');
  assert.equal(v['tide-h'].confirmed, undefined); assert.equal(v['tide-h'].score, 3);
});

test('taxonomy: families incl. product imagery and whole-page skeletons, unique slot ids', () => {
  const t = JSON.parse(readFileSync(join(PATTERNS_DIR, 'taxonomy.json'), 'utf8'));
  const ids = t.families.flatMap((f) => f.slots.map((s) => s.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(t.families.some((f) => f.id === 'skeletons' && f.slots.length >= 8));
  assert.ok(t.families.some((f) => f.id === 'product-imagery'));
  const cov = coverage();
  assert.ok(cov.total >= 100 && cov.filled >= 15);
});
