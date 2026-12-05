// Speed: lane time budgets and the time check, parallel gates, the HTTP cache and local web fonts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timeCheck, budgetFor, planFor, formatTime, CUT_ORDER, LANE_PLANS } from '../scripts/lib/timebudget.mjs';
import { startProgress, addProgress, readProgress } from '../scripts/lib/progress.mjs';
import { planGates, resultLine, runGates, LANE_GATES } from '../scripts/lib/commands/gates.mjs';
import { cachingFetch } from '../scripts/lib/httpcache.mjs';
import { fontCssUrl, fontUrls, fetchFont } from '../scripts/lib/fonts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (p = 'apollo-speed-') => mkdtempSync(join(tmpdir(), p));
const cli = (cwd, ...a) => spawnSync(process.execPath, [join(root, 'scripts/cli.mjs'), ...a], { encoding: 'utf8', cwd });
const at = (min) => new Date(Date.parse('2026-01-01T10:00:00.000Z') + min * 60000).toISOString();

test('lane budgets: New 40 (42 with an open brief), Refine 30, Fix 15, Tweak 5; plans end at the budget and only go forward', () => {
  assert.equal(budgetFor('New'), 40);
  assert.equal(budgetFor('New', { open: true }), 42);
  assert.equal(budgetFor('Refine'), 30);
  assert.equal(budgetFor('Fix'), 15);
  assert.equal(budgetFor('Tweak'), 5);
  assert.equal(budgetFor('Nope'), null);
  for (const [k, plan] of Object.entries(LANE_PLANS)) for (let i = 1; i < plan.length; i++) assert.ok(plan[i][1] > plan[i - 1][1], k);
  assert.deepEqual(planFor('New').map(([s]) => s), ['load', 'direction', 'move', 'build', 'gates', 'polish', 'handover']);
  assert.deepEqual(planFor('New', { open: true }).map(([s]) => s), ['load', 'direction', 'first-screen', 'move', 'build', 'gates', 'polish', 'handover']);
  assert.ok(CUT_ORDER.length >= 3 && /polish/.test(CUT_ORDER.join(' ')));
});

test('time check: on track, behind (more than 2 min past the due minute), over the budget', () => {
  const base = { lane: 'New', startedAt: at(0), budgetMin: 40 };
  let t = timeCheck({ ...base, phase: 'brief' }, { now: at(6) });
  assert.equal(t.status, 'on-track'); assert.equal(t.step, 'direction'); assert.match(t.advice, /next: move by minute 19/);
  t = timeCheck({ ...base, phase: 'build' }, { now: at(29) });
  assert.equal(t.status, 'on-track', 'one minute late is on track');
  t = timeCheck({ ...base, phase: 'build' }, { now: at(36) });
  assert.equal(t.status, 'behind'); assert.equal(t.due, 28); assert.match(t.advice, /8 min behind/); assert.match(t.advice, /no polish loop/);
  t = timeCheck({ ...base, phase: 'polish' }, { now: at(45) });
  assert.equal(t.status, 'over'); assert.match(t.advice, /over the 40 min budget/);
  assert.match(formatTime(t), /^time: 45 of 40 min \(over\)/);
  assert.equal(timeCheck({ ...base, phase: 'signature' }, { now: at(15) }).step, 'move');
  assert.equal(timeCheck({ ...base, phase: 'joins' }, { now: at(31) }).step, 'gates');
  assert.equal(formatTime(null), 'time: no run in progress');
  // A custom budget stretches the plan: 80 min doubles every due minute.
  t = timeCheck({ ...base, budgetMin: 80, phase: 'build' }, { now: at(50) });
  assert.equal(t.due, 56); assert.equal(t.status, 'on-track');
  // An open brief has more time for the three first screens.
  t = timeCheck({ lane: 'New', open: true, startedAt: at(0), phase: 'concepts' }, { now: at(11) });
  assert.equal(t.budget, 42); assert.equal(t.due, 10); assert.equal(t.status, 'on-track');
});

test('progress start defaults the budget to the lane plan; progress time and add print the time check', () => {
  const d = tmp();
  assert.equal(startProgress(d, { lane: 'new', request: 'a page' }).budgetMin, 40);
  assert.equal(startProgress(d, { lane: 'new', request: 'a page', open: true }).budgetMin, 42);
  assert.equal(startProgress(d, { lane: 'refine', request: 'a page', budget: 50 }).budgetMin, 50);
  const d2 = tmp();
  let r = cli(d2, 'progress', 'time');
  assert.equal(r.status, 2); assert.match(r.stdout, /no run in progress/);
  r = cli(d2, 'progress', 'start', '--lane', 'new', '--request', 'a watch page', '--open');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /budget 42 min/);
  r = cli(d2, 'progress', 'add', '--phase', 'brief');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /time: 0 of 42 min \(on-track\)/);
  r = cli(d2, 'progress', 'time', '--json');
  assert.equal(r.status, 0); const t = JSON.parse(r.stdout);
  assert.equal(t.budget, 42); assert.equal(t.open, true); assert.equal(t.step, 'direction');
  addProgress(d2, { phase: 'handover' }); assert.equal(readProgress(d2).open, true);
});

test('gates plan: lane lists, skips that need a type, steps or the project, --only and --skip', () => {
  assert.ok(LANE_GATES.new.includes('mount') && LANE_GATES.fix.includes('mount'));
  let p = planGates('new', { file: 'p.html', out: 'o' });
  assert.equal(p.find((g) => g.name === 'density').skip, 'needs --type');
  assert.match(p.find((g) => g.name === 'style').skip, /needs --project/);
  assert.equal(p.find((g) => g.name === 'flow'), undefined, 'no flow file: flow is left out quietly');
  assert.ok(p.find((g) => g.name === 'mount').serial);
  assert.deepEqual(p.find((g) => g.name === 'mount').argv.slice(0, 3), ['mount', 'p.html', '--motion']);
  p = planGates('new', { file: 'p.html', out: 'o', only: ['flow', 'lint'] });
  assert.match(p.find((g) => g.name === 'flow').skip, /needs --steps/);
  p = planGates('fix', { file: 'p.html', out: 'o', skip: ['mount'] });
  assert.deepEqual(p.map((g) => g.name), ['render', 'lint']);
  assert.match(planGates('new', { file: 'p', out: 'o', only: ['nope'] })[0].skip, /unknown gate/);
});

test('gates run: parallel gates first, at most --jobs at once, serial ones after them alone; result lines', async () => {
  const log = []; let live = 0, peak = 0;
  const runner = (_bin, args) => {
    const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter();
    const gate = args[1]; live++; peak = Math.max(peak, live); log.push(`start ${gate}`);
    setTimeout(() => {
      p.stdout.emit('data', gate === 'render' ? 'checking\nFAIL overlap .nav × h1 @390\n' : 'ok\n');
      live--; log.push(`end ${gate}`); p.emit('close', gate === 'render' ? 1 : 0);
    }, 15);
    return p;
  };
  const res = await runGates({ file: 'p.html', lane: 'new', type: 'site', out: tmp(), jobs: 2 }, { runner });
  assert.ok(peak <= 2, `peak ${peak}`);
  const firstMount = log.indexOf('start mount');
  assert.ok(firstMount > log.lastIndexOf('end palette') && firstMount > log.lastIndexOf('end render'), 'mount runs after the parallel gates');
  log.length = 0;
  await runGates({ file: 'p.html', lane: 'new', only: ['opening', 'lint', 'mount', 'render'], out: tmp(), jobs: 3 }, { runner });
  assert.deepEqual(log.slice(-4), ['start motion', 'end motion', 'start mount', 'end mount'], 'opening and mount run after the rest, one at a time');
  assert.deepEqual(res.map((r) => r.name), planGates('new', { file: 'p.html', out: 'o', type: 'site' }).map((g) => g.name), 'results keep the plan order');
  const render = res.find((r) => r.name === 'render');
  assert.equal(resultLine(render), 'failed: FAIL overlap .nav × h1 @390');
  assert.equal(resultLine(res.find((r) => r.name === 'lint')), 'passed');
  assert.match(resultLine(res.find((r) => r.name === 'style')), /^not run: needs --project/);
  assert.equal(resultLine({ code: 2, out: '' }), 'not run: exit 2');
});

test('cli gates: usage without a lane, a missing file, and --help lists it', () => {
  const d = tmp();
  assert.equal(cli(d, 'gates', 'x.html').status, 2);
  const r = cli(d, 'gates', 'missing.html', '--lane', 'new');
  assert.equal(r.status, 2); assert.match(r.stderr, /not found/);
  const h = cli(d, '--help');
  assert.match(h.stdout, /\bgates\b/); assert.match(h.stdout, /progress start \| add \| time/);
});

test('http cache: a 2xx GET is kept and served from disk; errors, POSTs and APOLLO_NO_CACHE go to the network', async () => {
  const dir = tmp('apollo-cache-'); let calls = 0;
  const fake = async (url, opts = {}) => { calls++; return new Response(url.includes('bad') ? 'nope' : `body of ${url}`, { status: url.includes('bad') ? 503 : 200, headers: { 'content-type': 'text/plain' } }); };
  const f = cachingFetch(fake, { dir, days: 7, off: false });
  assert.equal(await (await f('https://x.test/a')).text(), 'body of https://x.test/a');
  const again = await f('https://x.test/a');
  assert.equal(await again.text(), 'body of https://x.test/a'); assert.equal(again.headers.get('content-type'), 'text/plain');
  assert.equal(calls, 1); assert.deepEqual(f.stats, { hits: 1, misses: 1 });
  await f('https://x.test/a', { headers: { range: 'bytes=0-10' } }); assert.equal(calls, 2, 'a range request is its own entry');
  assert.equal((await f('https://x.test/bad')).status, 503); await f('https://x.test/bad'); assert.equal(calls, 4, 'errors are not cached');
  await f('https://x.test/a', { method: 'POST' }); assert.equal(calls, 5);
  const off = cachingFetch(fake, { dir, off: true }); await off('https://x.test/a'); assert.equal(calls, 6);
  const expired = cachingFetch(fake, { dir, days: 0 }); await expired('https://x.test/a'); assert.equal(calls, 7);
});

test('fonts: one Fontshare family per request (italics as weight + 1), Google css2 axes, absolute URLs, local files', async () => {
  assert.equal(fontCssUrl('General Sans', { weights: [600, 400] }), 'https://api.fontshare.com/v2/css?f[]=general-sans@400,600&display=swap');
  assert.match(fontCssUrl('Clash Display', { weights: [500], italic: true }), /clash-display@500,501&/);
  assert.equal(fontCssUrl('Fraunces', { source: 'google', weights: [400, 700], italic: true }), 'https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,700;1,400;1,700&display=swap');
  assert.throws(() => fontCssUrl('X', { source: 'adobe' }), /unknown font source/);
  const urls = fontUrls(`src: url('//cdn.fontshare.com/a.woff2') format('woff2'), url(b.woff) ;`, 'https://api.fontshare.com/v2/css');
  assert.deepEqual(urls.map((u) => u.url), ['https://cdn.fontshare.com/a.woff2', 'https://api.fontshare.com/v2/b.woff']);
  const seen = [];
  const fake = async (url) => {
    seen.push(url);
    if (url.includes('/css')) return new Response(`@font-face{font-family:'General Sans';src:url('//cdn.fontshare.com/wf/AAA.woff2') format('woff2');font-weight:400}\n@font-face{font-family:'General Sans';src:url('//cdn.fontshare.com/wf/AAA.woff2') format('woff2');font-weight:401}`, { status: 200 });
    return new Response(new Uint8Array([119, 79, 70, 50]), { status: 200 });
  };
  const out = join(tmp(), 'fonts');
  const r = await fetchFont('General Sans', { weights: [400], italic: true, out, fetchFn: fake });
  assert.equal(r.files.length, 1, 'the same file is downloaded once'); assert.ok(existsSync(r.files[0]));
  const css = readFileSync(r.css, 'utf8');
  assert.doesNotMatch(css, /url\(['"]?\/\//); assert.match(css, /url\("general-sans-[0-9a-f]{8}\.woff2"\)/);
  assert.equal(r.link, '<link rel="stylesheet" href="fonts/general-sans.css">');
  assert.equal(seen.length, 2);
  await assert.rejects(fetchFont('Nope', { out, fetchFn: async () => new Response('/* nothing */', { status: 200 }) }), /no @font-face/);
  await assert.rejects(fetchFont('Nope', { out, fetchFn: async () => new Response('', { status: 404 }) }), /404/);
});

test('docs: the time budget is in the skill, the lane and its own reference', () => {
  const time = readFileSync(join(root, 'skills/director/references/time.md'), 'utf8');
  assert.match(time, /69/); assert.match(time, /progress time/); assert.match(time, /cli\.mjs gates/); assert.match(time, /flat-score/);
  const skill = readFileSync(join(root, 'skills/director/SKILL.md'), 'utf8');
  const s4 = skill.slice(skill.indexOf('## 4. Time budget'), skill.indexOf('## 5.'));
  assert.match(s4, /progress time/); assert.match(s4, /40/); assert.match(s4, /42/); assert.match(s4, /references\/time\.md/);
  const lane = readFileSync(join(root, 'skills/director/references/lanes/new.md'), 'utf8');
  assert.match(lane, /cli\.mjs gates <page> --lane new/); assert.match(lane, /flat-score/); assert.match(lane, /open brief/);
});

test('composition first fits the time plan: pattern picking is the direction step, adapting is the build', () => {
  const t = timeCheck({ lane: 'New', startedAt: at(0), phase: 'patterns' }, { now: at(7) });
  assert.equal(t.step, 'direction'); assert.equal(t.status, 'on-track');
  assert.equal(timeCheck({ lane: 'Refine', startedAt: at(0), phase: 'adapt' }, { now: at(10) }).step, 'build');
  const compose = readFileSync(join(root, 'skills/director/references/compose.md'), 'utf8');
  assert.match(compose, /time\.md/); assert.match(compose, /direction step/);
  assert.match(readFileSync(join(root, 'skills/director/references/time.md'), 'utf8'), /compose\.md/);
  assert.match(readFileSync(join(root, 'skills/director/references/lanes/new.md'), 'utf8'), /Patterns\*\* line\. Time: inside the direction step/);
});
