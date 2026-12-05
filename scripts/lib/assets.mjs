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
// Optional licensed stock: Unsplash and Pexels, only when asked for in --sources and their key is set
// (UNSPLASH_ACCESS_KEY, PEXELS_API_KEY); their licence is recorded on the candidate.
// Candidates are ranked by quality, not index order: resolution, colour over greyscale, modern photo over a
// historic scan, aspect and orientation fit, and file weight (a 6 MB original stalls the first screen).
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

// Number of colour components in a JPEG frame header: 1 = greyscale, 3 = colour, 4 = CMYK. null otherwise.
// (Kept apart from imageSize so its result stays {type, width, height}.)
export function jpegComponents(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const u16 = (i) => (b[i] << 8) | b[i + 1];
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b[i + 9];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    i += 2 + u16(i + 2);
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
  return { kind: 'photo', provider: 'openverse', source: r.source, id: `ov:${r.id}`, title: r.title || '', creator: r.creator || 'unknown', licence: (r.license || '').toUpperCase() === 'PDM' ? 'Public Domain Mark' : (r.license || '').toUpperCase(), licenceUrl: r.license_url, page: r.foreign_landing_url, url: normalizeWikimedia(upgradeUrl(r.url)), claimed: { width: r.width, height: r.height } };
}

// Commons serves thumbnails at any width but only caches the standard steps; other widths (2400, 2560) are
// rendered on demand, often time out or return 429. Snap every request to a standard step.
export const THUMB_STEPS = [1280, 1920, 3840];
export const snapWidth = (w) => THUMB_STEPS.find((s) => s >= w) || THUMB_STEPS[THUMB_STEPS.length - 1];
// A thumbnail URL → the original file on upload.wikimedia.org.
export function commonsOriginal(url) {
  const u = String(url || '').split('?')[0];
  const m = u.match(/^https?:\/\/[^/]+(\/wikipedia\/[^/]+)\/thumb(\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+)\/[^/]+$/i);
  if (m) return `https://upload.wikimedia.org${m[1]}${m[2]}`;
  return normalizeWikimedia(u);
}
// Wikimedia files reached through another host (thumb.wikimedia, commons.wikimedia.org/wiki/Special:FilePath,
// http) → the upload.wikimedia.org URL that sends CORS headers and caches.
export function normalizeWikimedia(url) {
  const u = String(url || '');
  const m = u.match(/^https?:\/\/(?:upload|thumb|commons)\.wikimedia\.org(\/wikipedia\/.+)$/i);
  return m ? `https://upload.wikimedia.org${m[1]}` : u;
}
// An original on upload.wikimedia.org → its thumbnail at a standard step (Openverse indexes Commons but
// links the originals, some of them 20 MB). Returns the URL unchanged when it is not a Commons original.
export function commonsThumb(url, width) {
  const u = normalizeWikimedia(String(url || '').split('?')[0]);
  const m = u.match(/^https:\/\/upload\.wikimedia\.org(\/wikipedia\/[^/]+)(\/[0-9a-f]\/[0-9a-f]{2}\/)([^/]+\.(jpe?g|png|webp))$/i);
  return m ? `https://upload.wikimedia.org${m[1]}/thumb${m[2]}${m[3]}/${snapWidth(width)}px-${m[3]}` : u;
}
// Every width Commons renders a thumbnail at without a 400: other widths (240px) are refused for anonymous
// requests. A non-standard thumbnail width snaps up to the next step; an SVG, TIFF or PDF original (which a
// browser cannot open as an <img> page, or is huge) becomes its PNG/JPEG thumbnail.
export const WM_STEPS = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840];
export function wikimediaImageUrl(url, width = 960) {
  const u = normalizeWikimedia(String(url || '').split('?')[0]);
  const step = (w) => WM_STEPS.find((s) => s >= w) || WM_STEPS[WM_STEPS.length - 1];
  const t = u.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/)(\d+)(px-.+)$/i);
  if (t) return WM_STEPS.includes(Number(t[2])) ? u : `${t[1]}${step(Number(t[2]))}${t[3]}`;
  const o = u.match(/^https:\/\/upload\.wikimedia\.org(\/wikipedia\/[^/]+)(\/[0-9a-f]\/[0-9a-f]{2}\/)([^/]+\.(svg|tiff?|pdf))$/i);
  if (o) { const ext = o[4].toLowerCase(); const suffix = ext === 'svg' ? '.png' : ext === 'pdf' ? '.jpg' : '.jpg'; return `https://upload.wikimedia.org${o[1]}/thumb${o[2]}${o[3]}/${ext === 'pdf' ? 'page1-' : ''}${step(width)}px-${o[3]}${suffix}`; }
  return u;
}
export const isWikimedia = (url) => /^https?:\/\/(upload|thumb|commons)\.wikimedia\.org\//i.test(String(url || ''));

// Above this many bytes an original is too heavy to hotlink; use a thumbnail at a standard step instead.
export const HEAVY_BYTES = 800 * 1024;

// Commons page (prop=imageinfo with extmetadata) → candidate, or null when the licence is not free.
export function fromCommons(p, width) {
  const ii = p.imageinfo?.[0]; if (!ii) return null;
  const md = ii.extmetadata || {};
  const licence = md.LicenseShortName?.value || md.License?.value || '';
  if (!isFree(licence)) return null;
  if (!/^image\/(jpeg|png|webp)/.test(ii.mime || '')) return null;
  // The thumbnail when the original is wider than needed or too heavy to hotlink; never a resized original.
  const thumb = ii.thumburl && (ii.width > width || (ii.size > HEAVY_BYTES && ii.thumbwidth >= Math.min(width, ii.width)));
  const url = normalizeWikimedia((thumb ? ii.thumburl : ii.url).split('?')[0]);
  return { kind: 'photo', provider: 'commons', source: 'wikimedia', id: `wc:${p.pageid}`, title: strip(md.ObjectName?.value) || p.title.replace(/^File:/, ''), creator: strip(md.Artist?.value) || 'unknown', licence, licenceUrl: md.LicenseUrl?.value, page: ii.descriptionurl, url, original: commonsOriginal(ii.url), originalBytes: ii.size, description: strip(md.ImageDescription?.value).slice(0, 300), date: strip(md.DateTimeOriginal?.value).slice(0, 40), claimed: { width: ii.width, height: ii.height } };
}

// Optional licensed stock (needs a key; used only when asked for in sources).
export function fromUnsplash(r, width = 1920) {
  const raw = r.urls?.raw; if (!raw) return null;
  return { kind: 'photo', provider: 'unsplash', source: 'unsplash', id: `us:${r.id}`, title: r.alt_description || r.description || '', creator: r.user?.name || 'unknown', licence: 'Unsplash License', licenceUrl: 'https://unsplash.com/license', page: r.links?.html, url: `${raw}${raw.includes('?') ? '&' : '?'}w=${width}&q=80&auto=format&fit=max`, claimed: { width: r.width, height: r.height }, download: r.links?.download_location };
}
export function fromPexels(r, width = 1920) {
  const orig = r.src?.original; if (!orig) return null;
  return { kind: 'photo', provider: 'pexels', source: 'pexels', id: `px:${r.id}`, title: r.alt || '', creator: r.photographer || 'unknown', licence: 'Pexels License', licenceUrl: 'https://www.pexels.com/license/', page: r.url, url: `${orig.split('?')[0]}?auto=compress&cs=tinysrgb&w=${width}`, claimed: { width: r.width, height: r.height } };
}
const STOCK = /^(unsplash|pexels) license$/i;
// Free for the page: CC0 / public domain, or a stock licence from a source the caller asked for.
const allowed = (c) => isFree(c.licence) || (STOCK.test(c.licence || '') && (c.provider === 'unsplash' || c.provider === 'pexels'));

// Commons and Openverse answer 429 (and now and then 503) to bursts. Retry those with backoff: Retry-After when
// the host sends it (seconds or a date), else 1 s, 2 s, 4 s; never longer than 20 s a wait.
export const RETRY_STATUS = new Set([429, 503]);
export function retryDelay(r, attempt, baseMs = 1000) {
  const ra = r?.headers?.get?.('retry-after');
  if (ra) { const s = Number(ra); const ms = Number.isFinite(s) ? s * 1000 : Date.parse(ra) - Date.now(); if (ms >= 0) return Math.min(ms, 20000); }
  return Math.min(baseMs * 2 ** attempt, 20000);
}
export async function fetchRetry(fetchFn, url, init = {}, { tries = 4, baseMs = 1000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  for (let a = 0; ; a++) {
    const r = await fetchFn(url, init);
    if (!RETRY_STATUS.has(r.status) || a >= tries - 1) return r;
    await sleep(retryDelay(r, a, baseMs));
  }
}

// Hosts that serve image files to scripts (a plain fetch with our user agent): only these are suggested and
// verified from Node. Their image CDNs (images.unsplash.com, images.pexels.com) serve files, but finding a photo
// there does not work for a script: pexels.com pages answer 403 and both search APIs need a key (401 without).
// So without UNSPLASH_ACCESS_KEY / PEXELS_API_KEY, search Commons and Openverse (assets search) instead.
export const BOT_FRIENDLY_HOSTS = ['upload.wikimedia.org', 'api.openverse.org', 'live.staticflickr.com', 'farm.staticflickr.com', 'cdn.rawpixel.com', 'images.rawpixel.com', 'dl.polyhaven.org', 'cdn.polyhaven.com', 'api.polyhaven.com', 'raw.githubusercontent.com', 'images.metmuseum.org', 'collectionapi.metmuseum.org', 'www.artic.edu', 'images.nga.gov', 'tile.loc.gov', 'cdn.loc.gov', 'images.unsplash.com', 'images.pexels.com'];
export const BOT_BLOCKED_HOSTS = ['www.pexels.com', 'pexels.com', 'api.unsplash.com', 'api.pexels.com'];
export function hostFor(url) {
  let h; try { h = new URL(url).host.toLowerCase(); } catch { return { host: null, ok: false, why: 'not a URL' }; }
  if (BOT_BLOCKED_HOSTS.includes(h)) return { host: h, ok: false, blocked: true, why: `${h} answers 403/401 to scripts without an API key; use assets search (Commons, Openverse), or set ${/pexels/.test(h) ? 'PEXELS_API_KEY' : 'UNSPLASH_ACCESS_KEY'} and add it to --sources` };
  const ok = BOT_FRIENDLY_HOSTS.some((b) => h === b || h.endsWith(`.${b}`));
  return { host: h, ok, why: ok ? null : `${h} is not on the list of hosts known to serve scripts; check it loads in the browser` };
}

async function json(fetchFn, url, headers = {}) {
  const r = await fetchRetry(fetchFn, url, { headers: { 'user-agent': UA, accept: 'application/json', ...headers } });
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

export async function searchCommons(q, { limit = 20, width = 1920, fetchFn = fetch } = {}) {
  const w = snapWidth(width);
  const u = new URL(COMMONS);
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap haswbstatement:P275=Q6938433|P6216=Q19652`, gsrnamespace: '6', gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(w), origin: '*' })) u.searchParams.set(k, v);
  const d = await json(fetchFn, u.href);
  return Object.values(d.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => fromCommons(p, w)).filter(Boolean);
}

export async function searchUnsplash(q, { limit = 20, orientation, width = 1920, fetchFn = fetch, key = process.env.UNSPLASH_ACCESS_KEY } = {}) {
  if (!key) throw new Error('UNSPLASH_ACCESS_KEY is not set (the API answers 401 without it and the site blocks scripts); Openverse and Commons need no key');
  const u = new URL('https://api.unsplash.com/search/photos'); u.searchParams.set('query', q); u.searchParams.set('per_page', String(Math.min(30, limit))); u.searchParams.set('content_filter', 'high');
  if (orientation) u.searchParams.set('orientation', orientation === 'square' ? 'squarish' : orientation);
  const d = await json(fetchFn, u.href, { authorization: `Client-ID ${key}`, 'accept-version': 'v1' });
  return (d.results || []).map((r) => fromUnsplash(r, width)).filter(Boolean);
}

export async function searchPexels(q, { limit = 20, orientation, width = 1920, fetchFn = fetch, key = process.env.PEXELS_API_KEY } = {}) {
  if (!key) throw new Error('PEXELS_API_KEY is not set (the API answers 401 without it and pexels.com answers 403 to scripts); Openverse and Commons need no key');
  const u = new URL('https://api.pexels.com/v1/search'); u.searchParams.set('query', q); u.searchParams.set('per_page', String(Math.min(40, limit)));
  if (orientation) u.searchParams.set('orientation', orientation);
  const d = await json(fetchFn, u.href, { authorization: key });
  return (d.photos || []).map((r) => fromPexels(r, width)).filter(Boolean);
}

// Read the real size of the URL we would use: the first 128 KB is enough for any header.
export async function verify(c, { fetchFn = fetch, timeoutMs = 15000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchRetry(fetchFn, c.url, { headers: { 'user-agent': UA, range: 'bytes=0-131071' }, signal: ctl.signal, redirect: 'follow' }, { tries: 3 });
    if (!r.ok && r.status !== 206) { const h = hostFor(c.url); return { ...c, ok: false, why: r.status === 403 && h.blocked ? `HTTP 403: ${h.why}` : `HTTP ${r.status}` }; }
    const buf = new Uint8Array(await r.arrayBuffer());
    const size = imageSize(buf);
    if (!size) return { ...c, ok: false, why: 'not a readable image' };
    // Total file size: from Content-Range on a 206, Content-Length on a full answer.
    const range = /\/(\d+)\s*$/.exec(r.headers.get('content-range') || '');
    const bytes = range ? Number(range[1]) : r.status === 200 ? Number(r.headers.get('content-length')) || buf.length : null;
    return { ...c, ok: true, width: size.width, height: size.height, format: size.type, bytes, components: size.type === 'jpeg' ? jpegComponents(buf) : null, cors: r.headers.get('access-control-allow-origin') === '*' };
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

// Words that describe the look, not the subject: indexes match them literally and find nothing.
const STOP = new Set('a an the of and or with in on at for to from by into over under near its their this that is are very some few close up closeup close-up shot photo photograph image picture view detail details beautiful stunning moody dramatic cinematic editorial minimal minimalist aesthetic atmospheric warm cool soft hard light lit dark bright golden hour high quality hd 4k 8k background texture style vibe mood feel premium luxury elegant'.split(' '));
const MODIFIER = new Set('hot cold warm old new big small tiny large huge red orange yellow green blue purple pink brown black white grey gray dark pale raw wet dry low high top long short young antique vintage modern traditional handmade wooden glass metal steel stone'.split(' '));
const singular = (w) => /ies$/.test(w) && w.length > 4 ? `${w.slice(0, -3)}y` : /(ss|us|is)$/.test(w) ? w : /(ch|sh|x|z|ss)es$/.test(w) ? w.slice(0, -2) : /s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w;
// Words that match thousands of unrelated files when searched alone or as the only partner of the subject:
// "hand" + "wheel" finds steering wheels, "sea" + "bow" finds ships, "potter" finds Harry Potter.
const GENERIC = new Set('hand hands arm face body man woman men women person people child work worker working sea water wheel field coast shore beach sky light wood house home art artist studio table portrait boat car street city garden thing object potter baker maker farmer fisher ceramicist painter making made'.split(' '));
// Search variants from most to least precise: the subject words, then dropping words from the end (never
// below two words), then subject + setting (first and last word) when neither is a generic word. A word is
// searched alone only for a two-word query whose first word is specific ("balloon flight" -> "balloon");
// a longer description keeps at least two content words, so the results stay on its subject. Capped at max.
export function queryVariants(q, { max = 6 } = {}) {
  const raw = String(q || '').toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(Boolean);
  const words = raw.filter((w) => !STOP.has(w));
  const base = words.length ? words : raw;
  const out = [];
  const add = (ws) => { const v = ws.join(' ').trim(); if (v && !out.includes(v)) out.push(v); };
  add(base);
  const sing = base.map(singular); add(sing);
  const drops = []; for (let n = base.length - 1; n >= 2; n--) drops.push(sing.slice(0, n));
  const tail = [];
  // (A first word that is a modifier, "hot air balloon", "old mill", is not the subject: skip those.)
  const mod = MODIFIER.has(sing[0]);
  const generic = (w) => GENERIC.has(w) || MODIFIER.has(w);
  if (base.length > 2 && !mod && !generic(sing[0]) && !generic(sing[sing.length - 1])) tail.push([sing[0], sing[sing.length - 1]].join(' '));
  if (base.length === 2 && !mod && !generic(sing[0])) tail.push(sing[0]);
  for (const d of drops) { if (out.length + tail.filter((t) => !out.includes(t)).length >= max) break; add(d); }
  for (const t of tail) add(t.split(' '));
  return out.slice(0, max);
}

// Words in a title, description or date that mark a historic scan, not a photograph of today.
const HISTORIC = /\b(scan(ned)?|postcard|engraving|lithograph|etching|woodcut|plate \d|plate [ivx]+|archive|archival|negative|glass plate|daguerreotype|black and white|b&w|monochrome|sepia|illustration|drawing|painting|map of|catalogue|catalog)\b|\b1[5-8]\d\d\b|\b19[0-6]\d\b/i;
// Quality of a verified candidate: higher is better. Each term is explained in notes for the CLI.
export function quality(c, { minWidth = 1600, orientation } = {}) {
  const notes = []; let score = 0;
  const w = c.width || 0, h = c.height || 0, long = Math.max(w, h), short = Math.min(w, h);
  // Resolution: credit up to 2× what is needed, nothing beyond (bigger is only heavier).
  score += Math.min(2, w / Math.max(1, minWidth)) * 2;
  if (c.components === 1) { score -= 3; notes.push('greyscale'); }
  const text = `${c.title || ''} ${c.description || ''} ${c.date || ''} ${c.url || ''}`;
  if (HISTORIC.test(text)) { score -= 2.5; notes.push('historic scan'); }
  const ar = short ? long / short : 9;
  if (ar > 2.4) { score -= 2; notes.push(`extreme aspect ${ar.toFixed(1)}:1`); }
  if (orientation && w && h) { if (fits(c, orientation)) score += 1.5; else { score -= 1.5; notes.push(`not ${orientation}`); } }
  if (c.bytes && c.bytes > HEAVY_BYTES) { score -= Math.min(2, c.bytes / HEAVY_BYTES - 1 + 0.5); notes.push(`heavy ${(c.bytes / 1048576).toFixed(1)} MB`); }
  if (c.cors) score += 0.25;
  return { score: Math.round(score * 100) / 100, notes };
}

// Indexes match all words, so a precise shot description often finds nothing. Try the query variants in
// order until there are enough candidates, then rank everything found by quality (the art direction
// still happens by eye on the contact sheet).
export async function searchPhotos(q, opts = {}) {
  const limit = opts.limit ?? 12; const variants = queryVariants(q);
  const merged = { query: q, variants: [], candidates: [], rejected: [], errors: [] };
  const seen = new Set(), seenRej = new Set();
  for (const [i, v] of variants.entries()) {
    const r = await searchPhotosOnce(v, opts);
    merged.variants.push({ q: v, found: r.candidates.length });
    for (const c of r.candidates) { const k = urlKey(c.url); if (seen.has(k)) continue; seen.add(k); merged.candidates.push(i ? { ...c, broadened: v } : c); }
    for (const x of r.rejected) { const k = urlKey(x.url); if (seen.has(k) || seenRej.has(k)) continue; seenRej.add(k); merged.rejected.push(x); }
    for (const e of r.errors) if (!merged.errors.includes(e)) merged.errors.push(e);
    if (merged.candidates.length >= Math.ceil(limit / 2)) break;
  }
  // Rank: quality first; candidates from a broader query lose a little against an exact match.
  const rank = (c) => c.quality.score - (c.broadened ? 0.75 : 0);
  merged.candidates = merged.candidates.map((c, i) => ({ c, i })).sort((a, b) => rank(b.c) - rank(a.c) || a.i - b.i).map((x) => x.c).slice(0, limit);
  return merged;
}
async function searchPhotosOnce(q, { sources = ['openverse', 'commons'], limit = 12, minWidth = 1600, orientation, fetchFn = fetch, verifyFn = verify } = {}) {
  const want = Math.max(limit * 2, 16); const errors = [];
  const width = snapWidth(minWidth);
  const lists = await Promise.all(sources.map(async (s) => {
    try {
      if (s === 'openverse') return await searchOpenverse(q, { limit: want, orientation, fetchFn });
      if (s === 'commons') return await searchCommons(q, { limit: want, width, fetchFn });
      if (s === 'unsplash') return await searchUnsplash(q, { limit: want, orientation, width, fetchFn });
      if (s === 'pexels') return await searchPexels(q, { limit: want, orientation, width, fetchFn });
      errors.push(`${s}: unknown source`); return [];
    } catch (e) { errors.push(`${s}: ${e.message}`); return []; }
  }));
  // Interleave the sources so one does not crowd out the other.
  const all = [], seen = new Set();
  for (let i = 0; i < want; i++) for (const l of lists) { const c = l[i]; if (!c || !allowed(c) || seen.has(urlKey(c.url))) continue; seen.add(urlKey(c.url)); all.push(c); }
  // A Commons original much wider than needed (often reached through Openverse): use the standard thumbnail.
  const thin = (c) => { const t = commonsThumb(c.url, width); return t !== c.url ? { ...c, url: t, original: c.original || c.url } : c; };
  for (const [i, c] of all.entries()) if (c.claimed?.width > width) all[i] = thin(c);
  const checked = [];
  for (let i = 0; i < all.length; i += 6) checked.push(...await Promise.all(all.slice(i, i + 6).map(async (c) => {
    const v = await verifyFn(c, { fetchFn });
    // Too heavy and wider than needed: try the thumbnail once, keep it when it loads and is big enough.
    if (v.ok && v.bytes > HEAVY_BYTES && v.width > width) { const t = thin(c); if (t.url !== c.url) { const tv = await verifyFn(t, { fetchFn }); if (tv.ok && tv.width >= Math.min(width, v.width)) return tv; } }
    return v;
  })));
  const out = checked.map((c) => ({ ...c, verdict: usable(c, { minWidth }) }));
  const good = out.filter((c) => c.verdict.ok).map((c) => ({ ...c, quality: quality(c, { minWidth, orientation }) }));
  good.sort((a, b) => b.quality.score - a.quality.score);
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
  return `${a.title ? `"${a.title}"` : 'Untitled'} by ${a.creator || 'unknown'}, ${a.licence}${a.source ? `, via ${a.provider === 'openverse' ? `Openverse / ${a.source}` : a.provider === 'commons' ? 'Wikimedia Commons' : a.provider === 'unsplash' ? 'Unsplash' : a.provider === 'pexels' ? 'Pexels' : a.provider}` : a.provider ? `, via ${a.provider}` : ''}${a.page ? ` (${a.page})` : ''}`;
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
