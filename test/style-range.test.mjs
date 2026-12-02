// Style range: Apollo has no house look. The style follows the prompt (the Direction), dark and the
// two-tone headline are toolbox treatments, and the CLI catches a house look in a build or a round.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { headlineTreatment, classifyGround, parseDirection, checkDirection, checkBuild, judgeVariety, readStyle, lightness } from '../scripts/lib/style.mjs';
import { BAR_TYPES, readBar, readTop, barFor, groundOf } from '../scripts/lib/bar.mjs';
import { loadRules } from '../scripts/lib/slop/lint.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const REF = join(ROOT, 'skills/director/references');
const FX = join(here, 'fixtures/style');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const skip = findChrome(process.env) ? false : 'Chrome not installed';
const cli = (args, opts = {}) => spawnSync(process.execPath, [join(ROOT, 'scripts/cli.mjs'), ...args], { encoding: 'utf8', ...opts });
const rules = (f) => [...new Set(f.map((x) => x.rule))].sort();

// --- pure helpers ------------------------------------------------------------------------------
const run = (chars, size, L, extra = {}) => ({ chars, size, weight: 500, L, chroma: 0, alpha: 1, ...extra });

test('headline treatment: ink then greyed out is two-tone; one tone, accents and weight splits are not', () => {
  assert.equal(headlineTreatment([run(20, 96, 8), run(30, 96, 55)]), 'two-tone');
  assert.equal(headlineTreatment([run(20, 88, 100, { alpha: 1 }), run(25, 88, 100, { alpha: 0.5 })]), 'two-tone', 'opacity step over a photo');
  assert.equal(headlineTreatment([run(40, 96, 8)]), 'single');
  assert.equal(headlineTreatment([run(20, 96, 8), run(20, 96, 12)]), 'single', 'near-identical inks');
  assert.equal(headlineTreatment([run(20, 96, 8), run(10, 96, 50, { chroma: 160 })]), 'accent');
  assert.equal(headlineTreatment([run(20, 96, 8, { weight: 300 }), run(20, 96, 8, { weight: 800 })]), 'weight-split');
  assert.equal(headlineTreatment([run(20, 96, 8), run(30, 24, 55)]), 'single', 'a small subline is not part of the line');
});

test('ground: dark, light and mid from pixel shares; the first screen counts double', () => {
  assert.ok(lightness(0, 0, 0) < 1 && lightness(255, 255, 255) > 99);
  assert.equal(classifyGround([{ dark: 0.9, light: 0.05, mean: 10 }]).ground, 'dark');
  assert.equal(classifyGround([{ dark: 0.02, light: 0.95, mean: 96 }]).ground, 'light');
  assert.equal(classifyGround([{ dark: 0.1, light: 0.1, mean: 45 }]).ground, 'mid');
  const g = classifyGround([{ dark: 0.9, light: 0.05, mean: 10 }, { dark: 0, light: 1, mean: 99 }, { dark: 0, light: 1, mean: 99 }]);
  assert.equal(g.firstScreen, 'dark');
  assert.equal(classifyGround([]).ground, 'unknown');
});

const GOOD = `# Project

## Direction
- AUDIENCE: islanders and day visitors checking times at the pier
- SUBJECT: a volunteer-run ferry timetable
- MOOD: plain, dependable
- MEDIUM: a phone page read outdoors in sun and wind
- ASSETS: the ferry company's green
- GROUND: light — glare on a phone screen at the pier
- COLOUR: white, ink, the company green for the next sailing
- PALETTE-SOURCE: the ferry company's green livery on the hull, photographed at the pier
- TYPE: one sturdy grotesk (Atkinson Hyperlegible) with tabular figures
- DENSITY: sparse
- IMAGERY: a small route map
- MOTION: still
- TOOLS: none
- WHY: islanders check the ferry outdoors at the pier in sunlight, so high-contrast light type and the next sailing in the company green.
`;

test('direction: a decided, brief-tied direction passes', () => {
  const f = parseDirection(GOOD);
  assert.equal(f.GROUND.slice(0, 5), 'light');
  assert.deepEqual(checkDirection(f, { brief: 'a ferry timetable for the island' }), []);
});

test('direction: missing, empty, unreasoned, generic and unearned picks fail', () => {
  assert.deepEqual(rules(checkDirection(null)), ['direction-missing']);
  const f = parseDirection(GOOD);
  assert.ok(rules(checkDirection({ ...f, TYPE: 'TBD' })).includes('direction-field'));
  assert.ok(rules(checkDirection({ ...f, GROUND: 'light' })).includes('direction-ground'), 'a ground needs a reason');
  assert.ok(rules(checkDirection({ ...f, GROUND: 'grey-ish — calm' })).includes('direction-ground'), 'light, mid or dark');
  assert.ok(rules(checkDirection({ ...f, GROUND: 'dark — feels premium and bold' })).includes('direction-ground'), 'dark needs a cue from the brief');
  assert.deepEqual(checkDirection({ ...f, GROUND: 'dark — the ferry runs at night and islanders read it at the pier after dark' }), [], 'dark earned by the brief');
  assert.ok(rules(checkDirection({ ...f, WHY: 'Modern and clean.' })).includes('direction-why'), 'too short and generic');
  assert.ok(rules(checkDirection({ ...f, WHY: 'A sleek, modern, premium and timeless look that feels elegant and high-end everywhere.' })).includes('direction-why'), 'names nothing from the brief');
  assert.ok(rules(checkDirection({ ...f, TOOLS: 'two-tone headline' })).includes('direction-tool'), 'two-tone without a reason');
  assert.deepEqual(checkDirection({ ...f, TOOLS: 'two-tone headline — earned: the long timetable notice needs a spoken pause' }), []);
});

const style = (o) => ({ ground: 'light', firstScreen: 'light', dark: 0, light: 1, headline: 'single', twoToneCount: 0, twoToneExamples: [], display: 'atkinson hyperlegible', accent: 'green', ...o });

test('build check: drift from the direction and an unchosen two-tone line fail', () => {
  const f = parseDirection(GOOD);
  assert.deepEqual(checkBuild(style(), f), []);
  assert.deepEqual(rules(checkBuild(style({ ground: 'dark', dark: 0.9, light: 0.05 }), f)), ['style-drift']);
  assert.deepEqual(rules(checkBuild(style({ headline: 'two-tone', twoToneCount: 1, twoToneExamples: ['Ferry times. Every day.'] }), f)), ['reflex-two-tone']);
  assert.deepEqual(rules(checkBuild(style({ display: 'archivo' }), f)), ['type-drift']);
  assert.deepEqual(checkBuild(style({ display: 'system-ui' }), f), [], 'a generic stack is not drift');
});

test('variety: a dark-led or two-tone round fails; a spread round passes', () => {
  const dark = (o) => style({ ground: 'dark', firstScreen: 'dark', ...o });
  const r3like = [dark({ display: 'a', headline: 'two-tone', twoToneCount: 1, accent: 'orange' }), dark({ display: 'b', accent: 'orange' }), dark({ display: 'c', headline: 'two-tone', twoToneCount: 1, accent: 'orange' }),
    style({ ground: 'mid', firstScreen: 'dark', display: 'd', headline: 'two-tone', twoToneCount: 1, accent: 'orange' }), style({ display: 'e', accent: 'blue' }), style({ display: 'f', accent: 'red' }), style({ display: 'g', accent: 'green' })];
  assert.deepEqual(rules(judgeVariety(r3like).findings), ['ground-monoculture', 'same-accent', 'two-tone-reflex']);
  assert.equal(judgeVariety(r3like).darkLed, 4);
  const spread = [style({ display: 'a', accent: 'red' }), style({ ground: 'mid', firstScreen: 'mid', display: 'b', accent: 'blue' }), dark({ display: 'c', accent: 'none' }), style({ display: 'd', accent: 'green', headline: 'two-tone', twoToneCount: 1 }), style({ display: 'e', accent: 'yellow' })];
  assert.deepEqual(judgeVariety(spread).findings, []);
  const allLight = Array.from({ length: 7 }, (_, i) => style({ display: `f${i}`, accent: ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink'][i] }));
  assert.deepEqual(rules(judgeVariety(allLight).findings), ['ground-monoculture'], 'any single ground at 85%+ is a monoculture too');
  const fiveOfSeven = [...allLight.slice(0, 5), dark({ display: 'x' }), style({ ground: 'mid', firstScreen: 'mid', display: 'y' })];
  assert.deepEqual(judgeVariety(fiveOfSeven).findings, [], '5 light of 7 is a lean, not a monoculture');
  assert.deepEqual(judgeVariety(r3like.slice(0, 2)).findings, [], 'too few pages to judge');
});

// --- the bar spans grounds -------------------------------------------------------------------
test('bar: every reference names its ground; the library leans light; --ground reorders', () => {
  const all = [];
  for (const t of BAR_TYPES) for (const r of readBar(t).refs) { assert.ok(groundOf(r), `${t}: ${r.name} has a Ground line`); all.push(groundOf(r)); }
  for (const r of readTop().refs) assert.ok(groundOf(r), `top: ${r.name} has a Ground line`);
  const n = (g) => all.filter((x) => x === g).length;
  assert.ok(n('light') > n('dark') && n('mid') > 0, `light ${n('light')}, mid ${n('mid')}, dark ${n('dark')}`);
  for (const t of ['landing', 'pricing', 'dashboard']) assert.notEqual(readBar(t).refs[0].name.split(' ')[0], 'Linear', `${t}: Linear is not the first reference`);
  const lib = (o) => barFor('landing', { projectDir: mkdtempSync(join(tmpdir(), 'apollo-style-')), ...o }).refs.filter((r) => r.layer === 'base');
  assert.equal(groundOf(lib({ ground: 'light' })[0]), 'light');
  assert.equal(groundOf(lib({ ground: 'dark' })[0]), 'dark');
  const out = cli(['bar', 'landing', '--ground', 'light']);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /\(light ground\)/);
  assert.match(out.stdout, /Grounds in this bar: \d+ light, \d+ mid, \d+ dark/);
  assert.equal(cli(['bar', 'landing', '--ground', 'grey']).status, 2);
});

test('top tier: the painted world entry is described in words and spans grounds', () => {
  const t = read('skills/director/references/bar/top.md');
  assert.match(t, /## Painted world · finance landing screen/);
  assert.match(t, /The tier spans grounds on purpose/);
  assert.doesNotMatch(t, /\.(jpe?g|png|webp)\b/i, 'no image stored or linked');
});

// --- docs --------------------------------------------------------------------------------------
test('style.md: read the brief, the toolbox, a range that leans light, the Direction block', () => {
  const s = readFileSync(join(REF, 'style.md'), 'utf8');
  for (const h of ['## 1. Read the brief', '## 2. Pick on purpose', '## 3. The toolbox', '## 4. Style range', '## 5. Write it down', '## 6. Hold the build to it']) assert.ok(s.includes(h), h);
  for (const tool of ['Dark stage', 'Two-tone headline', 'Giant uppercase grotesk', 'Painted or drawn world', 'Orange or red accent on black']) assert.ok(s.includes(`**${tool}`), tool);
  const range = s.slice(s.indexOf('## 4. Style range'), s.indexOf('## 5.'));
  const rows = [...range.matchAll(/^\| \*\*[^|]+\*\* \| ([a-z ]+) \|/gm)].map((m) => m[1].trim());
  const c = (g) => rows.filter((r) => r.startsWith(g)).length;
  assert.ok(rows.length >= 10 && c('light') > c('dark'), `range: ${rows.join(', ')}`);
  for (const k of ['AUDIENCE', 'SUBJECT', 'MOOD', 'MEDIUM', 'ASSETS', 'GROUND', 'COLOUR', 'TYPE', 'DENSITY', 'IMAGERY', 'MOTION', 'TOOLS', 'WHY']) assert.match(s, new RegExp(`^- ${k}:`, 'm'), k);
  for (const c2 of ['direction', 'style', 'variety']) assert.match(s, new RegExp(`cli\\.mjs ${c2}\\b`), c2);
});

test('docs no longer push the house look', () => {
  const bt = readFileSync(join(REF, 'base-taste.md'), 'utf8');
  assert.doesNotMatch(bt, /maybe two-tone/);
  assert.match(bt, /## Style follows the brief[\s\S]*style\.md/);
  assert.match(bt, /^11\. \*\*Dark is earned by the brief, not by "showcase"/m);
  assert.match(bt, /^14\. [^\n]*bolder[^\n]*not darker/m);
  assert.match(bt, /^41\. \*\*Painted world/m);
  assert.match(bt, /^42\. \*\*Bright and light can be the bold move/m);
  assert.doesNotMatch(readFileSync(join(REF, 'density.md'), 'utf8'), /Two-tone headlines[^\n]*good way/);
  assert.doesNotMatch(readFileSync(join(REF, 'contract.md'), 'utf8'), /two-tone, second line at 50% ink/);
  assert.doesNotMatch(readFileSync(join(REF, 'motion-standard.md'), 'utf8'), /dark stage, the last word grey/);
  assert.doesNotMatch(readFileSync(join(REF, 'slop-list.md'), 'utf8'), /or a two-tone line \(second half/);
  assert.match(read('skills/screens/reference/new-work.md'), /the Linear look/);
});

test('slop rules: house-style and style-why are critic fails; dark-page-default is a fail', () => {
  const r = Object.fromEntries(loadRules().map((x) => [x.id, x]));
  for (const id of ['house-style', 'style-why']) { assert.equal(r[id]?.detect, 'critic', id); assert.equal(r[id]?.severity, 'fail', id); }
  assert.equal(r['dark-page-default'].severity, 'fail');
  assert.match(r['dark-page-default'].why, /showcase/i);
});

test('the Director, the New lane, gates and agents are wired to the style step', () => {
  const skill = read('skills/director/SKILL.md');
  assert.ok(skill.includes('references/style.md'));
  assert.match(skill, /house look the brief didn't ask for/);
  const nw = readFileSync(join(REF, 'lanes/new.md'), 'utf8');
  assert.ok(nw.indexOf('Style from the brief') < nw.indexOf('## 2. Dials'), 'the style step comes before the dials');
  assert.match(nw, /cli\.mjs direction/);
  assert.match(nw, /cli\.mjs style/);
  assert.match(nw, /at least two grounds or two type systems/);
  const g = readFileSync(join(REF, 'gates.md'), 'utf8');
  assert.match(g, /\*\*Style\*\*[^\n]*cli\.mjs direction[^\n]*cli\.mjs style/);
  assert.match(g, /\| Lane \| Quiet pass \| Flow \| Density \| Change \| Finish \| Style \|/);
  assert.match(read('agents/screens.md'), /cli\.mjs style/);
  assert.match(read('agents/critic-slop.md'), /house-style/);
  assert.match(read('agents/critic-bar.md'), /--ground/);
  assert.match(read('evals/README.md'), /cli\.mjs variety/);
});

// --- sanity directions: three briefs, three grounds ------------------------------------------------
test('sanity directions for three different briefs pass and do not share one ground', () => {
  const dir = join(FX, 'directions');
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  assert.equal(files.length, 3);
  const grounds = [];
  for (const f of files) {
    const md = readFileSync(join(dir, f), 'utf8');
    const brief = (md.match(/^<!-- brief: (.+) -->$/m) || [])[1];
    assert.ok(brief, `${f}: brief recorded`);
    const fields = parseDirection(md);
    assert.deepEqual(checkDirection(fields, { brief }), [], f);
    grounds.push(fields.GROUND.match(/^(light|mid|dark)/)[1]);
    const out = cli(['direction', '--file', join(dir, f), '--brief', brief]);
    assert.equal(out.status, 0, `${f}: ${out.stdout}${out.stderr}`);
  }
  assert.ok(new Set(grounds).size >= 2, `grounds: ${grounds}`);
  assert.ok(grounds.includes('light'), 'at least one bright direction');
});

test('cli direction: exit 2 without a project file, 1 on findings', () => {
  const root = mkdtempSync(join(tmpdir(), 'apollo-dir-'));
  assert.equal(cli(['direction', '--project', root]).status, 2);
  mkdirSync(join(root, '.design'));
  writeFileSync(join(root, '.design/project.md'), '# Project\n\nNo direction yet.\n');
  const r = cli(['direction', '--project', root]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /direction-missing/);
  writeFileSync(join(root, '.design/project.md'), GOOD);
  assert.equal(cli(['direction', '--project', root, '--brief', 'island ferry timetable']).status, 0);
});

// --- real pages in Chrome ------------------------------------------------------------------------
test('readStyle on rendered pages: ground, headline treatment and faces', { skip, timeout: 120000 }, async () => {
  const b = await launch();
  try {
    const s = async (f) => readStyle(join(FX, 'round', f), { browser: b, settleMs: 200 });
    const d = await s('dark-two-tone.html');
    assert.equal(d.ground, 'dark');
    assert.equal(d.headline, 'two-tone');
    assert.equal(d.display, 'archivo');
    assert.equal(d.accent, 'orange');
    const l = await s('light-single.html');
    assert.equal(l.ground, 'light');
    assert.equal(l.headline, 'single');
    assert.equal(l.twoToneCount, 0);
    const m = await s('mid-field.html');
    assert.equal(m.ground, 'mid');
    assert.equal(m.displayCase, 'caps');
    const p = await s('photo-alpha.html');
    assert.equal(p.headline, 'two-tone', 'an opacity step over an image counts');
  } finally { await b.close(); }
});

test('cli variety flags a dark, two-tone round; cli style compares a build with its Direction', { skip, timeout: 120000 }, () => {
  const v = cli(['variety', join(FX, 'round')]);
  assert.equal(v.status, 1, v.stdout + v.stderr);
  assert.match(v.stdout, /ground-monoculture/);
  assert.match(v.stdout, /two-tone-reflex/);
  const root = mkdtempSync(join(tmpdir(), 'apollo-style-'));
  mkdirSync(join(root, '.design'));
  writeFileSync(join(root, '.design/project.md'), GOOD);
  const drift = cli(['style', join(FX, 'round/dark-two-tone.html'), '--project', root]);
  assert.equal(drift.status, 1, drift.stdout + drift.stderr);
  assert.match(drift.stdout, /style-drift/);
  assert.match(drift.stdout, /reflex-two-tone/);
  writeFileSync(join(root, '.design/project.md'), GOOD.replace('one sturdy grotesk (Atkinson Hyperlegible)', 'Young Serif display with Source Serif 4 text'));
  const ok = cli(['style', join(FX, 'round/light-single.html'), '--project', root]);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});
