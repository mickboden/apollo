// The blind judge's side of the rater: its values pre-fill the rater in blue (raterData + --prefill), the
// rater confirms or corrects each field, and `rater.mjs score` measures how far the judge was from the rater.
// Nothing here needs a browser.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ISSUES, parseSide, splitIssues } from './rater.mjs';
import { capCheapCore, cheapCoreOf, CHEAP_CORE_CAP, uncappedAtEqual } from '../../scripts/lib/caps.mjs';

// The nine fields the rater confirms per case. The case's ship is not one of them: it follows the winner's would-ship.
export const FIELDS = ['winner', 'both-weak', 'note', 'score-a', 'chips-a', 'ship-a', 'score-b', 'chips-b', 'ship-b'];
export const STATUSES = ['approved', 'edited', 'untouched'];

const clampScore = (n, scale) => { const v = Math.round(Number(n)); return v >= 1 && v <= scale ? v : 0; };
const normWinner = (w) => { const t = String(w ?? '').trim().toLowerCase(); return t === 'a' ? 'A' : t === 'b' ? 'B' : /^(tie|draw|=)$/.test(t) ? 'tie' : ''; };

// One judge.json → the rater's AI values for a case. Chips not on the rater's list are dropped (the judge may
// only use the rater's labels); scores outside the scale are dropped; per-side ship follows the score.
// Cheap core material (scripts/lib/caps.mjs) caps a side at 2 here, whatever score the judge wrote: a side's
// `cheapCore` names the primitive or plastic 3D model, clipart, icon grid or faked photo. When the cap pulls the
// judge's winner below the other page, the other page wins (execution beats idea); when it leaves both pages at 2
// or lower, the case is both weak (hard rule 8).
export function judgeToAi(j, { scale = 7, issues = ISSUES } = {}) {
  const side = (s = {}) => {
    const c = capCheapCore(clampScore(s.score, scale), s.cheapCore); const score = c.score || 0;
    return { score, ship: !!s.ship && score >= scale - 1, issues: [...new Set((s.issues || []).filter((i) => !issues || issues.includes(i)))], ...(c.cheap && { cheapCore: c.cheap }), ...(c.capped && { capped: true }) };
  };
  const A = side(j.A), B = side(j.B);
  return { winner: capWinner(normWinner(j.winner), A, B), bothWeak: capBothWeak(!!j.bothWeak, A, B), note: String(j.note || '').replace(/\s+/g, ' ').trim(), A, B };
}
const capWinner = (w, A, B) => (!(A.capped || B.capped || A.cheapCore || B.cheapCore) ? w : w === 'A' && A.score < B.score ? 'B' : w === 'B' && B.score < A.score ? 'A' : uncappedAtEqual(A, B) || w);
const capBothWeak = (bw, A, B) => (!(A.capped || B.capped) ? bw : !!(A.score && B.score && A.score <= 2 && B.score <= 2));

// Position bias (round 10). Over rounds 7–10 the judge picked A in 18 of 24 cases and called no tie, against the
// rater's 12 A, 7 B and 5 ties; every one of the rater's 5 ties was a judge A with A a point too high, and the side
// the judge favoured ran +0.5 kind against +0.13 for the other. Prose ("say tie") did not move it. So each case is
// judged twice, once in the key's order and once with the pages swapped (judge folder <case>.swap: its A.html is
// the key's B), by two fresh judges, and the two are merged here: the winner stands only when both orders pick the
// same page, else tie; each page's score is the mean of its two scores rounded down (the rater rarely goes
// higher); both weak when either judge says so or the merged scores are both 2 or lower with a tie.
export const SWAP_SUFFIX = '.swap';
const SIDES = { A: 'B', B: 'A', tie: 'tie' };
// A judge of the swapped folder → the key's sides.
export function unswapJudge(j) {
  const w = normWinner(j.winner);
  return { ...j, winner: SIDES[w] || w, A: j.B, B: j.A, ...(j.evidence && { evidence: { A: j.evidence.B, B: j.evidence.A } }), note: swapNote(j.note) };
}
// Notes say "a … b …" and "a" is also an article, so a swapped judge's note is not rewritten: it is flagged.
const swapNote = (note) => (note ? `[written with the pages swapped: its a is B, its b is A] ${note}` : '');
export function mergeOrders(first, swapped, { scale = 7 } = {}) {
  const k = unswapJudge(swapped);
  const s1 = judgeToAi(first, { scale, issues: null }), s2 = judgeToAi(k, { scale, issues: null });
  // Cheap core material named by either order caps the page (judgeToAi has capped each order already; the mean of
  // a capped 2 and an uncapped 4 would otherwise lift it back to 3).
  const cheap = (x, y) => [x.cheapCore, y.cheapCore].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join('; ');
  const cA = cheap(s1.A, s2.A), cB = cheap(s1.B, s2.B);
  const score = (a, b, c) => { const m = a && b ? Math.floor((a + b) / 2) : a || b || 0; return c ? Math.min(m, CHEAP_CORE_CAP) : m; };
  const A = score(s1.A.score, s2.A.score, cA), B = score(s1.B.score, s2.B.score, cB);
  const agree = s1.winner && s1.winner === s2.winner;
  let winner = agree ? s1.winner : 'tie';
  // The winner never scores lower than the loser; under a cheap-core cap the uncapped page wins (execution beats idea).
  const anyCap = !!(cA || cB);
  if (winner === 'A' && A < B) winner = anyCap ? 'B' : 'tie'; if (winner === 'B' && B < A) winner = anyCap ? 'A' : 'tie';
  if (winner === 'tie' && anyCap && A !== B) winner = A > B ? 'A' : 'B';
  // Equal merged scores are a tie (owner decision after round 10: the rater ties at equal scores, the judge never
  // did), except a capped page against an uncapped one: the uncapped page wins.
  if (A === B) winner = (A && uncappedAtEqual({ score: A, capped: !!cA }, { score: B, capped: !!cB })) || 'tie';
  const bothWeak = anyCap ? A <= 2 && B <= 2 : s1.bothWeak || s2.bothWeak || (winner === 'tie' && A <= 2 && B <= 2);
  const side = (x, y, sc, c) => ({ score: sc, ship: !!(x?.ship && y?.ship) && sc >= scale - 1, issues: [...new Set([...(x?.issues || []), ...(y?.issues || [])])], ...(c && { cheapCore: c }) });
  const note = agree ? first.note : `${first.note || ''} (order check: the two reading orders picked ${s1.winner || '?'} and ${s2.winner || '?'}, so tie)`.trim();
  return { case: first.case || swapped.case, winner, bothWeak, note, A: side(first.A, k.A, A, cA), B: side(first.B, k.B, B, cB), confidence: agree ? first.confidence : 'low', orders: { first: { winner: s1.winner, A: s1.A.score, B: s1.B.score }, swapped: { winner: s2.winner, A: s2.A.score, B: s2.B.score } } };
}

// --prefill <file|dir>: one JSON keyed by case id ({ "<case>": judge }), a JSON list of judges with `case`, or a
// folder holding <case>/judge.json (the layout the judges write) and, for the order check, <case>.swap/judge.json.
// A case judged in one order only is still read, marked orderChecked: false.
export function readJudges(src) {
  if (!existsSync(src)) throw new Error(`prefill not found: ${src}`);
  if (statSync(src).isDirectory()) {
    const out = {}; const swapped = {};
    for (const d of readdirSync(src)) {
      const f = join(src, d, 'judge.json'); if (!existsSync(f)) continue;
      const j = JSON.parse(readFileSync(f, 'utf8'));
      if (d.endsWith(SWAP_SUFFIX)) swapped[d.slice(0, -SWAP_SUFFIX.length)] = j; else out[j.case || d] = { ...j, orderChecked: false };
    }
    for (const [c, j] of Object.entries(swapped)) out[c] = out[c] ? { ...mergeOrders(out[c], j), orderChecked: true } : { ...unswapJudge(j), case: c, orderChecked: false };
    return out;
  }
  const j = JSON.parse(readFileSync(src, 'utf8'));
  return Array.isArray(j) ? Object.fromEntries(j.map((x) => [x.case, x])) : (j.cases && !j.case ? j.cases : j);
}

// Attach c.ai to every case the judges rated. Returns the ids with no judge, so the build can say so.
export function applyPrefill(data, judges, { issues } = {}) {
  const known = issues || data.issueGroups?.flatMap((g) => g.issues) || ISSUES;
  const missing = [];
  for (const c of data.cases) { const j = judges[c.id]; if (j) c.ai = judgeToAi(j, { scale: data.scale, issues: known }); else missing.push(c.id); }
  data.prefill = { source: 'judge', cases: data.cases.filter((c) => c.ai).length, orderChecked: data.cases.filter((c) => judges[c.id]?.orderChecked).length };
  return missing;
}

// The pre-filled export: per case the owner lines (winner, score-a…) carry only what the rater confirmed, a
// `status:` line gives every field's status, and `ai-*` lines the judge's values. An untouched field is not an
// owner rating and is left blank in the owner lines.
export function parseStatus(s) {
  const out = {};
  for (const p of String(s || '').split(';')) { const [k, v] = p.split('=').map((x) => (x || '').trim().toLowerCase()); if (FIELDS.includes(k) && STATUSES.includes(v)) out[k] = v; }
  return out;
}
export function parsePrefilled(text) {
  const out = {};
  for (const block of String(text).split(/^## /m).slice(1)) {
    const [head, ...lines] = block.split('\n');
    const f = {};
    for (const l of lines) { const m = /^([\w-]+):\s*(.*)$/.exec(l.trim()); if (m) f[m[1].toLowerCase()] = m[2].trim(); }
    if (!('status' in f)) continue;
    const yes = (v) => /^(yes|y|true)$/i.test(v || '');
    const owner = { winner: normWinner(f.winner), bothWeak: yes(f['both-weak']), note: f.note || '', A: parseSide(f['score-a']), B: parseSide(f['score-b']) };
    const ai = { winner: normWinner(f['ai-winner']), bothWeak: yes(f['ai-both-weak']), note: f['ai-note'] || '', A: parseSide(f['ai-score-a']), B: parseSide(f['ai-score-b']) };
    out[head.trim()] = { owner, ai, status: parseStatus(f.status) };
  }
  return out;
}

const mean = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null);
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); if (!A.size && !B.size) return 1; const inter = [...A].filter((x) => B.has(x)).length; return inter / new Set([...A, ...B]).size; };

// Judge vs rater on every field the rater gave. `cases` maps id → { ai, owner, status? }: ai is the judge's
// values, owner the rater's (from a plain owner export, or the confirmed fields of a pre-filled export; a field
// with status untouched is skipped, it says nothing about agreement). Scores are compared on one scale.
export function agreement(cases, { scale = 7 } = {}) {
  const per = []; const w = []; const bw = []; const err = []; const bias = []; const chips = []; const chipHit = { judge: 0, rater: 0, both: 0 }; const st = { approved: 0, edited: 0, untouched: 0 };
  const errSide = { A: [], B: [] };
  for (const [id, { ai, owner, status = {} }] of Object.entries(cases)) {
    if (!ai || !owner) continue;
    const ok = (f) => status[f] !== 'untouched';
    for (const f of FIELDS) if (status[f]) st[status[f]]++;
    const row = { case: id };
    if (ok('winner') && owner.winner && ai.winner) { row.winner = ai.winner === owner.winner; w.push(row.winner ? 1 : 0); }
    if (ok('both-weak') && owner.winner) { row.bothWeak = ai.bothWeak === owner.bothWeak; bw.push(row.bothWeak ? 1 : 0); }
    for (const s of ['A', 'B']) {
      const k = s.toLowerCase();
      if (ok(`score-${k}`) && owner[s]?.score && ai[s]?.score) { const d = ai[s].score - owner[s].score; row[`d${s}`] = d; err.push(Math.abs(d)); errSide[s].push(Math.abs(d)); bias.push(d); }
      if (ok(`chips-${k}`) && owner.winner) {
        const a = ai[s]?.issues || [], o = owner[s]?.issues || [];
        if (a.length || o.length) { chips.push(jaccard(a, o)); chipHit.judge += a.length; chipHit.rater += o.length; chipHit.both += a.filter((x) => o.includes(x)).length; }
      }
    }
    per.push(row);
  }
  const share = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null);
  return {
    scale, cases: per,
    winner: { agree: w.reduce((a, b) => a + b, 0), of: w.length, rate: share(w) },
    bothWeak: { agree: bw.reduce((a, b) => a + b, 0), of: bw.length, rate: share(bw) },
    score: { mae: mean(err), maeA: mean(errSide.A), maeB: mean(errSide.B), bias: mean(bias), n: err.length },
    chips: { overlap: share(chips), sidesWithChips: chips.length, judgeChips: chipHit.judge, raterChips: chipHit.rater, shared: chipHit.both },
    ...(Object.values(st).some(Boolean) && { status: st }),
  };
}

// When judge-only rounds are allowed (evals/SELF-IMPROVING-LOOP.md): in each of the last two rounds the rater
// rated, winner agreement ≥ 85%, score MAE ≤ 0.75 (1–7) and signed bias ≤ +0.5 (a judge close on average but
// systematically kind would pass weak work). And never a third judge-only round in a row (every third round is
// rated in full), and never right after a judge-only round whose spot-check failed. `rounds` are judge-ledger
// entries, newest last; a judge-only round is { source: 'judge', spot: { ok } }.
export const THRESHOLD = { winner: 0.85, mae: 0.75, bias: 0.5, rounds: 2, fullEvery: 3, spotCases: 2, spotScoreOff: 2 };
const judgeOnlyRound = (r) => r.source === 'judge';
export function judgeOnlyAllowed(rounds, t = THRESHOLD) {
  const last = rounds.filter((r) => !judgeOnlyRound(r) && r.agreement?.winner?.of).slice(-t.rounds);
  if (last.length < t.rounds) return { allowed: false, reason: `needs ${t.rounds} rated rounds, has ${last.length}` };
  const bad = last.filter((r) => r.agreement.winner.rate < t.winner || (r.agreement.score.mae ?? 99) > t.mae || (r.agreement.score.bias ?? 0) > t.bias);
  if (bad.length) return { allowed: false, reason: `${bad.map((r) => r.round).join(', ')} below the bar (winner ≥ ${t.winner * 100}%, MAE ≤ ${t.mae}, bias ≤ +${t.bias})` };
  let run = 0; for (let i = rounds.length - 1; i >= 0 && judgeOnlyRound(rounds[i]); i--) run++;
  if (run >= (t.fullEvery ?? 3) - 1) return { allowed: false, reason: `${run} judge-only rounds in a row: every ${t.fullEvery}rd round is rated in full` };
  const lastJudge = [...rounds].reverse().find(judgeOnlyRound);
  if (lastJudge && run > 0 && lastJudge.spot && !lastJudge.spot.ok) return { allowed: false, reason: `the spot-check of ${lastJudge.round} failed: this round needs the rater in full` };
  return { allowed: true, reason: `last ${t.rounds} rated rounds at or above the bar; spot-check ${t.spotCases} cases after the judge` };
}

// The spot-check of a judge-only round: the rater rates `spotCases` cases picked at random after the judge has
// finished (blind, no pre-fill). Any winner that differs, or a score off by spotScoreOff or more, fails it: the
// round then counts as rated by the rater only and the next round needs the rater in full.
export function pickSpotCases(ids, { n = THRESHOLD.spotCases, seed = Date.now() } = {}) {
  let x = (Number(seed) >>> 0) || 1; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pool = [...ids]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.min(n, pool.length));
}
export function spotCheck(cases, t = THRESHOLD) {
  const misses = [];
  for (const [id, { ai, owner }] of Object.entries(cases)) {
    if (!ai || !owner) continue;
    if (owner.winner && ai.winner && owner.winner !== ai.winner) misses.push(`${id}: winner ${ai.winner} vs rater ${owner.winner}`);
    for (const s of ['A', 'B']) if (owner[s]?.score && ai[s]?.score && Math.abs(ai[s].score - owner[s].score) >= t.spotScoreOff) misses.push(`${id} ${s}: ${ai[s].score} vs rater ${owner[s].score}`);
  }
  return { ok: !misses.length, misses };
}

// The rater's corrections as calibration examples for the next judge and critic-bar: every case with the
// rater's final values, the judge's values and what the rater changed.
export function calibrationFromPrefilled(round, parsed, { scale = 7, meta = {} } = {}) {
  const cases = [];
  for (const [id, { owner, ai, status }] of Object.entries(parsed)) {
    const confirmed = (f) => status[f] && status[f] !== 'untouched';
    if (!confirmed('winner') && !confirmed('score-a') && !confirmed('score-b')) continue;
    const side = (s) => ({ score: confirmed(`score-${s.toLowerCase()}`) ? owner[s].score || null : null, ship: confirmed(`ship-${s.toLowerCase()}`) ? owner[s].ship : null, issues: confirmed(`chips-${s.toLowerCase()}`) ? owner[s].issues : null });
    cases.push({ id, ...(meta[id] || {}), winner: confirmed('winner') ? owner.winner : null, bothWeak: confirmed('both-weak') ? owner.bothWeak : null,
      A: side('A'), B: side('B'), note: confirmed('note') ? owner.note : null, judge: ai,
      edited: FIELDS.filter((f) => status[f] === 'edited') });
  }
  return { round, scale, source: "the rater's confirmations and corrections of the blind judge's pre-filled values; null = the rater left the judge's value unconfirmed", cases };
}

export { splitIssues };
