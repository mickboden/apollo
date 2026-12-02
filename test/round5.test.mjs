// Round-5 fixes: overused faces, structural change for Refine, a stale bar verdict, and the docs that
// carry the round-4 lessons. The scroll, finish and density gates have their own test files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintFiles, loadRules } from '../scripts/lib/slop/lint.mjs';
import { BASE_DIALS } from '../scripts/lib/profiles.mjs';
import { overusedFaces, isOverusedFace, checkDirection, checkBuild, parseDirection, OVERUSED_FACES } from '../scripts/lib/style.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'apollo-r5-'));
const write = (name, content) => { const p = join(tmp, name); writeFileSync(p, content); return p; };
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();

test('overused faces: the playbook list, Inter only as display, exceptions written next to the face', () => {
  const playbook = readFileSync(join(here, '../skills/screens/reference/new-work.md'), 'utf8');
  for (const f of OVERUSED_FACES) assert.match(playbook, new RegExp(f === 'Inter' ? 'Inter-as-display' : f), f);
  assert.deepEqual(overusedFaces('Newsreader for display, Public Sans for body'), ['Newsreader']);
  assert.deepEqual(overusedFaces('Inter for body and UI'), []);
  assert.deepEqual(overusedFaces('Inter Display for the headline'), ['Inter']);
  assert.ok(isOverusedFace('space grotesk') && isOverusedFace('fraunces') && !isOverusedFace('young serif'));
  const lawfirm = parseDirection(readFileSync(join(here, 'fixtures/style/directions/lawfirm.md'), 'utf8'));
  assert.deepEqual(checkDirection(lawfirm), []);
  const picked = { ...lawfirm, TYPE: 'Fraunces for the display line, Public Sans for body' };
  assert.deepEqual(rules(checkDirection(picked)), ['direction-overused-face']);
  assert.deepEqual(checkDirection({ ...picked, TYPE: 'Fraunces for the display line: the brand already uses it on its shopfront and letterhead' }), [], 'a brand that uses one keeps it');
  const build = { ground: 'light', dark: 0, light: 1, display: 'fraunces', twoToneCount: 0 };
  assert.deepEqual(rules(checkBuild(build, picked)), ['overused-face']);
  assert.deepEqual(rules(checkBuild({ ...build, display: 'young serif' }, { ...picked, TYPE: 'Young Serif display' })), []);
});

test('lint overused-font: CSS, Google Fonts links and JS styles warn; other faces stay quiet', () => {
  const calm = { ...BASE_DIALS };
  const f = lintFiles([write('a.css', 'h1 { font-family: "Space Grotesk", sans-serif; }\nbody { font-family: "Source Serif 4", serif; }'), write('b.html', '<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&display=swap" rel="stylesheet">'), write('c.jsx', "const s = { fontFamily: 'DM Sans' };")], { dials: calm }).filter((x) => x.rule === 'overused-font');
  assert.equal(f.length, 3, JSON.stringify(f));
  assert.ok(f.every((x) => x.severity === 'warn'));
  assert.equal(loadRules().find((r) => r.id === 'overused-font').detect, 'both');
  for (const id of ['half-working-motion', 'three-d-below-bar', 'reskin-refine', 'unearned-scale', 'sloppy-detail']) assert.equal(loadRules().find((r) => r.id === id)?.detect, 'critic', id);
});

// --- change --structure: a Refine that keeps the before's skeleton is a reskin --------------------
import { spawnSync } from 'node:child_process';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { compareSkeletons, RESKIN } from '../scripts/lib/structure.mjs';
const skipChrome = findChrome(process.env) ? false : 'Chrome not installed';
const cliRun = (...a) => spawnSync(process.execPath, [join(here, '../scripts/cli.mjs'), ...a], { encoding: 'utf8' });
const SX = join(here, 'fixtures/structure');
const secs = (...kinds) => kinds.map((kind) => ({ kind }));

test('compareSkeletons: same kinds in the same order between opening and footer is a reskin; merged, reordered and new bands pass', () => {
  const before = secs('text', 'cards', 'table', 'quotes', 'form', 'text');
  assert.deepEqual(rules(compareSkeletons(before, secs('split', 'cards', 'table', 'quotes', 'form', 'text')).findings), ['reskin', 'reskin-cards']);
  // Round 4's Refine: services merged into the price list, a full-bleed photo band added, the rest in the old order: still 3 of 4.
  const r4 = compareSkeletons(secs('text', 'table', 'table', 'quotes', 'form', 'text'), secs('split', 'table', 'bleed', 'quotes', 'form', 'table'));
  assert.ok(r4.share >= RESKIN && rules(r4.findings).includes('reskin'), JSON.stringify(r4));
  assert.deepEqual(compareSkeletons(before, secs('form', 'bleed', 'text', 'text')).findings, []);
  assert.deepEqual(compareSkeletons(secs('text', 'form', 'text'), secs('text', 'form', 'text')).findings, [], 'too few sections to judge');
});

test('cli change --structure: a recoloured copy on the old skeleton fails as a reskin; a re-derived layout passes', { skip: skipChrome, timeout: 60000 }, () => {
  const reskin = cliRun('change', join(SX, 'before.html'), join(SX, 'reskin.html'), '--structure');
  assert.equal(reskin.status, 1, reskin.stdout + reskin.stderr);
  assert.match(reskin.stdout, /FAIL reskin:/);
  const ok = cliRun('change', join(SX, 'before.html'), join(SX, 'redesign.html'), '--structure', '--weak');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /skeleton cards · table · quotes · form → bleed;/);
  assert.equal(cliRun('change', 'https://example.invalid/a', join(SX, 'redesign.html')).status, 2, 'URLs need --structure');
});

const doc5 = (p) => readFileSync(join(here, '..', p), 'utf8');
const REF5 = 'skills/director/references/';

test('round-5 docs: gates name finish, scroll, change --structure, a second craft loop for a concrete gap, and progress verify', () => {
  const g = doc5(REF5 + 'gates.md');
  for (const s of ['cli.mjs finish ', 'cli.mjs scroll ', '--structure', '`reskin`', 'second craft loop only when the remaining gap is concrete', 'Re-run the bar after every change', 'cli.mjs progress verify', '## Before hand-over']) assert.ok(g.includes(s), `gates: ${s}`);
  const s = doc5('skills/director/SKILL.md');
  assert.match(s, /progress verify/);
  assert.match(s, /references\/three-d\.md/);
  assert.match(doc5(REF5 + 'lanes/refine.md'), /--structure[\s\S]*Worked example/);
  assert.match(doc5(REF5 + 'lanes/refine.md'), /Re-derive, don't tidy/);
  assert.match(doc5(REF5 + 'lanes/new.md'), /cli\.mjs scroll/);
  assert.match(doc5(REF5 + 'finish.md'), /cli\.mjs finish/);
  assert.match(doc5('README.md'), /`scroll <url or \.html>`[\s\S]*`progress verify/);
});

test('round-5 docs: motion works everywhere or not at all; 3D looks real or is not the hero; size follows importance', () => {
  const m = doc5(REF5 + 'motion-standard.md');
  assert.match(m, /## Works everywhere or not at all/);
  assert.match(m, /smaller idea done perfectly/);
  const t = doc5(REF5 + 'three-d.md');
  for (const s of ['HDR', 'material maps', 'Silhouette', 'against a photo', 'Fallback', 'samples or careful synthesis', 'three-d-below-bar']) assert.ok(t.includes(s), `three-d: ${s}`);
  assert.match(doc5(REF5 + 'core-task.md'), /## Size follows importance[\s\S]*oversized-media/);
  assert.match(doc5(REF5 + 'imagery.md'), /Real photographs for physical products/);
});

test('round-5 calibration and critics: rater scale, no narrow verdicts, sloppiness and half-working motion fail', () => {
  const k = doc5(REF5 + 'bar/calibration.md');
  for (const s of ['Round 4', 'Round 5', 'The rater\'s scale: 1–7', 'Pass is 6 or 7 only', '4 that did not ship → 5', '4, ships', 'half-working-motion', 'unearned-scale', 'reskin-refine', 'three-d-below-bar', 'typical AI generated', 'no "narrow" fail']) assert.ok(k.includes(s), `calibration: ${s}`);
  const b = doc5('agents/critic-bar.md');
  for (const s of ['**7** top tier', '**6** would ship', 'Pass is 6 or 7 only', 'no "narrow" fail', 'sloppy-detail', 'half-working-motion', 'cli.mjs scroll', 'three-d-below-bar', 'reskin-refine', 'score:']) assert.ok(b.includes(s), `critic-bar: ${s}`);
  assert.match(doc5('agents/critic-motion.md'), /contact sheet[\s\S]*half-working-motion/);
  assert.doesNotMatch(k + b, /\bowner\b/i, 'package says the rater');
});
