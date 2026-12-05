#!/usr/bin/env node
// Blind HTML rater: the standard way to rate a round (live pages, not screenshots).
//
//   node evals/rater.mjs build <runRoot> [--round round4] [--reveal] [--labels new=Apollo,old=No Apollo] [--out <file>] [--seed n] [--cases a,b] [--scale 7]
//   node evals/rater.mjs score <runRoot> [--paste <file> | -] [--label l] [--track t] [--ledger <file> | --no-ledger] [--issues <file>] [--judge-ledger <file>] [--calibration <dir>] [--json]
//   node evals/rater.mjs agree <judgeDir|judges.json> --paste <rater export> [--round r] [--judge-ledger <file> | --no-ledger] [--json]
//
// --prefill <judgeDir|judges.json> on build: the blind judge's values (agents/judge.md, one <case>/judge.json each) go into
// the page as blue suggestions the rater approves or corrects; the export then records per field the AI value, the
// rater's value and its status (approved / edited / untouched), and untouched values are never counted as ratings.
// score on such an export also measures the judge against the rater (winner, both weak, score MAE and bias, chip
// overlap), appends that to evals/ledger/judge.jsonl and writes the rater's corrections to
// evals/judge-calibration/<round>.json for the next judge and critic-bar. agree does the same measurement for a
// judge run against a plain rater export (a round rated without pre-fill, as when validating the judge).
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
// Scores are 1–7 from round 6 on; the export's `scale:` line says which (none: 1–5, rounds 1–5), the result and
// ledger record it, and the mean is also given 0–1 ((s - 1) / (scale - 1)) so rounds on both scales compare.
// Issues the rater added ("+ add issue") are merged into evals/rater-issues.json (or --issues <file>), which
// the next build offers as chips; the file is written only when an issue is new.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from '../scripts/lib/args.mjs';
import { readRun } from './lib/cases.mjs';
import { appendLedger, ledgerPath } from './lib/ledger.mjs';
import { agreement, applyPrefill, calibrationFromPrefilled, judgeToAi, parsePrefilled, readJudges } from './lib/judge.mjs';
import { exportMeta, ISSUES_FILE, mergeIssues, newIssues, parseExport, parseLabels, raterData, raterHtml, tallyRated } from './lib/rater.mjs';

const USAGE = 'Usage: node evals/rater.mjs build <runRoot> [--round r] [--reveal] [--labels new=Apollo,old=No Apollo] [--out f] [--seed n] [--cases a,b] [--prefill judgeDir]\n       node evals/rater.mjs score <runRoot> [--paste f|-] [--label l] [--track t] [--ledger f | --no-ledger] [--issues f] [--judge-ledger f] [--calibration dir] [--json]\n       node evals/rater.mjs agree <judgeDir> --paste <rater export> [--round r] [--judge-ledger f | --no-ledger] [--json]';
const JUDGE_LEDGER = join(dirname(new URL(import.meta.url).pathname), 'ledger', 'judge.jsonl');
const CALIBRATION_DIR = join(dirname(new URL(import.meta.url).pathname), 'judge-calibration');
const roundNo = (r) => /(\d+)/.exec(String(r || ''))?.[1] || String(r || 'round');
function printAgreement(a) {
  console.log(`judge vs rater: winner ${a.winner.agree}/${a.winner.of}${a.winner.rate === null ? '' : ` (${Math.round(a.winner.rate * 100)}%)`}, both weak ${a.bothWeak.agree}/${a.bothWeak.of}, score MAE ${a.score.mae ?? '-'} (A ${a.score.maeA ?? '-'}, B ${a.score.maeB ?? '-'}), bias ${a.score.bias ?? '-'} (judge minus rater, 1–${a.scale}), chip overlap ${a.chips.overlap ?? '-'} over ${a.chips.sidesWithChips} sides (${a.chips.shared} shared of judge ${a.chips.judgeChips} / rater ${a.chips.raterChips})${a.status ? `; fields approved ${a.status.approved}, edited ${a.status.edited}, untouched ${a.status.untouched}` : ''}`);
  for (const c of a.cases) console.log(`  ${c.case.padEnd(28)} winner ${c.winner === undefined ? '-' : c.winner ? 'same' : 'DIFF'}  both weak ${c.bothWeak === undefined ? '-' : c.bothWeak ? 'same' : 'DIFF'}  A ${c.dA === undefined ? '-' : (c.dA > 0 ? '+' : '') + c.dA}  B ${c.dB === undefined ? '-' : (c.dB > 0 ? '+' : '') + c.dB}`);
}
const LEAK = /\b(apollo|impeccable|critic-bar|claude_plugin_root|design-taste)\b/i;

function build(root, flags) {
  const { key, keyPath, data } = raterData(root, {
    round: flags.round, reveal: !!flags.reveal, labels: parseLabels(flags.labels),
    seed: flags.seed ? Number(flags.seed) : undefined, ...(flags.scale && { scale: Number(flags.scale) }), cases: flags.cases?.split(',').map((s) => s.trim()),
  });
  if (!existsSync(keyPath)) writeFileSync(keyPath, `${JSON.stringify(key, null, 2)}\n`);
  if (flags.prefill) {
    const missing = applyPrefill(data, readJudges(resolve(flags.prefill)));
    console.log(`pre-filled ${data.prefill.cases} of ${data.cases.length} cases from ${flags.prefill}${missing.length ? `; no judge for ${missing.join(', ')}` : ''}`);
    // Round 10: one reading order favours A (see mergeOrders). Say so when a case has no swapped-order judge.
    if (data.prefill.orderChecked < data.prefill.cases) console.error(`warning: ${data.prefill.cases - data.prefill.orderChecked} of ${data.prefill.cases} pre-filled cases were judged in one order only; build judge folders with evals/judge-folders.mjs (both orders) and run a judge on each <case>.swap too`);
  }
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
  const meta = exportMeta(src);
  const scores = parseExport(src);
  const t = tallyRated(scores, key, { scale: meta.scale });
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
    console.log(`mean score (1–${t.scale}) ${t.arms.map((a) => `${a} ${t.totals.meanScore[a] ?? '-'}`).join(', ')}; 0–1 ${t.arms.map((a) => `${a} ${t.totals.meanNorm[a] ?? '-'}`).join(', ')}; would ship ${t.arms.map((a) => `${a} ${t.totals.wouldShip[a]}`).join(', ')}`);
    for (const a of t.arms) {
      const iss = Object.entries(t.totals.issues[a]).sort((x, y) => y[1] - x[1]);
      if (iss.length) console.log(`issues ${a}: ${iss.map(([i, n]) => `${i} ${n}`).join('; ')}`);
    }
  }
  const pre = parsePrefilled(src);
  if (Object.keys(pre).length) {
    const a = agreement(pre, { scale: meta.scale });
    const round = run?.round || basename(root);
    printAgreement(a);
    if (!flags['no-ledger']) { appendLedger(resolve(flags['judge-ledger'] || JUDGE_LEDGER), { round, date: new Date().toISOString(), source: 'prefill', agreement: a }); console.log(`judge agreement recorded in ${flags['judge-ledger'] || JUDGE_LEDGER}`); }
    const cal = calibrationFromPrefilled(Number(roundNo(round)) || round, pre, { scale: meta.scale });
    if (cal.cases.length && !flags['no-ledger']) { const f = join(resolve(flags.calibration || CALIBRATION_DIR), `round-${roundNo(round)}.json`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `${JSON.stringify(cal, null, 2)}\n`); console.log(`calibration examples for the next judge: ${f}`); }
  }
  const added = mergeIssues(resolve(flags.issues || ISSUES_FILE), newIssues(scores, meta), { round: run?.round || basename(root) });
  if (added.length) console.log(`new issues kept for the next rater: ${added.join('; ')}`);
  for (const k of t.conflicts) console.error(`check: ${k.case}: winner ${k.winner} scored ${k.winnerScore}, lower than the loser's ${k.loserScore}; scores probably swapped, confirm with the rater`);
  if (!flags['no-ledger']) {
    const file = resolve(flags.ledger || ledgerPath(track));
    appendLedger(file, entry);
    console.log(`recorded in ${file}`);
  }
  return t.unscored.length ? 1 : 0;
}

// A judge run against a plain rater export (no pre-fill): the same measurement, per field.
function agree(src, flags) {
  if (!flags.paste) throw new Error('agree needs --paste <rater export>');
  const text = readFileSync(resolve(flags.paste), 'utf8');
  const meta = exportMeta(text); const owner = parseExport(text); const judges = readJudges(resolve(src));
  const cases = {};
  for (const [id, o] of Object.entries(owner)) {
    if (!judges[id]) continue;
    cases[id] = { owner: { winner: o.winner || '', bothWeak: !!o.bothWeak, note: o.note, A: o.A || { score: 0, issues: [] }, B: o.B || { score: 0, issues: [] } }, ai: judgeToAi(judges[id], { scale: meta.scale }) };
  }
  const a = agreement(cases, { scale: meta.scale });
  if (flags.json) console.log(JSON.stringify(a, null, 2)); else printAgreement(a);
  if (!flags['no-ledger']) { appendLedger(resolve(flags['judge-ledger'] || JUDGE_LEDGER), { round: flags.round || basename(resolve(src)), date: new Date().toISOString(), source: flags.label || 'validation', agreement: a }); console.log(`recorded in ${flags['judge-ledger'] || JUDGE_LEDGER}`); }
  return a;
}

let parsed;
try { parsed = parseArgs(process.argv.slice(2), { string: ['round', 'labels', 'out', 'seed', 'cases', 'paste', 'label', 'track', 'ledger', 'issues', 'scale', 'prefill', 'judge-ledger', 'calibration'], boolean: ['reveal', 'no-ledger', 'json'] }); } catch (e) { console.error(`${e.message}\n${USAGE}`); process.exit(2); }
const { flags, positionals: [cmd, dir] } = parsed;
try {
  if (cmd === 'build' && dir) build(resolve(dir), flags);
  else if (cmd === 'score' && dir) process.exitCode = score(resolve(dir), flags);
  else if (cmd === 'agree' && dir) agree(dir, flags);
  else { console.error(USAGE); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
