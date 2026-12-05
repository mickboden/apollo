// The pattern library: proven, polished building blocks (skills/screens/patterns/<name>/) that builders adapt
// instead of inventing every transition from scratch. This module lists and validates the library, picks the
// patterns that fit a brief, and checks a page for a pattern shipped with its demo look unadapted.
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageKind } from './timebudget.mjs';

export const PATTERNS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'screens', 'patterns');
export const README_SECTIONS = ['Adapt it', 'Phone, reduced motion, hidden mount', 'PALETTE-SOURCE', 'Credits'];
export const README_FIELDS = ['Inspired by', 'Use when', "Don't use when", 'Covers', 'Libraries', 'Ground'];
export const KNOBS = ['Type', 'Colour', 'Pacing'];
export const ASSET_BUDGET = 600 * 1024;
// Pinned CDN versions the library uses; a demo that loads a library unpinned or at another version fails validate.
export const PINNED = { gsap: '3.15.1', lenis: '1.3.30', three: '0.187.0' };
// Composition budgets for one page (composition-first builds: 2-4 patterns, one or two signature motions).
// Pins are counted per story beat: a pinned section earns one screen of scroll per beat it shows (a six-island
// panel stack is six screens of content, not dwell); only the scroll held beyond that counts against the page
// (heldBudgetVh), at most maxPins sections may hold the scroll, and none may hold more than slowVhPerBeat per beat.
export const COMPOSE = { maxPatterns: 4, maxSignature: 2, heldBudgetVh: 600, maxPins: 2, vhPerBeat: 100, slowVhPerBeat: 260 };
// Product UI and phone apps: only quiet patterns (contract.layout.productUi) or none.
export const PRODUCT_UI_TYPES = new Set(['app', 'phone-app', 'mobile-app', 'dashboard', 'data', 'settings', 'admin', 'product-ui', 'form', 'saas-app', 'tool']);
// Colours too common to say anything about where a page came from.
const TRIVIAL = new Set(['#ffffff', '#000000']);

const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex');
const norm = (s) => String(s).toLowerCase().replace(/&nbsp;|&#160;/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();

export function hex6(c) {
  let h = String(c).trim().toLowerCase();
  if (!/^#[0-9a-f]{3,8}$/.test(h)) return null;
  h = h.slice(1);
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map((x) => x + x).join('');
  else if (h.length === 8) h = h.slice(0, 6);
  else if (h.length !== 6) return null;
  return `#${h}`;
}
const rgbHex = (r, g, b) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(Number(v)))).toString(16).padStart(2, '0')).join('')}`;

// Every colour written in a source: #hex and rgb()/rgba().
export function colorsIn(src) {
  const out = new Set();
  for (const m of String(src).matchAll(/#[0-9a-fA-F]{3,8}\b/g)) { const h = hex6(m[0]); if (h) out.add(h); }
  for (const m of String(src).matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/g)) out.add(rgbHex(m[1], m[2], m[3]));
  return out;
}

// Font families a source asks for: font-family declarations, --*font* custom properties and Google/Fontshare URLs.
export function fontsIn(src) {
  const out = new Set();
  const s = String(src);
  for (const m of s.matchAll(/font-family\s*:\s*([^;}{"]*(?:"[^"]*"[^;}{"]*)*)/gi)) for (const f of m[1].split(',')) addFont(out, f);
  for (const m of s.matchAll(/--[\w-]*font[\w-]*\s*:\s*([^;}]+)/gi)) for (const f of m[1].split(',')) addFont(out, f);
  for (const m of s.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s)]+)/gi)) for (const fam of m[1].matchAll(/family=([^&:]+)/g)) addFont(out, decodeURIComponent(fam[1].replace(/\+/g, ' ')));
  for (const m of s.matchAll(/api\.fontshare\.com\/[^"'\s)]*?f\[\]=([^&"'\s)]+)/gi)) addFont(out, decodeURIComponent(m[1]).split('@')[0].replace(/-/g, ' '));
  return out;
}
function addFont(set, raw) {
  const f = String(raw).replace(/!important/, '').replace(/["']/g, '').trim().toLowerCase();
  if (!f || f.startsWith('var(') || /^(serif|sans-serif|monospace|system-ui|cursive|fantasy|ui-\w+|inherit|initial|unset|-apple-system|blinkmacsystemfont)$/.test(f)) return;
  set.add(f);
}

// The visible copy of an HTML page (tags, scripts and styles removed) plus string literals in scripts, normalised.
export function copyIn(html, scripts = []) {
  const text = String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const lits = [String(html), ...scripts].flatMap((s) => [...String(s).matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => m[2]));
  return norm(`${text} ${lits.join(' ')}`).replace(/<[^>]+>/g, ' ');
}

// Load the library: one entry per folder with a pattern.json.
export function loadPatterns(dir = PATTERNS_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => existsSync(join(dir, n, 'pattern.json'))).sort().map((name) => {
    const d = join(dir, name);
    const meta = readJson(join(d, 'pattern.json')) || {};
    const readme = existsSync(join(d, 'README.md')) ? readFileSync(join(d, 'README.md'), 'utf8') : '';
    return { name, dir: d, meta, readme, demo: join(d, meta.demo || 'demo.html') };
  });
}

const assetFiles = (d) => existsSync(join(d, 'assets')) ? readdirSync(join(d, 'assets')).filter((f) => statSync(join(d, 'assets', f)).isFile()).map((f) => join(d, 'assets', f)) : [];

// Structure rules every pattern meets; returns a list of problems (empty = valid).
export function validatePattern(p) {
  const probs = [];
  const m = p.meta || {};
  const need = (cond, msg) => { if (!cond) probs.push(msg); };
  need(m.name === p.name, `pattern.json name "${m.name}" does not match the folder`);
  for (const k of ['title', 'summary']) need(typeof m[k] === 'string' && m[k].length > 3, `pattern.json needs ${k}`);
  for (const k of ['covers', 'tags', 'types', 'inspiredBy']) need(Array.isArray(m[k]) && m[k].length, `pattern.json needs a non-empty ${k} list`);
  need(['showcase', 'expressive', 'calm', 'still'].includes(m.motion), 'pattern.json motion is showcase, expressive, calm or still');
  const fp = m.fingerprint || {};
  need(Array.isArray(fp.copy) && fp.copy.length >= 3 && fp.copy.every((s) => String(s).length >= 12), 'fingerprint.copy needs at least 3 demo phrases of 12+ characters');
  need(Array.isArray(fp.colors) && fp.colors.filter((c) => hex6(c) && !TRIVIAL.has(hex6(c))).length >= 2, 'fingerprint.colors needs the demo palette (2+ non-trivial hex colours)');
  need(Array.isArray(fp.fonts) && fp.fonts.length >= 1, 'fingerprint.fonts needs the demo font families');
  need(Array.isArray(fp.assets), 'fingerprint.assets is a list (may be empty)');
  if (m.rating !== undefined) {
    const r = m.rating || {};
    need(Number.isInteger(r.score) && r.score >= 1 && r.score <= 7, 'rating.score is 1–7');
    need(['rater', 'judge'].includes(r.by), 'rating.by is "rater" (the owner\'s gallery score, which wins) or "judge" (blind judge)');
    need(['kept', 'candidate', 'offered', 'admitted'].includes(r.status), 'rating.status is "kept", "candidate", "offered" or "admitted"');
    if (r.by === 'judge') {
      need(r.status !== 'kept' || r.score >= 5, 'a judge-rated pattern is "kept" only at 5 or more');
      need(r.status !== 'candidate' || r.score >= 4, 'a judge-rated "candidate" is a 4 or more (more when spot checks tightened the admit thresholds, admit.json)');
      need(!/^(offered|admitted)$/.test(r.status) || r.score >= 5, 'an "offered" or "admitted" pattern scored 5 or more alone (judge, pattern anchors)');
    }
  }
  if (m.contract !== undefined) for (const pr of contractProblems(m.contract, p)) probs.push(pr);
  if (m.contract !== undefined && existsSync(join(p.dir, 'pattern.css'))) {
    const g = [...cssFacts(readFileSync(join(p.dir, 'pattern.css'), 'utf8')).globalTokens].filter((t) => t.startsWith('--p-'));
    if (g.length) probs.push(`pattern.css sets ${g.join(', ')} on :root/html/body; declare tokens on the pattern root so two patterns on one page never overwrite each other`);
  }
  if (m.contract !== undefined && p.readme && !/^##\s+Compose/mi.test(p.readme)) probs.push('README needs a "## Compose" section (the contract in words: root, slots, tokens, what changes per brand, globals, budget)');
  for (const f of ['demo.html', 'README.md', 'pattern.css', 'pattern.js']) need(existsSync(join(p.dir, f)), `missing ${f}`);
  if (p.readme) {
    for (const f of README_FIELDS) need(new RegExp(`\\*\\*${f.replace(/'/g, "['’]")}:?\\*\\*`, 'i').test(p.readme), `README needs the **${f}:** line`);
    for (const s of README_SECTIONS) need(new RegExp(`^##\\s+${s}`, 'mi').test(p.readme), `README needs a "## ${s}" section`);
    for (const k of KNOBS) need(new RegExp(`\\*\\*${k}:?\\*\\*`, 'i').test(p.readme), `README "Adapt it" needs a **${k}:** knob`);
    need(/never ship the demo look/i.test(p.readme), 'README must say what to change so the demo look never ships ("Never ship the demo look")');
  }
  if (existsSync(p.demo)) {
    const html = readFileSync(p.demo, 'utf8');
    const all = [html, ...['pattern.css', 'pattern.js'].filter((f) => existsSync(join(p.dir, f))).map((f) => readFileSync(join(p.dir, f), 'utf8'))].join('\n');
    need(new RegExp(`data-pattern=["']${p.name}["']`).test(html), `demo.html needs data-pattern="${p.name}" on the pattern root`);
    need(/prefers-reduced-motion/.test(all), 'no reduced-motion handling (prefers-reduced-motion) in demo, pattern.css or pattern.js');
    need(/data-theme/.test(all) && /prefers-color-scheme/.test(html), 'demo needs the theme switch (data-theme set from ?theme / prefers-color-scheme)');
    need(/name=["']viewport["']/.test(html), 'demo needs a viewport meta tag');
    need(!/\[data-(pattern|signature|motion)\b/.test(all.replace(/<!--[\s\S]*?-->/g, '')), 'markers carry no styling: never select on [data-pattern], [data-signature] or [data-motion]');
    for (const u of all.matchAll(/https?:\/\/[^"'\s)]+/g)) {
      const url = u[0];
      for (const [lib, v] of Object.entries(PINNED)) {
        const re = new RegExp(`/(?:npm/)?${lib}(@[^/]*)?/`);
        const mm = re.exec(url);
        if (mm && /cdn\.jsdelivr|unpkg|esm\.sh|cdnjs/.test(url)) need(mm[1] === `@${v}`, `${url}: pin ${lib} at @${v}`);
      }
      need(!/@latest\b/.test(url), `${url}: never @latest`);
    }
    for (const a of all.matchAll(/(?<![\w/.-])\.?\/?assets\/([\w.-]+\.\w+)/g)) need(existsSync(join(p.dir, 'assets', a[1])), `asset assets/${a[1]} is referenced but missing`);
  }
  const bytes = assetFiles(p.dir).reduce((s, f) => s + statSync(f).size, 0);
  need(bytes <= ASSET_BUDGET, `assets weigh ${Math.round(bytes / 1024)} KB, over the ${ASSET_BUDGET / 1024} KB budget`);
  return probs;
}

const briefWords = (brief) => ({ words: new Set(norm(brief).split(/[^a-z0-9-]+/).filter((w) => w.length > 2)), text: norm(brief) });
// How well one pattern's tags, covers and types fit the words of a brief.
function fitOf(p, words, text, type) {
  const m = p.meta;
  let score = 0;
  const why = [];
  for (const t of [...(m.tags || []), ...(m.covers || [])]) {
    const tt = norm(t).replace(/-/g, ' ');
    if (tt.includes(' ') ? text.replace(/-/g, ' ').includes(tt) : words.has(tt)) { score += tt.includes(' ') ? 3 : 2; why.push(t); }
  }
  if (type && (m.types || []).includes(type)) { score += 2; why.push(`type ${type}`); }
  return { p, name: p.name, title: m.title, summary: m.summary, status: statusOf(m), rating: m.rating ? Number(m.rating.score) || 0 : 0, role: roleOf(p), score, why: [...new Set(why)] };
}
// The quiet patterns fit for product UI, named from the library as it is (new folders count at once).
export const quietNames = (lib) => lib.filter((p) => layoutOf(p).productUi).map((p) => p.name).join(', ') || 'none in the library yet';

// Admitted to the library: the rater kept it, or a judge scored it 5+ with the gates passing (status offered or
// admitted; the rater spot-checks a sample and their score wins). A judge 4 is a candidate.
export function admitted(m = {}) {
  const r = m.rating || {};
  const n = Number(r.score) || 0;
  if (/^(rejected|dropped|retired)$/.test(r.status || '')) return false;
  return r.status === 'kept' || n >= 5;
}
// What a page's core move or a rebuilt section may start from: a pattern rated 5 (by the rater or a judge) or one the
// rater kept at 4; never a noAutoPick pattern.
export function adaptable(m = {}) {
  if (m.noAutoPick) return false;
  const n = Number(m.rating && m.rating.score) || 0;
  return (admitted(m) && n >= 5) || (statusOf(m) === 'kept' && n >= 4);
}
// A pattern's role on a page: contract.layout.role when the pattern names it ("move", "section", "first-screen",
// "skeleton"), else its factory family (skeletons: a whole page; sections: a section), else its footprint: a
// signature motion is a move, a quiet pattern is a section.
export function roleOf(p) {
  const l = (p.meta && p.meta.contract && p.meta.contract.layout) || {};
  if (typeof l.role === 'string' && l.role) return l.role;
  const fam = p.meta && p.meta.family;
  if (fam === 'skeletons') return 'skeleton';
  if (fam === 'sections') return 'section';
  return l.signature === false ? 'section' : 'move';
}
// Library-first: the patterns a page's core move (role move or first-screen) or a weak stretch (role section) can
// start from, best fit first; every adaptable pattern of that role is listed (the fit only orders them), so a new
// pattern in the library is offered at once. .skipped names matching patterns that are not adaptable and why.
export function pickSource(brief, { role = 'move', type, dir } = {}) {
  const { words, text } = briefWords(brief);
  const lib = loadPatterns(dir);
  const productUi = PRODUCT_UI_TYPES.has(String(type || '').toLowerCase());
  const want = role === 'section' ? (r) => r === 'section' : role === 'skeleton' ? (r) => r === 'skeleton' : (r) => r === 'move' || r === 'first-screen';
  const kind = role === 'skeleton' ? pageKind(type) : null;
  const skipped = [];
  const out = [];
  for (const p of lib) {
    const f = fitOf(p, words, text, type);
    if (!want(f.role)) continue;
    if (!adaptable(p.meta)) { if (f.score) skipped.push({ name: p.name, why: `${statusLabel(p.meta) || 'unrated'}: a source is rated 5 or kept at 4` }); continue; }
    if (productUi && !layoutOf(p).productUi) { if (f.score) skipped.push({ name: p.name, why: `${type} is product UI: quiet patterns only` }); continue; }
    if (kind && skeletonKind(p) && skeletonKind(p) !== kind) { skipped.push({ name: p.name, why: `a ${skeletonKind(p)} skeleton, not ${kind}` }); continue; }
    const { p: _p, ...rest } = f;
    out.push(rest);
  }
  out.sort((a, b) => b.score - a.score || b.rating - a.rating || rank(a.status) - rank(b.status) || a.name.localeCompare(b.name));
  Object.defineProperty(out, 'skipped', { value: skipped, enumerable: false });
  return out;
}

// Which of the two skeleton kinds (landing, editorial) a skeleton serves: from its types, then its slots and tags.
export function skeletonKind(p) {
  const m = p.meta || {};
  for (const t of m.types || []) { const k = pageKind(t); if (k) return k; }
  const words = norm([...(m.slots || []), ...(m.tags || []), m.name || ''].join(' '));
  if (/editorial|portfolio|longread|long-read|story|magazine|journal/.test(words)) return 'editorial';
  if (/landing|product|launch|brand|shop/.test(words)) return 'landing';
  return null;
}

// Patterns that fit a brief: words of the brief against each pattern's tags, covers, types and title.
// Composition-aware: never a pattern marked noAutoPick (unless all), only productUi patterns for product UI and phone
// apps, and the picks together stay inside the page budgets (one first-screen owner, at most two signature motions,
// held pin scroll within COMPOSE.heldBudgetVh (per beat), no library-level conflict). The result carries .skipped [{name, why}].
export function pickPatterns(brief, { type, limit = COMPOSE.maxPatterns, dir, all = false } = {}) {
  const { words, text } = briefWords(brief);
  const lib = loadPatterns(dir);
  const productUi = PRODUCT_UI_TYPES.has(String(type || '').toLowerCase());
  const skipped = [];
  const ranked = lib.map((p) => fitOf(p, words, text, type)).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || rank(a.status) - rank(b.status) || a.name.localeCompare(b.name));
  const chosen = [];
  // a weak fit (under half the best fit's score, e.g. one generic tag) is not a reason to put a pattern on the page
  const floor = ranked.length ? Math.max(2, ranked[0].score / 2) : 0;
  for (const r of ranked) {
    if (chosen.length >= limit) break;
    if (r.score < floor) { skipped.push({ name: r.name, why: `weak fit (${r.why.join(', ')})` }); continue; }
    const m = r.p.meta;
    if (!admitted(m) && /^(offered|admitted)$/.test(statusOf(m)) && !all) { skipped.push({ name: r.name, why: `offered at ${m.rating.score}: a judge admits a pattern only at 5+` }); continue; }
    if (roleOf(r.p) === 'skeleton') { skipped.push({ name: r.name, why: 'a whole-page skeleton: a landing or editorial page starts from it (patterns pick --skeleton)' }); continue; }
    if (m.noAutoPick && !all) { skipped.push({ name: r.name, why: `never auto-picked: ${typeof m.noAutoPick === 'string' ? m.noAutoPick : 'noAutoPick'}` }); continue; }
    if (productUi && !layoutOf(r.p).productUi) { skipped.push({ name: r.name, why: `${type} is product UI: only quiet patterns (${quietNames(lib)}) or none` }); continue; }
    const over = budgetProblems([...chosen.map((c) => c.p), r.p]);
    if (over.length) { skipped.push({ name: r.name, why: `with ${chosen.map((c) => c.name).join(', ')}: ${over[0]}` }); continue; }
    const clash = chosen.length ? composeProblems([...chosen.map((c) => c.p), r.p]).conflicts : [];
    if (clash.length) { skipped.push({ name: r.name, why: clash[0] }); continue; }
    chosen.push(r);
  }
  const out = chosen.map(({ p, ...rest }) => rest);
  Object.defineProperty(out, 'skipped', { value: skipped, enumerable: false });
  return out;
}

// A pattern's page footprint (contract.layout): owns the first screen, pinned scroll length (vh, at 1440), a signature
// motion or a quiet one, its z-index range, fit for product UI.
export function layoutOf(p) {
  const l = (p.meta && p.meta.contract && p.meta.contract.layout) || {};
  return { firstScreen: !!l.firstScreen, pinVh: Number(l.pinVh) || 0, beats: Number(l.beats) || 0, beatSel: l.beatSel || null, signature: l.signature !== false, z: Array.isArray(l.z) ? l.z : [0, 0], productUi: !!l.productUi };
}

// The page budgets for a set of patterns on one page (from their contracts; a page check may pass measured pins).
export const heldVh = (x) => Math.max(0, Math.round(x.vh - COMPOSE.vhPerBeat * (x.beats || 0)));
export function budgetProblems(list, { pins, beats = {} } = {}) {
  const probs = [];
  const ls = list.map((p) => ({ name: p.name, ...layoutOf(p) }));
  const owners = ls.filter((l) => l.firstScreen);
  if (owners.length > 1) probs.push(`first-screen-owners: ${owners.map((l) => l.name).join(' + ')} each own the first screen; keep one, put the others lower or drop them`);
  const sig = ls.filter((l) => l.signature);
  if (sig.length > COMPOSE.maxSignature) probs.push(`motion-budget: ${sig.length} signature motions (${sig.map((l) => l.name).join(', ')}); one or two per page, motion only where it serves the subject`);
  // declared pins scale with the beats the page gives a pattern (beats[name]); measured pins carry their own vh
  const pinList = (pins || ls.filter((l) => l.pinVh > 0).map((l) => {
    const b = beats[l.name] || l.beats;
    return { name: l.name, vh: l.beats && b !== l.beats ? Math.round(l.pinVh * b / l.beats) : l.pinVh, beats: b };
  })).map((x) => ({ ...x, beats: x.beats ?? beats[x.name] ?? (ls.find((l) => l.name === x.name) || {}).beats ?? 0 }));
  const desc = (x) => `${x.name} ${x.vh}vh${x.beats ? ` for ${x.beats} beats, ${heldVh(x)}vh held` : ''}`;
  const holding = pinList.filter((x) => heldVh(x) > 0);
  const total = holding.reduce((a, x) => a + heldVh(x), 0);
  if (holding.length > COMPOSE.maxPins) probs.push(`pin-budget: ${holding.length} pinned sections hold the scroll (${holding.map(desc).join(', ')}); at most ${COMPOSE.maxPins}`);
  else if (total > COMPOSE.heldBudgetVh) probs.push(`pin-budget: ${total}vh of scroll held beyond one screen per beat (${holding.map(desc).join(' + ')}), over ${COMPOSE.heldBudgetVh}vh; shorten a pin (its pacing knob) or drop one`);
  for (const x of pinList) if (x.beats && x.vh / x.beats > COMPOSE.slowVhPerBeat) probs.push(`pin-slow: ${x.name} holds ${Math.round(x.vh / x.beats)}vh per beat (${x.vh}vh for ${x.beats} beats), over ${COMPOSE.slowVhPerBeat}vh; each beat should arrive within about two screens (its pacing knob)`);
  return probs;
}

// Read a page and the local CSS/JS and assets it references.
export function readPage(target) {
  let file = resolve(target);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return null;
  const html = readFileSync(file, 'utf8');
  const base = dirname(file);
  const local = (u) => !/^(?:[a-z]+:)?\/\//i.test(u) && !u.startsWith('data:') && !u.startsWith('#');
  const refs = new Set();
  for (const m of html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)=["']([^"']+)["']/gi)) if (local(m[1])) refs.add(m[1].split(/[?#]/)[0]);
  const sources = [...refs].map((r) => join(base, r)).filter((p) => existsSync(p) && statSync(p).isFile() && /\.(css|m?js)$/.test(p)).map((p) => ({ path: p, src: readFileSync(p, 'utf8') }));
  const all = [html, ...sources.map((s) => s.src)].join('\n');
  const assets = new Set();
  for (const m of all.matchAll(/["'(\s]((?:\.{0,2}\/)?[\w./-]+\.(?:jpe?g|png|webp|avif|gif|svg|glb|gltf|hdr|mp4|webm))(?=["')\s?#])/gi)) if (local(m[1])) assets.add(m[1]);
  const assetFilesFound = [...assets].map((a) => join(base, a)).filter((p) => existsSync(p) && statSync(p).isFile());
  return { file, html, sources, all, assets: [...assets], assetFiles: assetFilesFound };
}

// --p-* custom properties a source declares: name → Set of normalised values.
export function tokenDecls(src) {
  const out = new Map();
  for (const m of String(src).matchAll(/(--p-[\w-]+)\s*:\s*([^;}{]+)/g)) {
    const v = m[2].replace(/!important/i, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/'/g, '"');
    if (!out.has(m[1])) out.set(m[1], new Set()); out.get(m[1]).add(v);
  }
  return out;
}
// Tokens the page sets to a value the pattern's own files (pattern.css, pattern.js, demo.html, presets included)
// never use: the page re-themed the pattern through its tokens. Round 10: pages that copied pattern.css (its demo
// defaults still in it) and overrode every --p-* colour and font on the root failed pattern-unadapted on the
// defaults alone.
export function overriddenTokens(pageSrc, p) {
  const own = tokenDecls(['pattern.css', 'pattern.js', 'demo.html'].map((f) => join(p.dir, f)).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8')).join('\n'));
  const page = tokenDecls(pageSrc);
  const out = { colours: [], fonts: [] };
  for (const [name, vals] of own) {
    const set = page.get(name); if (!set) continue;
    if (![...set].some((v) => !vals.has(v) && !/^var\(/.test(v))) continue;
    if (/font/.test(name)) out.fonts.push(name);
    else if ([...vals].some((v) => colorsIn(v).size)) out.colours.push(name);
  }
  return out;
}

// Does the page ship a pattern's demo look unadapted? Returns { used, findings, notes } where findings fail.
// Assets and copy always fail; the demo's palette and type fail unless the page overrode the pattern's colour
// tokens (and its font tokens, when the demo font is still named): then the defaults left in the copied
// pattern.css are a note (pattern-tokens-overridden), not a failure.
export function checkPage(target, { dir } = {}) {
  const page = readPage(target);
  if (!page) return null;
  const lib = loadPatterns(dir);
  const colors = colorsIn(page.all);
  const fonts = fontsIn(page.all);
  const copy = copyIn(page.html, page.sources.filter((s) => /\.m?js$/.test(s.path)).map((s) => s.src));
  const assetNames = new Set(page.assets.map((a) => basename(a).toLowerCase()));
  const assetHashes = new Map(page.assetFiles.map((f) => [sha1(readFileSync(f)), f]));
  const used = lib.filter((p) => new RegExp(`data-pattern=["']${p.name}["']`).test(page.all)).map((p) => p.name);
  const findings = [];
  const notes = [];
  for (const p of lib) {
    const fp = p.meta.fingerprint || {};
    const hit = {
      copy: (fp.copy || []).filter((s) => String(s).length >= 12 && copy.includes(norm(s))),
      colors: [...new Set((fp.colors || []).map(hex6).filter((c) => c && !TRIVIAL.has(c)))].filter((c) => colors.has(c)),
      fonts: (fp.fonts || []).filter((f) => fonts.has(String(f).toLowerCase())),
      assets: [],
    };
    for (const f of assetFiles(p.dir)) {
      const h = sha1(readFileSync(f));
      if (assetHashes.has(h)) hit.assets.push(basename(f));
      else if ((fp.assets || []).includes(basename(f)) && assetNames.has(basename(f).toLowerCase())) hit.assets.push(basename(f));
    }
    hit.assets = [...new Set(hit.assets)];
    const demoColours = new Set((fp.colors || []).map(hex6).filter((c) => c && !TRIVIAL.has(c))).size;
    const reasons = [];
    if (hit.assets.length) reasons.push(`the demo's assets (${hit.assets.join(', ')})`);
    if (hit.copy.length) reasons.push(`the demo's copy ("${hit.copy[0]}"${hit.copy.length > 1 ? ` and ${hit.copy.length - 1} more` : ''})`);
    const paletteKept = hit.colors.length >= Math.max(3, Math.ceil(demoColours / 2));
    const looksKept = (hit.colors.length >= 2 && hit.fonts.length) || paletteKept;
    const ov = looksKept ? overriddenTokens(page.all, p) : { colours: [], fonts: [] };
    const reThemed = ov.colours.length > 0;
    const fontKept = hit.fonts.length > 0 && !ov.fonts.length;
    if (looksKept && !reThemed) reasons.push(`the demo's ${hit.fonts.length ? `type (${hit.fonts.join(', ')}) and ` : ''}palette (${hit.colors.join(' ')})`);
    if (looksKept && reThemed && !reasons.length) notes.push({ rule: 'pattern-tokens-overridden', pattern: p.name, message: `${p.name}: re-themed through its tokens (${[...ov.colours, ...ov.fonts].join(', ')}); the demo's defaults left in the copied pattern.css (${hit.colors.join(' ')}) are fine as long as nothing on the page still uses them${fontKept ? `. It keeps the demo's type (${hit.fonts.join(', ')}): fine if the brand chose it, otherwise set its font tokens` : ''}.`, hit, overridden: ov });
    else if (reasons.length) findings.push({ rule: 'pattern-unadapted', pattern: p.name, message: `${p.name}: shipped with ${reasons.join(', ')}. Adapt it to the brand: its own type, colours from its own photo or material, its own copy and pictures (${join('skills/screens/patterns', p.name, 'README.md')}, "Adapt it").`, hit });
    else if (!looksKept && (hit.fonts.length || hit.colors.length)) notes.push({ rule: 'pattern-demo-trace', pattern: p.name, message: `${p.name}: keeps the demo's ${[hit.fonts.length && `type (${hit.fonts.join(', ')})`, hit.colors.length && `colour ${hit.colors.join(' ')}`].filter(Boolean).join(' and ')}; fine if the brand chose it, otherwise adapt it.`, hit });
  }
  return { file: page.file, used, findings, notes };
}

// The library's index: one row per pattern, for skills/screens/patterns/README.md.
// A pattern's standing: "kept" or "candidate", from the rater's gallery score (which wins) or, before the rater has looked, the blind judge (kept 5+, candidate 4).
export function statusOf(m = {}) { return m.rating && m.rating.status ? m.rating.status : ''; }
const rank = (s) => ({ kept: 0, admitted: 1, offered: 1, '': 2, candidate: 3 }[s] ?? 2);
export function statusLabel(m = {}) { return m.rating && m.rating.status ? `${m.rating.status} (${m.rating.by} ${m.rating.score})` : ''; }

// The composition contract: what a composer needs to drop the pattern into another brand's page.
export const CONTRACT_KEYS = ['root', 'slots', 'tokens', 'perBrand', 'motion', 'budget', 'globals', 'layout'];
export function contractProblems(c, p) {
  const probs = [];
  const need = (cond, msg) => { if (!cond) probs.push(`contract: ${msg}`); };
  if (!c || typeof c !== 'object') return ['contract must be an object'];
  for (const k of CONTRACT_KEYS) need(c[k] !== undefined, `needs "${k}"`);
  need(typeof c.root === 'string' && /^[.#]/.test(c.root), 'root is the pattern root selector (a class or id, never a data- marker)');
  need(Array.isArray(c.slots) && c.slots.length && c.slots.every((s) => s && s.name && s.what), 'slots: [{name, what, required, limits}] — the content a brand supplies');
  const css = p && existsSync(join(p.dir, 'pattern.css')) ? readFileSync(join(p.dir, 'pattern.css'), 'utf8') : '';
  need(Array.isArray(c.tokens) && c.tokens.length && c.tokens.every((t) => t && /^--p-[\w-]+$/.test(t.name) && t.role), 'tokens: [{name: "--p-…", role}]');
  if (css && Array.isArray(c.tokens)) for (const t of c.tokens) if (t && t.name) need(css.includes(t.name), `token ${t.name} is not used in pattern.css`);
  need(Array.isArray(c.perBrand) && c.perBrand.length >= 3, 'perBrand: at least 3 things that must change for every brand');
  const mo = c.motion || {};
  need(Array.isArray(mo.allowed) && mo.allowed.length && typeof mo.reduced === 'string', 'motion: {allowed: [where motion runs], reduced: "what reduced motion shows", owns: [scroll/pointer/time inputs it takes over]}');
  const b = c.budget || {};
  need(typeof b.assetsKB === 'number' && typeof b.longTaskMs === 'number' && typeof b.droppedPct === 'number', 'budget: {assetsKB, longTaskMs, droppedPct (at 4× CPU throttle), webgl, notes}');
  const g = c.globals || {};
  need(Array.isArray(g.css) && typeof g.scroll === 'string' && Array.isArray(g.js), 'globals: {css: [rules outside the root: html, body, :root, *], scroll: "native|lenis|scrolltrigger|…", js: [window/document listeners, globals]}');
  const l = c.layout || {};
  need((l.beats === undefined || typeof l.beats === 'number') && (l.beatSel === undefined || /^\.[\w-]+$/.test(l.beatSel)), 'layout: beats is the demo\'s beat count (a number), beatSel one class selector for a beat element');
  need(typeof l.firstScreen === 'boolean' && typeof l.pinVh === 'number' && typeof l.signature === 'boolean' && typeof l.productUi === 'boolean' && Array.isArray(l.z) && l.z.length === 2, 'layout: {firstScreen: owns the first screen, pinVh: pinned track at 1440 (0 = none), signature: a signature motion, z: [lowest, highest z-index], productUi: fit for product UI and phone apps}');
  return probs;
}

// Composition: what breaks when two or more patterns share one page. Read from each pattern's pattern.css, pattern.js,
// assets and contract. Conflicts break a page (the same class with other rules, two Lenis instances, one asset name
// with other bytes); notes are things the composer handles once (load a library once, merge global rules, copy assets
// into a per-pattern folder).
const GLOBAL_SEL = /^(?::root|html|body|\*)(?=$|[\s.[:#>+~])/;
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
function cssFacts(css) {
  const classes = new Set(), ids = new Set(), globals = new Set(), globalTokens = new Set();
  const src = stripComments(css);
  const keyframes = new Set([...src.matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sels = m[1].trim();
    if (/^@/.test(sels) || /^(?:from|to|\d+%)/.test(sels)) continue;
    for (const raw of sels.split(',')) {
      const sel = raw.trim();
      for (const c of sel.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) classes.add(c[1]);
      for (const c of sel.matchAll(/#([a-zA-Z_][\w-]*)/g)) ids.add(c[1]);
      // A rule that reaches outside any class/id root: html, body, :root, * or a bare element.
      const scopeless = sel.replace(/\[[^\]]*\]/g, '');
      if (!/[.#]/.test(scopeless) || (!/[\s>+~]/.test(scopeless) && GLOBAL_SEL.test(scopeless))) {
        globals.add(sel.replace(/\s+/g, ' '));
        for (const t of m[2].matchAll(/(--[\w-]+)\s*:/g)) globalTokens.add(t[1]);
      }
    }
  }
  return { classes, ids, globals, globalTokens, keyframes };
}
export function composeProblems(list) {
  const conflicts = [], notes = [];
  const read = (p, f) => (existsSync(join(p.dir, f)) ? readFileSync(join(p.dir, f), 'utf8') : '');
  const facts = list.map((p) => {
    const c = p.meta.contract || {}, g = c.globals || {};
    const css = cssFacts(read(p, 'pattern.css'));
    const ad = join(p.dir, 'assets');
    const assets = existsSync(ad) ? readdirSync(ad).filter((f) => !f.startsWith('.')) : [];
    return { p, c, g, css, assets, root: c.root || '', libs: (p.meta.libraries || []).map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean) };
  });
  for (let i = 0; i < facts.length; i++) for (let j = i + 1; j < facts.length; j++) {
    const a = facts[i], b = facts[j], pair = `${a.p.name} + ${b.p.name}`;
    if (a.root && a.root === b.root) conflicts.push(`${pair}: the same root ${a.root}`);
    const shared = [...a.css.classes].filter((x) => b.css.classes.has(x) && !/^(?:is|js|no)-/.test(x));
    if (shared.length) conflicts.push(`${pair}: ${shared.length} shared class name${shared.length > 1 ? 's' : ''} (${shared.slice(0, 6).join(', ')}${shared.length > 6 ? ', …' : ''}); rename one prefix`);
    const kf = [...a.css.keyframes].filter((x) => b.css.keyframes.has(x));
    if (kf.length) conflicts.push(`${pair}: both define @keyframes ${kf.join(', ')} (animation names are global)`);
    const sharedIds = [...a.css.ids].filter((x) => b.css.ids.has(x));
    if (sharedIds.length) conflicts.push(`${pair}: shared ids ${sharedIds.join(', ')}`);
    const tok = [...a.css.globalTokens].filter((x) => b.css.globalTokens.has(x));
    if (tok.length) conflicts.push(`${pair}: both set ${tok.join(', ')} on a global selector; scope them under each root`);
    const gsel = [...a.css.globals].filter((x) => b.css.globals.has(x));
    if (gsel.length) notes.push(`${pair}: both style ${gsel.join(', ')}; merge into one rule in the page`);
    // Only a named global (window.Name) clashes; listeners on window or document can coexist.
    const named = (f) => new Set((f.g.js || []).flatMap((x) => [...String(x).matchAll(/\bwindow\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1])).filter((n) => !/^(?:addEventListener|removeEventListener|scrollY|scrollX|innerWidth|innerHeight|matchMedia|requestAnimationFrame|scrollTo|devicePixelRatio|location|history|getComputedStyle|setTimeout)$/.test(n)));
    const an = named(a), bn = named(b);
    const js = [...an].filter((x) => bn.has(x));
    if (js.length) conflicts.push(`${pair}: both define window.${js.join(', window.')}`);
    for (const f of a.assets) if (b.assets.includes(f)) {
      const same = readFileSync(join(a.p.dir, 'assets', f)).equals(readFileSync(join(b.p.dir, 'assets', f)));
      (same ? notes : conflicts).push(`${pair}: both have assets/${f}${same ? ' (same bytes, keep one)' : ' with different bytes; copy each into assets/<pattern>/'}`);
    }
  }
  const lenis = facts.filter((f) => /lenis/i.test(f.g.scroll || '') && !/\bno lenis\b/i.test(f.g.scroll));
  if (lenis.length > 1) {
    // A pattern that takes the page's Lenis (opts.lenis, "injected") composes; one that always starts its own does not.
    const fixed = lenis.filter((f) => !/opts\.lenis|inject/i.test(f.g.scroll));
    (fixed.length ? conflicts : notes).push(`${lenis.map((f) => f.p.name).join(' + ')}: each starts Lenis; start one Lenis for the page and pass it in (opts.lenis)${fixed.length ? `; ${fixed.map((f) => f.p.name).join(', ')} cannot take one yet` : ''}`);
  }
  const owners = facts.filter((f) => f.g.scroll && !/^native\b/i.test(f.g.scroll));
  if (owners.length > 1) notes.push(`scroll: ${owners.map((f) => `${f.p.name} (${f.g.scroll})`).join(', ')}; one scroll owner per page, and one ScrollTrigger.refresh after every pattern mounts`);
  const libs = {};
  for (const f of facts) for (const l of f.libs) (libs[l] ||= []).push(f.p.name);
  for (const [l, ns] of Object.entries(libs)) if (ns.length > 1) notes.push(`${l}: used by ${ns.join(', ')}; load it once (pinned ${PINNED[l.toLowerCase()] || 'version'}) and register plugins once`);
  for (const f of facts) for (const r of f.g.css || []) notes.push(`${f.p.name}: global CSS ${r}`);
  const withAssets = facts.filter((f) => f.assets.length);
  if (withAssets.length > 1) notes.push(`assets: ${withAssets.map((f) => f.p.name).join(', ')} each read assets/<file>; give each its own folder (assets/<pattern>/) when composing`);
  return { conflicts, notes };
}

// A built page that composes patterns (each root marked data-pattern="<name>"): what breaks on this page.
// Static, no browser: too many patterns, the page budgets (first screen, signature motions, pins), product UI with a
// loud pattern, library-level conflicts between the patterns used, duplicate ids, a library loaded twice or at two
// versions, more than one import map, more than one Lenis started in the page's own script. Notes: one
// ScrollTrigger.refresh after everything mounts, one Lenis passed in, per-pattern asset folders, z-index layers.
// measured (from measurePage) replaces declared pins with the page's real pinned tracks and adds runtime facts.
const LIB_FILES = [['gsap', /gsap(?:@([\d.]+))?\/(?:dist\/)?gsap(?:\.min)?\.js/i], ['ScrollTrigger', /gsap(?:@([\d.]+))?\/(?:dist\/)?ScrollTrigger(?:\.min)?\.js/i], ['lenis', /lenis(?:@([\d.]+))?\/(?:dist\/)?lenis(?:\.min)?\.(?:m?js)/i], ['three', /three(?:@([\d.]+))?\/build\/three(?:\.module)?(?:\.min)?\.js/i]];
// The beats a page gives each pinned pattern: data-beats="n" on its root, else its beat elements (contract.layout.beatSel)
// in the markup, else the demo's count.
export function beatsOnPage(html, used) {
  const out = {};
  for (const p of used) {
    const l = layoutOf(p);
    const root = new RegExp(`<[^>]*data-pattern=["']${p.name}["'][^>]*>`, 'i').exec(html);
    const attr = root && /data-beats=["'](\d+)["']/.exec(root[0]);
    if (attr) { out[p.name] = Number(attr[1]); continue; }
    if (l.beatSel && /^\.[\w-]+$/.test(l.beatSel)) {
      const cls = l.beatSel.slice(1);
      const n = [...html.replace(/<script[\s\S]*?<\/script>/gi, '').matchAll(/\sclass=["']([^"']*)["']/gi)].filter((m) => m[1].split(/\s+/).includes(cls)).length;
      if (n) { out[p.name] = n; continue; }
    }
    if (l.beats) out[p.name] = l.beats;
  }
  return out;
}
export function composePage(target, { dir, type, measured } = {}) {
  const page = readPage(target);
  if (!page) return null;
  const lib = loadPatterns(dir);
  const marked = [...new Set([...page.all.matchAll(/data-pattern=["']([\w-]+)["']/g)].map((m) => m[1]))];
  const used = lib.filter((p) => marked.includes(p.name));
  const conflicts = [], notes = [];
  for (const n of marked) if (!used.some((p) => p.name === n)) notes.push(`data-pattern="${n}" is not a library pattern; ignored`);
  if (!used.length) return { file: page.file, used: [], conflicts, notes: [...notes, 'no data-pattern marker: nothing composed (mark each pattern root data-pattern="<name>")'] };
  if (used.length > COMPOSE.maxPatterns) conflicts.push(`too-many-patterns: ${used.length} patterns (${used.map((p) => p.name).join(', ')}); pick 2-${COMPOSE.maxPatterns} that serve the concept`);
  if (type && PRODUCT_UI_TYPES.has(String(type).toLowerCase())) {
    const loud = used.filter((p) => !layoutOf(p).productUi);
    if (loud.length) conflicts.push(`product-ui-pattern: ${loud.map((p) => p.name).join(', ')} on a ${type}; product UI and phone apps use only quiet patterns (${quietNames(lib)}) or none`);
  }
  const beats = beatsOnPage(page.html, used);
  for (const b of budgetProblems(used, { pins: measured && measured.pins ? measured.pins.map((x) => ({ ...x, beats: beats[x.name] ?? undefined })) : undefined, beats })) conflicts.push(b);
  if (used.length > 1) for (const c of composeProblems(used).conflicts) if (!/each starts Lenis/.test(c)) conflicts.push(`library: ${c}`);
  // duplicate ids in the markup (and, measured, in the live DOM after every script ran)
  const ids = {};
  for (const m of page.html.replace(/<script[\s\S]*?<\/script>/gi, '').matchAll(/\sid=["']([^"']+)["']/gi)) ids[m[1]] = (ids[m[1]] || 0) + 1;
  const dup = Object.keys(ids).filter((k) => ids[k] > 1);
  const liveDup = measured && measured.dupIds ? measured.dupIds.filter((k) => !dup.includes(k)) : [];
  if (dup.length || liveDup.length) conflicts.push(`duplicate-id: ${[...dup, ...liveDup].map((k) => `#${k}`).join(', ')} (each pattern demo brings its own #top/#visit/#book; give each one id)`);
  // libraries: each file once, one version
  const srcs = [...page.html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]);
  const maps = [...page.html.matchAll(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  if (maps.length > 1) conflicts.push(`import-maps: ${maps.length} import maps; merge them into one (three and its addons once)`);
  const urls = [...srcs, ...maps.flatMap((m) => [...m.matchAll(/["'](https?:[^"']+)["']/g)].map((x) => x[1]))];
  for (const [name, re] of LIB_FILES) {
    const hits = srcs.filter((u) => re.test(u));
    const versions = [...new Set(urls.map((u) => (u.match(re) || [])[1]).filter(Boolean))];
    if (hits.length > 1) conflicts.push(`library-twice: ${name} is loaded ${hits.length} times; load it once (${hits.join(', ')})`);
    if (versions.length > 1) conflicts.push(`library-versions: ${name} at ${versions.join(' and ')}; one pinned version (${PINNED[name.toLowerCase()] || PINNED.gsap})`);
  }
  // families: gsap and its plugins, three and its addons, must share one version
  for (const [fam, re] of [['gsap', /\/gsap@([\d.]+)\//i], ['three', /\/three@([\d.]+)\//i]]) {
    const vs = [...new Set(urls.map((u) => (u.match(re) || [])[1]).filter(Boolean))];
    if (vs.length > 1 && !conflicts.some((c) => c.startsWith(`library-versions: ${fam} at`))) conflicts.push(`library-versions: ${fam} files at ${vs.join(' and ')} (core, plugins and addons must match); one pinned version (${PINNED[fam] || ''})`);
  }
  // Lenis: one instance, passed into each pattern (opts.lenis)
  const inline = [...page.html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  const ownLenis = (inline.match(/new\s+Lenis\s*\(/g) || []).length;
  if (ownLenis > 1) conflicts.push(`two-lenis: the page starts Lenis ${ownLenis} times; start one and pass it in (opts.lenis)`);
  if (measured && measured.lenis > 1) conflicts.push(`two-lenis: ${measured.lenis} Lenis instances running after load; start one for the page and pass it into each pattern (opts.lenis)`);
  const lenisUsers = used.filter((p) => /lenis/i.test((p.meta.contract && p.meta.contract.globals && p.meta.contract.globals.scroll) || ''));
  if (lenisUsers.length > 1 && !/lenis\s*:/.test(inline)) notes.push(`lenis: ${lenisUsers.map((p) => p.name).join(', ')} each start their own unless given one; start one Lenis in the page and pass it as opts.lenis`);
  if (/ScrollTrigger/.test(page.all) && used.length > 1 && !/ScrollTrigger\.refresh\s*\(/.test(inline)) notes.push('refresh: call ScrollTrigger.refresh() once in the page, after every pattern has mounted (fonts and images loaded)');
  // assets: one folder per pattern
  if (used.length > 1) for (const p of used) {
    const own = assetFiles(p.dir).map((f) => basename(f));
    const flat = page.assets.filter((a) => own.includes(basename(a)) && !new RegExp(`assets/${p.name}/`).test(a));
    if (flat.length) notes.push(`assets: ${p.name}'s files sit outside assets/${p.name}/ (${flat.slice(0, 3).join(', ')}); one folder per pattern keeps names from colliding`);
  }
  // z-index layers that overlap between patterns (fixed bars, bags, overlays)
  for (let i = 0; i < used.length; i++) for (let j = i + 1; j < used.length; j++) {
    const a = layoutOf(used[i]).z, b = layoutOf(used[j]).z;
    if (Math.max(a[1], b[1]) >= 10 && a[0] <= b[1] && b[0] <= a[1]) notes.push(`z-index: ${used[i].name} (${a.join('–')}) and ${used[j].name} (${b.join('–')}) share a layer range; check overlays and fixed bars stack in the intended order`);
  }
  if (measured && measured.errors && measured.errors.length) notes.push(`runtime: ${measured.errors.length} script error(s) after load: ${measured.errors[0].slice(0, 160)}`);
  if (measured && measured.pins) notes.push(`pins (measured at 1440): ${measured.pins.length ? measured.pins.map((x) => `${x.name} ${x.vh}vh`).join(', ') : 'none'}`);
  return { file: page.file, used: used.map((p) => p.name), conflicts, notes };
}

// Runtime facts for composePage: the real pinned tracks at 1440×900 (ScrollTrigger pin-spacers and sticky full-screen
// stages, attributed to the data-pattern root around them), duplicate ids in the live DOM, Lenis instances, errors.
export async function measurePage(target, { waitMs = 2500 } = {}) {
  const { launch, toUrl, sleep } = await import('./cdp.mjs');
  const b = await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { window.__lenisCount = 0; let L; Object.defineProperty(window, 'Lenis', { configurable: true, get() { return L; }, set(v) { L = typeof v === 'function' ? new Proxy(v, { construct(t, a, n) { window.__lenisCount++; return Reflect.construct(t, a, n); } }) : v; } }); window.__errs = []; addEventListener('error', (e) => window.__errs.push(String(e.message || e))); })()` });
    await page.goto(toUrl(target), { timeoutMs: 45000 });
    await sleep(waitMs);
    const r = await page.eval(`JSON.stringify((() => {
      const vh = innerHeight, vw = innerWidth, tracks = new Map();
      const nameOf = (el) => { const m = el.closest('[data-pattern]'); return m ? m.getAttribute('data-pattern') : (el.className && String(el.className).split(' ')[0]) || el.tagName.toLowerCase(); };
      for (const el of document.querySelectorAll('body *')) {
        let track = null;
        if (el.classList.contains('pin-spacer')) track = el;
        else { const cs = getComputedStyle(el); const box = el.getBoundingClientRect(); if (cs.position === 'sticky' && box.height >= vh * 0.9 && box.width >= vw * 0.9) track = el.parentElement; }
        if (!track || tracks.has(track)) continue;
        const h = track.getBoundingClientRect().height;
        if (h > vh * 1.5) tracks.set(track, { name: nameOf(track), vh: Math.round(h / vh * 100) });
      }
      const seen = {}; for (const el of document.querySelectorAll('[id]')) seen[el.id] = (seen[el.id] || 0) + 1;
      return { pins: [...tracks.values()].filter((t, i, a) => !a.some((u, j) => j !== i && u.name === t.name && u.vh > t.vh)), dupIds: Object.keys(seen).filter((k) => seen[k] > 1), lenis: window.__lenisCount || 0, errors: window.__errs || [] };
    })())`);
    return JSON.parse(r);
  } finally { await b.close(); }
}

export function indexTable(lib) {
  const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  const rows = lib.map((p) => {
    const m = p.meta;
    return `| [${p.name}](${p.name}/README.md) | ${cell(m.summary)} | ${cell((m.covers || []).join(', '))} | ${cell(m.motion)} | ${cell((m.inspiredBy || []).map((r) => (typeof r === 'string' ? r : r.name)).join(', '))} | ${cell(statusLabel(m))} |`;
  });
  return ['| Pattern | What it is | Covers | Motion | Inspired by | Status |', '|---|---|---|---|---|---|', ...rows].join('\n');
}

export function describe(p) {
  const m = p.meta;
  return `${p.name.padEnd(22)} ${m.title || ''} — ${m.summary || ''}${m.inspiredBy?.length ? ` (from ${m.inspiredBy.map((r) => r.name).join(', ')})` : ''}`;
}
export const extOf = (f) => extname(f).slice(1).toLowerCase();

// --- Offering a judged signature move to the library (lanes/new.md §4b) --------------------------------
// A move that reached 5 on its own (judge, pattern anchors) is scaffolded into a library-format folder with
// rating { by: 'judge', status: 'offered' }. At 5+ it is admitted: `patterns add <dir>` copies it into the library once
// validate passes, pick uses it at once, and the rater spot-checks a sample (their score wins).
export function offerPattern(demoFile, { name, score, out, title, now = new Date().toISOString() } = {}) {
  const n = Number(score);
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error('--name <slug> is required (lowercase, digits, hyphens)');
  if (!(Number.isInteger(n) && n >= 5 && n <= 7)) throw new Error('--score is the judge\'s score of the move alone; a move is offered only at 5 or more');
  if (!existsSync(demoFile)) throw new Error(`${demoFile} not found`);
  if (!out) throw new Error('--out <dir> is required (the folder is created as <dir>/<name>)');
  const dest = join(out, name);
  if (existsSync(dest)) throw new Error(`${dest} already exists`);
  mkdirSync(join(dest, 'assets'), { recursive: true });
  const src = dirname(resolve(demoFile));
  let html = readFileSync(demoFile, 'utf8');
  if (!/data-pattern=/.test(html)) html = html.replace(/<body([^>]*)>/i, `<body$1 data-pattern="${name}">`);
  else html = html.replace(/data-pattern=["'][^"']*["']/, `data-pattern="${name}"`);
  writeFileSync(join(dest, 'demo.html'), html);
  const assets = [];
  for (const a of html.matchAll(/(?<![\w/.-])\.?\/?assets\/([\w.-]+\.\w+)/g)) {
    const f = join(src, 'assets', a[1]);
    if (existsSync(f) && !assets.includes(a[1])) { copyFileSync(f, join(dest, 'assets', a[1])); assets.push(a[1]); }
  }
  for (const f of ['pattern.css', 'pattern.js']) {
    if (existsSync(join(src, f))) copyFileSync(join(src, f), join(dest, f));
    else writeFileSync(join(dest, f), f.endsWith('css') ? `/* ${name}: the core styles are still inline in demo.html. Move them here, scoped to the pattern root, with tokens (--p-*) on the root. */\n` : `// ${name}: the core script is still inline in demo.html. Move it here (no globals beyond what pattern.json declares).\n`);
  }
  const visible = String(html).replace(/<script[\s\S]*?<\/script>/gi, '\n').replace(/<style[\s\S]*?<\/style>/gi, '\n').split(/<[^>]+>/).map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 16);
  const meta = {
    name, title: title || 'TODO: the move in a few words', summary: 'TODO: what the move does, in one or two sentences',
    covers: ['TODO'], tags: ['TODO'], types: ['TODO'], inspiredBy: ['TODO: what it draws on (or "own move")'], libraries: [], motion: 'expressive', phone: 'full',
    fingerprint: { copy: [...new Set(visible)].slice(0, 6), colors: [...colorsIn(html)].filter((c) => !TRIVIAL.has(c)).slice(0, 12), fonts: [...fontsIn(html)], assets },
    rating: { by: 'judge', score: n, status: 'offered', at: now.slice(0, 10), note: 'admitted at judge 5+; the rater spot-checks a sample' },
  };
  writeFileSync(join(dest, 'pattern.json'), `${JSON.stringify(meta, null, 2)}\n`);
  writeFileSync(join(dest, 'README.md'), `# TODO: ${name}
TODO: one paragraph, what the move is and why it holds up on its own.

- **Inspired by:** TODO
- **Use when:** TODO
- **Don't use when:** TODO
- **Covers:** TODO
- **Libraries:** TODO (none, or the pinned versions)
- **Ground:** TODO (light, dark or both)

## How it works
TODO

## Adapt it (knobs)
- **Type:** TODO
- **Colour:** TODO
- **Pacing:** TODO
- **Never ship the demo look:** TODO (the copy, pictures, type and palette to replace; what to keep)

## Phone, reduced motion, hidden mount
TODO

## PALETTE-SOURCE
TODO

## Credits
TODO
`);
  const p = { name, dir: dest, meta, readme: readFileSync(join(dest, 'README.md'), 'utf8'), demo: join(dest, 'demo.html') };
  return { dir: dest, problems: validatePattern(p) };
}

// Copy an offered (or any) pattern folder into the library once it validates.
export function addPattern(folder, { dir = PATTERNS_DIR } = {}) {
  const name = basename(resolve(folder));
  const p = { name, dir: folder, meta: readJson(join(folder, 'pattern.json')) || {}, readme: existsSync(join(folder, 'README.md')) ? readFileSync(join(folder, 'README.md'), 'utf8') : '', demo: join(folder, 'demo.html') };
  const problems = validatePattern(p);
  if (/TODO/.test(p.readme) || /TODO/.test(JSON.stringify(p.meta))) problems.push('README.md or pattern.json still has TODO fields');
  if (problems.length) return { added: false, problems };
  const dest = join(dir, name);
  if (existsSync(dest)) return { added: false, problems: [`${dest} already exists`] };
  cpSync(folder, dest, { recursive: true });
  return { added: true, dest, problems: [] };
}
