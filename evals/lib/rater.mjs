// The blind HTML rater: one self-contained page per round with the live pages inlined (srcdoc), blind A/B,
// scores, tags and a text export the owner pastes back. This file has the parts that need no browser:
// collecting a round's cases into rater data, building the page, and parsing the pasted results.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareVersions } from '../../scripts/lib/change.mjs';
import { readRun, runCaseInfo } from './cases.mjs';
import { assignSides, listArms, listCases, parseScores, tally, targetFor } from './sheets.mjs';

export const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), '..', 'rater', 'app.html');
export const DEFAULT_LABELS = { new: 'Apollo', old: 'No Apollo' };
export const ISSUES = ['Generic', 'Typography', 'Layout', 'Colour', 'Imagery', 'Motion', 'Copy', 'Broken / bugs', 'Off-brief', 'Overloaded', 'Core task'];

const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);

// The request and the facts both arms got, from a creative prompt.md (front matter and boilerplate removed).
export function promptParts(prompt) {
  const body = String(prompt).replace(/^---[\s\S]*?---\s*/, '');
  const task = body.split(/\n\s*This is an unattended/)[0]
    .replace(/\s*Output \.\/out\/index\.html\.?/, '')
    .replace(/\n*The current page is[^\n]*\n?/, '')
    .trim();
  const facts = (body.split(/^Facts:\s*$/m)[1] || '').split(/^Output rules:/m)[0].split('\n')
    .map((l) => l.replace(/^- /, '').replace(/\s*\(Fictional\.\)/, '').trim()).filter(Boolean);
  return { task, facts };
}

// Display names for the arms in a revealed build: --labels new=Apollo,old=No Apollo.
export function parseLabels(s) {
  if (!s) return {};
  return Object.fromEntries(String(s).split(',').map((p) => p.split('=').map((x) => x.trim())).filter(([k, v]) => k && v));
}

const startPage = (dir) => [join(dir, 'fixtures', 'site', 'index.html'), join(dir, 'site', 'index.html')].find((p) => existsSync(p)) || null;

// One case for the rater: its pages (A, B and, for Fix and Refine, the start page) and how much each side changed it.
export function raterCase(runRoot, id, key, { reveal = false, labels = {} } = {}) {
  const dir = join(runRoot, 'cases', id);
  const info = runCaseInfo(runRoot, id);
  const meta = readJson(join(dir, 'case.json')) || {};
  const r = meta.rater || {};
  const { task, facts } = promptParts(existsSync(join(dir, 'prompt.md')) ? readFileSync(join(dir, 'prompt.md'), 'utf8') : '');
  const c = {
    id,
    brand: r.brand || meta.axes?.brand?.name || id,
    kind: r.kind || meta.axes?.artifact || '',
    lane: meta.lane || 'new',
    task: task || info.summary,
    facts,
  };
  const files = {};
  for (const side of ['A', 'B']) {
    files[side] = targetFor(runRoot, key.sides[id][side], id, info);
    c[side] = files[side] ? readFileSync(files[side], 'utf8') : '<!doctype html><p style="font:20px system-ui;padding:40px">No output was produced.</p>';
  }
  const before = startPage(dir);
  if (before && (c.lane === 'refine' || c.lane === 'fix')) {
    c.before = readFileSync(before, 'utf8');
    c.change = {};
    for (const side of ['A', 'B']) {
      if (!files[side]) continue;
      const v = compareVersions(before, files[side]);
      c.change[side] = { share: v.share, bytesBefore: v.bytesBefore, bytesAfter: v.bytesAfter };
    }
  }
  if (r.narrow) c.narrow = r.narrow;
  if (r.defaultDevice) c.defaultDevice = r.defaultDevice;
  if (reveal) {
    const name = (arm) => labels[arm] || DEFAULT_LABELS[arm] || arm;
    c.labels = { A: `A · ${name(key.sides[id].A)}`, B: `B · ${name(key.sides[id].B)}` };
  }
  return c;
}

// Everything the page needs. The key is shared with sheets.mjs (<runRoot>/sheets-key.json), so sheets, rater
// and scoring agree on sides; a missing key is drawn here.
export function raterData(runRoot, { round, reveal = false, labels = {}, seed, cases: only } = {}) {
  const arms = listArms(runRoot);
  let { cases } = listCases(runRoot, arms);
  if (only) cases = cases.filter((c) => only.includes(c));
  if (!cases.length) throw new Error('no case has output in both arms');
  const keyPath = join(runRoot, 'sheets-key.json');
  let key = readJson(keyPath);
  if (key && cases.some((c) => !key.sides[c])) key = { ...key, sides: { ...assignSides(cases, arms, key.seed).sides, ...key.sides } };
  key ||= assignSides(cases, arms, seed ?? Date.now());
  const run = readRun(runRoot);
  const name = round || run?.round || 'round';
  return { key, keyPath, data: { round: reveal ? `${name}-revealed` : name, revealed: !!reveal, issues: ISSUES, cases: cases.map((id) => raterCase(runRoot, id, key, { reveal, labels })) } };
}

// Inline the data into the template. `<` is escaped so a page's </script> cannot end the data block.
export function raterHtml(data, template = readFileSync(TEMPLATE, 'utf8')) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  if (!template.includes('/*__DATA__*/null')) throw new Error('rater template has no /*__DATA__*/null placeholder');
  return template.replace('/*__DATA__*/null', () => json);
}

// "4 (ships) · weak on: Typography, Motion" → { score: 4, ship: true, issues: [...] }
export function parseSide(s) {
  const t = String(s || '').trim();
  const m = /^(\d)/.exec(t);
  const issues = (/weak on:\s*(.*)$/i.exec(t)?.[1] || '').split(',').map((x) => x.trim()).filter(Boolean);
  return { score: m ? Number(m[1]) : 0, ship: /\(ships\)/i.test(t), issues };
}

// Parse the text the rater exports (also accepts the plain sheets scores.md format).
export function parseExport(text) {
  const base = parseScores(String(text).replace(/^# .*$/m, ''));
  for (const block of String(text).split(/^## /m).slice(1)) {
    const [head, ...lines] = block.split('\n');
    const f = {};
    for (const l of lines) { const m = /^([\w-]+):\s*(.*)$/.exec(l.trim()); if (m) f[m[1].toLowerCase()] = m[2].trim(); }
    const id = head.trim();
    if (!base[id]) continue;
    if ('score-a' in f || 'score-b' in f) { base[id].A = parseSide(f['score-a']); base[id].B = parseSide(f['score-b']); }
  }
  return base;
}

// The picked winner scored lower than the loser: probably swapped scores (round 3 had one).
export function scoreConflict(r) {
  if (!r || (r.winner !== 'A' && r.winner !== 'B') || !r.A?.score || !r.B?.score) return null;
  const w = r.winner; const l = w === 'A' ? 'B' : 'A';
  return r[w].score < r[l].score ? { winner: w, winnerScore: r[w].score, loserScore: r[l].score } : null;
}

// Reveal and count, with the per-side scores mapped to arms, and every score conflict listed.
export function tallyRated(scores, key, opts) {
  const t = tally(scores, key, opts);
  const conflicts = [];
  const perArm = Object.fromEntries(key.arms.map((a) => [a, { scores: [], ships: 0, issues: {} }]));
  for (const c of t.cases) {
    const s = scores[c.case];
    if (!s.A && !s.B) continue;
    c.scores = {}; c.wouldShip = {}; c.issues = {};
    for (const side of ['A', 'B']) {
      const arm = key.sides[c.case][side]; const v = s[side] || { score: 0, ship: false, issues: [] };
      c.scores[arm] = v.score || null; c.wouldShip[arm] = v.ship; c.issues[arm] = v.issues;
      if (v.score) perArm[arm].scores.push(v.score);
      if (v.ship) perArm[arm].ships++;
      for (const i of v.issues) perArm[arm].issues[i] = (perArm[arm].issues[i] || 0) + 1;
    }
    const k = scoreConflict(s);
    if (k) { c.scoreConflict = true; conflicts.push({ case: c.case, ...k }); }
  }
  const mean = (xs) => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null);
  t.totals.meanScore = Object.fromEntries(Object.entries(perArm).map(([a, v]) => [a, mean(v.scores)]));
  t.totals.wouldShip = Object.fromEntries(Object.entries(perArm).map(([a, v]) => [a, v.ships]));
  t.totals.issues = Object.fromEntries(Object.entries(perArm).map(([a, v]) => [a, v.issues]));
  t.conflicts = conflicts;
  return t;
}
