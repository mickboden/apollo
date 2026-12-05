// More real sources and the slot presets behind `assets fill`. assets.mjs keeps the original keyless search
// (Openverse, Commons CC0/PD, Poly Haven, Khronos); this adds what a page needs to stop faking pictures:
//   commons-quality  Wikimedia Commons files that passed community review (Quality images, Featured and Valued
//                    pictures): the best technical bar of any open archive (sharp, exposed, no watermark)
//   commons-open     all of Commons under an open licence
//   cleveland        Cleveland Museum of Art open access (CC0): studio photographs of objects on clean grounds
//   smithsonian      Smithsonian Open Access (CC0 media only), key SI_API_KEY / DATA_GOV_API_KEY, else DEMO_KEY
//   nasa             NASA Image and Video Library (public domain), for space, earth and flight subjects
//   polyhaven-texture  Poly Haven photographed materials (CC0) as texture photographs
//   si3d             Smithsonian 3D (CC0 open-access scans, glb) for --kind model
// Licence classes (recorded on every candidate):
//   free         CC0, public domain: no credit required (we still record and print one)
//   attribution  CC BY / CC BY-SA: free to ship with a visible credit; SA means the graded file stays CC BY-SA
//   stock        Unsplash / Pexels licence (with a key)
//   generated    an image-generation provider's terms (imagegen.mjs)
// Everything else (NC, ND, GFDL-only, fair use, unknown) is rejected.
import { UA, fetchRetry, isFree, normalizeWikimedia, commonsOriginal, snapWidth, HEAVY_BYTES } from './assets.mjs';

export const LICENCE_CLASSES = ['free', 'attribution', 'stock', 'generated', 'own'];
export function licenceClass(licence) {
  const l = String(licence || '').trim();
  if (!l) return null;
  if (isFree(l) || /^public domain/i.test(l)) return 'free';
  if (/\b(nc|nd)\b|non-?commercial|no-?deriv/i.test(l)) return null;
  if (/^cc[ -]?by(?:[ -]sa)?(?:[ -]\d(\.\d)?)?(\s|$|[ -](igo|unported|generic))/i.test(l) || /^attribution(-sharealike)?\b/i.test(l)) return 'attribution';
  if (/^(unsplash|pexels) license$/i.test(l)) return 'stock';
  return null;
}
export const shareAlike = (licence) => /\bsa\b|sharealike/i.test(String(licence || ''));
// Which classes a licence policy accepts: free = CC0/PD only (ship without a credit), open = free + attribution.
export const POLICIES = { free: ['free'], open: ['free', 'attribution'] };
export function licenceOk(c, policy = 'open') {
  const k = licenceClass(c.licence);
  if (k === 'stock') return c.provider === 'unsplash' || c.provider === 'pexels';
  return !!k && (POLICIES[policy] || POLICIES.open).includes(k);
}

// Words that mark a watermark, a stock comp or a frame in the metadata (the vision check looks for the rest).
export const MARKED = /\bwatermark(ed)?\b|\bstock photo comp\b|\bshutterstock\b|\bdreamstime\b|\balamy\b|\bistock\b|\bdepositphotos\b|\b123rf\b|\bgetty ?images\b|©|\(c\)\s*\d{4}|all rights reserved/i;
export const metadataFlags = (c) => {
  const text = `${c.title || ''} ${c.description || ''} ${(c.categories || []).join(' ')} ${c.url || ''}`;
  const out = [];
  if (MARKED.test(text)) out.push('watermark or stock comp named in the metadata');
  if (/rawpixel\.com\/.*image_1300/i.test(c.url || '')) out.push('rawpixel 1300 rendition (watermarked)');
  if (/\b(ai[- ]generated|midjourney|stable diffusion|dall-?e)\b/i.test(text)) out.push('generated image in an archive');
  return out;
};

const strip = (html) => String(html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
async function getJson(fetchFn, url, headers = {}) {
  const r = await fetchRetry(fetchFn, url, { headers: { 'user-agent': UA, accept: 'application/json', ...headers } });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r.json();
}

// ---- Wikimedia Commons with open licences, optionally only reviewed files ----
export const COMMONS_REVIEWED = ['Quality_images', 'Featured_pictures_on_Wikimedia_Commons', 'Valued_images_sorted_by_promotion_date'];
export function fromCommonsOpen(p, width, { reviewed = false } = {}) {
  const ii = p.imageinfo?.[0]; if (!ii) return null;
  const md = ii.extmetadata || {};
  const licence = strip(md.LicenseShortName?.value || md.License?.value || '');
  if (!licenceClass(licence) || licenceClass(licence) === 'stock') return null;
  if (!/^image\/(jpeg|png|webp)/.test(ii.mime || '')) return null;
  const thumb = ii.thumburl && (ii.width > width || (ii.size > HEAVY_BYTES && ii.thumbwidth >= Math.min(width, ii.width)));
  const url = normalizeWikimedia((thumb ? ii.thumburl : ii.url).split('?')[0]);
  const cats = strip(md.Categories?.value).split('|').filter(Boolean);
  return { kind: 'photo', provider: 'commons', source: 'wikimedia', id: `wc:${p.pageid}`, title: strip(md.ObjectName?.value) || p.title.replace(/^File:/, ''), creator: strip(md.Artist?.value) || 'unknown', licence, licenceUrl: md.LicenseUrl?.value, attributionRequired: md.AttributionRequired?.value === 'true' || licenceClass(licence) === 'attribution', page: ii.descriptionurl, url, original: commonsOriginal(ii.url), originalBytes: ii.size, description: strip(md.ImageDescription?.value).slice(0, 300), date: strip(md.DateTimeOriginal?.value).slice(0, 40), categories: cats.slice(0, 30), reviewed: reviewed || cats.some((c) => /quality images|featured pictures|valued images/i.test(c)), claimed: { width: ii.width, height: ii.height } };
}
export async function searchCommonsOpen(q, { limit = 20, width = 1920, reviewed = false, fetchFn = fetch } = {}) {
  const w = snapWidth(width);
  const cat = reviewed ? ` incategory:${COMMONS_REVIEWED.join('|')}` : '';
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap${cat}`, gsrnamespace: '6', gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(w), iiextmetadatafilter: 'LicenseShortName|License|LicenseUrl|Artist|ObjectName|ImageDescription|DateTimeOriginal|Categories|AttributionRequired', origin: '*' })) u.searchParams.set(k, v);
  const d = await getJson(fetchFn, u.href);
  return Object.values(d.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => fromCommonsOpen(p, w, { reviewed })).filter(Boolean);
}

// ---- Cleveland Museum of Art (CC0) ----
export function fromCleveland(r, width = 1920) {
  const im = r.images; if (!im || r.share_license_status !== 'CC0') return null;
  const pick = im.print?.url ? im.print : im.web; if (!pick?.url) return null;
  return { kind: 'photo', provider: 'cleveland', source: 'clevelandart', id: `cma:${r.id}`, title: r.title || '', creator: (r.creators || []).map((c) => c.description).join('; ') || 'The Cleveland Museum of Art', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', page: r.url, url: pick.url, description: strip(r.description || r.type || '').slice(0, 300), date: r.creation_date || '', object: true, claimed: { width: Number(pick.width), height: Number(pick.height) }, bytes: Number(pick.filesize) || null };
}
export async function searchCleveland(q, { limit = 20, fetchFn = fetch } = {}) {
  const u = new URL('https://openaccess-api.clevelandart.org/api/artworks/');
  u.searchParams.set('q', q); u.searchParams.set('cc0', '1'); u.searchParams.set('has_image', '1'); u.searchParams.set('limit', String(limit));
  const d = await getJson(fetchFn, u.href);
  return (d.data || []).map((r) => fromCleveland(r)).filter(Boolean);
}

// ---- Smithsonian Open Access (CC0 media only) ----
export const siKey = (env = process.env) => env.SI_API_KEY || env.DATA_GOV_API_KEY || 'DEMO_KEY';
export function fromSmithsonian(row, width = 2400) {
  const c = row.content || {}; const dn = c.descriptiveNonRepeating || {};
  const media = (dn.online_media?.media || []).find((m) => m.type === 'Images' && m.usage?.access === 'CC0' && m.idsId);
  if (!media) return null;
  const hi = (media.resources || []).find((r) => r.width && r.height);
  return { kind: 'photo', provider: 'smithsonian', source: dn.data_source || dn.unit_code || 'smithsonian', id: `si:${media.idsId}`, title: row.title || dn.title?.content || '', creator: dn.data_source || 'Smithsonian Institution', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', page: dn.record_link || dn.guid, url: `https://ids.si.edu/ids/deliveryService?id=${encodeURIComponent(media.idsId)}&max=${width}`, object: true, claimed: hi ? (() => { const k = Math.min(1, width / Math.max(hi.width, hi.height)); return { width: Math.round(hi.width * k), height: Math.round(hi.height * k) }; })() : null };
}
export async function searchSmithsonian(q, { limit = 20, fetchFn = fetch, key = siKey() } = {}) {
  const u = new URL('https://api.si.edu/openaccess/api/v1.0/search');
  u.searchParams.set('q', `${q} AND online_media_type:"Images" AND media_usage:"CC0"`); u.searchParams.set('rows', String(limit)); u.searchParams.set('api_key', key);
  const d = await getJson(fetchFn, u.href);
  return (d.response?.rows || []).map((r) => fromSmithsonian(r)).filter(Boolean);
}

// ---- NASA Image and Video Library (public domain; NASA logos and identifiable people have limits) ----
export const NASA_SUBJECT = /\b(space|planet|moon|lunar|mars|jupiter|saturn|earth from|orbit|rocket|launch|nebula|galaxy|aurora|astronaut|satellite|aerial|telescope|shuttle|eclipse|comet|stars?|cosmos|hubble|webb|iss)\b/i;
export function fromNasa(item) {
  const d = item.data?.[0]; if (!d || d.media_type !== 'image') return null;
  const id = d.nasa_id;
  return { kind: 'photo', provider: 'nasa', source: 'nasa', id: `nasa:${id}`, title: d.title || id, creator: d.photographer || d.secondary_creator || d.center || 'NASA', licence: 'Public domain (NASA)', licenceUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/', page: `https://images.nasa.gov/details/${encodeURIComponent(id)}`, url: `https://images-assets.nasa.gov/image/${encodeURIComponent(id)}/${encodeURIComponent(id)}~large.jpg`, original: `https://images-assets.nasa.gov/image/${encodeURIComponent(id)}/${encodeURIComponent(id)}~orig.jpg`, description: strip(d.description).slice(0, 300), date: d.date_created || '' };
}
export async function searchNasa(q, { limit = 20, fetchFn = fetch } = {}) {
  const u = new URL('https://images-api.nasa.gov/search'); u.searchParams.set('q', q); u.searchParams.set('media_type', 'image'); u.searchParams.set('page_size', String(limit));
  const d = await getJson(fetchFn, u.href);
  return (d.collection?.items || []).slice(0, limit).map(fromNasa).filter(Boolean);
}

// ---- Poly Haven photographed materials as texture photos ----
export async function searchPolyhavenTexture(q, { limit = 8, res = '4k', fetchFn = fetch } = {}) {
  const index = await getJson(fetchFn, 'https://api.polyhaven.com/assets?t=textures');
  const words = String(q || '').toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const hits = Object.entries(index).map(([id, a]) => ({ id, a, n: words.filter((w) => [id, a.name, ...(a.tags || []), ...(a.categories || [])].join(' ').toLowerCase().includes(w)).length })).filter((x) => x.n).sort((x, y) => y.n - x.n || (y.a.download_count || 0) - (x.a.download_count || 0)).slice(0, limit);
  const out = [];
  for (const { id, a } of hits) {
    const files = await getJson(fetchFn, `https://api.polyhaven.com/files/${id}`).catch(() => null);
    const f = files?.Diffuse?.[res]?.jpg || files?.Diffuse?.['2k']?.jpg; if (!f) continue;
    out.push({ kind: 'photo', provider: 'polyhaven', source: 'polyhaven', id: `ph:${id}`, title: a.name, creator: Object.keys(a.authors || {}).join(', ') || 'Poly Haven', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', page: `https://polyhaven.com/a/${id}`, url: f.url, texture: true, description: (a.tags || []).join(', '), bytes: f.size });
  }
  return out;
}

// ---- Smithsonian 3D (open access glb scans) ----
export async function searchSi3d(q, { limit = 6, fetchFn = fetch } = {}) {
  const u = new URL('https://3d-api.si.edu/api/v1.0/content/file/search'); u.searchParams.set('q', q);
  const d = await getJson(fetchFn, u.href);
  const words = String(q || '').toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const by = new Map();
  for (const r of d.rows || []) {
    const c = r.content || {}; if (c.usage !== 'Web3D' || c.file_type !== 'glb') continue;
    if (words.length && !words.some((w) => String(r.title).toLowerCase().includes(w))) continue;
    const e = by.get(c.model_url) || { title: r.title, files: {} };
    e.files[String(c.quality).toLowerCase()] = c.uri; e.draco = !!c.draco_compressed; by.set(c.model_url, e);
  }
  return [...by.entries()].slice(0, limit).map(([k, e]) => ({ kind: 'model', provider: 'smithsonian', id: `si3d:${k.replace(/^3d_package:/, '')}`, title: e.title, creator: 'Smithsonian Institution', licence: 'CC0', licenceUrl: 'https://www.si.edu/openaccess', page: `https://3d.si.edu/object/3d/${k.replace(/^3d_package:/, '')}`, files: { glb: e.files.medium || e.files.high || e.files.low || Object.values(e.files)[0], all: e.files }, draco: e.draco, cors: true }));
}

// ---- Slots: what a skeleton's marked asset slot needs ----
// A skeleton marks a slot as <img data-slot="hero-product" data-subject="…"> (or any element with data-slot);
// fill reads the slot's preset: framing words appended to the search, orientation, the width it must cover and
// which sources to try first. Product heroes try a real CC0 model first (three-d.md) and fall back to photos.
export const SLOTS = {
  'hero-product': { orientation: null, minWidth: 1600, sources: ['commons-quality', 'cleveland', 'smithsonian', 'openverse', 'commons-open'], framing: '', shot: 'the object itself, whole and sharp, on a clean ground or in real use; one object, no clutter', model: true },
  texture: { orientation: null, minWidth: 1600, sources: ['polyhaven-texture', 'commons-quality', 'openverse'], framing: '', shot: 'the material filling the frame edge to edge, even light, no horizon or object edge' },
  portrait: { orientation: 'portrait', minWidth: 1200, sources: ['commons-quality', 'openverse', 'commons-open'], framing: '', shot: 'a person doing the work (hands, tools, face turned to the task), not posing for the camera' },
  landscape: { orientation: 'landscape', minWidth: 2000, sources: ['commons-quality', 'openverse', 'commons-open'], framing: '', shot: 'the place, wide and establishing, a clear horizon or subject, real light' },
  detail: { orientation: null, minWidth: 1200, sources: ['commons-quality', 'openverse', 'commons-open'], framing: '', shot: 'a tight crop: hands at work, a joint, a surface, a mechanism; fills the frame' },
};
export const slotNames = Object.keys(SLOTS);
export function slotPlan(slot, subject, { sources } = {}) {
  const s = SLOTS[slot]; if (!s) throw new Error(`unknown slot "${slot}" (${slotNames.join(', ')})`);
  let list = sources?.length ? sources : [...s.sources];
  if (!sources?.length && NASA_SUBJECT.test(subject)) list = ['nasa', ...list];
  return { slot, subject, ...s, sources: list };
}
