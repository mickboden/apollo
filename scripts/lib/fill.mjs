// `assets fill`: a slot of a page (hero product, texture, portrait, landscape, detail) and its subject in, real
// licence-clean photographs out. Search every source the slot names (query variants from precise to broad),
// keep open licences only, drop what the metadata marks (watermarks, stock comps, generated), verify the real
// pixel size, download the best, measure each in the lab (low-res, upscaled, soft, border, greyscale, dim) and
// hand the survivors to a fresh-context vision check (off-subject, watermark, artefacts, dated, cheap) with a
// numbered contact sheet and a brief. Nothing reaches the page before the vision verdict is recorded.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { searchOpenverse, searchUnsplash, searchPexels, quality, queryVariants, urlKey, UA, fetchRetry } from './assets.mjs';
import { searchCommonsOpen, searchCleveland, searchSmithsonian, searchNasa, searchPolyhavenTexture, slotPlan, licenceOk, licenceClass, metadataFlags } from './sources.mjs';
import { openLab, analyse, labVerdict, processImage } from './imagelab.mjs';
import { launch, toUrl } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { waitForImages } from './images.mjs';

export const fillPath = (root, slot, id) => join(root, '.apollo', 'assets', `fill-${id || slot}.json`);
const SEARCHERS = {
  'commons-quality': (q, o) => searchCommonsOpen(q, { ...o, reviewed: true }),
  'commons-open': (q, o) => searchCommonsOpen(q, o),
  openverse: (q, o) => searchOpenverse(q, o),
  cleveland: (q, o) => searchCleveland(q, o),
  smithsonian: (q, o) => searchSmithsonian(q, o),
  nasa: (q, o) => searchNasa(q, o),
  'polyhaven-texture': (q, o) => searchPolyhavenTexture(q, o),
  unsplash: (q, o) => searchUnsplash(q, o),
  pexels: (q, o) => searchPexels(q, o),
};
export const SOURCE_NAMES = Object.keys(SEARCHERS);

// A series shot in one sitting ("Pottery at X 24", "… 25") counts once or twice, not ten times.
export const seriesKey = (c) => String(c.title || '').toLowerCase().replace(/\.(jpe?g|png|webp)$/, '').replace(/^[\s(]*\d+[).\s_-]+/, '').replace(/[\s_-]*\(?\d+\)?$/, '').replace(/[\s_-]*\d+$/, '').trim() || c.id;

// Ranking for a slot: the size and look terms from assets.quality, plus what this slot values.
export function rankFor(c, plan) {
  const q = quality(c, { minWidth: plan.minWidth, orientation: plan.orientation });
  let score = q.score; const notes = [...q.notes];
  if (c.reviewed) { score += 1.5; notes.push('community-reviewed'); }
  if (plan.slot === 'hero-product' && c.object) { score += 1; notes.push('museum object shot'); }
  if (plan.slot === 'texture' && c.texture) { score += 2; notes.push('photographed material'); }
  if (licenceClass(c.licence) === 'free') score += 0.25;
  return { score: +score.toFixed(2), notes };
}

// The rendition fetched: far above the slot's width, because the editorial crop (a third of the frame is
// common) has to cover the slot on its own.
export const FETCH_WIDTH = 3840;
export async function gather(plan, { fetchFn = fetch, policy = 'open', perSource = 16, variants = 4, want = 24, log = () => {}, fetchWidth = FETCH_WIDTH, not = [] } = {}) {
  const off = not.length ? new RegExp(`\\b(${not.map((w) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean).join('|')})\\b`, 'i') : null;
  const found = []; const seen = new Set(); const series = new Map(); const rejected = []; const errors = []; const searched = [];
  for (const v of queryVariants(plan.subject, { max: variants })) {
    const lists = await Promise.all(plan.sources.map(async (s) => {
      const fn = SEARCHERS[s]; if (!fn) { errors.push(`${s}: unknown source`); return []; }
      try { return (await fn(v, { limit: perSource, width: fetchWidth, orientation: plan.orientation, fetchFn })).map((c) => ({ ...c, via: s, query: v })); }
      catch (e) { errors.push(`${s}: ${e.message}`); return []; }
    }));
    let added = 0;
    for (let i = 0; i < perSource; i++) for (const l of lists) {
      const c = l[i]; if (!c) continue; const k = urlKey(c.url); if (seen.has(k)) continue; seen.add(k);
      if (off && off.test(`${c.title} ${c.description || ''} ${(c.categories || []).join(' ')}`)) { rejected.push({ id: c.id, title: c.title, why: [`off-subject word (--not): ${off.exec(`${c.title} ${c.description || ''} ${(c.categories || []).join(' ')}`)[0]}`] }); continue; }
      if (!licenceOk(c, policy)) { rejected.push({ id: c.id, title: c.title, why: [`licence "${c.licence}" not accepted under --licence ${policy}`] }); continue; }
      const flags = metadataFlags(c); if (flags.length) { rejected.push({ id: c.id, title: c.title, why: flags }); continue; }
      const sk = seriesKey(c); const n = series.get(sk) || 0; if (n >= 2) continue; series.set(sk, n + 1);
      found.push(c); added++;
    }
    searched.push({ q: v, added }); log(`  searched "${v}": +${added}`);
    if (found.length >= want) break;
  }
  return { found, rejected, errors, searched };
}

const safe = (id) => String(id).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60);
// One download at a time per rate-limited host (upload.wikimedia.org answers 429 to bursts), others in parallel.
const SERIAL_HOSTS = /(^|\.)wikimedia\.org$|(^|\.)si\.edu$/;
const hostQueue = new Map();
const viaHost = (url, job) => {
  let h = ''; try { h = new URL(url).host; } catch { /* keep '' */ }
  if (!SERIAL_HOSTS.test(h)) return job();
  const prev = hostQueue.get(h) || Promise.resolve();
  const next = prev.then(job, job); hostQueue.set(h, next.catch(() => null));
  return next;
};
export async function download(c, dir, { fetchFn = fetch, timeoutMs = 45000, tries = 4 } = {}) {
  mkdirSync(dir, { recursive: true });
  let r; await viaHost(c.url, async () => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
    try { r = await fetchRetry(fetchFn, c.url, { headers: { 'user-agent': UA }, signal: ctl.signal }, { tries, baseMs: 2000 }); } catch (e) { throw new Error(e.name === 'AbortError' ? 'timed out' : e.message); } finally { clearTimeout(t); }
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const ext = buf[0] === 0x89 ? 'png' : buf[0] === 0x52 ? 'webp' : 'jpg';
  const file = join(dir, `${safe(c.id)}-${createHash('sha1').update(c.url).digest('hex').slice(0, 6)}.${ext}`);
  writeFileSync(file, buf);
  return { file, bytes: buf.length, buf };
}

// The size a slot needs: the width for landscape and portrait slots; for slots without an orientation (a
// product, a texture, a detail shown in a column) the long side, so a 1536×2048 product shot covers 1600.
export const covers = (plan, w, h) => (plan.orientation ? w : Math.max(w, h));
export async function fillSlot({ subject, slot, id, root = '.', sources, policy = 'open', count = 10, minWidth, fetchFn = fetch, log = () => {}, browser, not = [], world = null } = {}) {
  const plan = slotPlan(slot, subject, { sources });
  if (minWidth) plan.minWidth = minWidth;
  const g = await gather(plan, { fetchFn, policy, log, not });
  // The index's size claims pre-filter (Commons, Cleveland and Smithsonian report the rendition we fetch);
  // the download is the real check: the lab measures the decoded pixels, so nothing is verified twice.
  const rejected = [...g.rejected];
  const pre = [];
  for (const c of g.found) {
    const w = c.claimed?.width, h = c.claimed?.height;
    if (w && h && (covers(plan, w, h) < plan.minWidth * 0.98 || Math.min(w, h) < 700)) { rejected.push({ id: c.id, title: c.title, why: [`low-res: ${w}×${h} (claimed), needs ${plan.minWidth}px ${plan.orientation ? 'wide' : 'on the long side'}`] }); continue; }
    pre.push({ ...c, width: w || 0, height: h || 0, rank: rankFor({ ...c, width: w || plan.minWidth, height: h || plan.minWidth }, plan) });
  }
  pre.sort((a, b) => b.rank.score - a.rank.score);
  const dir = join(resolve(root), '.apollo', 'assets', 'raw');
  const lab = await openLab({ browser });
  const candidates = [];
  try {
    const queue = pre.slice(0, count + 8);
    for (let i = 0; i < queue.length && candidates.length < count; i += 4) {
      const got = await Promise.all(queue.slice(i, i + 4).map((c) => download(c, dir, { fetchFn }).then((d) => ({ c, d }), (e) => ({ c, e }))));
      for (const { c, d, e } of got) {
        if (candidates.length >= count) break;
        if (e) { rejected.push({ id: c.id, title: c.title, why: [`download: ${e.message}`] }); continue; }
        let m; try { m = await analyse(lab, d.buf, { atWidth: plan.minWidth }); } catch (err) { rejected.push({ id: c.id, title: c.title, why: [`decode: ${err.message}`] }); continue; }
        const v = labVerdict({ ...m, width: covers(plan, m.width, m.height) }, { minWidth: plan.minWidth, needColour: true });
        const entry = { ...c, width: m.width, height: m.height, file: d.file, bytes: d.bytes, lab: m, slot, subject, rank: rankFor({ ...c, width: m.width, height: m.height, bytes: d.bytes }, plan) };
        delete entry.claimed;
        if (!v.ok) { rejected.push({ id: c.id, title: c.title, file: d.file, why: v.why }); continue; }
        // A viewing copy (1200px WebP, a few hundred KB): image viewers of agent hosts refuse large files.
        try { const vw = await processImage(lab, d.buf, { widths: [Math.min(1200, m.width)], quality: 0.8, outDir: join(resolve(root), '.apollo', 'assets', 'view'), name: safe(c.id), avif: null }); entry.view = vw.files[0].webp; } catch { /* the original still works */ }
        candidates.push({ n: candidates.length + 1, status: 'pending-vision', ...entry });
      }
    }
  } finally { await lab.close(); }
  const out = { version: 1, slot, id: id || slot, subject, ...(world ? { world } : {}), plan: { sources: plan.sources, minWidth: plan.minWidth, orientation: plan.orientation, shot: plan.shot }, policy, at: new Date().toISOString(), searched: g.searched, candidates, rejected, errors: g.errors };
  const p = fillPath(resolve(root), slot, id); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(out, null, 2));
  return { ...out, path: p };
}

// ---- the vision check: a contact sheet and a brief for a fresh-context sub-agent ----
export function visionBrief(fill, { sheet } = {}) {
  const list = fill.candidates.map((c) => `${c.n}. ${c.view || c.file}  (${c.lab.width}×${c.lab.height}, ${c.licence}, "${String(c.title).slice(0, 70)}")${c.view ? `\n   original for zooming into corners: ${c.file}` : ''}`).join('\n');
  return `# Vision check: ${fill.slot} for "${fill.subject}"

You are a photo editor with no stake in this page. Judge each photograph below for ONE slot on a page that must
look art-directed and real: the owner punishes "cheap", "generic", "unrealistic" and "looks generated", and rarely
gives above 4 of 7. Be harsh: execution over idea.

The slot: ${fill.slot}. What it needs: ${fill.plan.shot}. Subject: ${fill.subject}.
${fill.world ? `The page's world: ${fill.world}. Every picture on the page must look like one shoot in this world: a photo from
another region, era or kind of place (a street market for a small studio, a Pacific beach in a North Sea set)
contradicts the page; mark it onSubject false.
` : ''}
Contact sheet (numbered): ${sheet || '(none)'}
Open each file before you pass it (the 1200px viewing copy; crop the original to zoom into faces, hands, edges, corners, any lettering):
${list}

For each number answer:
- onSubject: is it clearly the subject, framed for this slot (not a near miss, not a different object)?
- watermark: any watermark, logo, burnt-in caption, signature, border or frame? (If your crop below removes it completely, answer false and say so in the note: the crop is what reaches the page.)
- artefacts: generated or composited look, wrong hands, melted geometry, HDR halos, heavy noise or JPEG blocks, or soft,
  smeary or over-sharpened at 100% (an enlarged phone snapshot, a museum photo through glass)? Judge at 100% inside your crop.
- dated: 2000s-stock look, period phones/cars that are not the point, washed colour, heavy vignette?
- cheap: would a good art director put it on a premium page? (posed stock, clutter, flat light, tourist snap)
- score 1-7 for this slot (4 = usable, 5 = good, 6 = would ship on a studio page)
- focus: x,y,w,h in percent of the photo: the box that must stay in frame (faces, hands, the product)
- alt: one plain sentence for the alt text
- crop: x,y,w,h in percent of the photo: the tightest crop that makes it an art-directed picture for this slot (keep a
  landscape wide; crop a detail or texture tight), or "" for none. Score the photo as cropped. assets pick uses it.

Reply with JSON only, an array: [{"n":1,"onSubject":true,"watermark":false,"artefacts":false,"dated":false,"cheap":false,"score":5,"focus":"30,10,40,60","crop":"","alt":"...","note":"..."}]
Record it with: node scripts/cli.mjs assets vision ${fill.id} --record <file.json>
`;
}

// Apply a vision verdict: passes need onSubject, no watermark/artefacts/dated/cheap and score >= min.
export const VISION_MIN = 4;
export function applyVision(fill, verdicts, { min = VISION_MIN } = {}) {
  const by = new Map((Array.isArray(verdicts) ? verdicts : verdicts.verdicts || []).map((v) => [Number(v.n), v]));
  for (const c of fill.candidates) {
    const v = by.get(c.n); if (!v) continue;
    const why = [];
    if (v.onSubject === false) why.push('off-subject');
    for (const k of ['watermark', 'artefacts', 'dated', 'cheap']) if (v[k] === true) why.push(k);
    if (!(Number(v.score) >= min)) why.push(`vision score ${v.score} < ${min}`);
    c.vision = { ...v, at: new Date().toISOString() };
    c.status = why.length ? 'rejected-vision' : 'passed';
    if (why.length) c.visionWhy = why; else delete c.visionWhy;
  }
  fill.candidates.sort((a, b) => (b.status === 'passed') - (a.status === 'passed') || (b.vision?.score || 0) - (a.vision?.score || 0) || a.n - b.n);
  return fill;
}

export async function contactSheet(fill, out, { browser } = {}) {
  const cells = fill.candidates.map((c) => `<figure><img src="${pathToFileURL(c.view || c.file).href}"><figcaption><b>${c.n}</b> ${c.lab.width}×${c.lab.height} · ${c.licence} · ${String(c.title).slice(0, 46).replace(/</g, '&lt;')}${c.status !== 'pending-vision' ? ` · <i>${c.status}</i>` : ''}</figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#e9e9e6;font:13px/1.3 system-ui,sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:1568px;box-sizing:border-box}figure{margin:0;background:#fff;padding:6px}img{width:100%;height:300px;object-fit:contain;background:#ccc;display:block}figcaption{padding:6px 2px 2px}b{font-size:18px;margin-right:6px}</style><h3 style="grid-column:1/-1;margin:0">${fill.slot}: ${String(fill.subject).replace(/</g, '&lt;')}</h3>${cells}`;
  const tmp = join(dirname(out), `.sheet-${fill.id}.html`); mkdirSync(dirname(out), { recursive: true }); writeFileSync(tmp, html);
  const own = !browser; const b = browser || await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1568, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(toUrl(tmp), { until: 'dom' }); await waitForImages(page, { timeoutMs: 30000 }).catch(() => null);
    const h = await page.eval('document.body.scrollHeight');
    await page.screenshot(resolve(out), { captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1568, height: h, scale: 1 }, ...(/\.png$/i.test(out) ? {} : { format: 'jpeg', quality: 80 }) });
  } finally { if (own) await b.close(); }
  return out;
}

export const readFill = (root, id) => { const p = fillPath(resolve(root), id, id); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null; };
export const writeFill = (root, fill) => { const p = fillPath(resolve(root), fill.slot, fill.id); writeFileSync(p, JSON.stringify(fill, null, 2)); return p; };
export const rel = (root, p) => relative(resolve(root), p) || '.';
