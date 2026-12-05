// Run checkpoints: a small state file in the project so an interrupted run resumes in minutes
// instead of starting over. Source of truth is .design/progress.json; progress.md is a readable copy.
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, renameSync, statSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { budgetFor, timeCheck, pageKind } from './timebudget.mjs';
import { readPolish, loopFindings } from './polish.mjs';
import { capCheapCore } from './caps.mjs';

const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();

export const LANES = ['Tweak', 'Refine', 'New', 'Explore', 'Fix', 'Review', 'Replicate'];
export class ProgressError extends Error {}

const paths = (projectDir) => { const dir = join(projectDir, '.design'); return { dir, json: join(dir, 'progress.json'), md: join(dir, 'progress.md'), prev: join(dir, 'progress.prev.json') }; };
const minutes = (from, to) => Math.max(0, Math.round((new Date(to) - new Date(from)) / 60000));

export function readProgress(projectDir) {
  const { json } = paths(projectDir);
  if (!existsSync(json)) return null;
  try { return JSON.parse(readFileSync(json, 'utf8')); }
  catch (e) { throw new ProgressError(`${json} is not valid JSON (${e.message}); fix or remove it with \`progress clear\``); }
}

function save(projectDir, state) {
  const p = paths(projectDir);
  mkdirSync(p.dir, { recursive: true });
  const tmp = `${p.json}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(tmp, p.json); // atomic: a crash mid-write never leaves half a file
  writeFileSync(p.md, formatProgress(state));
  return state;
}

const need = (state) => { if (!state) throw new ProgressError('no run in progress: start one with `progress start --lane <lane> --request "<one line>"`'); return state; };

export function startProgress(projectDir, { lane, request, budget, open = false, type, now = new Date().toISOString() }) {
  const canon = LANES.find((l) => l.toLowerCase() === String(lane || '').toLowerCase());
  if (!canon) throw new ProgressError(`--lane must be one of ${LANES.join(', ')}`);
  if (!request) throw new ProgressError('--request "<one-line restatement>" is required');
  const p = paths(projectDir);
  if (existsSync(p.json)) renameSync(p.json, p.prev);
  try { mkdirSync(join(projectDir, '.design', 'tmp'), { recursive: true }); } catch {}
  const kind = canon === 'New' ? pageKind(type) : null;
  return save(projectDir, { version: 1, status: 'running', lane: canon, request, ...(type && { type: String(type) }), ...(kind && { kind }), budgetMin: budget ? Number(budget) : budgetFor(canon, { open, kind }), open: !!open, startedAt: now, updatedAt: now, phase: 'start', pick: null, loop: 0, gates: {}, findings: [], overrides: [], next: null, log: [{ at: now, phase: 'start', note: request }] });
}

export function addProgress(projectDir, { phase, pick, gates = [], findings = [], resolved = [], next, note, loop, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  // Round 10: \`progress add --gate x=passed\` alone failed for want of --phase. A gate or finding on its own
  // keeps the current phase; a bare add with nothing to record still asks for one.
  if (!phase && !gates.length && !findings.length && !resolved.length && !pick && next === undefined && !note) throw new ProgressError('--phase is required (for example brief, references, concepts, contract, build, gates, fix-loop, handover)');
  phase = phase || s.phase;
  s.phase = phase;
  if (pick) s.pick = pick;
  if (loop !== undefined) s.loop = Number(loop);
  for (const g of gates) {
    const m = /^([a-z][\w-]*)=(.+)$/i.exec(g);
    if (!m) throw new ProgressError(`--gate expects name=result, for example render=passed or "motion=failed: 2 violations" (got ${g})`);
    s.gates[m[1]] = { result: m[2].trim(), at: now };
  }
  for (const r of resolved) s.findings = r === 'all' ? [] : s.findings.filter((f) => f !== r && !f.includes(r));
  for (const f of findings) if (!s.findings.includes(f)) s.findings.push(f);
  if (next !== undefined) s.next = next;
  s.updatedAt = now;
  s.log.push({ at: now, phase, elapsedMin: minutes(s.startedAt, now), ...(note && { note }), ...(pick && { pick }), ...(gates.length && { gates }), ...(next && { next }) });
  return save(projectDir, s);
}

// --- Bar verdicts and the repeat-gap rule ----------------------------------------------------------
// Round 6: the hand-bound notebook scored 4, 4, 4 over three craft loops with the same gap each time
// ("the notebook never looks like a real made object"); each loop polished the drawing it already had.
// When the same gap comes back twice, polishing has stopped working: the next loop changes method
// (a photographed or painted texture instead of a CSS drawing, a real photograph instead of a vector,
// a new medium for the hero; handmade.md, "When the gap repeats"). A repeat is the same gap kind twice,
// the same failing score twice, or two gaps that share most of their words.
export const GAP_KINDS = ['composition', 'type', 'imagery', 'product-as-object', 'hand-made', 'palette', 'motion', 'signature', 'finish', 'flow', 'opening'];
export const REPEAT = { gapOverlap: 0.4, passScore: 6 };
const STOP = new Set('the a an and or of to in on at is are was it its this that with for as by from but not no into than then so be has have had there their they them one two only same still now also very just more less like reads read page build'.split(' '));
const gapWords = (t) => new Set((String(t || '').toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []).filter((w) => !STOP.has(w)));
export function gapOverlap(a, b) { const A = gapWords(a), B = gapWords(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); }
export function isRepeat(p, q, limits = REPEAT) {
  if (!p || !q || q.score >= limits.passScore) return false;
  if (p.kind && q.kind && p.kind === q.kind) return true;
  if (p.score === q.score) return true;
  return gapOverlap(p.gap, q.gap) >= limits.gapOverlap;
}
const POLISH_ONLY = /^\s*(polish(ed|ing)?|tweak(ed|s)?|refine(d)?|adjust(ed)?|tighten(ed)?|nudge(d)?|fix(ed)?|more|same)\b[^.]{0,40}$/i;
export const isMethodChange = (m) => !!m && m.trim().split(/\s+/).length >= 6 && !POLISH_ONLY.test(m);
export function judgeRepeats(bars, limits = REPEAT) {
  const out = [];
  for (let i = 2; i < bars.length; i++) {
    if (isRepeat(bars[i - 2], bars[i - 1], limits) && !isMethodChange(bars[i].method)) out.push({ rule: 'repeat-gap', detail: `bar loops ${i - 1} and ${i} returned the same gap (score ${bars[i - 2].score} then ${bars[i - 1].score}${bars[i - 1].kind ? `, ${bars[i - 1].kind}` : ''}), and loop ${i + 1} polished instead of changing method. Record what changed in method (\`progress bar ... --method "<new method>"\`; handmade.md, "When the gap repeats")` });
  }
  const n = bars.length;
  if (n >= 2 && isRepeat(bars[n - 2], bars[n - 1], limits)) out.push({ rule: 'repeat-gap', detail: `the last two bar verdicts returned the same gap (score ${bars[n - 2].score} then ${bars[n - 1].score}: "${String(bars[n - 1].gap || '').slice(0, 80)}"). The next loop changes method, not polish: a different medium or source for the thing that keeps failing (handmade.md, "When the gap repeats")`, pending: true });
  return out;
}

// cheap: cheap core material critic-bar named; it caps the verdict at 2 (caps.mjs), however big the idea.
export function addBar(projectDir, { score, gap, kind, method, cheap, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  if (!(Number(score) >= 1 && Number(score) <= 7)) throw new ProgressError('--score is critic-bar\'s 1–7 score');
  const cap = capCheapCore(Number(score), cheap); const n = cap.score;
  if (cap.cheap && !gap) gap = `cheap core material: ${cap.cheap}`;
  if (!gap && n < REPEAT.passScore) throw new ProgressError('--gap "<the single biggest gap, as critic-bar wrote it>" is required on a fail');
  if (kind && !GAP_KINDS.includes(kind)) throw new ProgressError(`--kind must be one of ${GAP_KINDS.join(', ')}`);
  s.bars = s.bars || [];
  s.bars.push({ score: n, gap: gap || null, kind: kind || null, method: method || null, ...(cap.cheap && { cheap: cap.cheap }), at: now });
  s.gates.bar = { result: n >= REPEAT.passScore ? `passed (score ${n})` : `failed: score ${n}: ${gap}`, at: now };
  s.updatedAt = now;
  s.log.push({ at: now, phase: s.phase, elapsedMin: minutes(s.startedAt, now), note: `bar ${n}${kind ? ` (${kind})` : ''}${method ? `; method: ${method}` : ''}` });
  return save(projectDir, s);
}

// --- The signature move, built first and judged alone (lanes/new.md §4b) ------------------------------
// Compose proof run (2026-12-05): both pages scored 3. The library's patterns reached 4–5 because each got
// focused work on one move, judged alone; the page's own core move (the route and the light, the glaze
// change) was built in passing and stayed weak. So the move the brief names is built first as a standalone
// demo, judged with the pattern anchors ("fine tuning needed" is 5), and goes onto the page only at 5,
// inside a time box. At 5 it is offered to the library (`patterns offer`).
// Proof v2 (same day): the move built from nothing reached 4 and 2→3; the library's patterns are at 5 because
// each had focused work. So the move starts from a library pattern rated 5 (or kept at 4), adapted (`--from`);
// from scratch (`--scratch "<why none fits>"`) only when none can carry it.
export const MOVE = { pass: 5, boxMin: 12 };
export function startMove(projectDir, { name, what, from, scratch, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new ProgressError('--name <slug> is required (lowercase, digits, hyphens): the move, e.g. route-light');
  if (!what) throw new ProgressError('--what "<the core move in one line, as the brief names it>" is required');
  if (!from && !scratch) throw new ProgressError('the move starts from a library pattern: --from <pattern> (`patterns pick --move "<the move>"` lists them), or --scratch "<why none fits>" when none can carry it');
  if (from && scratch) throw new ProgressError('--from or --scratch, not both');
  if (scratch && String(scratch).trim().split(/\s+/).length < 4) throw new ProgressError('--scratch must say in a sentence why no library pattern can carry the move');
  const src = from ? (typeof from === 'string' ? { name: from } : from) : null;
  s.move = { name, what, ...(src ? { from: src } : { scratch: String(scratch).trim() }), startedAt: now, tries: [] };
  s.phase = 'move'; s.updatedAt = now;
  s.log.push({ at: now, phase: 'move', elapsedMin: minutes(s.startedAt, now), note: `signature move: ${what}${src ? ` (from ${src.name})` : ' (from scratch)'}` });
  return save(projectDir, s);
}
export function moveVerdict(m, { now = new Date().toISOString(), limits = MOVE } = {}) {
  if (!m || !m.tries.length) return { status: 'open', advice: 'build the move as a standalone demo, then judge it alone (agents/judge.md, Move mode) and `move record`' };
  const best = m.tries.reduce((a, t) => (t.score >= a.score ? t : a));
  const used = minutes(m.startedAt, now);
  const src = m.from && m.from.name;
  if (best.score >= limits.pass) return { status: 'ready', best, used, advice: `the move is at ${best.score}: put ${best.file} onto the page as it is (adapt nothing that made it work)${src ? `; it is ${src} adapted, so offer it to the library only if it became a new move, not a re-skin (\`patterns offer ${best.file} --name ${m.name} --score ${best.score}\`)` : `, and offer it to the library (\`patterns offer ${best.file} --name ${m.name} --score ${best.score}\`)`}` };
  if (used >= limits.boxMin) return { status: 'time-box', best, used, advice: `${used} of ${limits.boxMin} min on the move and the best try is ${best.score}: ${src ? `fall back to ${src} adapted plainly (its own demo method, the brand's pictures, type and copy; drop what you added), judge that once, ` : 'change method once more only if the fix is concrete, or start again from a library pattern (`patterns pick --move`); '}otherwise put the best try on the page, record \`progress override --gate move\` with why, and hand over its score and flaws first` };
  const last = m.tries[m.tries.length - 1];
  const prev = m.tries[m.tries.length - 2];
  const same = prev && prev.flaws[0] && last.flaws[0] && gapOverlap(prev.flaws[0], last.flaws[0]) >= REPEAT.gapOverlap;
  const change = src ? `go back to how ${src} does it (its demo is at 5; your adaptation lost something) and adapt less` : 'change method (start from a library pattern: `patterns pick --move`, a real photo or model, a simpler move), not another tweak';
  return { status: 'iterate', best, used, advice: `${best.score} of ${limits.pass}: iterate on the move only (not the page)${src ? `, adapting ${src} (its README knobs) rather than rebuilding it` : ''}, fixing "${last.flaws[0] || 'its top flaw'}"${same ? `; the same top flaw twice, so ${change}` : ''}; ${limits.boxMin - used} min left in the box` };
}
export function recordMove(projectDir, { file, score, flaws, cheap, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  if (!s.move) throw new ProgressError('no signature move started: `move start --name <slug> --what "<the move>"` first');
  if (!(Number.isInteger(Number(score)) && Number(score) >= 1 && Number(score) <= 7)) throw new ProgressError('--score is the judge\'s 1–7 score of the move alone (pattern anchors)');
  const cap = capCheapCore(Number(score), cheap); const n = cap.score;
  if (!file) throw new ProgressError('--file <the move demo> is required');
  const fl = String(flaws || '').split('|').map((x) => x.trim()).filter(Boolean);
  if (cap.cheap) fl.unshift(`cheap core material: ${cap.cheap}`);
  if (n < MOVE.pass && !fl.length) throw new ProgressError('--flaws "first|second|third" is required under 5: the next try fixes them');
  s.move.tries.push({ file, score: n, flaws: fl, at: now });
  const v = moveVerdict(s.move, { now });
  s.gates.move = { result: v.status === 'ready' ? `passed (score ${v.best.score})` : `failed: score ${v.best.score}: ${v.best.flaws[0] || ''}`.trim(), at: now };
  s.updatedAt = now;
  s.log.push({ at: now, phase: 'move', elapsedMin: minutes(s.startedAt, now), note: `move try ${s.move.tries.length}: ${n}${fl[0] ? ` (${fl[0]})` : ''}` });
  save(projectDir, s);
  return v;
}

// --- The joins, judged (lanes/new.md §7c) -----------------------------------------------------------
// The sections between and below the patterns (lists, shop, timetable, footer) get their own quick judge
// pass on the page anchors; the page scores at most one above its weakest stretch (judge.md, hard rule 3),
// so a stock-template stretch fails the hand-over until it is rebuilt or cut.
export const JOIN_PASS = 4;
// Under JOIN_FLOOR a stretch is never overridden: rebuilt from a library section pattern, or cut.
export const JOIN_FLOOR = 3;
export function recordJoins(projectDir, { file, stretches = [], now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  const list = stretches.map((x) => {
    const m = /^\s*([^=]+?)\s*=\s*([1-7])\s*(?::\s*(.*))?$/.exec(x);
    if (!m) throw new ProgressError(`--stretch expects "name=score: flaw", e.g. "timetable=3: a stock table under a dark band" (got ${x})`);
    return { name: m[1], score: Number(m[2]), flaw: (m[3] || '').trim() };
  });
  if (!list.length) throw new ProgressError('at least one --stretch "name=score: flaw" (every stretch below the first screen)');
  for (const x of list) if (x.score < JOIN_PASS && !x.flaw) throw new ProgressError(`${x.name} is under ${JOIN_PASS}: give its flaw ("name=score: flaw")`);
  const weak = list.filter((x) => x.score < JOIN_PASS);
  const weakest = Math.min(...list.map((x) => x.score));
  s.joins = { file: file || null, stretches: list, weakest, cap: weakest + 1, at: now };
  s.gates.joins = { result: weak.length ? `failed: ${weak.map((x) => `${x.name} ${x.score} (${x.flaw})`).join('; ')}` : `passed (weakest ${weakest})`, at: now };
  s.updatedAt = now;
  s.log.push({ at: now, phase: s.phase, elapsedMin: minutes(s.startedAt, now), note: `joins: weakest ${weakest}${weak.length ? `, under ${JOIN_PASS}: ${weak.map((x) => x.name).join(', ')}` : ''}` });
  save(projectDir, s);
  return { weak, weakest, cap: weakest + 1 };
}

// --- Skeleton first, every stretch at 5 (owner direction, 2026-12-05: narrow and deep) ------------------
// Round 10 came back at 2–4 again. Landing and editorial pages now start from the best-fitting rated whole-page
// skeleton, adapted to the brand (never assembled from scratch), and pass only when every stretch, the first screen
// included, scores 5 or more on a fresh-context judge at 1440, 1024 and 390. A stretch under 5 is rebuilt from stock
// (the skeleton's own section or a rated section pattern), never overridden.
export const STRETCH_PASS = 5;
export const STRETCH_SIZES = [1440, 1024, 390];
export function startSkeleton(projectDir, { from, scratch, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  if (!from && !scratch) throw new ProgressError('the page starts from a rated skeleton: --from <skeleton> (`patterns pick --skeleton --brief "<request>" --type <type>`), or --none "<why>" only when the library has none for this kind');
  const src = from ? (typeof from === 'string' ? { name: from } : from) : null;
  s.skeleton = src ? { ...src, at: now } : { none: String(scratch).trim(), at: now };
  s.gates.skeleton = { result: src ? `passed (from ${src.name}${src.score ? ` ${src.score}` : ''})` : `passed (none in the library: ${String(scratch).trim()})`, at: now };
  s.phase = 'skeleton'; s.updatedAt = now;
  s.log.push({ at: now, phase: 'skeleton', elapsedMin: minutes(s.startedAt, now), note: src ? `skeleton: ${src.name}` : `no skeleton: ${scratch}` });
  return save(projectDir, s);
}
// "hero (skeleton-product-launch)=5/5/4: the phone crop cuts the object" -> name, source, a score per size, flaw.
export function parseStretch(x) {
  const m = /^\s*([^=(]+?)\s*(?:\(([^)]*)\))?\s*=\s*([1-7])\s*\/\s*([1-7])\s*\/\s*([1-7])\s*(?::\s*(.*))?$/.exec(x);
  if (!m) throw new ProgressError(`--stretch expects "name (source)=1440/1024/390: flaw", e.g. "hero (skeleton-product-launch)=5/5/4: the phone crop cuts the object" (got ${x})`);
  const scores = { 1440: Number(m[3]), 1024: Number(m[4]), 390: Number(m[5]) };
  return { name: m[1].trim(), from: (m[2] || '').trim() || null, scores, min: Math.min(...Object.values(scores)), flaw: (m[6] || '').trim() };
}
export function recordStretches(projectDir, { file, stretches = [], now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  const list = stretches.map(parseStretch);
  if (!list.length) throw new ProgressError('at least one --stretch: every stretch of the page, the first screen included, at 1440/1024/390');
  for (const x of list) if (x.min < STRETCH_PASS && !x.flaw) throw new ProgressError(`${x.name} is under ${STRETCH_PASS}: give its flaw ("name=5/5/4: flaw")`);
  const weak = list.filter((x) => x.min < STRETCH_PASS);
  const weakest = Math.min(...list.map((x) => x.min));
  s.stretches = { file: file || null, list, weakest, at: now, round: ((s.stretches && s.stretches.round) || 0) + 1 };
  s.gates.stretches = { result: weak.length ? `failed: ${weak.map((x) => `${x.name} ${x.scores[1440]}/${x.scores[1024]}/${x.scores[390]} (${x.flaw})`).join('; ')}` : `passed (weakest ${weakest} at 1440/1024/390)`, at: now };
  s.updatedAt = now;
  s.log.push({ at: now, phase: s.phase, elapsedMin: minutes(s.startedAt, now), note: `stretches round ${s.stretches.round}: weakest ${weakest}${weak.length ? `, under ${STRETCH_PASS}: ${weak.map((x) => x.name).join(', ')}` : ''}` });
  save(projectDir, s);
  return { weak, weakest, list, round: s.stretches.round };
}

// A written, specific exception to one gate finding. Recorded here and repeated in the hand-over.
export function addOverride(projectDir, { gate, finding, reason, now = new Date().toISOString() }) {
  const s = need(readProgress(projectDir));
  if (!gate || !finding || !reason) throw new ProgressError('override needs --gate <gate> --finding "<the exact finding>" --reason "<why it is not a real problem>"');
  if (reason.trim().split(/\s+/).length < 4) throw new ProgressError('--reason must say why in a sentence, not a word');
  if (/^(patterns|compose)$/.test(gate) && /duplicate-id|library-twice|two-lenis/.test(finding)) throw new ProgressError(`${finding.split(':')[0]} breaks the page and is never overridden (compose.md, "Gate"): fix it`);
  const under5 = ((s.stretches && s.stretches.list) || []).filter((x) => x.min < STRETCH_PASS);
  if (under5.length && (gate === 'stretches' || /stretch/i.test(finding) || under5.some((x) => norm(finding).includes(norm(x.name)))))
    throw new ProgressError(`${under5.map((x) => `${x.name} ${x.scores[1440]}/${x.scores[1024]}/${x.scores[390]}`).join(', ')}: a stretch under ${STRETCH_PASS} is never overridden. Rebuild it from stock (the skeleton's own section, or \`patterns pick --section "<what the stretch does>"\`), adapted to the brand, or cut it; then a fresh judge and \`stretches record\` again`);
  const sunk = ((s.joins && s.joins.stretches) || []).filter((x) => x.score < JOIN_FLOOR);
  if (sunk.length && (gate === 'joins' || /join-weak|\bjoins?\b/i.test(finding) || (gate === 'self-judge' && sunk.some((x) => norm(finding).includes(norm(x.name))))))
    throw new ProgressError(`${sunk.map((x) => `${x.name} ${x.score}`).join(', ')}: a stretch under ${JOIN_FLOOR} is never overridden. Rebuild it from a library section pattern (\`patterns pick --section "<what the stretch does>"\`), adapted to the brand, or cut it; then \`joins record\` again`);
  if (/^(patterns|compose)$/.test(gate) && /pin-budget|pin-slow|motion-budget|first-screen-owners|too-many-patterns/.test(finding) && reason.trim().split(/\s+/).length < 8) throw new ProgressError('a page budget is overridden only with a full reason (8+ words: what the brief needs that the budget blocks); it goes in the hand-over');
  s.overrides.push({ gate, finding, reason, at: now });
  s.findings = s.findings.filter((f) => f !== finding);
  s.updatedAt = now;
  s.log.push({ at: now, phase: s.phase, elapsedMin: minutes(s.startedAt, now), note: `override ${gate}: ${finding}` });
  return save(projectDir, s);
}

export function finishProgress(projectDir, { note, now = new Date().toISOString() } = {}) {
  const s = need(readProgress(projectDir));
  s.status = 'done'; s.phase = 'handed-over'; s.next = null; s.updatedAt = now;
  s.log.push({ at: now, phase: 'handed-over', elapsedMin: minutes(s.startedAt, now), ...(note && { note }) });
  return save(projectDir, s);
}

export function clearProgress(projectDir) {
  const p = paths(projectDir);
  let removed = false;
  for (const f of [p.json, p.md]) if (existsSync(f)) { rmSync(f); removed = true; }
  return removed;
}

export function formatProgress(s, now = new Date().toISOString()) {
  if (!s) return 'No run in progress.\n';
  const elapsed = minutes(s.startedAt, s.status === 'done' ? s.updatedAt : now);
  const L = [];
  L.push(`# Apollo run: ${s.status === 'done' ? 'finished' : 'in progress'}`, '');
  L.push(`- **Request:** ${s.request}`);
  L.push(`- **Lane:** ${s.lane}`);
  L.push(`- **Phase:** ${s.phase}${s.loop ? ` (fix loop ${s.loop})` : ''}`);
  L.push(`- **Elapsed:** ${elapsed} min${s.budgetMin ? ` of a ${s.budgetMin} min estimate${elapsed >= 2 * s.budgetMin ? ' (past twice the estimate: finish what is in hand)' : ''}` : ''}`);
  if (s.pick) L.push(`- **Pick:** ${s.pick}`);
  if (s.next) L.push(`- **Next:** ${s.next}`);
  const gates = Object.entries(s.gates);
  if (gates.length) { L.push('', '## Gates'); for (const [g, r] of gates) L.push(`- ${g}: ${r.result}`); }
  if (s.findings.length) { L.push('', '## Open findings'); for (const f of s.findings) L.push(`- ${f}`); }
  if (s.bars?.length) { L.push('', '## Bar verdicts'); s.bars.forEach((b, i) => L.push(`- loop ${i + 1}: ${b.score}${b.kind ? ` (${b.kind})` : ''}${b.gap ? `: ${b.gap}` : ''}${b.method ? ` [method: ${b.method}]` : ''}`)); }
  if (s.move) { L.push('', `## Signature move: ${s.move.what}`); s.move.tries.forEach((t, i) => L.push(`- try ${i + 1}: ${t.score}${t.flaws.length ? `: ${t.flaws.join('; ')}` : ''} (${t.file})`)); }
  if (s.joins) { L.push('', `## Joins (weakest ${s.joins.weakest}; the page scores at most ${s.joins.cap})`); for (const x of s.joins.stretches) L.push(`- ${x.name}: ${x.score}${x.flaw ? `: ${x.flaw}` : ''}`); }
  if (s.skeleton) L.push('', `Skeleton: ${s.skeleton.name || `none (${s.skeleton.none})`}`);
  if (s.stretches) { L.push('', `## Stretches (round ${s.stretches.round}, weakest ${s.stretches.weakest}; pass is ${STRETCH_PASS} at every size)`); for (const x of s.stretches.list) L.push(`- ${x.name}${x.from ? ` (${x.from})` : ''}: ${x.scores[1440]}/${x.scores[1024]}/${x.scores[390]}${x.flaw ? `: ${x.flaw}` : ''}`); }
  if (s.overrides.length) { L.push('', '## Overrides (state each in the hand-over)'); for (const o of s.overrides) L.push(`- ${o.gate}: "${o.finding}" overridden because ${o.reason}`); }
  L.push('', '## Log');
  for (const e of s.log) L.push(`- ${e.at.slice(11, 16)} +${e.elapsedMin ?? 0}m ${e.phase}${e.note ? `: ${e.note}` : ''}${e.gates ? ` [${e.gates.join(', ')}]` : ''}`);
  return `${L.join('\n')}\n`;
}

// Before hand-over: every gate the lane needs has a result, none failed without a written override,
// and none is older than the last change to the build. A bar verdict on files that changed after it
// is stale: round 4 handed over on one. Round 6 adds first-screen to New, Refine and Explore: round 5's
// weakest pages had good middles and openings nobody checked. Round 7 adds signature to the same lanes:
// the contract requires the ownable move marked data-signature, so the check always has something to measure.
// Round 8 adds mount (the page survives a hidden start and a resize: round 7's WebGL page came up blank in
// the rater's hidden frame and scored 1) and self-judge (the blind judge's solo score on the build: critic-bar
// was two points kinder than the rater in round 7). self-judge passes at 4 or more; at 3 or less it needs
// another craft loop or a written override that hands over with the score and the top three flaws.
// The round-3..8 prune took signature out again: the mark was a process marker the rater never sees
// (it had to be stripped from judged copies), and the timid/missing-signature checks did not track the
// rater's scores. `cli.mjs signature` stays as an optional tool.
// Returns findings ({ rule, detail }); empty passes.
// Round 10: the New and Refine time plans have no critic-bar step (time.md) and the self-judge stands in for it
// (gates.md: critic-bar more than a point above the judge is void). So bar is no longer required there; a bar
// that did run and failed still counts, unless the polish loop has stopped by its own rule (flat score, target
// met, or the time budget spent), and a bar recorded as "skipped" is no result at all.
// The same stop makes a self-judge at 3 or less a hand-over note instead of a failure: polish says stop on a flat
// score, so verify must not demand another loop (four of five round-10 arms needed an override or an extra loop).
// Landing and editorial pages (progress start --type): the skeleton they start from and every stretch at 5 (they
// replace the joins gate: the stretch judge scores every stretch, the first screen included, at three sizes).
export const KIND_GATES = ['skeleton', 'stretches'];
export const REQUIRED_GATES = {
  New: ['lint', 'render', 'first-screen', 'density', 'finish', 'mount', 'self-judge', 'move', 'joins'],
  Refine: ['lint', 'render', 'first-screen', 'density', 'finish', 'change', 'mount', 'self-judge', 'joins'],
  Explore: ['lint', 'render', 'first-screen', 'bar'],
  Fix: ['lint', 'render', 'change', 'mount'],
  Replicate: ['lint', 'render'],
  Tweak: ['lint', 'render'],
  Review: [],
};
const PASSED = /^(pass(ed)?|ok|clean|holds( up)?|within budget|n\/a)\b/i;
export const SELF_JUDGE_PASS = 4;
// "score 3; flaws: …" or "3/7 …" → 3; null when no score is written.
export function selfJudgeScore(result = '') { const m = String(result).match(/(?:score\s*[:=]?\s*)([1-7])\b/i) || String(result).match(/^\s*([1-7])\s*(?:\/\s*7)?\b/); return m ? Number(m[1]) : null; }

const SKIPPED = /^(skip(ped)?|not run)\b/i;
// Why polishing stopped, when it stopped by its own rule: 'flat-score', 'target-met' or 'time'; null otherwise.
export function polishStop(projectDir, s, { now } = {}) {
  const p = readPolish(projectDir);
  if (!p.versions?.length) return null;
  const f = loopFindings(p).find((x) => x.rule === 'flat-score' || x.rule === 'target-met');
  if (f) return f.rule;
  const t = timeCheck(s, now ? { now } : {});
  return t && (t.status === 'over' || t.status === 'behind') ? 'time' : null;
}

// Findings with note: true are hand-over notes, not failures.
export function verifyProgress(projectDir, { files = [], mtime = (f) => statSync(f).mtimeMs, require: extra = [], now } = {}) {
  const s = need(readProgress(projectDir));
  const findings = [];
  const add = (rule, detail, note) => findings.push({ rule, detail, ...(note && { note: true }) });
  const judged = (REQUIRED_GATES[s.lane] || []).includes('self-judge');
  const stop = judged ? polishStop(projectDir, s, { now }) : null;
  const stopWhy = { 'flat-score': 'the polish loop stopped on a flat score', 'target-met': 'the judge reached the target', time: 'the time budget is spent' }[stop];
  const overridden = (g) => s.overrides.some((o) => o.gate === g);
  // A landing or editorial page (s.kind): the fresh Stretches-mode judge scores the whole page stretch by stretch at three
  // sizes, so it stands in for both the joins and the solo self-judge (proof v4 control: verify asked for a self-judge
  // the skeleton-first flow never runs).
  const base = (REQUIRED_GATES[s.lane] || []).filter((g) => !(s.kind && (g === 'joins' || g === 'self-judge')));
  const required = [...new Set([...base, ...(s.kind ? KIND_GATES : []), ...extra])];
  const how = { move: '`move start` then `move record` (the signature move built first and judged alone; a page with no core move: `progress override --gate move`)', joins: '`joins record --stretch "name=score: flaw"` (every stretch below the first screen, judged on its own)', skeleton: '`skeleton start --from <skeleton>` (the best-fitting rated skeleton: `patterns pick --skeleton`)', stretches: '`stretches record --stretch "name (source)=1440/1024/390: flaw"` (every stretch, the first screen included, from a fresh judge in Stretches mode)' };
  for (const g of required) if (!s.gates[g]) add(g === 'bar' ? 'bar-missing' : 'gate-missing', `${g} has no recorded result; ${how[g] ? `record it with ${how[g]}` : `run it and record it (\`progress add --gate ${g}=<result>\`)`}`);
  for (const f of judgeRepeats(s.bars || [])) if (!f.pending || !PASSED.test(s.gates.bar?.result || '')) add(f.rule, f.detail);
  for (const [g, r] of Object.entries(s.gates)) {
    if (g === 'bar' && judged && SKIPPED.test(r.result)) continue;
    if (g === 'self-judge') { const n = selfJudgeScore(r.result); if ((n !== null && n >= SELF_JUDGE_PASS) || overridden(g)) continue; if (stop && n !== null) { add('self-judge-low', `self-judge ${n}: ${stopWhy}, so hand over the best snapshot and open the hand-over with the score and the judge's top three flaws`, true); continue; } add('self-judge-low', `self-judge: "${r.result}". The blind judge scores this build ${n ?? '(no score)'}; at ${SELF_JUDGE_PASS - 1} or less run another craft loop on its top flaw, or, with no loop left, record an override and hand over with the score and the top three flaws first`); continue; }
    if (g === 'stretches' && !PASSED.test(r.result)) { add('stretch-under-5', `stretches: "${r.result}". The page passes only when every stretch scores ${STRETCH_PASS}+ at 1440, 1024 and 390: rebuild each from stock (the skeleton's own section or \`patterns pick --section\`), then a fresh judge; never overridden. Out of time: hand over as NOT passing, the stretch scores first`); continue; }
    if (PASSED.test(r.result) || overridden(g)) continue;
    if (g === 'bar' && stop) { add('bar-failed', `bar: "${r.result}". ${stopWhy}: state the bar gap plainly at the top of the hand-over`, true); continue; }
    add(g === 'bar' ? 'bar-failed' : 'gate-failed', `${g}: "${r.result}". Fix it (a second craft loop is allowed when the gap is concrete) and re-run, or record a written override`);
  }
  let newest = 0; let newestFile = null;
  for (const f of files) { let t; try { t = mtime(f); } catch { try { if (isAbsolute(f)) throw 0; t = mtime(join(projectDir, f)); } catch { add('file-missing', `${f} not found (looked in the working directory and the project folder)`); continue; } } if (t > newest) { newest = t; newestFile = f; } }
  if (newest) for (const [g, r] of Object.entries(s.gates)) {
    if (g === 'move') continue; // judged on its own demo, before the page existed
    if (g === 'bar' && judged && (SKIPPED.test(r.result) || stop)) continue;
    if (new Date(r.at).getTime() + 1000 >= newest) continue;
    add(g === 'bar' ? 'stale-bar' : 'stale-gate', `${g} was recorded at ${r.at.slice(11, 19)} but ${newestFile} changed after it (${new Date(newest).toISOString().slice(11, 19)}); re-run ${g === 'bar' ? 'critic-bar on the current build. Never hand over on a verdict about an older version' : 'it on the current build'}`);
  }
  return findings;
}
