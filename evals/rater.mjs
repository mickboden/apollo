#!/usr/bin/env node
// Blind HTML rater: the standard way to rate a round (live pages, not screenshots).
//
//   node evals/rater.mjs build <runRoot> [--round round4] [--reveal] [--labels new=Apollo,old=No Apollo] [--out <file>] [--seed n] [--cases a,b]
//   node evals/rater.mjs score <runRoot> [--paste <file> | -] [--label l] [--track t] [--ledger <file> | --no-ledger] [--json]
//
// build reads <runRoot>/cases/<case>/ (prompt.md, case.json, fixtures/site/ for Fix and Refine) and
// <runRoot>/arms/<arm>/<case>/ (from evals/collect.mjs), and writes one self-contained page:
//   <runRoot>/rater/rate-<round>.html        blind: sides A and B per case, no arm names anywhere in the file
//   <runRoot>/rater/<round>-revealed.html    with --reveal: the same page labelled per arm (Apollo / No Apollo)
// Sides come from <runRoot>/sheets-key.json, shared with sheets.mjs; a missing key is drawn and written.
// Every page is inlined (iframe srcdoc), so the file works when opened from anywhere; only fonts, photos and
// pinned CDN libraries load from the network.
//
// score takes the text the rater exports (Export results → Copy), saved to a file or piped in with "-"
// (default <runRoot>/rater/results.md), reveals the key, prints the tally and any case where the picked
// winner scored lower than the loser, writes <runRoot>/rater-result.json and appends it to the ledger.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from '../scripts/lib/args.mjs';
import { readRun } from './lib/cases.mjs';
import { appendLedger, ledgerPath } from './lib/ledger.mjs';
import { parseExport, parseLabels, raterData, raterHtml, tallyRated } from './lib/rater.mjs';

const USAGE = 'Usage: node evals/rater.mjs build <runRoot> [--round r] [--reveal] [--labels new=Apollo,old=No Apollo] [--out f] [--seed n] [--cases a,b]\n       node evals/rater.mjs score <runRoot> [--paste f|-] [--label l] [--track t] [--ledger f | --no-ledger] [--json]';
const LEAK = /\b(apollo|impeccable|critic-bar|claude_plugin_root|design-taste)\b/i;

function build(root, flags) {
  const { key, keyPath, data } = raterData(root, {
    round: flags.round, reveal: !!flags.reveal, labels: parseLabels(flags.labels),
    seed: flags.seed ? Number(flags.seed) : undefined, cases: flags.cases?.split(',').map((s) => s.trim()),
  });
  if (!existsSync(keyPath)) writeFileSync(keyPath, `${JSON.stringify(key, null, 2)}\n`);
  const html = raterHtml(data);
  const out = resolve(flags.out || join(root, 'rater', data.revealed ? `${data.round}.html` : `rate-${data.round}.html`));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB, ${data.cases.length} cases${data.revealed ? ', sides revealed' : ', sides hidden'}`);
  for (const c of data.cases) {
    const leaks = ['A', 'B'].filter((s) => LEAK.test(c[s]));
    if (leaks.length) console.error(`warning: ${c.id} page ${leaks.join(' and ')} names a tool (${LEAK.exec(c[leaks[0]])[0]}); a rater could tell the arms apart`);
    if (c.change) console.log(`  ${c.id}: changed A ${Math.round((c.change.A?.share ?? 0) * 100)}%, B ${Math.round((c.change.B?.share ?? 0) * 100)}% of the start page`);
  }
}

function score(root, flags) {
  const src = flags.paste === '-' ? readFileSync(0, 'utf8') : readFileSync(resolve(flags.paste || join(root, 'rater', 'results.md')), 'utf8');
  mkdirSync(join(root, 'rater'), { recursive: true });
  if (flags.paste) writeFileSync(join(root, 'rater', 'results.md'), src);
  const key = JSON.parse(readFileSync(join(root, 'sheets-key.json'), 'utf8'));
  const run = readRun(root);
  const t = tallyRated(parseExport(src), key);
  const track = flags.track || run?.track || 'creative';
  const entry = { run: `${basename(root)}@${run?.startedAt || 'unknown'}`, date: new Date().toISOString(), track, source: 'rater',
    label: flags.label || run?.label || run?.apollo?.version || '', apollo: run?.apollo || null, armLabels: run?.arms || null, ...t };
  writeFileSync(join(root, 'rater-result.json'), `${JSON.stringify(entry, null, 2)}\n`);
  if (flags.json) console.log(JSON.stringify(entry, null, 2));
  else {
    for (const c of t.cases) {
      const sc = c.scores ? `  scores ${t.arms.map((a) => `${a} ${c.scores[a] ?? '-'}`).join(' / ')}` : '';
      console.log(`${c.case.padEnd(28)} A=${c.A} B=${c.B}  pick ${c.pick.padEnd(3)} → ${c.winner.padEnd(5)} ship ${c.ship === null ? '?' : c.ship ? 'yes' : 'no'}${c.bothWeak ? '  both weak' : ''}${sc}`);
    }
    if (t.unscored.length) console.log(`unscored: ${t.unscored.join(', ')}`);
    const other = t.arms.find((a) => a !== t.focus);
    console.log(`${t.focus} won ${t.totals.wins[t.focus]}, ${other} won ${t.totals.wins[other]}, ties ${t.totals.ties}; both weak ${t.totals.bothWeak}; ${t.focus} good enough to ship in ${t.totals.focusShippable}/${t.totals.scored}`);
    console.log(`mean score ${t.arms.map((a) => `${a} ${t.totals.meanScore[a] ?? '-'}`).join(', ')}; would ship ${t.arms.map((a) => `${a} ${t.totals.wouldShip[a]}`).join(', ')}`);
  }
  for (const k of t.conflicts) console.error(`check: ${k.case}: winner ${k.winner} scored ${k.winnerScore}, lower than the loser's ${k.loserScore}; scores probably swapped, confirm with the rater`);
  if (!flags['no-ledger']) {
    const file = resolve(flags.ledger || ledgerPath(track));
    appendLedger(file, entry);
    console.log(`recorded in ${file}`);
  }
  return t.unscored.length ? 1 : 0;
}

let parsed;
try { parsed = parseArgs(process.argv.slice(2), { string: ['round', 'labels', 'out', 'seed', 'cases', 'paste', 'label', 'track', 'ledger'], boolean: ['reveal', 'no-ledger', 'json'] }); } catch (e) { console.error(`${e.message}\n${USAGE}`); process.exit(2); }
const { flags, positionals: [cmd, dir] } = parsed;
try {
  if (cmd === 'build' && dir) build(resolve(dir), flags);
  else if (cmd === 'score' && dir) process.exitCode = score(resolve(dir), flags);
  else { console.error(USAGE); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
