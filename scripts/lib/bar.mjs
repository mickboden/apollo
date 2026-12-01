// The bar: a public reference library per artifact type (skills/director/references/bar/<type>.md), stacked under
// the person's own references. Profile refs.jsonl lines with a matching `type` (or `types`) and ♥ or a score ≥4
// come first (project → brands → personal), then the top tier (bar/top.md, entries naming the type), then the
// base library.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { profilesRoot } from './profiles.mjs';
import { parseFrontmatter } from './frontmatter.mjs';

export const BAR_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../skills/director/references/bar');
export const BAR_TYPES = ['landing', 'product', 'portfolio', 'editorial', 'dataviz', 'dashboard', 'settings', 'pricing', 'email', 'opening', 'poster', 'deck'];
export const FIELDS = ['Type', 'Grid', 'Density', 'Imagery', 'Colour', 'Motion', 'Signature move', 'Borrow'];
// Every reference also names its ground (light, mid or dark), so the specialist can pick references that match the
// direction's ground instead of the first famous one (style.md).
export const GROUNDS = ['light', 'mid', 'dark'];
export const groundOf = (r) => (String(r?.fields?.Ground || '').toLowerCase().match(/^(light|mid|dark)\b/) || [])[1] || null;

// Other names for a type: request words and the creative-eval artifact ids. The nearest type is a starting point;
// the specialist still picks what fits.
export const BAR_ALIASES = {
  'landing-page': 'landing', home: 'landing', homepage: 'landing', marketing: 'landing',
  'product-page': 'product', shop: 'product', pdp: 'product', 'e-commerce': 'product', ecommerce: 'product',
  studio: 'portfolio', 'case-study': 'portfolio', work: 'portfolio',
  article: 'editorial', blog: 'editorial', essay: 'editorial', 'long-form': 'editorial', story: 'editorial',
  chart: 'dataviz', charts: 'dataviz', 'data-visualisation': 'dataviz', 'data-visualization': 'dataviz', infographic: 'dataviz',
  'app-home': 'dashboard', 'dense-dashboard': 'dashboard', admin: 'dashboard', 'mobile-screen': 'dashboard', app: 'dashboard',
  preferences: 'settings', account: 'settings', 'empty-error': 'settings', onboarding: 'settings', form: 'settings',
  plans: 'pricing', newsletter: 'email', 'html-email': 'email',
  'intro-animation': 'opening', intro: 'opening', 'micro-interaction': 'opening', animation: 'opening', 'splash': 'opening',
  '3d': 'opening', webgl: 'opening', immersive: 'opening', 'interactive-hero': 'opening',
  'event-poster': 'poster', event: 'poster', campaign: 'poster',
  slides: 'deck', presentation: 'deck', keynote: 'deck', 'slide-deck': 'deck',
};

export function resolveType(name) {
  const n = String(name || '').toLowerCase().trim();
  if (BAR_TYPES.includes(n)) return n;
  return BAR_ALIASES[n] || null;
}

// Parse one library file. Format: "# <Title> · the bar", intro, "**Weak versions do:** …", then per reference
// "## Name", "<https://url>", and eight "- **Field:** text" bullets.
export function parseBarFile(md) {
  const lines = md.split('\n');
  const title = (lines.find((l) => l.startsWith('# ')) || '').slice(2).replace(/\s*·\s*the bar\s*$/i, '').trim();
  const weak = (md.match(/^\*\*Weak versions do:\*\*\s*(.+)$/m) || [])[1]?.trim() || '';
  const firstRef = md.search(/^## /m);
  const head = firstRef < 0 ? md : md.slice(0, firstRef);
  const intro = head.split('\n').filter((l) => l.trim() && !l.startsWith('# ') && !l.startsWith('**Weak')).join(' ').replace(/\s+/g, ' ').trim();
  const refs = [];
  for (const block of (firstRef < 0 ? '' : md.slice(firstRef)).split(/^## /m).filter(Boolean)) {
    const [nameLine, ...rest] = block.split('\n');
    const url = (rest.find((l) => /^<https?:\/\/[^>]+>\s*$/.test(l.trim())) || '').trim().slice(1, -1);
    const fields = {};
    for (const l of rest) {
      const m = l.match(/^- \*\*([^:*]+):\*\*\s*(.+)$/);
      if (m) fields[m[1].trim()] = m[2].trim();
    }
    refs.push({ name: nameLine.trim(), url, fields });
  }
  return { title, intro, weak, refs };
}

export function readBar(type, dir = BAR_DIR) {
  const f = join(dir, `${type}.md`);
  if (!existsSync(f)) return null;
  return { type, file: f, ...parseBarFile(readFileSync(f, 'utf8')) };
}

// The top tier: best-in-class work above every type file. Each entry has a "Types:" line; poster entries are
// described in words only and have no URL.
export const TOP_FILE = 'top.md';
// Not a type: the gold verdicts critic-bar calibrates against.
export const CALIBRATION_FILE = 'calibration.md';
export const TOP_FIELDS = ['Types', 'Bar for'];
export function readTop(dir = BAR_DIR) {
  const f = join(dir, TOP_FILE);
  if (!existsSync(f)) return null;
  const parsed = parseBarFile(readFileSync(f, 'utf8'));
  const reserved = (readFileSync(f, 'utf8').match(/^\*\*Reserved slot:\*\*\s*(.+)$/m) || [])[1]?.trim() || '';
  const refs = parsed.refs.map((r) => ({ ...r, types: (r.fields.Types || '').split(',').map((t) => resolveType(t)).filter(Boolean), barFor: r.fields['Bar for'] || '' }));
  return { file: f, ...parsed, intro: parsed.intro.replace(/\*\*Reserved slot:\*\*.*$/, '').trim(), reserved, refs };
}
export const topFor = (type, dir = BAR_DIR) => (readTop(dir)?.refs || []).filter((r) => r.types.includes(type));

const readJsonl = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const typesOf = (r) => [r.type, ...(Array.isArray(r.types) ? r.types : [])].filter(Boolean).map((t) => resolveType(t) || String(t).toLowerCase());
const liked = (r) => r.love === true || Number(r.score) >= 4;

// The person's own references for a type, nearest layer first: project, then brands (project order), then personal.
export function profileRefs(type, { projectDir, root = profilesRoot() } = {}) {
  const layers = [];
  if (projectDir) {
    const pf = join(projectDir, '.design/project.md');
    let brands = [];
    if (existsSync(pf)) { const b = parseFrontmatter(readFileSync(pf, 'utf8')).data.brands; brands = (Array.isArray(b) ? b : b ? [b] : []).map(String); }
    layers.push({ layer: 'project', file: join(projectDir, '.design/refs.jsonl') });
    for (const b of brands) layers.push({ layer: `brand:${b}`, file: join(root, 'brands', b, 'refs.jsonl') });
  }
  layers.push({ layer: 'personal', file: join(root, 'personal/refs.jsonl') });
  const seen = new Set(); const out = [];
  for (const { layer, file } of layers) {
    for (const r of readJsonl(file)) {
      if (!r.src || !liked(r) || !typesOf(r).includes(type) || seen.has(r.src)) continue;
      seen.add(r.src);
      out.push({ name: r.title || r.src, url: r.src, layer, why: r.why || '', love: !!r.love, score: r.score ?? null, borrow: r.borrow || '' });
    }
  }
  return out;
}

// Profile references first, then the top tier, then the base library (a URL already listed is not repeated).
export function barFor(type, opts = {}) {
  const base = readBar(type, opts.dir);
  const own = profileRefs(type, opts);
  const urls = new Set(own.map((r) => r.url));
  const top = topFor(type, opts.dir).filter((r) => !r.url || !urls.has(r.url)).map((r) => ({ ...r, layer: 'top' }));
  for (const r of top) if (r.url) urls.add(r.url);
  const lib = (base?.refs || []).filter((r) => !urls.has(r.url)).map((r) => ({ ...r, layer: 'base' }));
  // With a ground, references on that ground move to the front of their layer (stable; the person's own stay first).
  const byGround = (list) => (opts.ground ? [...list.filter((r) => groundOf(r) === opts.ground), ...list.filter((r) => groundOf(r) !== opts.ground)] : list);
  return { type, title: base?.title || type, intro: base?.intro || '', weak: base?.weak || '', ground: opts.ground || null, refs: [...own, ...byGround(top), ...byGround(lib)] };
}

export function listBar(dir = BAR_DIR) {
  return BAR_TYPES.map((t) => {
    const b = readBar(t, dir); const top = topFor(t, dir); const topUrls = new Set(top.map((r) => r.url).filter(Boolean));
    return { type: t, title: b?.title || null, top: top.map((r) => r.name), refs: b ? b.refs.filter((r) => !topUrls.has(r.url)).map((r) => r.name) : [] };
  });
}

export const barFiles = (dir = BAR_DIR) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md' && f !== TOP_FILE && f !== CALIBRATION_FILE) : []);
