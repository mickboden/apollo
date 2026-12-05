// The pattern gallery: one self-contained page with every pattern of the library live (its demo inlined into an
// iframe srcdoc, light and dark, at 1440 / 1024 / 390), a 1–7 score, keep or drop and a comment per pattern, and a
// text export the rater pastes back. This file has the parts that need no browser.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPatterns, statusLabel } from '../../scripts/lib/patterns.mjs';

export const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), '..', 'rater', 'pattern-gallery.html');
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', hdr: 'application/octet-stream', bin: 'application/octet-stream', ktx2: 'image/ktx2',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', woff2: 'font/woff2', woff: 'font/woff', json: 'application/json', txt: 'text/plain' };
const isLocal = (u) => !/^(?:[a-z]+:)?\/\//i.test(u) && !u.startsWith('data:') && !u.startsWith('#');
const inside = (dir, rel) => { const p = normalize(join(dir, rel.split(/[?#]/)[0])); return p.startsWith(normalize(dir)) && existsSync(p) ? p : null; };
// Inlined scripts and styles may not close their own element early.
const safeScript = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const safeStyle = (s) => s.replace(/<\/style/gi, '<\\/style');

// One demo as a single HTML string: local stylesheets and scripts inlined, every `assets/<file>` a data URI.
// With a `store` (Map), each asset is kept once by content hash and the demo refers to it as `apollo-asset:<hash>`;
// the gallery page swaps the data URI in when it loads a pane, so an asset shared by Before and After (or used ten
// times in one demo) is carried once.
export const ASSET_TOKEN = /apollo-asset:([0-9a-f]{16})/g;
export function inlineDemo(dir, file = 'demo.html', store = null) {
  let html = readFileSync(join(dir, file), 'utf8');
  html = html.replace(/<link\b[^>]*?\bhref=["']([^"']+)["'][^>]*>/gi, (tag, href) => {
    if (!/rel=["']?stylesheet/i.test(tag) || !isLocal(href)) return tag;
    const p = inside(dir, href);
    return p ? `<style>\n${safeStyle(readFileSync(p, 'utf8'))}\n</style>` : tag;
  });
  html = html.replace(/<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, pre, src, post) => {
    if (!isLocal(src)) return tag;
    const p = inside(dir, src);
    return p ? `<script${pre}${post}>\n${safeScript(readFileSync(p, 'utf8'))}\n</script>` : tag;
  });
  const uris = new Map();
  return html.replace(/(?<![\w/.-])(?:\.\/)?assets\/([\w.-]+\.(\w+))/g, (m, name, ext) => {
    const p = inside(dir, join('assets', name));
    if (!p) return m;
    if (!uris.has(name)) {
      const bytes = readFileSync(p), uri = `data:${MIME[ext.toLowerCase()] || 'application/octet-stream'};base64,${bytes.toString('base64')}`;
      if (store) { const key = createHash('sha256').update(bytes).digest('hex').slice(0, 16); store.set(key, uri); uris.set(name, `apollo-asset:${key}`); } else uris.set(name, uri);
    }
    return uris.get(name);
  });
}

// A line of the README: "**Use when:** ..." → "...".
const field = (readme, name) => new RegExp(`\\*\\*${name.replace(/'/g, "['’]")}:?\\*\\*:?\\s*(.+)`, 'i').exec(readme || '')?.[1].trim() || '';

// A demo's fingerprint for "did it change": demo, pattern.css, pattern.js and every asset's bytes.
function demoHash(dir) {
  const h = createHash('sha256');
  for (const f of ['demo.html', 'pattern.css', 'pattern.js']) if (existsSync(join(dir, f))) h.update(f).update(readFileSync(join(dir, f)));
  const ad = join(dir, 'assets');
  if (existsSync(ad)) for (const f of readdirSync(ad).sort()) h.update(f).update(readFileSync(join(ad, f)));
  return h.digest('hex');
}

// `before`: a folder of earlier versions (<before>/<name>/demo.html, as the rater last saw them). A pattern whose
// demo changed gets `before` (its old demo) and `changed: true`; unchanged ones show only the current demo.
export function galleryData({ dir, id = new Date().toISOString().slice(0, 10), only, before, notes = {} } = {}) {
  const lib = loadPatterns(dir).filter((p) => !only || only.includes(p.name));
  const store = new Map();
  const patterns = lib.map((p) => {
    const m = p.meta;
    const file = extname(p.demo) ? p.demo.slice(p.dir.length + 1) : 'demo.html';
    const bdir = before && join(before, p.name);
    const changed = !!(bdir && existsSync(join(bdir, 'demo.html')) && demoHash(bdir) !== demoHash(p.dir));
    return {
      name: p.name,
      title: m.title || p.name,
      summary: m.summary || '',
      covers: m.covers || [],
      motion: m.motion || '',
      status: statusLabel(m),
      inspiredBy: (m.inspiredBy || []).map((r) => (typeof r === 'string' ? r : r.name)).filter(Boolean),
      libraries: (m.libraries || []).map((l) => (typeof l === 'string' ? l : `${l.name}${l.version ? ` ${l.version}` : ''}`)),
      useWhen: field(p.readme, 'Use when'),
      dontUse: field(p.readme, "Don't use when"),
      readme: p.readme,
      changed,
      note: notes[p.name] || '',
      html: inlineDemo(p.dir, file, store),
      before: changed ? inlineDemo(bdir, 'demo.html', store) : '',
    };
  });
  return { id, scale: 7, assets: Object.fromEntries(store), patterns };
}

// Inline the data into the template. `<` is escaped so a demo's </script> cannot end the data block.
export function galleryHtml(data, template = readFileSync(TEMPLATE, 'utf8')) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  if (!template.includes('/*__DATA__*/null')) throw new Error('gallery template has no /*__DATA__*/null placeholder');
  return template.replace('/*__DATA__*/null', () => json);
}

// The export the rater pastes back → { name: { score, verdict, comment } }.
export function parseGalleryExport(text) {
  const out = {};
  let cur = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    const head = /^##\s+([\w-]+)\s*$/.exec(line);
    if (head) { cur = out[head[1]] = { score: 0, verdict: '', comment: '' }; continue; }
    if (!cur) continue;
    const kv = /^(score|verdict|comment):\s*(.*)$/i.exec(line);
    if (!kv) continue;
    const [k, v] = [kv[1].toLowerCase(), kv[2].trim()];
    if (k === 'score') cur.score = Math.max(0, Math.min(7, parseInt(v, 10) || 0));
    else if (k === 'verdict') cur.verdict = /^(keep|drop)$/i.test(v) ? v.toLowerCase() : '';
    else cur.comment = v;
  }
  return out;
}
