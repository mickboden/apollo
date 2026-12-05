// The asset manifest: one file per project, .design/assets.json, that every asset producer writes and every
// page reads. The format is documented in skills/director/references/assets.md ("The manifest") and stays
// stable: new producers (a Blender render step, a host image tool, the person's own photos) add entries with
// their own `source`; consumers ignore fields they do not know.
//
//   { "version": 2,
//     "grade": { look, target, spreadBefore, spreadAfter, at },           set by `assets build`
//     "assets": [ {
//        id         unique per asset ("wc:123", "blender:hero-still", "own:team-photo")
//        kind       photo | model | hdri | texture | sequence | video
//        source     archive | stock | generated | blender | own | library   (who made the file)
//        provider   commons, openverse, cleveland, smithsonian, nasa, polyhaven, khronos, unsplash, pexels, …
//        slot       hero-product | texture | portrait | landscape | detail (or a skeleton's own slot name)
//        role       the page's name for it (data-slot-id), e.g. "hero"
//        title, creator, licence, licenceClass (free | attribution | stock | generated | own), licenceUrl, page
//        attributionRequired, shareAlike, modified ("graded", "cropped")
//        alt, focus [x,y,w,h %], crop [x,y,w,h %]
//        raw        the downloaded original (project-relative)
//        width, height   of the original after the crop
//        lab, vision     the measurements and the vision verdict that let it in
//        files      [{ width, height, webp, avif? }] responsive renditions (project-relative)
//        frames     for sequences: { pattern: "seq/frame-%04d.webp", count, fps }   (blender)
//        glb        for models: the optimised .glb (project-relative or URL), plus urlMap for .gltf
//        grade      { look, params } as applied
//        added      ISO date
//   } ] }
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, relative, resolve, posix, sep } from 'node:path';
import { licenceClass, shareAlike } from './sources.mjs';

export const MANIFEST_VERSION = 2;
export const KINDS = ['photo', 'model', 'hdri', 'texture', 'sequence', 'video'];
export const SOURCE_TYPES = ['archive', 'stock', 'generated', 'blender', 'own', 'library'];
export const manifestPath = (root) => join(resolve(root), '.design', 'assets.json');

export function readManifest(root) {
  const p = manifestPath(root);
  let m = { version: MANIFEST_VERSION, assets: [] };
  try { m = JSON.parse(readFileSync(p, 'utf8')); } catch { /* new */ }
  if (!Array.isArray(m.assets)) m.assets = [];
  m.version = MANIFEST_VERSION;
  return m;
}
export function writeManifest(root, m) {
  const p = manifestPath(root); mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, `${JSON.stringify({ version: MANIFEST_VERSION, ...m, assets: m.assets }, null, 2)}\n`);
  return p;
}

// Which source type a provider is.
export function sourceType(c) {
  if (c.source && SOURCE_TYPES.includes(c.source)) return c.source;
  if (c.generated || c.provider === 'generated') return 'generated';
  if (c.provider === 'unsplash' || c.provider === 'pexels') return 'stock';
  if (c.provider === 'blender') return 'blender';
  if (c.provider === 'own') return 'own';
  if (c.kind && c.kind !== 'photo') return 'library';
  return 'archive';
}

// Validate an entry (pure): what a producer must fill in.
export function validateEntry(e) {
  const why = [];
  if (!e.id) why.push('id missing');
  if (!KINDS.includes(e.kind)) why.push(`kind "${e.kind}" not one of ${KINDS.join(', ')}`);
  if (!SOURCE_TYPES.includes(e.source)) why.push(`source "${e.source}" not one of ${SOURCE_TYPES.join(', ')}`);
  if (e.source !== 'own' && e.source !== 'blender' && !e.licence) why.push('licence missing');
  if (e.kind === 'photo' && !e.alt) why.push('alt missing');
  if (e.kind === 'photo' && !(e.files?.length || e.raw || e.url)) why.push('no file: raw, files or url');
  if (e.kind === 'sequence' && !e.frames?.pattern) why.push('frames.pattern missing');
  return why;
}

// Focus and crop both come in percent of the original photo (the vision verdict and the contact sheet see the
// whole photo); the manifest keeps focus in percent of the delivered (cropped) picture, which is what
// object-position needs. A focus outside the crop is clamped into it.
export function focusInCrop(focus, crop) {
  if (!focus || !crop) return focus || null;
  const [fx, fy, fw, fh] = focus, [cx, cy, cw, ch] = crop;
  const c01 = (v) => Math.max(0, Math.min(100, v));
  const x0 = c01(((fx - cx) / cw) * 100), y0 = c01(((fy - cy) / ch) * 100);
  const x1 = c01(((fx + fw - cx) / cw) * 100), y1 = c01(((fy + fh - cy) / ch) * 100);
  const r = (v) => Math.round(v * 10) / 10;
  return [r(x0), r(y0), r(Math.max(0, x1 - x0)), r(Math.max(0, y1 - y0))];
}
const toRel = (root, p) => (p && !/^https?:/.test(p) ? relative(resolve(root), resolve(p)).split(sep).join('/') : p);
export function entryFromCandidate(root, c, { role, alt, focus, crop } = {}) {
  const e = {
    id: c.id, kind: c.kind || 'photo', source: sourceType(c), provider: c.provider, slot: c.slot || null, role: role || c.slot || null,
    title: c.title || '', creator: c.creator || 'unknown', licence: c.licence, licenceClass: c.generated ? 'generated' : licenceClass(c.licence), licenceUrl: c.licenceUrl || null, page: c.page || null,
    attributionRequired: licenceClass(c.licence) === 'attribution' || !!c.attributionRequired, shareAlike: shareAlike(c.licence),
    alt: alt || c.vision?.alt || '', focus: focusInCrop(focus || (c.vision?.focus ? String(c.vision.focus).split(/[ ,]+/).map(Number) : null), crop), crop: crop || null,
    url: c.url, raw: toRel(root, c.file), width: c.width, height: c.height, lab: c.lab || null, vision: c.vision || null, subject: c.subject || null,
    added: new Date().toISOString(),
  };
  if (c.generated) e.generated = { provider: c.provider, prompt: c.prompt || null };
  return e;
}
export function upsert(m, e) {
  m.assets = m.assets.filter((a) => !(a.id === e.id && (a.role || null) === (e.role || null)) && !(e.role && a.role === e.role)).concat(e);
  return m;
}

// Credit line for a page footer or caption.
export function credit(a) {
  const via = { commons: 'Wikimedia Commons', openverse: 'Openverse', cleveland: 'The Cleveland Museum of Art', smithsonian: 'Smithsonian Open Access', nasa: 'NASA', polyhaven: 'Poly Haven', khronos: 'Khronos glTF samples', unsplash: 'Unsplash', pexels: 'Pexels' }[a.provider] || a.provider || '';
  return `${a.title ? `“${a.title}”` : 'Untitled'}, ${a.creator || 'unknown'}${a.licence ? `, ${a.licence}` : ''}${via ? `, via ${via}` : ''}${a.modified ? ` (${a.modified})` : ''}`;
}

// <picture> for a built photo, with paths relative to the page that uses it.
export function picture(a, { pageDir = '.', root = '.', sizes = '100vw', loading = 'lazy', cls = '', attrs = '' } = {}) {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const files = a.files || [];
  if (!files.length) return `<!-- ${a.role || a.id}: not built yet (assets build) -->`;
  const rel = (p) => (/^https?:/.test(p) ? p : relative(resolve(pageDir), resolve(root, p)).split(sep).join('/'));
  const set = (k) => files.filter((f) => f[k]).map((f) => `${rel(f[k])} ${f.width}w`).join(', ');
  const big = files.find((f) => f.width >= 1600) || files[files.length - 1];
  const focus = a.focus ? ` data-focus="${a.focus.join(',')}"` : '';
  const pos = a.focus ? ` style="object-position:${Math.round(a.focus[0] + a.focus[2] / 2)}% ${Math.round(a.focus[1] + a.focus[3] / 2)}%"` : '';
  const avif = set('avif');
  return [
    `<!-- ${a.role || a.slot || 'photo'}: ${credit(a).replace(/--/g, '—')} -->`,
    `<picture${a.role ? ` data-slot-id="${esc(a.role)}"` : ''}>`,
    avif ? `  <source type="image/avif" srcset="${avif}" sizes="${esc(sizes)}">` : null,
    `  <source type="image/webp" srcset="${set('webp')}" sizes="${esc(sizes)}">`,
    `  <img src="${rel(big.webp)}" width="${big.width}" height="${big.height}" alt="${esc(a.alt)}"${cls ? ` class="${esc(cls)}"` : ''}${attrs ? ` ${attrs}` : ''}${focus}${pos} data-credit="${esc(`${a.creator}, ${a.licence}`)}"${a.slot === 'hero-product' ? ' data-product' : ''} loading="${loading}" decoding="async">`,
    '</picture>',
  ].filter(Boolean).join('\n');
}

// Fill a skeleton's marked slots: <img data-slot-id="hero" …> becomes the <picture> (its class, style and
// sizes kept on the <img>); any other element with data-slot-id gets the <picture> as its content.
export function applyToHtml(html, m, { pageDir = '.', root = '.' } = {}) {
  const filled = []; const missing = [];
  const byRole = new Map(m.assets.filter((a) => a.role && a.files?.length).map((a) => [a.role, a]));
  const attr = (tag, name) => (new RegExp(`\\s${name}="([^"]*)"`).exec(tag) || [])[1];
  let out = html.replace(/<img\b[^>]*\bdata-slot-id="([^"]+)"[^>]*>/g, (tag, id) => {
    const a = byRole.get(id); if (!a) { missing.push(id); return tag; }
    filled.push(id);
    const keep = ['style'].map((k) => attr(tag, k) ? `${k}="${attr(tag, k)}"` : '').filter(Boolean).join(' ');
    return picture(a, { pageDir, root, sizes: attr(tag, 'sizes') || '100vw', loading: attr(tag, 'loading') || 'lazy', cls: attr(tag, 'class') || '', attrs: keep });
  });
  out = out.replace(/<(div|figure|span|section)\b([^>]*\bdata-slot-id="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, attrs, id) => {
    if (/<picture\b/.test(all)) return all;
    const a = byRole.get(id); if (!a) { missing.push(id); return all; }
    filled.push(id);
    return `<${tag}${attrs}>\n${picture(a, { pageDir, root, sizes: attr(attrs, 'data-sizes') || '100vw', loading: attr(attrs, 'data-loading') || 'lazy' })}\n</${tag}>`;
  });
  return { html: out, filled, missing: [...new Set(missing)] };
}

// Slots a skeleton marks (for `assets slots`): data-slot + data-slot-id + data-subject.
export function listSlots(html) {
  const out = [];
  for (const m of html.matchAll(/<(\w+)\b[^>]*\bdata-slot="([^"]+)"[^>]*>/g)) {
    const tag = m[0]; const get = (n) => (new RegExp(`\\s${n}="([^"]*)"`).exec(tag) || [])[1] || null;
    out.push({ tag: m[1], slot: m[2], id: get('data-slot-id') || m[2], subject: get('data-subject'), sizes: get('sizes') || get('data-sizes') });
  }
  return out;
}

export function creditsHtml(m) {
  const list = m.assets.filter((a) => a.kind === 'photo' || a.kind === 'model' || a.kind === 'hdri' || a.kind === 'texture');
  return `<!-- Credits (assets list --html) -->\n<p class="credits">${list.map((a) => credit(a).replace(/</g, '&lt;')).join(' · ')}</p>`;
}
export { posix };
