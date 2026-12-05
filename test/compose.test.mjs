import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { budgetProblems, composePage, COMPOSE, layoutOf, loadPatterns, measurePage, pickPatterns, validatePattern } from '../scripts/lib/patterns.mjs';
import { LANE_GATES, planGates } from '../scripts/lib/commands/gates.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIX = join(root, 'test', 'fixtures', 'patterns', 'compose');
const cli = (...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', env: process.env });
const read = (p) => readFileSync(join(root, p), 'utf8');
const lib = loadPatterns();
const byName = (...n) => n.map((x) => lib.find((p) => p.name === x));
const rules = (r) => r.conflicts.map((c) => c.split(':')[0]);
const chrome = findChrome(process.env) ? false : 'Chrome not installed';

test('every library pattern has a layout contract; section-transitions is never auto-picked', () => {
  assert.ok(lib.length >= 15);
  for (const p of lib) {
    const l = p.meta.contract && p.meta.contract.layout;
    assert.ok(l, `${p.name} has contract.layout`);
    assert.equal(typeof l.firstScreen, 'boolean'); assert.equal(typeof l.pinVh, 'number'); assert.equal(typeof l.signature, 'boolean'); assert.equal(typeof l.productUi, 'boolean');
    assert.equal(l.z.length, 2);
    assert.deepEqual(validatePattern(p), [], `${p.name} validates`);
  }
  assert.match(String(byName('section-transitions')[0].meta.noAutoPick), /\w/);
  assert.ok(layoutOf(byName('micro-motion')[0]).productUi && !layoutOf(byName('micro-motion')[0]).signature);
  assert.ok(layoutOf(byName('opening-2s')[0]).firstScreen && layoutOf(byName('hero-3d-objects')[0]).firstScreen);
});

test('pick: 2-4 composable patterns, never section-transitions, product UI gets only quiet ones, picks fit the budgets', () => {
  const briefs = [
    ['an expressive editorial scroll story about a bridge restoration with a construction reveal, section transitions, pinned scrub and a text match cut', 'editorial'],
    ['a landing page for a perfume brand with 3D objects in the hero, an opening, a cutout headline, a product shelf and an object morph', 'landing'],
    ['a travel atlas site with pacing, photos, section transitions and a pen line over a photo', 'editorial'],
  ];
  for (const [b, type] of briefs) {
    const picks = pickPatterns(b, { type });
    assert.ok(picks.length <= COMPOSE.maxPatterns, b);
    assert.ok(!picks.some((p) => p.name === 'section-transitions'), `section-transitions not auto-picked for: ${b}`);
    assert.deepEqual(budgetProblems(byName(...picks.map((p) => p.name))), [], `picks fit the budgets: ${picks.map((p) => p.name)}`);
    assert.ok(Array.isArray(picks.skipped));
  }
  const withAll = pickPatterns('a multi-page portfolio with a page transition, view transitions and a shared element morph', { type: 'portfolio', all: true });
  assert.ok(withAll.some((p) => p.name === 'section-transitions'), '--all still lists it');
  const ui = pickPatterns('a dashboard with panels, micro motion, a 3D hero object, pinned scrub charts and an opening', { type: 'dashboard' });
  for (const p of ui) assert.ok(layoutOf(byName(p.name)[0]).productUi, `${p.name} is quiet enough for product UI`);
  assert.ok(ui.skipped.some((s) => /product UI/.test(s.why)), 'loud patterns are listed as left out');
});

test('budgets: pins, first-screen owners and signature motions', () => {
  // pins are counted per beat: a pinned section earns 100vh per beat it shows; only held scroll counts
  assert.deepEqual(budgetProblems(byName('object-morph', 'cutout-headline')), [], '8 + 3 beats earn most of their pins');
  assert.match(budgetProblems(byName('atlas-pacing', 'pinned-scrub')).join('\n'), /pin-budget: 630vh of scroll held/);
  assert.match(budgetProblems(byName('atlas-pacing'), { pins: [{ name: 'atlas-pacing', vh: 830 }], beats: { 'atlas-pacing': 3 } }).join('\n'), /pin-slow: atlas-pacing holds 277vh per beat/);
  assert.deepEqual(budgetProblems(byName('panel-stack'), { pins: [{ name: 'panel-stack', vh: 600 }], beats: { 'panel-stack': 6 } }), [], 'six panels in six screens hold nothing');
  assert.match(budgetProblems(byName('opening-2s', 'hero-3d-objects')).join('\n'), /first-screen-owners/);
  assert.match(budgetProblems(byName('cutout-headline', 'text-match-cut', 'panel-stack')).join('\n'), /motion-budget: 3/);
  assert.match(budgetProblems(byName('cutout-headline', 'micro-motion', 'pinned-scrub', 'section-transitions')).join('\n'), /pin-budget: 3 pinned sections|motion-budget/);
  assert.deepEqual(budgetProblems(byName('cutout-headline', 'micro-motion', 'product-shelf')), []);
  assert.deepEqual(budgetProblems(byName('object-morph', 'cutout-headline'), { pins: [{ name: 'object-morph', vh: 400 }] }), [], 'measured pins replace declared ones');
  assert.match(budgetProblems(byName('object-morph'), { pins: [{ name: 'object-morph', vh: 2400 }] }).join('\n'), /pin-slow: object-morph holds 300vh per beat/);
});

test('page compose (static): a bad page lists every conflict, a product page with a loud pattern fails, ok.html passes (its declared pin fits its beats)', () => {
  const bad = composePage(join(FIX, 'bad.html'));
  for (const r of ['too-many-patterns', 'first-screen-owners', 'motion-budget', 'duplicate-id', 'import-maps', 'library-twice', 'library-versions', 'two-lenis']) assert.ok(rules(bad).includes(r), `bad.html: ${r}`);
  assert.match(bad.conflicts.join('\n'), /gsap files at 3\.15\.1 and 3\.12\.0/);
  assert.match(bad.conflicts.join('\n'), /three files at 0\.187\.0 and 0\.160\.0/);
  assert.match(bad.notes.join('\n'), /refresh/);
  const dash = composePage(join(FIX, 'dashboard.html'), { type: 'dashboard' });
  assert.deepEqual(rules(dash), ['product-ui-pattern']);
  assert.match(dash.conflicts[0], /atlas-pacing/);
  assert.deepEqual(rules(composePage(join(FIX, 'dashboard.html'), { type: 'editorial' })), [], 'the same pair is fine off product UI');
  const ok = composePage(join(FIX, 'ok.html'));
  assert.deepEqual([...ok.used].map((p) => p.name || p).sort(), ['cutout-headline', 'object-morph']);
  assert.deepEqual(rules(ok), []);
  assert.deepEqual(rules(composePage(join(FIX, 'ok.html'), { measured: { pins: [{ name: 'object-morph', vh: 400 }], dupIds: [], lenis: 1, errors: [] } })), []);
  assert.deepEqual(rules(composePage(join(FIX, 'ok.html'), { measured: { pins: [{ name: 'object-morph', vh: 400 }], dupIds: ['x'], lenis: 2, errors: [] } })).sort(), ['duplicate-id', 'two-lenis']);
});

test('CLI: compose and gate exit codes', () => {
  assert.equal(cli('patterns', 'compose', join(FIX, 'bad.html'), '--static').status, 1);
  assert.equal(cli('patterns', 'compose', join(FIX, 'dashboard.html'), '--static', '--type', 'dashboard').status, 1);
  assert.equal(cli('patterns', 'gate', join(FIX, 'bad.html'), '--static').status, 1);
  const pair = cli('patterns', 'compose', 'atlas-pacing,pinned-scrub');
  assert.equal(pair.status, 1); assert.match(pair.stdout, /pin-budget/);
  assert.equal(cli('patterns', 'compose', 'cutout-headline,micro-motion').status, 0);
  assert.equal(cli('patterns', 'compose', '--all').status, 0, '--all is the library check: notes only');
  const pick = cli('patterns', 'pick', '--brief', 'a dashboard with a 3D hero and micro motion', '--type', 'dashboard');
  assert.equal(pick.status, 0); assert.match(pick.stdout, /Left out/);
});

test('page compose (measured in Chrome): ok.html passes on its real 400vh pin, gate passes', { skip: chrome, timeout: 90000 }, async () => {
  const m = await measurePage(join(FIX, 'ok.html'), { waitMs: 800 });
  assert.deepEqual(m.pins.map((p) => [p.name, p.vh]), [['object-morph', 400]]);
  assert.deepEqual(rules(composePage(join(FIX, 'ok.html'), { measured: m })), []);
  const g = cli('patterns', 'gate', join(FIX, 'ok.html'));
  assert.equal(g.status, 0, g.stdout + g.stderr);
});

test('lanes: New and Refine run the patterns gate (with --type); docs wire composition first', () => {
  for (const lane of ['new', 'refine']) {
    assert.ok(LANE_GATES[lane].includes('patterns'), `${lane} runs patterns`);
    const g = planGates(lane, { file: 'p.html', type: 'landing', out: '/tmp/g' }).find((x) => x.name === 'patterns');
    assert.deepEqual(g.argv.slice(0, 3), ['patterns', 'gate', 'p.html']);
    assert.ok(g.argv.includes('--type') && g.argv.includes('landing'));
  }
  assert.ok(existsSync(join(root, 'skills/director/references/compose.md')));
  const compose = read('skills/director/references/compose.md');
  for (const re of [/\*\*2.4\*\*/, /section-transitions/, /micro-motion/, /600\s?vh/, /per beat/, /pin-slow/, /patterns gate/, /--structure/]) assert.match(compose, re);
  for (const f of ['skills/director/references/lanes/new.md', 'skills/director/references/lanes/refine.md', 'skills/director/references/gates.md', 'skills/director/references/contract.md']) assert.match(read(f), /patterns gate/, f);
  assert.match(read('skills/director/references/contract.md'), /^10\. /m);
  assert.match(read('skills/director/references/lanes/new.md'), /compose\.md/);
  assert.match(read('agents/screens.md'), /pattern library/i);
});

test('construction-reveal: static tier on software GL keeps the drawing and sets every part by scroll', { skip: chrome, timeout: 90000 }, async () => {
  const b = await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(join(root, 'skills/screens/patterns/construction-reveal/demo.html')).href, { timeoutMs: 45000 });
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    const until = async (js, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(`try { ${js} } catch (e) { return false; }`)) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
    assert.ok(await until('return !!(window.api && window.api.state)'));
    const soft = await ev('return window.ConstructionReveal.softwareGL()');
    const tier = await ev('return window.api.state.tier');
    assert.equal(tier, soft ? 'static' : 'live');
    if (tier === 'static') assert.ok(await ev("return document.querySelector('.cr').classList.contains('is-static')"));
    const total = await ev('return window.api.parts.length');
    assert.ok(total > 3);
    await ev("const t = document.querySelector('.cr'); const r = t.getBoundingClientRect(); window.scrollTo({ top: scrollY + r.bottom - innerHeight, behavior: 'instant' }); return true;");
    assert.ok(await until(`return window.api.state.setCount === ${total}`, 15000), `every part set at the end (${total})`);
  } finally { await b.close(); }
});
