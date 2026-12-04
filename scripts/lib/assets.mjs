// Real materials: find, verify and record photographs, 3D models, HDRIs and textures that anyone can use
// without a key. Eight blind rounds punished imagery more than anything else ("looks extremely awfully
// generated", "the 3d model looks rather cheap", "both need real photos of the bag", "headless adult").
// Sources (no account, no key):
//   photos   Openverse (CC0 and public-domain mark only) and Wikimedia Commons (CC0 / public domain only)
//   models   Poly Haven (CC0) and the Khronos glTF sample models (CC0 ones only)
//   hdris    Poly Haven (CC0)
//   textures Poly Haven (CC0)
// Every candidate is verified before it is offered: the actual pixel size of the URL we would use (not the
// size the index claims), whether it loads, and whether it sends CORS headers (needed for WebGL textures).
// Pure helpers are exported for tests; network calls go through an injectable fetch.

export const UA = 'apollo-design-plugin/0.1 (asset search; https://github.com)';
const OPENVERSE = 'https://api.openverse.org/v1/images/';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const POLYHAVEN = 'https://api.polyhaven.com';
const KHRONOS = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models';

// Licences we accept for a page anyone may ship without asking: CC0 and public domain.
export const FREE = /^(cc0|pdm|cc0-1\.0|public domain|pd\b|pd-|no restrictions)/i;
export const isFree = (licence) => FREE.test(String(licence || '').trim());

// Pixel size from the first bytes of a JPEG, PNG, GIF or WebP (no decoder needed).
export function imageSize(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const u16 = (i) => (b[i] << 8) | b[i + 1], u16le = (i) => b[i] | (b[i + 1] << 8), u32 = (i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  if (b[0] === 0x89 && b[1] === 0x50) return { type: 'png', width: u32(16), height: u32(20) };
  if (b[0] === 0x47 && b[1] === 0x49) return { type: 'gif', width: u16le(6), height: u16le(8) };
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (kind === 'VP8 ') return { type: 'webp', width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { type: 'webp', width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
    if (kind === 'VP8X') return { type: 'webp', width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpeg', height: u16(i + 5), width: u16(i + 7) };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + u16(i + 2);
    }
  }
  return null;
}

const strip = (html) => String(html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Openverse result → candidate.
// Never "upgrade" a source's rendition by editing its URL: rawpixel's larger image_1300 renditions carry a
// visible watermark (its editor_1024 ones do not). Use the URL the index gives; the size check decides.
export const upgradeUrl = (url) => String(url || '');
// Same file from two indexes (Openverse also indexes Commons): compare without query strings.
export const urlKey = (u) => String(u || '').split('?')[0].replace(/\/thumb(\/.+?)\/\d+px-[^/]+$/, '$1').toLowerCase();
export function fromOpenverse(r) {
  return { kind: 'photo', provider: 'openverse', source: r.source, id: `ov:${r.id}`, title: r.title || '', creator: r.creator || 'unknown', licence: (r.license || '').toUpperCase() === 'PDM' ? 'Public Domain Mark' : (r.license || '').toUpperCase(), licenceUrl: r.license_url, page: r.foreign_landing_url, url: upgradeUrl(r.url), claimed: { width: r.width, height: r.height } };
}

// Commons page (prop=imageinfo with extmetadata) → candidate, or null when the licence is not free.
export function fromCommons(p, width) {
  const ii = p.imageinfo?.[0]; if (!ii) return null;
  const md = ii.extmetadata || {};
  const licence = md.LicenseShortName?.value || md.License?.value || '';
  if (!isFree(licence)) return null;
  if (!/^image\/(jpeg|png|webp)/.test(ii.mime || '')) return null;
  const url = (ii.thumburl && ii.width > width ? ii.thumburl : ii.url).split('?')[0];
  return { kind: 'photo', provider: 'commons', source: 'wikimedia', id: `wc:${p.pageid}`, title: strip(md.ObjectName?.value) || p.title.replace(/^File:/, ''), creator: strip(md.Artist?.value) || 'unknown', licence, licenceUrl: md.LicenseUrl?.value, page: ii.descriptionurl, url, claimed: { width: ii.width, height: ii.height } };
}

async function json(fetchFn, url) {
  const r = await fetchFn(url, { headers: { 'user-agent': UA, accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
}

export async function searchOpenverse(q, { limit = 20, orientation, fetchFn = fetch } = {}) {
  const u = new URL(OPENVERSE); u.searchParams.set('q', q); u.searchParams.set('license', 'cc0,pdm'); u.searchParams.set('size', 'large');
  u.searchParams.set('page_size', String(Math.min(20, limit))); u.searchParams.set('mature', 'false');
  if (orientation) u.searchParams.set('aspect_ratio', orientation === 'landscape' ? 'wide' : orientation === 'portrait' ? 'tall' : 'square');
  const d = await json(fetchFn, u.href);
  return (d.results || []).map(fromOpenverse).filter((c) => isFree(c.licence));
}

export async function searchCommons(q, { limit = 20, width = 2000, fetchFn = fetch } = {}) {
  const u = new URL(COMMONS);
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap haswbstatement:P275=Q6938433|P6216=Q19652`, gsrnamespace: '6', gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(width), origin: '*' })) u.searchParams.set(k, v);
  const d = await json(fetchFn, u.href);
  return Object.values(d.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => fromCommons(p, width)).filter(Boolean);
}

// Read the real size of the URL we would use: the first 128 KB is enough for any header.
export async function verify(c, { fetchFn = fetch, timeoutMs = 15000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchFn(c.url, { headers: { 'user-agent': UA, range: 'bytes=0-131071' }, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok && r.status !== 206) return { ...c, ok: false, why: `HTTP ${r.status}` };
    const buf = new Uint8Array(await r.arrayBuffer());
    const size = imageSize(buf);
    if (!size) return { ...c, ok: false, why: 'not a readable image' };
    return { ...c, ok: true, width: size.width, height: size.height, format: size.type, cors: r.headers.get('access-control-allow-origin') === '*' };
  } catch (e) { return { ...c, ok: false, why: e.name === 'AbortError' ? 'timed out' : String(e.message || e) }; }
  finally { clearTimeout(t); }
}

// A photo is usable when its real pixels cover the largest size it will be shown at (CSS px × DPR 2,
// capped at 2400) and it is not tiny on the other axis either.
export function usable(c, { minWidth = 1600 } = {}) {
  if (!c.ok) return { ok: false, why: c.why };
  if (c.width < minWidth) return { ok: false, why: `only ${c.width}px wide; needs ${minWidth}px for the size it will be shown at` };
  if (Math.min(c.width, c.height) < 600) return { ok: false, why: `only ${Math.min(c.width, c.height)}px on its short side` };
  return { ok: true };
}

// Indexes match all words, so a precise shot description often finds nothing. Search the full description
// first, then drop words from the end until there are enough candidates (the art direction happens by eye).
export async function searchPhotos(q, opts = {}) {
  const words = String(q).trim().split(/\s+/); const limit = opts.limit ?? 12;
  let merged = null;
  for (let n = words.length; n >= Math.min(2, words.length); n--) {
    const r = await searchPhotosOnce(words.slice(0, n).join(' '), opts);
    if (!merged) merged = r; else {
      const seen = new Set(merged.candidates.map((c) => urlKey(c.url)));
      merged.candidates.push(...r.candidates.filter((c) => !seen.has(urlKey(c.url))).map((c) => ({ ...c, broadened: words.slice(0, n).join(' ') })));
      merged.rejected.push(...r.rejected); merged.errors.push(...r.errors);
    }
    if (merged.candidates.length >= Math.ceil(limit / 2)) break;
  }
  merged.query = q; merged.candidates = merged.candidates.slice(0, limit);
  return merged;
}
async function searchPhotosOnce(q, { sources = ['openverse', 'commons'], limit = 12, minWidth = 1600, orientation, fetchFn = fetch, verifyFn = verify } = {}) {
  const want = Math.max(limit * 2, 16); const errors = [];
  const lists = await Promise.all(sources.map(async (s) => {
    try { return s === 'openverse' ? await searchOpenverse(q, { limit: want, orientation, fetchFn }) : s === 'commons' ? await searchCommons(q, { limit: want, width: minWidth > 1920 ? 2560 : 1920, fetchFn }) : []; }
    catch (e) { errors.push(`${s}: ${e.message}`); return []; }
  }));
  // Interleave the sources so one does not crowd out the other.
  const all = [], seen = new Set();
  for (let i = 0; i < want; i++) for (const l of lists) { const c = l[i]; if (!c || seen.has(urlKey(c.url))) continue; seen.add(urlKey(c.url)); all.push(c); }
  const checked = [];
  for (let i = 0; i < all.length; i += 6) checked.push(...await Promise.all(all.slice(i, i + 6).map((c) => verifyFn(c, { fetchFn }))));
  const out = checked.map((c) => ({ ...c, verdict: usable(c, { minWidth }) }));
  const good = out.filter((c) => c.verdict.ok);
  if (orientation) good.sort((a, b) => Number(fits(b, orientation)) - Number(fits(a, orientation)));
  return { query: q, candidates: good.slice(0, limit), rejected: out.filter((c) => !c.verdict.ok).map((c) => ({ id: c.id, url: c.url, why: c.verdict.why })), errors };
}
const fits = (c, o) => o === 'landscape' ? c.width > c.height * 1.15 : o === 'portrait' ? c.height > c.width * 1.1 : true;

// ---- 3D: Poly Haven (models, hdris, textures) and Khronos samples ----
const PH_TYPE = { model: 'models', hdri: 'hdris', texture: 'textures' };
export function matchPolyhaven(index, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return Object.entries(index).map(([id, a]) => {
    const hay = [id, a.name, ...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase();
    const hits = words.filter((w) => hay.includes(w)).length;
    return { id, a, hits };
  }).filter((x) => !words.length || x.hits).sort((x, y) => y.hits - x.hits || (y.a.download_count || 0) - (x.a.download_count || 0));
}

// Poly Haven glTF files reference textures by relative path, but the textures live under another folder on
// the CDN; urlMap maps each relative path to its real URL (pass it to THREE.LoadingManager.setURLModifier).
export function polyhavenFiles(files, kind, res = '1k') {
  if (kind === 'hdri') { const h = files.hdri?.[res]?.hdr || files.hdri?.['1k']?.hdr; return h ? { hdr: h.url, size: h.size, exr: files.hdri?.[res]?.exr?.url } : null; }
  if (kind === 'model') {
    const g = files.gltf?.[res]?.gltf || files.gltf?.['1k']?.gltf; if (!g) return null;
    const urlMap = Object.fromEntries(Object.entries(g.include || {}).map(([k, v]) => [k, v.url]));
    return { gltf: g.url, urlMap, size: g.size + Object.values(g.include || {}).reduce((s, v) => s + v.size, 0) };
  }
  if (kind === 'texture') {
    const pick = (k) => files[k]?.[res]?.jpg?.url || files[k]?.[res]?.png?.url;
    return { diffuse: pick('Diffuse'), normal: pick('nor_gl'), roughness: pick('Rough'), arm: pick('arm'), ao: pick('AO'), displacement: pick('Displacement') };
  }
  return null;
}

export async function search3d(kind, q, { limit = 8, res = '1k', fetchFn = fetch } = {}) {
  const errors = []; const out = [];
  try {
    const index = await json(fetchFn, `${POLYHAVEN}/assets?t=${PH_TYPE[kind]}`);
    for (const { id, a } of matchPolyhaven(index, q).slice(0, limit)) {
      const files = await json(fetchFn, `${POLYHAVEN}/files/${id}`).catch(() => null);
      const f = files && polyhavenFiles(files, kind, res); if (!f) continue;
      out.push({ kind, provider: 'polyhaven', id: `ph:${id}`, title: a.name, creator: Object.keys(a.authors || {}).join(', ') || 'Poly Haven', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', page: `https://polyhaven.com/a/${id}`, preview: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=512`, polycount: a.polycount, dimensionsMm: a.dimensions, files: f, cors: true });
    }
  } catch (e) { errors.push(`polyhaven: ${e.message}`); }
  if (kind === 'model') {
    try {
      const idx = await json(fetchFn, `${KHRONOS}/model-index.json`);
      const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
      const hits = idx.filter((m) => m.tags?.includes('showcase') && words.some((w) => `${m.name} ${m.label}`.toLowerCase().includes(w))).slice(0, 4);
      for (const m of hits) {
        const meta = await json(fetchFn, `${KHRONOS}/${m.name}/metadata.json`).catch(() => null);
        const lic = meta?.legal?.map((l) => l.spdx || l.license) || [];
        if (!lic.length || !lic.every((l) => isFree(l))) continue;
        const glb = m.variants?.['glTF-Binary'];
        if (glb) out.push({ kind, provider: 'khronos', id: `kh:${m.name}`, title: m.label, creator: meta.legal.map((l) => l.artist).join(', '), licence: lic.join(', '), page: `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/${m.name}`, preview: `${KHRONOS}/${m.name}/${m.screenshot}`, files: { glb: `${KHRONOS}/${m.name}/glTF-Binary/${glb}` }, cors: true });
      }
    } catch (e) { errors.push(`khronos: ${e.message}`); }
  }
  return { query: q, kind, candidates: out, errors };
}

// ---- Credits: the manifest and the snippet ----
export function creditLine(a) {
  return `${a.title ? `"${a.title}"` : 'Untitled'} by ${a.creator || 'unknown'}, ${a.licence}${a.source ? `, via ${a.provider === 'openverse' ? `Openverse / ${a.source}` : a.provider === 'commons' ? 'Wikimedia Commons' : a.provider}` : a.provider ? `, via ${a.provider}` : ''}${a.page ? ` (${a.page})` : ''}`;
}
export function snippet(a) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/--/g, '—');
  const cm = (t) => String(t).replace(/--/g, '—');
  if (a.kind !== 'photo') return `<!-- ${a.kind}: ${cm(creditLine(a))} -->`;
  const focus = a.focus ? ` data-focus="${a.focus.join(',')}"` : '';
  return `<!-- Photo: ${cm(creditLine(a))} -->\n<img src="${esc(a.url)}" width="${a.width}" height="${a.height}" alt="${esc(a.alt || '')}"${focus} data-credit="${esc(`${a.creator}, ${a.licence}`)}" style="object-fit:cover">`;
}
// "x,y,w,h" in percent of the photo → [x, y, w, h], or null.
export function parseFocus(s) {
  if (!s) return null; const v = String(s).split(/[ ,]+/).map(Number);
  if (v.length !== 4 || v.some((n) => !Number.isFinite(n) || n < 0 || n > 100) || v[0] + v[2] > 100.5 || v[1] + v[3] > 100.5 || !v[2] || !v[3]) return null;
  return v;
}
