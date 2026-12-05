// Auto-admission for the pattern factory: the judge, not the rater, admits patterns to the library.
// - admitDecision: gates + generic check + surprise criterion + novelty check → kept | candidate | variant | dropped.
// - novelty: how close a pattern is to each library pattern by structure, motion and look (too close = a variant).
// - spot checks: ~5 random judged patterns per batch for the rater; calibrate() turns their ratings into a judge
//   offset, demotes kept patterns the rater disagrees with and tightens the admit thresholds when the judge runs kind.
// - scout queue: candidate moves ranked by coverage gaps (reference list, public galleries, signature moves from jobs).
// - principles: the "Why it works" note of every pattern, collected into principles.md (read on every New/Refine).
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadPatterns, PATTERNS_DIR } from './patterns.mjs';

export const ADMIT_FILE = join(PATTERNS_DIR, 'admit.json');
export const SCOUT_FILE = join(PATTERNS_DIR, 'scout-queue.json');
export const PRINCIPLES_FILE = join(PATTERNS_DIR, 'principles.md');
export const ADMIT_BASE = { keptMin: 5, candidateMin: 4, kindTolerance: 0.5, spotPerBatch: 5, window: 3 };
// Too close by all three measures = merged as a variant (calibrated so no two library patterns of 2026-12-05 trip it).
export const NOVELTY = { structure: 0.9, motion: 0.75, look: 0.45 };

const readJson = (p, d = null) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return d; } };
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

export function admitConfig(file = ADMIT_FILE) {
  const c = readJson(file, {});
  return { ...ADMIT_BASE, ...c, history: c.history || [] };
}

// ---- novelty -------------------------------------------------------------------------------------------------------
const TAGS = ['section', 'article', 'figure', 'img', 'picture', 'canvas', 'svg', 'video', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'form', 'input', 'button', 'select', 'textarea', 'label', 'details', 'dialog', 'nav', 'h1', 'h2', 'h3', 'h4', 'p', 'a', 'header', 'footer', 'aside', 'blockquote', 'dl', 'dt', 'dd', 'span'];
const CSS_FEATS = { grid: /display\s*:\s*grid/, flex: /display\s*:\s*flex/, sticky: /position\s*:\s*sticky/, fixed: /position\s*:\s*fixed/, clip: /clip-path/, mask: /mask(-image)?\s*:/, snap: /scroll-snap/, columns: /columns\s*:/, persp: /perspective/, blend: /mix-blend-mode/, filter: /filter\s*:/, subgrid: /subgrid/, container: /@container/ };
const MOTION_FEATS = { scrolltrigger: /ScrollTrigger/, io: /IntersectionObserver/, scroll: /['"]scroll['"]/, pointer: /pointermove|mousemove/, drag: /pointerdown|dragstart|touchstart/, raf: /requestAnimationFrame/, webgl: /three|WebGL|webgl/, canvas2d: /getContext\(\s*['"]2d/, physics: /velocity|gravity|matter/i, viewtx: /startViewTransition|view-transition/, keyframes: /@keyframes/, waapi: /\.animate\(/, flip: /getBoundingClientRect/, lenis: /lenis/i, scrub: /scrub/, pin: /\bpin\b|position\s*:\s*sticky/, wheel: /['"]wheel['"]/, keys: /keydown/, svgdraw: /stroke-dash/, video: /<video|currentTime/ };
const bodyOf = (html) => (/<body[\s\S]*?>([\s\S]*)<\/body>/i.exec(html) || [, html])[1].replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const jac = (a, b) => { const A = new Set(a), B = new Set(b); if (!A.size && !B.size) return 1; let i = 0; for (const x of A) if (B.has(x)) i++; return i / (A.size + B.size - i); };
function cos(a, b) { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? d / Math.sqrt(x * y) : 0; }

export function features(p) {
  const html = read(p.demo), css = read(join(p.dir, 'pattern.css')) + (/<style[\s\S]*?<\/style>/i.exec(html) || [''])[0], js = read(join(p.dir, 'pattern.js'));
  const body = bodyOf(html);
  const counts = TAGS.map((t) => Math.log1p((body.match(new RegExp(`<${t}[\\s>]`, 'gi')) || []).length));
  const cssv = Object.values(CSS_FEATS).map((re) => (re.test(css) ? 1 : 0));
  const all = html + css + js;
  const motion = Object.entries(MOTION_FEATS).filter(([, re]) => re.test(all)).map(([k]) => k);
  const m = p.meta || {};
  return {
    structure: [...counts, ...cssv.map((v) => v * 1.5)],
    motion: [`m:${m.motion || ''}`, ...motion, ...(m.libraries || []).map((l) => `lib:${l.name}`)],
    look: { tags: (m.tags || []).map((t) => String(t).toLowerCase()), types: m.types || [], slots: m.slots || m.covers || [], family: m.family || '' },
  };
}

export function similarity(a, b) {
  const fa = a.structure ? a : features(a), fb = b.structure ? b : features(b);
  const look = 0.45 * jac(fa.look.tags, fb.look.tags) + 0.2 * jac(fa.look.types, fb.look.types) + 0.25 * jac(fa.look.slots, fb.look.slots) + 0.1 * (fa.look.family && fa.look.family === fb.look.family ? 1 : 0);
  return { structure: +cos(fa.structure, fb.structure).toFixed(3), motion: +jac(fa.motion, fb.motion).toFixed(3), look: +look.toFixed(3) };
}

// The nearest library pattern and whether the new one is too close (all three measures over the bar).
export function novelty(p, { lib = loadPatterns(PATTERNS_DIR), bar = NOVELTY } = {}) {
  const f = features(p);
  const rows = lib.filter((q) => q.name !== p.name).map((q) => ({ name: q.name, ...similarity(f, features(q)) }))
    .map((r) => ({ ...r, overall: +((r.structure + r.motion + r.look) / 3).toFixed(3), close: r.structure >= bar.structure && r.motion >= bar.motion && r.look >= bar.look }))
    .sort((x, y) => (y.close - x.close) || (y.overall - x.overall));
  const nearest = rows[0] || null;
  return { nearest, variantOf: nearest && nearest.close ? nearest.name : null, rows: rows.slice(0, 5) };
}

// ---- admission -----------------------------------------------------------------------------------------------------
// j: the judge JSON ({score, surprise, generic|aiLook, ...}); gates: {ok, problems[]} from verify.
export function admitDecision(p, j, { gates = { ok: true, problems: [] }, lib, config = admitConfig(), nov } = {}) {
  const raw = Math.max(1, Math.min(7, j.score | 0));
  const reasons = [];
  let score = raw;
  const aiLook = Array.isArray(j.aiLook) ? j.aiLook.filter(Boolean) : [];
  const generic = j.generic === undefined ? (aiLook.length ? aiLook.join('; ') : 'clear') : String(j.generic);
  const surprise = String(j.surprise || '').trim();
  // Whole-page skeletons: the page is only as good as its weakest stretch (every stretch is judged as a pattern).
  if (j.stretches && typeof j.stretches === 'object') {
    const st = Object.entries(j.stretches).map(([id, v]) => [id, typeof v === 'number' ? v : Number(v && v.score)]).filter(([, v]) => Number.isFinite(v));
    const low = st.length ? st.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
    if (low && low[1] < score) { score = Math.max(1, low[1] | 0); reasons.push(`weakest stretch ${low[0]} ${low[1]}: the page score cannot exceed it`); }
  } else if (p && p.meta && p.meta.family === 'skeletons' && score >= 5) { score = 4; reasons.push('skeleton: no per-stretch scores, capped at 4'); }
  if (score >= 5 && (!surprise || /^(none|no|-|n\/a)$/i.test(surprise))) { score = 4; reasons.push('surprise: judge named no memorable non-default decision, capped at 4'); }
  const base = { raw, score, generic, surprise, thresholds: { kept: config.keptMin, candidate: config.candidateMin } };
  if (!gates.ok) return { ...base, status: 'dropped', reason: `gates: ${(gates.problems || []).slice(0, 3).join('; ') || 'failed'}`, reasons };
  if (!/^clear$/i.test(generic)) return { ...base, status: 'dropped', reason: `generic: AI-look/template signals not clear (${generic})`, reasons };
  if (score < config.candidateMin) return { ...base, status: 'dropped', reason: `judge ${score} < ${config.candidateMin}: ${(j.flaws || [])[0] || j.note || ''}`.trim(), reasons };
  const n = nov || novelty(p, { lib });
  if (n.variantOf) return { ...base, status: 'variant', variantOf: n.variantOf, nearest: n.nearest, reason: `novelty: too close to ${n.variantOf} (structure ${n.nearest.structure}, motion ${n.nearest.motion}, look ${n.nearest.look}); merged as a variant`, reasons };
  const status = score >= config.keptMin ? 'kept' : 'candidate';
  return { ...base, status, nearest: n.nearest, reason: status === 'kept' ? `judge ${score} ≥ ${config.keptMin}, gates, generic clear, surprise: ${surprise}` : `judge ${score}: candidate (kept needs ${config.keptMin})`, reasons };
}

// ---- spot checks and calibration -----------------------------------------------------------------------------------
function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
// About n random patterns of a batch, seeded by the batch id (stable across reruns); admitted ones first so a demotion
// can follow, plus one dropped one when there is one so the low end is checked too.
export function pickSpotChecks(names, { n = ADMIT_BASE.spotPerBatch, seed = '1', dropped = [] } = {}) {
  const r = rng(seed);
  const shuffle = (xs) => xs.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const adm = shuffle(names.filter((x) => !dropped.includes(x)));
  const dr = shuffle(dropped.filter((x) => names.includes(x)));
  const pick = dr.length && n > 2 ? [...adm.slice(0, n - 1), dr[0]] : adm.slice(0, n);
  return pick.length < n ? [...pick, ...dr.slice(1, 1 + n - pick.length)] : pick;
}

// ratings: [{name, score (rater), judge (judge score)}]. Returns the offset (judge − rater), demotions and new thresholds.
export function calibrate(ratings, { config = admitConfig(), lib = loadPatterns(PATTERNS_DIR), batch = '' } = {}) {
  const rated = ratings.filter((r) => Number.isFinite(r.score) && Number.isFinite(r.judge));
  const history = [...config.history, ...rated.map((r) => ({ batch, name: r.name, judge: r.judge, rater: r.score }))];
  const batches = [...new Set(history.map((h) => h.batch))].slice(-config.window);
  const win = history.filter((h) => batches.includes(h.batch));
  const offset = win.length ? +(win.reduce((s, h) => s + (h.judge - h.rater), 0) / win.length).toFixed(2) : 0;
  const shift = offset > config.kindTolerance ? Math.ceil(offset - config.kindTolerance) : 0;
  const keptMin = Math.min(7, ADMIT_BASE.keptMin + shift), candidateMin = Math.min(keptMin, ADMIT_BASE.candidateMin + shift);
  const demote = [];
  for (const r of rated) {
    const p = lib.find((q) => q.name === r.name);
    if (!p || !p.meta.rating) continue;
    const st = p.meta.rating.status;
    if (r.score >= 5) demote.push({ name: r.name, from: st, to: 'kept', by: 'rater', score: r.score });
    else if (r.score === 4) demote.push({ name: r.name, from: st, to: 'candidate', by: 'rater', score: 4 });
    else demote.push({ name: r.name, from: st, to: 'dropped', by: 'rater', score: r.score });
  }
  return { offset, n: win.length, shift, keptMin, candidateMin, tightened: shift > 0, demote, history };
}

// ---- scout queue ---------------------------------------------------------------------------------------------------
export function scoutQueue(file = SCOUT_FILE) { return readJson(file, { note: '', items: [] }); }
export function saveScout(q, file = SCOUT_FILE) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(q, null, 2) + '\n'); }
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
export function scoutAdd(q, item) {
  const id = item.id || (item.slot && !q.items.some((x) => x.id === item.slot) ? item.slot : slug(item.move));
  if (!id) throw new Error('scout item needs a move');
  if (q.items.some((x) => x.id === id)) return { added: false, id };
  q.items.push({ id, move: item.move, family: item.family || '', slot: item.slot || '', source: item.source || { kind: 'reference' }, licence: item.licence || '', why: item.why || '', score: item.score ?? null, status: item.status || 'queued', added: item.added || new Date().toISOString().slice(0, 10) });
  return { added: true, id };
}
// Rank queued moves by coverage gaps: an empty slot first, then the emptiest family; a job move that reached 5 alone
// and the rater's own references get a lift.
export function scoutRank(q, cov) {
  const slotState = new Map(), famFill = new Map();
  for (const f of cov.families) { famFill.set(f.id, f.total ? f.filled / f.total : 1); for (const s of f.slots) slotState.set(s.id, { state: s.state, family: f.id }); }
  return q.items.filter((x) => x.status === 'queued').map((x) => {
    const s = slotState.get(x.slot);
    const fam = x.family || (s && s.family) || '';
    let pri = 0; const why = [];
    if (s && (s.state === 'gap' || /^batch/.test(s.state))) { pri += 3; why.push(`slot ${x.slot} open`); }
    else if (s && s.state === 'filled') { pri -= 1; why.push(`slot ${x.slot} filled (variant at best)`); }
    if (famFill.has(fam)) { const g = 1 - famFill.get(fam); pri += 2 * g; why.push(`${fam} ${Math.round(famFill.get(fam) * 100)}% filled`); }
    if (x.source?.kind === 'job' && (x.score ?? 0) >= 5) { pri += 1; why.push('job move scored 5 alone'); }
    if (x.source?.kind === 'reference') { pri += 0.5; why.push('rater reference'); }
    return { ...x, family: fam, priority: +pri.toFixed(2), rankWhy: why.join(', ') };
  }).sort((a, b) => b.priority - a.priority);
}
// A real job's signature move offered to the library: only when the judge scored the move alone at 5 or more.
export function offerFromJob(q, { judge, page = '', move = '', slot = '', family = '' } = {}) {
  const sig = judge && (judge.signature || {});
  const score = sig.score ?? judge?.signatureScore;
  if (!Number.isFinite(score) || score < 5) return { offered: false, reason: `signature move scored ${score ?? 'nothing'} alone; needs 5` };
  const r = scoutAdd(q, { move: move || sig.move || 'signature move', slot: slot || sig.slot || '', family, source: { kind: 'job', path: page }, score, why: sig.why || judge.note || '', licence: 'own work' });
  return { offered: r.added, id: r.id, reason: r.added ? 'queued' : 'already queued' };
}

// ---- principles ----------------------------------------------------------------------------------------------------
export function whyItWorks(readme) {
  const sec = /^##\s+Why it works\s*\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/m.exec(readme || '');
  if (!sec) return null;
  const line = (k) => { const m = new RegExp(`\\*\\*${k}:?\\*\\*:?\\s*(.+)`, 'i').exec(sec[1]); return m ? m[1].trim() : ''; };
  const r = { principle: line('Principle'), surprise: line('Surprise'), avoids: line('Generic version it avoids') };
  return r.principle && !/^</.test(r.principle) ? r : null;
}
export const PRINCIPLES_INTRO = `# Principles: why the library's moves work

Read this on every New and Refine job, whether or not the page uses a pattern. The library is not a catalogue to pick
from; it is evidence of what makes a move land with a design-literate viewer. Each line is a transferable principle,
the surprise that earned it, and the generic version it beats. Generated by \`node scripts/cli.mjs patterns principles
--write\` from each pattern's README "Why it works"; edit the READMEs, never this file.

## When no pattern fits: invent the move

1. Name the subject's own physics or material (what it is made of, how it moves, what it does to light, sound or time).
2. Take two or three principles below that fit that subject and say how each applies here, in one line each.
3. Design ONE non-default decision from them, the thing a viewer would not expect from this kind of page, and carry it
   all the way through (every size, every state, reduced motion). Everything around it stays quiet and finished.
4. Check it against the "generic version" column: if your move is the generic version with nicer type, start again.
5. If the invented move reaches 5 on its own in the self-judge, \`patterns scout --from-job\` offers it to the library.
`;
export function principlesMarkdown(lib = loadPatterns(PATTERNS_DIR), { taxonomy = readJson(join(PATTERNS_DIR, 'taxonomy.json'), { families: [] }) } = {}) {
  const famOf = new Map();
  for (const f of taxonomy.families || []) for (const s of f.slots) for (const n of s.filledBy || []) if (!famOf.has(n)) famOf.set(n, f.title || f.id);
  for (const f of taxonomy.families || []) for (const p of lib) if (p.meta.family === f.id) famOf.set(p.name, f.title || f.id);
  const rows = [], missing = [];
  for (const p of lib) { const w = whyItWorks(p.readme); if (w) rows.push({ p, w }); else missing.push(p.name); }
  const byFam = new Map();
  for (const r of rows) { const f = famOf.get(r.p.name) || r.p.meta.family || 'Other'; (byFam.get(f) || byFam.set(f, []).get(f)).push(r); }
  const L = [PRINCIPLES_INTRO, `## The principles (${rows.length} patterns)`, ''];
  for (const [f, rs] of [...byFam.entries()].sort()) {
    L.push(`### ${f}`, '');
    for (const { p, w } of rs) L.push(`- **${w.principle}** Surprise: ${w.surprise || '-'} Beats: ${w.avoids || '-'} (\`${p.name}\`${p.meta.rating ? `, ${p.meta.rating.status}` : ''})`);
    L.push('');
  }
  if (missing.length) L.push(`_No "Why it works" yet: ${missing.join(', ')}._`, '');
  return { md: L.join('\n'), count: rows.length, missing };
}
