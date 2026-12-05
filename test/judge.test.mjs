import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { raterData, raterHtml, stripMarkers, parseExport } from '../evals/lib/rater.mjs';
import { pickSpotCases, spotCheck, agreement, applyPrefill, calibrationFromPrefilled, FIELDS, judgeOnlyAllowed, judgeToAi, parsePrefilled, parseStatus, readJudges, THRESHOLD } from '../evals/lib/judge.mjs';
import { readLedger } from '../evals/lib/ledger.mjs';
import { SIZES, OPENING_MS } from '../evals/judge-look.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CLI = join(here, '../evals/rater.mjs');
const PROMPT = '---\nname: x\n---\nMake a page.\n\nThis is an unattended evaluation run.\n\nFacts:\n- Brand: Tamsin Tools lends drills. (Fictional.)\n';

function runRoot() {
  const root = mkdtempSync(join(tmpdir(), 'apollo-judge-'));
  for (const id of ['alpha', 'beta']) {
    const dir = join(root, 'cases', id); mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'prompt.md'), PROMPT);
    writeFileSync(join(dir, 'case.json'), JSON.stringify({ id, track: 'creative', lane: 'new', rater: { brand: `Brand ${id}`, kind: 'Kind' } }));
    for (const arm of ['new', 'old']) { mkdirSync(join(root, 'arms', arm, id), { recursive: true }); writeFileSync(join(root, 'arms', arm, id, 'index.html'), `<!doctype html><body><h1 ${arm === 'new' ? 'data-signature="x"' : ''}>${id} ${arm}</h1></body>`); }
  }
  writeFileSync(join(root, 'run.json'), JSON.stringify({ track: 'creative', round: 'round9', startedAt: 't0', arms: { new: 'a', old: 'b' } }));
  return root;
}
function judges(root) {
  const dir = join(root, 'judges');
  const j = { alpha: { case: 'alpha', winner: 'A', bothWeak: false, note: 'a is clear. b looks sloppy.', A: { score: 4, issues: ['Template layout', 'Not a chip'] }, B: { score: 2, ship: true, issues: ['Sloppy details'] } },
    beta: { case: 'beta', winner: 'b', bothWeak: true, note: 'both weak.', A: { score: 2, issues: [] }, B: { score: 9, issues: [] } } };
  for (const [id, v] of Object.entries(j)) { mkdirSync(join(dir, id), { recursive: true }); writeFileSync(join(dir, id, 'judge.json'), JSON.stringify(v)); }
  return dir;
}

test('judge values: only the rater\'s chips, scores on the scale, ship only at 6+, winner normalised; read from <case>/judge.json', () => {
  const ai = judgeToAi({ winner: 'b', A: { score: 4, ship: true, issues: ['Sloppy details', 'Made up'] }, B: { score: 6, ship: true } });
  assert.equal(ai.winner, 'B');
  assert.deepEqual(ai.A, { score: 4, ship: false, issues: ['Sloppy details'] });
  assert.equal(ai.B.ship, true);
  assert.equal(judgeToAi({ A: { score: 8 } }).A.score, 0);
  const root = runRoot(); const j = readJudges(judges(root));
  assert.deepEqual(Object.keys(j).sort(), ['alpha', 'beta']);
});

test('pre-fill build: c.ai on every judged case, blind pages lose data-signature, the page carries the pre-fill controls', () => {
  const root = runRoot();
  const { data } = raterData(root, { seed: 3 });
  assert.ok(data.cases.every((c) => !/data-signature/.test(c.A + c.B)), 'markers stripped from both sides');
  const missing = applyPrefill(data, readJudges(judges(root)));
  assert.deepEqual(missing, []);
  assert.deepEqual(data.cases.find((c) => c.id === 'alpha').ai.A.issues, ['Template layout']);
  assert.equal(data.cases.find((c) => c.id === 'beta').ai.B.score, 0, 'off-scale score dropped');
  const html = raterHtml(data);
  for (const s of ['blue = AI suggestion', 'black = yours', 'Approve case', 'Approve side', 'Keep comment', 'confirmed', 'ai-winner', 'Still blue']) assert.ok(html.includes(s), s);
  assert.equal(stripMarkers('<p data-signature class=a>x</p><i data-signature=\'q\'>'), '<p class=a>x</p><i>');
  assert.equal(stripMarkers('<div data-motion="signature" id=s>'), '<div id=s>', 'the motion gate marker is Apollo-only too');
  assert.equal(stripMarkers('<img src=a.jpg data-focus="1,2,3,4" data-credit="Ann, CC0" alt="">'), '<img src=a.jpg alt="">', 'the asset pipeline markers are Apollo-only too');
  assert.equal(stripMarkers("s+=`<g${opt.sig?' data-signature':''}>`"), "s+=`<g${opt.sig?'':''}>`", 'a marker written by a script is stripped');
});

const PREFILLED = `# Blind rating · round9
scale: 7
prefill: judge

## alpha
winner: A
both-weak: 
ship: no
note: a is clear. b sloppy. mine
score-a: 3
score-b: 2 · weak on: Overloaded
status: winner=approved; both-weak=untouched; note=edited; score-a=edited; chips-a=untouched; ship-a=approved; score-b=approved; chips-b=edited; ship-b=approved
ai-winner: A
ai-both-weak: 
ai-note: a is clear. b sloppy.
ai-score-a: 4 · weak on: Template layout
ai-score-b: 2 · weak on: Sloppy details; Overloaded

## beta
winner: 
both-weak: 
ship: 
note: 
score-a: 
score-b: 
status: ${FIELDS.map((f) => `${f}=untouched`).join('; ')}
ai-winner: B
ai-both-weak: yes
ai-note: both weak.
ai-score-a: 2
ai-score-b: 3
`;

test('pre-filled export: per-field status, untouched fields skipped in agreement and blank as owner ratings, corrections become calibration', () => {
  assert.deepEqual(parseStatus('winner=approved; chips-a=edited; bogus=x'), { winner: 'approved', 'chips-a': 'edited' });
  const p = parsePrefilled(PREFILLED);
  assert.equal(p.alpha.ai.A.score, 4);
  assert.equal(p.alpha.owner.A.score, 3);
  assert.deepEqual(p.alpha.ai.B.issues, ['Sloppy details', 'Overloaded']);
  const a = agreement(p, { scale: 7 });
  assert.deepEqual(a.winner, { agree: 1, of: 1, rate: 1 }, 'beta untouched: not counted');
  assert.equal(a.bothWeak.of, 0, 'both weak untouched on alpha');
  assert.equal(a.score.mae, 0.5); assert.equal(a.score.bias, 0.5);
  assert.equal(a.chips.sidesWithChips, 1, 'chips-a untouched: only side B compared');
  assert.equal(a.chips.overlap, 0.5);
  assert.equal(a.status.untouched, 9 + 2);
  // the owner lines of an untouched case parse as unrated
  assert.equal(parseExport(PREFILLED).beta.winner, null);
  const cal = calibrationFromPrefilled(9, p);
  assert.equal(cal.cases.length, 1);
  assert.equal(cal.cases[0].bothWeak, null);
  assert.equal(cal.cases[0].A.score, 3); assert.equal(cal.cases[0].A.issues, null);
  assert.deepEqual(cal.cases[0].edited, ['note', 'score-a', 'chips-b']);
  assert.equal(cal.cases[0].judge.A.score, 4);
});

test('judge-only rounds: winner ≥ 85% and MAE ≤ 0.75 in each of the last two rated rounds', () => {
  const r = (round, rate, mae) => ({ round, agreement: { winner: { of: 7, rate }, score: { mae } } });
  assert.equal(judgeOnlyAllowed([r(6, 0.9, 0.5)]).allowed, false);
  assert.equal(judgeOnlyAllowed([r(6, 0.9, 0.5), r(7, 0.86, 0.75)]).allowed, true);
  assert.equal(judgeOnlyAllowed([r(6, 0.9, 0.5), r(7, 0.71, 0.5)]).allowed, false);
  assert.equal(judgeOnlyAllowed([r(5, 0.5, 2), r(6, 0.9, 0.5), r(7, 1, 0.7)]).allowed, true, 'only the last two count');
  assert.equal(THRESHOLD.bias, 0.5);
});

test('judge-only rounds: bias above +0.5 blocks; never a third judge-only round in a row; a failed spot-check needs the rater next', () => {
  const r = (round, rate, mae, bias = 0) => ({ round, agreement: { winner: { of: 7, rate }, score: { mae, bias } } });
  const ok = [r(8, 0.9, 0.5), r(9, 0.9, 0.5)];
  assert.equal(judgeOnlyAllowed(ok).allowed, true);
  assert.equal(judgeOnlyAllowed([r(8, 0.9, 0.5, 0.6), r(9, 0.9, 0.5)]).allowed, false);
  assert.match(judgeOnlyAllowed([r(8, 0.9, 0.5, 0.6), r(9, 0.9, 0.5)]).reason, /bias/);
  const j = (round, spotOk = true) => ({ round, source: 'judge', spot: { ok: spotOk } });
  assert.equal(judgeOnlyAllowed([...ok, j(10)]).allowed, true, 'one judge-only round, spot-check passed');
  assert.equal(judgeOnlyAllowed([...ok, j(10), j(11)]).allowed, false, 'the third round is rated in full');
  assert.equal(judgeOnlyAllowed([...ok, j(10, false)]).allowed, false, 'a failed spot-check');
  const picked = pickSpotCases(['a', 'b', 'c', 'd', 'e'], { seed: 7 });
  assert.equal(picked.length, 2); assert.equal(new Set(picked).size, 2);
  assert.deepEqual(pickSpotCases(['a', 'b', 'c', 'd', 'e'], { seed: 7 }), picked, 'seeded');
  const side = (score) => ({ score });
  assert.equal(spotCheck({ x: { ai: { winner: 'A', A: side(3), B: side(2) }, owner: { winner: 'A', A: side(4), B: side(2) } } }).ok, true);
  assert.equal(spotCheck({ x: { ai: { winner: 'A', A: side(4), B: side(2) }, owner: { winner: 'B', A: side(3), B: side(3) } } }).ok, false);
  assert.equal(spotCheck({ x: { ai: { winner: 'A', A: side(5), B: side(2) }, owner: { winner: 'A', A: side(3), B: side(2) } } }).ok, false);
});

test('rater CLI: agree measures a judge run against a plain export; score on a pre-filled export writes the judge ledger and calibration', () => {
  const root = runRoot(); const jd = judges(root);
  const paste = join(root, 'owner.md');
  writeFileSync(paste, 'scale: 7\n\n## alpha\nwinner: A\nboth-weak: \nship: no\nscore-a: 3 · weak on: Template layout\nscore-b: 2\n\n## beta\nwinner: A\nboth-weak: yes\nship: no\nscore-a: 2\nscore-b: 2\n');
  const jl = join(root, 'judge.jsonl');
  let r = spawnSync(process.execPath, [CLI, 'agree', jd, '--paste', paste, '--judge-ledger', jl, '--round', 'round9'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /winner 1\/2 \(50%\)/);
  const e = readLedger(jl)[0];
  assert.equal(e.round, 'round9'); assert.equal(e.agreement.bothWeak.agree, 2);
  assert.equal(e.agreement.score.n, 3, 'beta B had no judge score');
  // pre-filled export through score
  r = spawnSync(process.execPath, [CLI, 'build', root, '--prefill', jd], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pre-filled 2 of 2 cases/);
  const pf = join(root, 'pf.md'); writeFileSync(pf, PREFILLED);
  const cal = join(root, 'cal');
  r = spawnSync(process.execPath, [CLI, 'score', root, '--paste', pf, '--ledger', join(root, 'l.jsonl'), '--judge-ledger', jl, '--calibration', cal], { encoding: 'utf8' });
  assert.match(r.stdout, /judge vs rater: winner 1\/1/);
  assert.equal(readLedger(jl).length, 2);
  assert.ok(existsSync(join(cal, 'round-9.json')));
  const res = JSON.parse(readFileSync(join(root, 'rater-result.json'), 'utf8'));
  assert.deepEqual(res.unscored, ['beta'], 'an untouched case is not an owner rating');
});

test('judge agent and look tool: blind, 1–7, three sizes, opening frames', () => {
  const md = readFileSync(join(here, '../agents/judge.md'), 'utf8');
  assert.match(md, /^---\nname: judge\n/);
  for (const s of ['Stay blind', 'not a quota', 'judge.json', 'judge-look.mjs', '--do', 'ISSUE_GROUPS', 'rater-issues.json']) assert.ok(md.includes(s), s);
  assert.deepEqual(Object.values(SIZES).map((s) => s.width), [1440, 1024, 390]);
  assert.ok(OPENING_MS.includes(0) && OPENING_MS.at(-1) >= 3000);
});

test('pre-filled rater in Chrome: blue until kept or changed, Approve side and case, chips, comment, export statuses, warning, 1440 and 1024', { skip: findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const root = runRoot();
  const { data } = raterData(root, { seed: 3 });
  applyPrefill(data, readJudges(judges(root)));
  const file = join(root, 'rate.html'); writeFileSync(file, raterHtml(data));
  const idx = data.cases.findIndex((c) => c.id === 'alpha');
  const browser = await launch();
  try {
    for (const width of [1440, 1024]) {
      const page = await browser.newPage();
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await page.goto(`${pathToFileURL(file).href}#${idx + 1}`);
      const ev = (js) => page.eval(`(() => { ${js} })()`);
      await ev('localStorage.clear(); return true;');
      await page.goto(`${pathToFileURL(file).href}?w=${width}#${idx + 1}`);
      assert.equal(await ev("return document.querySelector('.pf-legend').textContent.includes('blue = AI suggestion')"), true);
      assert.equal(await ev("return document.querySelector('#prog').textContent"), '0/9 confirmed');
      assert.equal(await ev("return document.querySelectorAll('.seg button.ai[aria-pressed=true]').length"), 3, 'winner and both scores blue');
      assert.equal(await ev("return document.querySelector('textarea').classList.contains('ai')"), true);
      // keep the blue winner by clicking it; change score A; remove a blue chip on B
      await ev("[...document.querySelectorAll('.winner button')].find((b) => b.textContent === 'A').click(); return true;");
      await ev("document.querySelectorAll('.card')[0].querySelectorAll('.score button')[2].click(); return true;");
      await ev("document.querySelectorAll('.card')[1].querySelector('.chip.ai').click(); return true;");
      let st = JSON.parse(await ev('return JSON.stringify(rec(cur().id).st)'));
      assert.equal(st.winner, 'ok'); assert.equal(st['score-a'], 'ed'); assert.equal(st['chips-b'], 'ed');
      assert.equal(await ev("return rec(cur().id).winner"), 'A', 'clicking a blue value keeps it');
      assert.equal(await ev("return document.querySelectorAll('.winner button.ai').length"), 0, 'kept winner turns black');
      // Approve side A keeps its blue chip (black now); typing in the comment makes it the rater's
      await ev("document.querySelector('#apprA').click(); return true;");
      assert.equal(await ev("return document.querySelectorAll('.card')[0].querySelectorAll('.chip[aria-pressed=true]:not(.ai)').length"), 1);
      await ev("const t = document.querySelector('textarea'); t.value += ' mine'; t.dispatchEvent(new Event('input', { bubbles: true })); return true;");
      assert.equal(await ev("return document.querySelector('textarea').classList.contains('ai')"), false);
      assert.equal(await ev("return document.querySelector('#prog').textContent"), '6/9 confirmed');
      // export: still-blue warning; statuses; untouched values not in the owner lines
      await ev("document.querySelector('#exportBtn').click(); return true;");
      assert.match(await ev("return document.querySelector('#dlgWarn').textContent"), /Still blue: case \d \(3 of 9\), case \d \(9 of 9\)/);
      const out = await ev('return exportText()');
      const p = parsePrefilled(out);
      assert.equal(p.alpha.status.winner, 'approved'); assert.equal(p.alpha.status['score-a'], 'edited'); assert.equal(p.alpha.status['both-weak'], 'untouched');
      assert.equal(p.alpha.owner.A.score, 3); assert.equal(p.alpha.ai.A.score, 4);
      assert.equal(p.beta.owner.winner, '', 'untouched winner is blank'); assert.equal(p.beta.ai.winner, 'B');
      assert.equal(p.alpha.owner.B.score, 0, 'score B untouched: blank');
      await ev("document.querySelector('#dlg').close(); return true;");
      // Y approves the whole case
      await ev(`go(${1 - idx}); dispatchEvent(new KeyboardEvent('keydown', { key: 'y' })); return true;`);
      assert.equal(await ev("return document.querySelector('#prog').textContent"), '9/9 confirmed');
      assert.equal(await ev("return document.querySelector('#count').textContent"), '0 of 2 confirmed', 'beta is approved but its B score was off the scale, so it is not rated yet');
      assert.deepEqual(await ev("return missingOf('beta')"), ['score B']);
      assert.equal(await ev("return document.querySelector('#side').scrollWidth <= document.querySelector('#side').clientWidth"), true, 'no sideways overflow');
      await page.close?.();
    }
  } finally { await browser.close(); }
});

test('rater loads a side the first time it is shown, at its real size (a page loaded in a hidden 0x0 frame measured 0x0)', { skip: findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const root = runRoot();
  const probe = '<!doctype html><body><script>window.loadedAt = innerWidth + "x" + innerHeight;</script></body>';
  for (const id of ['alpha', 'beta']) for (const arm of ['new', 'old']) writeFileSync(join(root, 'arms', arm, id, 'index.html'), probe);
  const { data } = raterData(root, { seed: 3 });
  const file = join(root, 'rate.html'); writeFileSync(file, raterHtml(data));
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(`${pathToFileURL(file).href}#1`);
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    const sizes = () => ev("return JSON.stringify([...document.querySelectorAll('iframe')].map((f) => (f.contentWindow && f.contentWindow.loadedAt) || ''))");
    await new Promise((r) => setTimeout(r, 400));
    let s = JSON.parse(await sizes());
    assert.match(s[0], /^1440x\d+$/, 'A loads at the desktop size');
    assert.equal(s[1], '', 'B is not loaded while hidden');
    await ev("setView('B'); return true;"); await new Promise((r) => setTimeout(r, 400));
    s = JSON.parse(await sizes());
    assert.match(s[1], /^1440x\d+$/, 'B loads at the desktop size when first shown');
    await ev("setView('A'); return true;"); await new Promise((r) => setTimeout(r, 200));
    assert.match(JSON.parse(await sizes())[0], /^1440x/, 'flipping back does not reload A');
  } finally { await browser.close(); }
});
