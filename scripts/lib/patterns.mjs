// The pattern library: proven, polished building blocks (skills/screens/patterns/<name>/) that builders adapt
// instead of inventing every transition from scratch. This module lists and validates the library, picks the
// patterns that fit a brief, and checks a page for a pattern shipped with its demo look unadapted.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PATTERNS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'screens', 'patterns');
export const README_SECTIONS = ['Adapt it', 'Phone, reduced motion, hidden mount', 'PALETTE-SOURCE', 'Credits'];
export const README_FIELDS = ['Inspired by', 'Use when', "Don't use when", 'Covers', 'Libraries', 'Ground'];
export const KNOBS = ['Type', 'Colour', 'Pacing'];
export const ASSET_BUDGET = 600 * 1024;
// Pinned CDN versions the library uses; a demo that loads a library unpinned or at another version fails validate.
export const PINNED = { gsap: '3.15.1', lenis: '1.3.30', three: '0.187.0' };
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
  if (m.judge !== undefined) {
    const j = m.judge || {};
    need(Number.isInteger(j.score) && j.score >= 1 && j.score <= 7, 'judge.score is the blind judge score, 1–7');
    need(['kept', 'candidate'].includes(j.status), 'judge.status is "kept" (judge 5+) or "candidate" (judge 4, the rater decides)');
    need(j.status !== 'kept' || j.score >= 5, 'judge.status "kept" needs a judge score of 5 or more');
    need(j.status !== 'candidate' || j.score === 4, 'judge.status "candidate" is for a judge score of 4');
  }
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

// Patterns that fit a brief: words of the brief against each pattern's tags, covers, types and title.
export function pickPatterns(brief, { type, limit = 3, dir } = {}) {
  const words = new Set(norm(brief).split(/[^a-z0-9-]+/).filter((w) => w.length > 2));
  const text = norm(brief);
  return loadPatterns(dir).map((p) => {
    const m = p.meta;
    let score = 0;
    const why = [];
    for (const t of [...(m.tags || []), ...(m.covers || [])]) {
      const tt = norm(t).replace(/-/g, ' ');
      if (tt.includes(' ') ? text.replace(/-/g, ' ').includes(tt) : words.has(tt)) { score += tt.includes(' ') ? 3 : 2; why.push(t); }
    }
    if (type && (m.types || []).includes(type)) { score += 2; why.push(`type ${type}`); }
    return { name: p.name, title: m.title, summary: m.summary, status: statusOf(m), score, why: [...new Set(why)] };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || rank(a.status) - rank(b.status) || a.name.localeCompare(b.name)).slice(0, limit);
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

// Does the page ship a pattern's demo look unadapted? Returns { used, findings, notes } where findings fail.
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
    if ((hit.colors.length >= 2 && hit.fonts.length) || paletteKept) reasons.push(`the demo's ${hit.fonts.length ? `type (${hit.fonts.join(', ')}) and ` : ''}palette (${hit.colors.join(' ')})`);
    if (reasons.length) findings.push({ rule: 'pattern-unadapted', pattern: p.name, message: `${p.name}: shipped with ${reasons.join(', ')}. Adapt it to the brand: its own type, colours from its own photo or material, its own copy and pictures (${join('skills/screens/patterns', p.name, 'README.md')}, "Adapt it").`, hit });
    else if (hit.fonts.length || hit.colors.length) notes.push({ rule: 'pattern-demo-trace', pattern: p.name, message: `${p.name}: keeps the demo's ${[hit.fonts.length && `type (${hit.fonts.join(', ')})`, hit.colors.length && `colour ${hit.colors.join(' ')}`].filter(Boolean).join(' and ')}; fine if the brand chose it, otherwise adapt it.`, hit });
  }
  return { file: page.file, used, findings, notes };
}

// The library's index: one row per pattern, for skills/screens/patterns/README.md.
// A pattern's standing: "kept" (blind judge 5+), "candidate" (judge 4, the rater keeps or drops it in the gallery) or "" (not judged).
export function statusOf(m = {}) { return m.judge && m.judge.status ? m.judge.status : ''; }
const rank = (s) => ({ kept: 0, '': 1, candidate: 2 }[s] ?? 1);
export function statusLabel(m = {}) { return m.judge && m.judge.status ? `${m.judge.status} (judge ${m.judge.score})` : ''; }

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
