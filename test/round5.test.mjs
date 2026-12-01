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
