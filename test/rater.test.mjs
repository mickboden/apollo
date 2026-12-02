import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, launch } from '../scripts/lib/cdp.mjs';
import { exportMeta, ISSUE_GROUPS, ISSUES, mergeIssues, newIssues, normScore, parseExport, parseLabels, parseSide, promptParts, raterData, raterHtml, readAddedIssues, scoreConflict, tallyRated, TEMPLATE } from '../evals/lib/rater.mjs';
import { readLedger } from '../evals/lib/ledger.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CLI = join(here, '../evals/rater.mjs');
const PROMPT = `---\nname: x\n---\nMake this site look less sloppy.\n\nThe current page is ./site/index.html. Leave it as it is and write the result to ./out/index.html.\n\nThis is an unattended evaluation run. Blah.\n\nFacts:\n- Brand: Tamsin Tools lends drills. (Fictional.)\n- Audience: renters.\n\nOutput rules:\n- One file.\n`;

// A run root with two arms, one New case and one Refine case with a start page.
function runRoot() {
  const root = mkdtempSync(join(tmpdir(), 'apollo-rater-'));
  const page = (body) => `<!doctype html><html><body><h1>${body}</h1><p>one</p><p>two</p></body></html>`;
  for (const [id, lane] of [['alpha', 'new'], ['beta', 'refine']]) {
    const dir = join(root, 'cases', id);
    mkdirSync(join(dir, 'fixtures', 'site'), { recursive: true });
    writeFileSync(join(dir, 'prompt.md'), PROMPT);
    writeFileSync(join(dir, 'case.json'), JSON.stringify({ id, track: 'creative', lane, rater: { brand: `Brand ${id}`, kind: 'Kind', ...(id === 'alpha' && { defaultDevice: 'phone' }) } }));
    if (lane === 'refine') writeFileSync(join(dir, 'fixtures', 'site', 'index.html'), page('start'));
    for (const arm of ['new', 'old']) {
      mkdirSync(join(root, 'arms', arm, id), { recursive: true });
      writeFileSync(join(root, 'arms', arm, id, 'index.html'), arm === 'new' ? page(`${id} new </script> page`) : page('start'));
    }
  }
  writeFileSync(join(root, 'run.json'), JSON.stringify({ track: 'creative', round: 'roundT', startedAt: 't0', apollo: { version: '0.1.0', commit: 'abc' }, arms: { new: 'apollo', old: 'baseline' } }));
  return root;
}

test('promptParts keeps the request and the facts, drops boilerplate', () => {
  const p = promptParts(PROMPT);
  assert.equal(p.task, 'Make this site look less sloppy.');
  assert.deepEqual(p.facts, ['Brand: Tamsin Tools lends drills.', 'Audience: renters.']);
  assert.deepEqual(parseLabels('new=Apollo, old=No Apollo'), { new: 'Apollo', old: 'No Apollo' });
});

test('rater data: blind build has no arm names, Refine cases carry the start page and how much each side changed', () => {
  const root = runRoot();
  const { key, data } = raterData(root, { seed: 3 });
  assert.equal(data.round, 'roundT');
  const beta = data.cases.find((c) => c.id === 'beta');
  assert.ok(beta.before.includes('start'));
  const newSide = key.sides.beta.A === 'new' ? 'A' : 'B';
  const oldSide = newSide === 'A' ? 'B' : 'A';
  assert.ok(beta.change[newSide].share > 0, 'the changed side shows a change');
  assert.equal(beta.change[oldSide].share, 0, 'an untouched copy shows 0%');
  assert.equal(data.cases.find((c) => c.id === 'alpha').defaultDevice, 'phone');
  assert.equal(data.cases.find((c) => c.id === 'alpha').before, undefined, 'New cases get no Before view');
  const html = raterHtml(data);
  assert.doesNotMatch(html, /"labels"|Apollo|"sides"|"arms"|sheets-key/);
  assert.doesNotMatch(html.split('const DATA = ')[1].split('\n')[0], /<\/script>/i, 'page content cannot close the data script');
  const rev = raterData(root, { reveal: true }).data;
  assert.equal(rev.round, 'roundT-revealed');
  assert.match(rev.cases[0].labels.A, /^A · (Apollo|No Apollo)$/);
});

test('the template keeps every rater feature and the round-4 additions', () => {
  const t = readFileSync(TEMPLATE, 'utf8');
  for (const s of ['/*__DATA__*/null', 'srcdoc', 'localStorage', "desktop:{w:1440", "laptop:{w:1024", "phone:{w:390", "'Side by side'", "['trio','Before | A | B']", 'Would ship', 'Both weak', 'Weak on', 'exportText', "e.key === ' '", "k === 's'", "k === 'd'", 'Swap the two scores', 'changeText',
    "[6,'Ships'],[7,'Top tier']", '4 = decent but clearly not there', '6 = would ship next to your top tier', "'scale: ' + SCALE_N", 'added-issues: ', "'+ add issue'", 'apollo-rater-issues', "join('; ')", "class:'grp'", "clamp(356px,30vw,392px)"]) assert.ok(t.includes(s), `template lost: ${s}`);
});

test('paste-back: parse the export, flag a winner scored below the loser, map scores to arms', () => {
  assert.deepEqual(parseSide('4 (ships) · weak on: Typography, Motion'), { score: 4, ship: true, issues: ['Typography', 'Motion'] });
  assert.deepEqual(parseSide(''), { score: 0, ship: false, issues: [] });
  const text = '# Blind rating · roundT\n\n## alpha\nwinner: B\nboth-weak: \nship: no\nnote: nice / but\nscore-a: 4\nscore-b: 2 · weak on: Layout\n\n## beta\nwinner: A\nboth-weak: yes\nship: no\nnote: \nscore-a: 2\nscore-b: 2\n';
  const s = parseExport(text);
  assert.equal(s.alpha.winner, 'B');
  assert.equal(s.alpha.B.score, 2);
  assert.deepEqual(scoreConflict(s.alpha), { winner: 'B', winnerScore: 2, loserScore: 4 });
  assert.equal(scoreConflict(s.beta), null);
  const key = { arms: ['new', 'old'], sides: { alpha: { A: 'old', B: 'new' }, beta: { A: 'new', B: 'old' } } };
  const t = tallyRated(s, key);
  assert.equal(t.totals.wins.new, 2);
  assert.deepEqual(t.cases.find((c) => c.case === 'alpha').scores, { old: 4, new: 2 });
  assert.equal(t.conflicts.length, 1);
  assert.equal(t.totals.meanScore.new, 2);
  assert.equal(t.totals.issues.new.Layout, 1);
});

test('rater CLI: build blind and revealed pages, then score a pasted export into the ledger', () => {
  const root = runRoot();
  let r = spawnSync(process.execPath, [CLI, 'build', root, '--seed', '5'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const blind = readFileSync(join(root, 'rater', 'rate-roundT.html'), 'utf8');
  assert.doesNotMatch(blind, /No Apollo|· Apollo/);
  r = spawnSync(process.execPath, [CLI, 'build', root, '--reveal'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(join(root, 'rater', 'roundT-revealed.html'), 'utf8'), /No Apollo/);
  const key = JSON.parse(readFileSync(join(root, 'sheets-key.json'), 'utf8'));
  assert.equal(key.seed, 5, 'the revealed build reuses the blind key');
  const paste = join(root, 'paste.md');
  writeFileSync(paste, '## alpha\nwinner: A\nship: yes\nscore-a: 3\nscore-b: 5\n\n## beta\nwinner: tie\nship: no\nscore-a: 2\nscore-b: 2\n');
  const ledger = join(root, 'ledger.jsonl');
  r = spawnSync(process.execPath, [CLI, 'score', root, '--paste', paste, '--ledger', ledger], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /alpha: winner A scored 3, lower than the loser's 5/);
  const res = JSON.parse(readFileSync(join(root, 'rater-result.json'), 'utf8'));
  assert.equal(res.source, 'rater');
  assert.equal(res.totals.scored, 2);
  assert.equal(readLedger(ledger).length, 1);
  assert.ok(readFileSync(join(root, 'rater', 'results.md'), 'utf8').includes('## alpha'));
});

test('rater page in Chrome: three-pane Before | A | B, the swapped-score warning and its fix, all three sizes', { skip: findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const root = runRoot();
  const { data } = raterData(root, { seed: 2 });
  const file = join(root, 'rate.html');
  writeFileSync(file, raterHtml(data));
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(`${pathToFileURL(file).href}#2`);
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    const key = (k) => ev(`dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)} })); return true;`);
    const visible = () => ev("return [...document.querySelectorAll('.pane')].filter((p) => !p.hidden).length");
    assert.equal(await ev("return document.querySelector('.brand').textContent"), 'Brand beta');
    await key('d');
    assert.equal(await visible(), 3, 'Before | A | B shows three panes');
    assert.deepEqual(await ev("return [...document.querySelectorAll('.pane')].filter((p) => !p.hidden).sort((a, b) => a.style.order - b.style.order).map((p) => p.querySelector('.letter').textContent)"), ['Before', 'A', 'B']);
    assert.match(await ev("return document.querySelector('.pane:not(.before) .chg').textContent"), /^changed \d+%/);
    await key('s');
    assert.equal(await visible(), 2);
    await key(' ');
    assert.equal(await visible(), 1);
    // pick B, then score A 4 and B 2: the warning shows; swapping fixes it
    await key('b');
    await ev("const cards = document.querySelectorAll('.card'); cards[0].querySelectorAll('.score button')[3].click(); cards[1].querySelectorAll('.score button')[1].click(); return true;");
    assert.equal(await ev("return document.querySelector('#warn').classList.contains('on')"), true, 'the warning shows');
    assert.equal(await ev("return document.querySelector('.tab[aria-current=true]').classList.contains('conflict')"), true);
    assert.match(await ev("return exportText()"), /check: winner B scored 2, lower than A 4/);
    await ev("document.querySelector('#warn button').click(); return true;");
    assert.equal(await ev("return document.querySelector('#warn').classList.contains('on')"), false, 'swapping clears it');
    assert.match(await ev("return exportText()"), /## beta\nwinner: B[\s\S]*score-a: 2\nscore-b: 4/);
    for (const [label, w] of [['Desktop 1440', 1440], ['Laptop 1024', 1024], ['Phone 390', 390]]) {
      await ev(`[...document.querySelectorAll('#devSeg button')].find((b) => b.textContent === ${JSON.stringify(label)}).click(); return true;`);
      assert.equal(await ev("return parseInt(document.querySelector('.pane:not([hidden]) .dev').style.width)"), w);
    }
    assert.equal(await ev("return JSON.parse(localStorage.getItem('apollo-blind-roundT')).beta.winner"), 'B', 'autosaved');
    // seven score buttons; grouped chips with a picked count; "+ add issue" offers it on every case and exports it
    assert.equal(await ev("return document.querySelectorAll('.card')[0].querySelectorAll('.score button').length"), 7);
    await ev("document.querySelectorAll('.card')[0].querySelector('.grp .chip').click(); return true;");
    assert.equal(await ev("return document.querySelectorAll('.card')[0].querySelector('.grp .gn').textContent"), '1');
    await ev("const c = document.querySelectorAll('.card')[1]; c.querySelector('.add input').value = 'Logo tiny; blurry'; c.querySelector('.add').requestSubmit(); return true;");
    const out = await ev('return exportText()');
    assert.match(out, /^scale: 7$/m);
    assert.match(out, /^added-issues: Logo tiny, blurry$/m);
    assert.match(out, /score-b: 4 · weak on: Logo tiny, blurry/);
    assert.match(out, /score-a: 2 · weak on: Sloppy details/);
    await key('ArrowLeft');
    assert.ok(await ev("return [...document.querySelectorAll('.grp')].some((g) => g.querySelector('summary').textContent === 'Added' && g.textContent.includes('Logo tiny, blurry'))"), 'offered on the other case');
    assert.deepEqual(await ev("return JSON.parse(localStorage.getItem('apollo-rater-issues'))"), ['Logo tiny, blurry']);
  } finally { await browser.close(); }
});

test('1–7 scale: data defaults to 7, an export without a scale line is 1–5, means are also given 0–1', () => {
  const { data } = raterData(runRoot(), { seed: 1 });
  assert.equal(data.scale, 7);
  assert.deepEqual(data.issueGroups.map((g) => g.group).slice(0, 7), ['Look & finish', 'Colour & imagery', 'Motion', 'Task & fit', '3D', 'Refine', 'Other']);
  assert.ok(ISSUES.every((i) => !i.includes(';')), 'no default issue holds the export separator');
  assert.equal(new Set(ISSUES).size, ISSUES.length);
  assert.deepEqual(exportMeta('# Blind rating · r\n\n## a\nwinner: A\n'), { scale: 5, addedIssues: [] });
  assert.deepEqual(exportMeta('# Blind rating · r\nscale: 7\nadded-issues: Hero blurry, low-res; Logo tiny\n\n## a\n'), { scale: 7, addedIssues: ['Hero blurry, low-res', 'Logo tiny'] });
  assert.deepEqual(parseSide("6 (ships) · weak on: Boring, doesn't catch you; Looks cheap"), { score: 6, ship: true, issues: ["Boring, doesn't catch you", 'Looks cheap'] });
  assert.equal(normScore(4, 7), 0.5);
  assert.equal(normScore(3, 5), 0.5);
  const s = parseExport('# x\nscale: 7\n\n## alpha\nwinner: A\nscore-a: 6\nscore-b: 3\n\n## beta\nwinner: A\nscore-a: 5\nscore-b: 2\n');
  const t = tallyRated(s, { arms: ['new', 'old'], sides: { alpha: { A: 'new', B: 'old' }, beta: { A: 'new', B: 'old' } } }, { scale: 7 });
  assert.equal(t.scale, 7);
  assert.equal(t.totals.meanScore.new, 5.5);
  assert.equal(t.totals.meanNorm.new, 0.75);
  assert.equal(tallyRated(s, { arms: ['new', 'old'], sides: { alpha: { A: 'new', B: 'old' }, beta: { A: 'new', B: 'old' } } }).scale, 5, 'scale defaults to 1–5');
});

test('added issues: new ones merge into the issues file once, and the next build offers them in an Added group', () => {
  const root = runRoot();
  const file = join(root, 'rater-issues.json');
  const scores = parseExport('# x\nscale: 7\nadded-issues: Logo tiny\n\n## alpha\nwinner: A\nscore-a: 4 · weak on: Sloppy details; Hero blurry\nscore-b: 3\n');
  const meta = exportMeta('# x\nscale: 7\nadded-issues: Logo tiny\n\n## alpha\n');
  assert.deepEqual(newIssues(scores, meta).sort(), ['Hero blurry', 'Logo tiny']);
  assert.deepEqual(mergeIssues(file, ['Sloppy details'], {}), [], 'a default chip is never added');
  assert.throws(() => readFileSync(file), 'nothing new: no file written');
  assert.deepEqual(mergeIssues(file, newIssues(scores, meta), { round: 'r6' }).sort(), ['Hero blurry', 'Logo tiny']);
  assert.deepEqual(mergeIssues(file, ['Logo tiny'], {}), [], 'kept once');
  assert.deepEqual(readAddedIssues(file).sort(), ['Hero blurry', 'Logo tiny']);
  const { data } = raterData(root, { seed: 1, issuesFile: file });
  assert.deepEqual(data.issueGroups.at(-1), { group: 'Added', issues: readAddedIssues(file) });
  assert.equal(data.issueGroups.length, ISSUE_GROUPS.length + 1);
});

test('rater CLI: a 1–7 export records its scale and keeps added issues for the next round', () => {
  const root = runRoot();
  assert.equal(spawnSync(process.execPath, [CLI, 'build', root, '--seed', '5'], { encoding: 'utf8' }).status, 0);
  const paste = join(root, 'paste.md');
  writeFileSync(paste, '# Blind rating · roundT\nscale: 7\nadded-issues: Logo tiny\n\n## alpha\nwinner: A\nship: no\nscore-a: 6 · weak on: Logo tiny; Looks cheap\nscore-b: 3\n\n## beta\nwinner: tie\nship: no\nscore-a: 2\nscore-b: 2\n');
  const issues = join(root, 'issues.json');
  const r = spawnSync(process.execPath, [CLI, 'score', root, '--paste', paste, '--no-ledger', '--issues', issues], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /mean score \(1–7\)/);
  assert.match(r.stdout, /new issues kept for the next rater: Logo tiny/);
  const res = JSON.parse(readFileSync(join(root, 'rater-result.json'), 'utf8'));
  assert.equal(res.scale, 7);
  assert.ok(Object.values(res.totals.issues).some((m) => m['Logo tiny'] === 1));
  assert.deepEqual(readAddedIssues(issues), ['Logo tiny']);
});

test('rater export warns when a case has no winner or a missing score, and says so in the export (round 6 went out with a blank score)', { skip: findChrome(process.env) ? false : 'Chrome not installed', timeout: 60000 }, async () => {
  const root = runRoot();
  const { data } = raterData(root, { seed: 2 });
  const file = join(root, 'rate.html');
  writeFileSync(file, raterHtml(data));
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(`${pathToFileURL(file).href}#1`);
    const ev = (js) => page.eval(`(() => { ${js} })()`);
    // case 1: winner A and score A only
    await ev("dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); document.querySelectorAll('.card')[0].querySelectorAll('.score button')[4].click(); return true;");
    await ev("document.querySelector('#exportBtn').click(); return true;");
    assert.equal(await ev("return document.querySelector('#dlgWarn').hidden"), false, 'the warning shows before copying');
    const warn = await ev("return document.querySelector('#dlgWarn').textContent");
    assert.match(warn, /Not rated yet: case 1 \(score B\), case 2 \(winner, score A, score B\)/);
    const out = await ev('return exportText()');
    assert.match(out, /^missing: score B$/m);
    // "Go to case" closes the dialog on the first gap; completing every case clears the warning
    await ev("document.querySelector('#dlgWarn .missing button').click(); return true;");
    assert.equal(await ev("return document.querySelector('#dlg').open"), false);
    const n = await ev('return DATA.cases.length');
    for (let i = 0; i < n; i++) await ev(`go(${i}); dispatchEvent(new KeyboardEvent('keydown', { key: 'b' })); const c = document.querySelectorAll('.card'); c[0].querySelectorAll('.score button')[2].click(); c[1].querySelectorAll('.score button')[4].click(); return true;`);
    await ev("document.querySelector('#exportBtn').click(); return true;");
    assert.equal(await ev("return document.querySelector('#dlgWarn').hidden"), true, 'all rated: no warning');
    assert.doesNotMatch(await ev('return exportText()'), /^missing:/m);
    assert.ok(Object.keys(parseExport(out)).length >= 1, 'an export with a missing line still parses');
  } finally { await browser.close(); }
});
