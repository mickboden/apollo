// Best-of-3 first screens and the judge-driven polish loop. Round 8: "Apollo knows how good its pages are but
// cannot make them better" — the self-judge scored every page 3 and nothing changed. This keeps the loop honest:
//   first   three distinct first screens are scored by the judge (+ critic-bar); the best one is picked unless the
//           Director overrides it with a reason.
//   record  every polish loop snapshots the page with the judge's score and top three flaws.
//   verify  the page handed over is the best-scoring snapshot, never one whose score fell, and the hand-over
//           states the score and its three biggest flaws.
// State lives in <project>/.design/polish.json; snapshots in <project>/.design/polish/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { capCheapCore } from './caps.mjs';

export const TARGET = 5;
export class PolishError extends Error {}
const statePath = (dir) => join(dir, '.design', 'polish.json');
const snapDir = (dir) => join(dir, '.design', 'polish');
export const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
export function readPolish(dir) { try { return JSON.parse(readFileSync(statePath(dir), 'utf8')); } catch { return { first: null, versions: [], started: null }; } }
const save = (dir, s) => { mkdirSync(join(dir, '.design'), { recursive: true }); writeFileSync(statePath(dir), JSON.stringify(s, null, 2)); return s; };
const score = (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 1 || n > 7) throw new PolishError(`--score must be 1-7 (got ${v})`); return n; };
const flawList = (f) => (Array.isArray(f) ? f : String(f || '').split('|')).map((x) => String(x).trim()).filter(Boolean);

// Best-of-3: candidates with judge (and critic-bar) scores; the pick is the best unless overridden with a reason.
// motion / material: the pick judge's scores for each direction's proof (the core motion running, the real
// material at full size). A direction counts as the lowest of its score, motion + 1 and material + 1: round 9
// picked on the first frame and every page then stalled at 3 on a weak core motion or a drawn material.
export function recordFirst(dir, { candidates, scores, bar = [], motion = [], material = [], pick, reason, now = Date.now() }) {
  const files = candidates.map((c) => String(c).trim()).filter(Boolean); const sc = scores.map(score); const br = bar.map(score);
  const mo = motion.map(score); const ma = material.map(score);
  if (mo.length && mo.length !== files.length) throw new PolishError('one motion score per candidate (--motion), or none');
  if (ma.length && ma.length !== files.length) throw new PolishError('one material score per candidate (--material), or none');
  if (files.length < 3) throw new PolishError('best-of-3 needs three distinct first screens (--candidates a,b,c)');
  if (sc.length !== files.length) throw new PolishError('one judge score per candidate (--scores)');
  if (br.length && br.length !== files.length) throw new PolishError('one critic-bar score per candidate (--bar), or none');
  const hashes = files.map((f) => (existsSync(f) ? hashOf(f) : null));
  if (hashes.some((h) => !h)) throw new PolishError(`missing candidate file: ${files[hashes.indexOf(null)]}`);
  if (new Set(hashes).size < files.length) throw new PolishError('two candidates are the same file: the three directions must be distinct');
  const capped = sc.map((s, i) => Math.min(s, mo.length ? mo[i] + 1 : 7, ma.length ? ma[i] + 1 : 7));
  const total = capped.map((s, i) => s + (br[i] ?? s));
  const best = total.indexOf(Math.max(...total));
  const chosen = pick == null ? best : files.findIndex((f) => f === pick || basename(f) === pick || String(files.indexOf(f) + 1) === String(pick));
  if (chosen < 0) throw new PolishError(`--pick ${pick} is not one of the candidates`);
  const overridden = chosen !== best && total[chosen] < total[best];
  if (overridden && !String(reason || '').trim()) throw new PolishError(`the judge and critic-bar prefer ${basename(files[best])} (${total[best]}) over ${basename(files[chosen])} (${total[chosen]}): an override needs --reason`);
  const s = readPolish(dir); s.started ??= now;
  s.first = { at: now, candidates: files.map((f, i) => ({ file: f, judge: sc[i], counted: capped[i], motion: mo[i] ?? null, material: ma[i] ?? null, bar: br[i] ?? null })), best, chosen, overridden, reason: overridden ? reason : null };
  return save(dir, s);
}

// One polish loop: snapshot the page with its judge score and top flaws.
// hardFail: the hard gates (flow, mount, scroll, render, imagery) this snapshot fails; such a snapshot is never
// the one handed over, whatever the judge scored it.
// page: the deliverable the hand-over ships (default: file). Round 10 arms judged a copy (judge2/index.html) and
// worked on out/index.html; restore wrote the snapshot back over the copy and left the page unrestored.
// cheap: what the judge named as cheap core material (judge-solo.json `cheapCore`); it caps the score at 2 (caps.mjs).
export function recordVersion(dir, { file, page, score: sc, flaws, note, hardFail = [], cheap, now = Date.now() }) {
  if (!file || !existsSync(file)) throw new PolishError(`--file ${file} not found`);
  if (page && !existsSync(page)) throw new PolishError(`--page ${page} not found`);
  const cap = capCheapCore(score(sc), cheap); const n = cap.score; const fl = flawList(flaws);
  if (cap.cheap && !fl.some((f) => f.includes(cap.cheap))) fl.unshift(`cheap core material: ${cap.cheap}`);
  if (fl.length < 3 && n < TARGET) throw new PolishError('give the judge\'s top three flaws (--flaws "a|b|c"): the next loop targets them');
  const s = readPolish(dir); s.started ??= now;
  const v = s.versions.length + 1; mkdirSync(snapDir(dir), { recursive: true });
  const snap = join(snapDir(dir), `v${v}-${basename(file)}`); copyFileSync(file, snap);
  const hf = (Array.isArray(hardFail) ? hardFail : String(hardFail || '').split(',')).map((x) => String(x).trim()).filter((x) => x && x !== 'none');
  s.versions.push({ v, at: now, file: resolve(file), page: resolve(page || file), snap, hash: hashOf(file), score: n, flaws: fl.slice(0, 3), note: note || null, hardFail: hf, ...(cap.cheap && { cheap: cap.cheap, judged: Number(sc) }) });
  save(dir, s);
  return { state: s, findings: loopFindings(s) };
}

// The best snapshot: highest judge score among the snapshots that pass the hard gates; on a tie the newest one
// (a later loop at the same score has fixed named defects). Round 9: every loop tied at 3 and the old rule
// (earliest wins) pointed six arms at a v1 with known overlap and contrast bugs. If every snapshot fails a hard
// gate, the best of them is returned and verify fails.
const passes = (v) => !(v.hardFail && v.hardFail.length);
export const bestVersion = (s) => {
  const pool = s.versions.some(passes) ? s.versions.filter(passes) : s.versions;
  return pool.reduce((b, v) => (!b || v.score >= b.score ? v : b), null);
};

// What the latest record means for the loop.
export function loopFindings(s) {
  const out = []; const vs = s.versions; if (!vs.length) return out;
  const last = vs[vs.length - 1], prev = vs[vs.length - 2], best = bestVersion(s);
  if (prev && last.score < prev.score) out.push({ rule: 'score-fell', detail: `the judge scored v${last.v} ${last.score}, below v${prev.v} (${prev.score}): this loop made the page worse. Restore v${best.v} (\`cli.mjs polish restore --file ${last.file}\`) and try a different fix for its flaws` });
  else if (last.score < best.score) out.push({ rule: 'below-best', detail: `v${last.v} (${last.score}) is still below v${best.v} (${best.score}); restore the best before handing over` });
  // Round 9: 12 loops after the first judge, the score moved once. A loop that leaves the score where it was
  // ends polishing; the next loop would cost another ~10 minutes for the same score.
  const flat = prev && last.score === prev.score && last.score < TARGET;
  if (last.score >= TARGET) out.push({ rule: 'target-met', pending: true, detail: `judge ${last.score} ≥ ${TARGET}: hand over v${last.v}` });
  else if (flat) out.push({ rule: 'flat-score', pending: true, detail: `the loop left the score at ${last.score}: stop polishing and hand over v${best.v} with its three flaws (loops are capped when the judge's score does not move)` });
  else out.push({ rule: 'next-loop', pending: true, detail: `next loop targets: ${last.flaws.map((f, i) => `${i + 1}. ${f}`).join('  ')} — execution, not new ideas; look below the fold. One loop by default; a second only when this one raised the score and \`progress time\` is on track` });
  const repeated = !flat && prev && last.flaws[0] && prev.flaws.some((f) => f.toLowerCase() === last.flaws[0].toLowerCase());
  if (repeated) out.push({ rule: 'same-top-flaw', pending: true, detail: `"${last.flaws[0]}" survived a loop: change method for it (a different photo, rebuild the section, cut it), not another tweak` });
  return out;
}

// The page to restore or verify: --file when given, else the deliverable of the latest record (its --page, or
// the most common judged path when copies were judged under changing names).
export function pagePath(s) {
  const vs = s.versions || []; if (!vs.length) return null;
  const last = vs[vs.length - 1];
  if (last.page && last.page !== last.file) return last.page;
  // judged copies under changing names (judge1/, judge2/): an out/ path among the records is the deliverable
  const out = [...new Set(vs.map((v) => v.page || v.file))].find((p) => /(^|[\\/])out[\\/]/.test(p));
  return out || last.page || last.file;
}
export function restoreBest(dir, { file }) {
  const s = readPolish(dir); const b = bestVersion(s); if (!b) throw new PolishError('no versions recorded');
  const target = file || pagePath(s) || b.file;
  copyFileSync(b.snap, target); return { ...b, target };
}

// Before hand-over: the file is the best snapshot (or an equal-scoring one), never a fallen version and never one
// that fails a hard gate.
export function verifyPolish(dir, { file }) {
  const s = readPolish(dir); const out = [];
  if (!s.versions.length) return [{ rule: 'no-polish-record', detail: 'no judged versions recorded: run the self-judge and `cli.mjs polish record` before hand-over' }];
  const best = bestVersion(s); const target = file || pagePath(s);
  if (!existsSync(target)) return [{ rule: 'missing-file', detail: `${target} not found` }];
  const h = hashOf(target); const match = s.versions.filter((v) => v.hash === h);
  if (!match.length) out.push({ rule: 'unjudged-changes', detail: `${basename(target)} differs from every judged snapshot: judge it and record it, or restore v${best.v}` });
  else if (match.every((v) => !passes(v))) out.push({ rule: 'hard-gate-failed', detail: `${basename(target)} is v${match[match.length - 1].v}, which fails ${match[match.length - 1].hardFail.join(', ')}: fix it and record again${passes(best) ? `, or restore v${best.v}` : ''}` });
  else if (Math.max(...match.map((v) => v.score)) < best.score) out.push({ rule: 'not-best', detail: `${basename(target)} is v${match[match.length - 1].v} (${match[match.length - 1].score}) but v${best.v} scored ${best.score}: restore it (\`cli.mjs polish restore\`)` });
  return out;
}

export function summary(s) {
  const best = bestVersion(s); const t0 = s.started; const last = s.versions[s.versions.length - 1];
  const mins = (t) => Math.round((t - t0) / 60000);
  return {
    first: s.first && { picked: s.first.candidates[s.first.chosen].file, overridden: s.first.overridden, reason: s.first.reason, scores: s.first.candidates.map((c) => c.judge) },
    loops: s.versions.map((v) => ({ v: v.v, score: v.score, minutes: t0 != null ? mins(v.at) : null, flaws: v.flaws })),
    best: best && { v: best.v, score: best.score, flaws: best.flaws },
    minutes: t0 != null && last ? mins(last.at) : null,
  };
}
