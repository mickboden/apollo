import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from '../args.mjs';
import { searchPhotos, search3d, snippet, creditLine, parseFocus } from '../assets.mjs';
import { launch, toUrl } from '../cdp.mjs';
import { waitForImages } from '../images.mjs';
import { cachingFetch } from '../httpcache.mjs';
import { fetchFont } from '../fonts.mjs';
import { fillSlot, visionBrief, applyVision, contactSheet, readFill, writeFill, SOURCE_NAMES } from '../fill.mjs';
import { readManifest, writeManifest, entryFromCandidate, upsert, validateEntry, applyToHtml, listSlots, creditsHtml, manifestPath as manifestV2 } from '../manifest.mjs';
import { buildAssets } from '../build.mjs';
import { LOOKS } from '../grade.mjs';
import { slotNames, SLOTS, searchSi3d } from '../sources.mjs';
import { modelFit, writeStage, DEFAULT_HDRI } from '../stage.mjs';
import { genConfig, generate, genFile, GEN_REFUSED_SLOTS } from '../imagegen.mjs';
import { openLab, analyse, labVerdict } from '../imagelab.mjs';

const USAGE = () => `Usage:
  assets search "<what the shot shows>" [--kind photo|model|hdri|texture] [--min 1600] [--orientation landscape|portrait] [--limit 12] [--sources openverse,commons[,unsplash,pexels]] [--res 1k|2k] [--sheet <png>] [--project dir] [--json]
  assets add <n | id> [--as <role>] [--focus x,y,w,h] [--alt "text"] [--project dir]   (n = number from the last search)
  assets list [--project dir] [--html]
  The pipeline (assets.md): fill a slot, vision-check, pick, build (one grade), apply to the page.
  assets fill "<subject>" --slot ${slotNames.join('|')} [--id hero] [--count 10] [--sources a,b] [--licence open|free] [--min 1600] [--not "harry potter,theme park"] [--world "northern European coast, overcast"] [--sheet jpg|png]
  assets vision <id> --record verdicts.json [--min 4]       the fresh-context vision verdicts (JSON) for a fill
  assets pick <id> <n> [--as role] [--focus x,y,w,h] [--crop x,y,w,h|none] [--alt "text"] [--no-vision "reason"]   (crop defaults to the vision verdict's)
  assets build [--look ${Object.keys(LOOKS).join('|')}] [--out assets/img] [--only hero,detail] [--strength 0.65]
  assets slots <page.html>                                   the slots a skeleton marks (data-slot, data-slot-id, data-subject)
  assets apply <page.html> [--out page.html] [--credits]      put the built <picture>s into the marked slots
  assets stage <n | id | glb-url> [--subject "the product"] [--hdri id|url] [--ground #hex] [--options '{"rim":0.8,"material":{"tint":"#9c9a86","clearcoat":0.2}}'] [--out stage/index.html]
  assets generate "<subject>" --slot texture|landscape|detail --id <fill id>   optional (APOLLO_IMAGE_PROVIDER); adds a candidate
  assets font "<Family>" [--source fontshare|google] [--weights 400,700] [--italic] [--out fonts]   the font files saved next to the page, with a local fonts css
  Searches, size probes and fonts are cached on disk (APOLLO_CACHE_DIR, default ~/.cache/apollo/http; --no-cache or APOLLO_NO_CACHE=1 to skip).
  unsplash / pexels need UNSPLASH_ACCESS_KEY / PEXELS_API_KEY and are used only when named in --sources.`;

const lastPath = (root) => join(root, '.apollo', 'assets', 'last-search.json');
const manifestPath = (root) => join(root, '.design', 'assets.json');
const readJson = (p, d) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return d; } };

async function sheet(candidates, out) {
  const cells = candidates.map((c, i) => `<figure><img src="${c.kind === 'photo' ? c.url : c.preview}" loading="eager"><figcaption><b>${i + 1}</b> ${c.kind === 'photo' ? `${c.width}×${c.height}` : c.kind} · ${c.licence} · ${String(c.title).slice(0, 40).replace(/</g, '&lt;')}</figcaption></figure>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#e9e9e6;font:13px/1.3 system-ui,sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:1568px;box-sizing:border-box}figure{margin:0;background:#fff;padding:6px}img{width:100%;height:260px;object-fit:contain;background:#ccc;display:block}figcaption{padding:6px 2px 2px}b{font-size:18px;margin-right:6px}</style>${cells}`;
  const tmp = join(tmpdir(), `apollo-sheet-${process.pid}.html`); writeFileSync(tmp, html);
  const b = await launch();
  try {
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1568, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.goto(toUrl(tmp), { until: 'dom' }); await waitForImages(page, { timeoutMs: 20000 }).catch(() => null);
    const h = await page.eval('document.body.scrollHeight');
    mkdirSync(dirname(resolve(out)), { recursive: true });
    await page.screenshot(resolve(out), { captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1568, height: h, scale: 1 } });
  } finally { await b.close(); }
}

export async function run(argv) {
  const [sub, ...rest] = argv;
  let flags, positionals;
  try { ({ flags, positionals } = parseArgs(rest, { string: ['kind', 'min', 'orientation', 'limit', 'sources', 'res', 'sheet', 'project', 'as', 'focus', 'alt', 'source', 'weights', 'out', 'slot', 'id', 'count', 'licence', 'record', 'crop', 'no-vision', 'look', 'only', 'strength', 'subject', 'hdri', 'ground', 'not', 'world', 'options'], boolean: ['json', 'html', 'italic', 'no-cache', 'credits'] })); }
  catch (e) { console.error(`${e.message}\n${USAGE()}`); return 2; }
  const root = resolve(flags.project || '.');
  const fetchFn = cachingFetch(fetch, { off: flags['no-cache'] || process.env.APOLLO_NO_CACHE === '1' });
  if (sub === 'font') {
    const family = positionals.join(' ').trim(); if (!family) { console.error(USAGE()); return 2; }
    try {
      const r = await fetchFont(family, { source: flags.source || 'fontshare', weights: flags.weights ? flags.weights.split(',') : [400, 700], italic: flags.italic, out: flags.out || join(root, 'fonts'), fetchFn });
      console.log(`${family}: ${r.files.length} file(s) and ${r.css}${fetchFn.stats.hits ? ` (${fetchFn.stats.hits} from cache)` : ''}\n${r.link}`);
      return 0;
    } catch (e) { console.error(`assets font: ${e.message}`); return 1; }
  }
  if (sub === 'search') {
    const q = positionals.join(' ').trim(); if (!q) { console.error(USAGE()); return 2; }
    const kind = flags.kind || 'photo';
    const limit = Number(flags.limit || (kind === 'photo' ? 12 : 8));
    const r = kind === 'photo'
      ? await searchPhotos(q, { limit, minWidth: Number(flags.min || 1600), orientation: flags.orientation, sources: flags.sources ? flags.sources.split(',') : undefined, fetchFn })
      : await search3d(kind, q, { limit, res: flags.res || '1k', fetchFn });
    if (kind === 'model') { try { r.candidates.push(...await searchSi3d(q, { limit: 4, fetchFn })); } catch (e) { r.errors.push(`smithsonian 3d: ${e.message}`); } }
    mkdirSync(dirname(lastPath(root)), { recursive: true }); writeFileSync(lastPath(root), JSON.stringify(r, null, 2));
    if (flags.sheet && r.candidates.length) { try { await sheet(r.candidates, flags.sheet); } catch (e) { r.errors.push(`sheet: ${e.message}`); } }
    if (flags.json) { console.log(JSON.stringify(r, null, 2)); return r.candidates.length ? 0 : 1; }
    console.log(`${r.candidates.length} ${kind} candidate${r.candidates.length === 1 ? '' : 's'} for "${q}" (${/unsplash|pexels/.test(flags.sources || '') ? 'CC0 / public domain, plus stock under its licence' : 'CC0 / public domain only'}${kind === 'photo' ? `, verified ≥ ${flags.min || 1600}px, best first` : ''})`);
    if (r.variants?.length > 1) console.log(`  searched: ${r.variants.map((v) => `"${v.q}" (${v.found})`).join(', ')}`);
    r.candidates.forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)}. ${c.kind === 'photo' ? `${c.width}×${c.height} ${c.format}${c.cors ? ' cors' : ''}` : c.provider} · ${c.licence} · ${String(c.title).slice(0, 50)} — ${c.creator.slice(0, 30)}${c.quality?.notes?.length ? ` [${c.quality.notes.join(', ')}]` : ''}${c.broadened ? ` (from "${c.broadened}")` : ''}\n      ${c.kind === 'photo' ? c.url : JSON.stringify(c.files).slice(0, 200)}`));
    if (r.rejected?.length) console.log(`  (${r.rejected.length} rejected: too small or not loading)`);
    if (flags.sheet && r.candidates.length) console.log(`contact sheet: ${resolve(flags.sheet)} — open it and look before you pick (imagery.md, "Pick by eye")`);
    if (fetchFn.stats.hits) console.log(`  (${fetchFn.stats.hits} answers from the cache, ${fetchFn.stats.misses} fetched)`);
    if (r.errors.length) console.log(`warnings: ${r.errors.join('; ')}`);
    if (!r.candidates.length) console.log('nothing usable: search for the activity, material or place in other words, or fall back to the next source (imagery.md, "Where images come from")');
    return r.candidates.length ? 0 : 1;
  }
  if (sub === 'add') {
    const last = readJson(lastPath(root), null);
    const key = positionals[0]; if (!key) { console.error(USAGE()); return 2; }
    const c = /^\d+$/.test(key) ? last?.candidates?.[Number(key) - 1] : last?.candidates?.find((x) => x.id === key);
    if (!c) { console.error(`no candidate ${key} in the last search (${lastPath(root)}); run assets search first`); return 2; }
    let focus = null;
    if (flags.focus) { focus = parseFocus(flags.focus); if (!focus) { console.error('--focus is x,y,w,h in percent of the photo (the subject that must stay in frame), e.g. 30,10,40,60'); return 2; } }
    const entry = { ...c, role: flags.as || null, alt: flags.alt || '', focus, query: last.query, added: new Date().toISOString() };
    delete entry.verdict;
    const m = readJson(manifestPath(root), { assets: [] });
    m.assets = m.assets.filter((a) => a.id !== entry.id || a.role !== entry.role).concat(entry);
    mkdirSync(dirname(manifestPath(root)), { recursive: true }); writeFileSync(manifestPath(root), JSON.stringify(m, null, 2));
    console.log(`added to ${manifestPath(root)}${entry.role ? ` as ${entry.role}` : ''}\n${snippet(entry)}`);
    if (c.kind === 'photo' && !focus) console.log('note: no --focus yet. Look at the photo and mark the subject (faces, the product) so the crop check can keep it in frame at 1440, 1024 and 390.');
    if (c.kind === 'model' && c.files?.urlMap) console.log(`urlMap for the loader (three-d.md, "Real models"): ${JSON.stringify(c.files.urlMap)}`);
    return 0;
  }
  if (sub === 'list') {
    const m = readJson(manifestPath(root), { assets: [] });
    if (flags.html) { console.log(`<!-- Credits\n${m.assets.map((a) => `  ${a.role ? `${a.role}: ` : ''}${creditLine(a)}`).join('\n')}\n-->`); return 0; }
    if (!m.assets.length) { console.log('no assets recorded'); return 0; }
    for (const a of m.assets) console.log(`${a.role || a.kind}: ${creditLine(a)}${a.focus ? ` · focus ${a.focus.join(',')}` : ''}`);
    return 0;
  }
  if (sub in PIPELINE) return PIPELINE[sub]({ flags, positionals, root, fetchFn });
  console.error(USAGE()); return 2;
}

const pct = (s, what) => { const v = String(s).split(/[ ,]+/).map(Number); if (v.length !== 4 || v.some((x) => !Number.isFinite(x) || x < 0 || x > 100)) throw new Error(`${what} is x,y,w,h in percent of the photo, e.g. 10,0,80,100`); return v; };
const relp = (root, p) => (p ? p.replace(`${root}/`, '') : p);

const PIPELINE = {
  async fill({ flags, positionals, root, fetchFn }) {
    const subject = positionals.join(' ').trim(); const slot = flags.slot;
    if (!subject || !slot) { console.error(USAGE()); return 2; }
    if (!SLOTS[slot]) { console.error(`unknown slot "${slot}" (${slotNames.join(', ')})`); return 2; }
    const id = flags.id || slot;
    const sources = flags.sources ? flags.sources.split(',') : undefined;
    const bad = (sources || []).filter((s) => !SOURCE_NAMES.includes(s)); if (bad.length) { console.error(`unknown source ${bad.join(', ')} (${SOURCE_NAMES.join(', ')})`); return 2; }
    const policy = flags.licence || 'open'; if (!['open', 'free'].includes(policy)) { console.error('--licence is open (CC0/PD + CC BY/BY-SA with credit) or free (CC0/PD only)'); return 2; }
    console.log(`fill ${id}: ${slot} for "${subject}" (licence ${policy})`);
    const f = await fillSlot({ subject, slot, id, root, sources, policy, count: Number(flags.count || 10), not: flags.not ? flags.not.split(',') : [], world: flags.world || null, minWidth: flags.min ? Number(flags.min) : undefined, fetchFn, log: (l) => console.log(l) });
    const sheetPath = resolve(flags.sheet || join(root, '.apollo', 'assets', `sheet-${id}.jpg`));
    if (f.candidates.length) { try { await contactSheet(f, sheetPath); } catch (e) { f.errors.push(`sheet: ${e.message}`); } }
    const brief = join(root, '.apollo', 'assets', `vision-brief-${id}.md`);
    writeFileSync(brief, visionBrief(f, { sheet: sheetPath }));
    console.log(`${f.candidates.length} candidate(s) passed the lab (size, upscaling, softness, border, colour); ${f.rejected.length} rejected`);
    for (const c of f.candidates) console.log(`  ${String(c.n).padStart(2)}. ${c.width}×${c.height} · ${c.licence} · ${String(c.title).slice(0, 56)} — ${String(c.creator).slice(0, 28)} [${c.provider}${c.rank.notes.length ? `, ${c.rank.notes.join(', ')}` : ''}]\n      ${relp(root, c.file)}`);
    if (f.errors.length) console.log(`warnings: ${f.errors.join('; ')}`);
    if (!f.candidates.length) { console.log('nothing passed: say the activity, material or place in other words, try --sources, or --licence open; for a product with no photo see assets.md ("Products of invented brands")'); return 1; }
    console.log(`next: a fresh-context vision check (nothing reaches the page without one).\n  brief: ${relp(root, brief)}\n  sheet: ${relp(root, sheetPath)}\n  then: assets vision ${id} --record verdicts.json`);
    return 0;
  },
  async vision({ flags, positionals, root }) {
    const id = positionals[0]; const f = id && readFill(root, id);
    if (!f) { console.error(`no fill "${id}" in ${join(root, '.apollo', 'assets')} (assets fill first)`); return 2; }
    if (!flags.record) { console.log(visionBrief(f)); return 0; }
    let v; try { v = JSON.parse(readFileSync(resolve(flags.record), 'utf8').replace(/^[^[{]*/, '').replace(/[^\]}]*$/, '')); } catch (e) { console.error(`--record: not JSON (${e.message})`); return 2; }
    applyVision(f, v, { min: Number(flags.min || 4) }); writeFill(root, f);
    for (const c of f.candidates) console.log(`  ${String(c.n).padStart(2)}. ${c.status}${c.vision ? ` · ${c.vision.score}/7` : ''}${c.visionWhy ? ` (${c.visionWhy.join(', ')})` : ''}${c.vision?.note ? ` — ${String(c.vision.note).slice(0, 90)}` : ''}`);
    const ok = f.candidates.filter((c) => c.status === 'passed');
    console.log(ok.length ? `next: assets pick ${id} ${ok[0].n} --as <role> [--crop x,y,w,h]` : 'none passed: fill again with other words or sources');
    return ok.length ? 0 : 1;
  },
  async pick({ flags, positionals, root }) {
    const [id, n] = positionals; const f = id && readFill(root, id);
    if (!f || !n) { console.error(USAGE()); return 2; }
    const c = f.candidates.find((x) => String(x.n) === String(n) || x.id === n);
    if (!c) { console.error(`no candidate ${n} in fill ${id}`); return 2; }
    if (c.status !== 'passed' && !flags['no-vision']) { console.error(`candidate ${n} is ${c.status}: record a vision verdict first (assets vision ${id} --record …), or pass --no-vision "why" to take it unchecked`); return 2; }
    let focus = null, crop = null;
    // the vision verdict's crop is the default; --crop overrides it, --crop none drops it
    const vcrop = c.vision?.crop && String(c.vision.crop).trim();
    const cropArg = flags.crop === 'none' ? null : flags.crop || vcrop || null;
    try { if (flags.focus) focus = pct(flags.focus, '--focus'); if (cropArg) crop = pct(cropArg, '--crop'); } catch (e) { console.error(e.message); return 2; }
    if (crop && !flags.crop && vcrop) console.log(`crop ${vcrop} from the vision verdict (--crop none to drop it)`);
    const e = entryFromCandidate(root, { ...c, slot: f.slot, subject: f.subject }, { role: flags.as || f.id, alt: flags.alt, focus, crop });
    if (flags['no-vision']) e.vision = { skipped: flags['no-vision'] };
    if (crop) { // the crop must still be big enough for its slot
      const lab = await openLab(); try { const m = await analyse(lab, readFileSync(c.file), { crop, atWidth: SLOTS[f.slot].minWidth }); const v = labVerdict(m, { minWidth: Math.round(SLOTS[f.slot].minWidth * 0.8) }); e.width = m.width; e.height = m.height; if (!v.ok) console.log(`warning: the crop ${m.width}×${m.height} fails the lab: ${v.why.join('; ')}`); } finally { await lab.close(); }
    }
    const why = validateEntry(e); if (why.length) console.log(`warning: ${why.join('; ')}`);
    const m = upsert(readManifest(root), e); writeManifest(root, m);
    console.log(`picked ${e.role}: ${e.width}×${e.height}${crop ? ' (cropped)' : ''} · ${e.licence}${e.attributionRequired ? ' (credit required)' : ''}${e.shareAlike ? ' (share-alike: the graded file stays under the same licence)' : ''}\n  → ${relp(root, manifestV2(root))}. next: assets build --look <look>`);
    return 0;
  },
  async build({ flags, root }) {
    const look = flags.look || 'natural';
    if (!LOOKS[look]) { console.error(`--look is one of ${Object.keys(LOOKS).join(', ')}`); return 2; }
    const r = await buildAssets(root, { look, out: flags.out, only: flags.only ? flags.only.split(',') : null, strength: flags.strength ? Number(flags.strength) : undefined, log: (l) => console.log(l) });
    if (!r.built.length) { console.log(r.note); return 1; }
    const g = r.manifest.grade;
    console.log(`graded ${r.built.length} photo(s) to "${look}" (${g.why}); warmth spread b* ${g.spreadBefore.b} → ${g.spreadAfter.b}, colour spread C* ${g.spreadBefore.C} → ${g.spreadAfter.C}${g.avif ? '' : ' (WebP only: no AVIF encoder found)'}\n  files in ${relp(root, r.outDir)}; next: assets apply <page.html>`);
    return 0;
  },
  async slots({ positionals }) {
    const p = positionals[0]; if (!p || !existsSync(p)) { console.error('assets slots <page.html>'); return 2; }
    const s = listSlots(readFileSync(p, 'utf8'));
    if (!s.length) { console.log('no marked slots (<img data-slot="hero-product" data-slot-id="hero" data-subject="…">)'); return 1; }
    for (const x of s) console.log(`  ${x.id}: ${x.slot}${x.subject ? ` · "${x.subject}"` : ''}  → assets fill "${x.subject || '…'}" --slot ${x.slot} --id ${x.id}`);
    return 0;
  },
  async apply({ flags, positionals, root }) {
    const p = positionals[0]; if (!p || !existsSync(p)) { console.error('assets apply <page.html> [--out file]'); return 2; }
    const out = resolve(flags.out || p);
    const m = readManifest(root);
    const r = applyToHtml(readFileSync(p, 'utf8'), m, { pageDir: dirname(out), root });
    let html = r.html;
    if (flags.credits && !/class="credits"/.test(html)) html = html.replace(/<\/body>/i, `${creditsHtml(m)}\n</body>`);
    writeFileSync(out, html);
    console.log(`filled ${r.filled.length} slot(s)${r.filled.length ? `: ${r.filled.join(', ')}` : ''}${r.missing.length ? `; no built asset for ${r.missing.join(', ')} (fill, vision, pick, build)` : ''} → ${out}`);
    return r.missing.length ? 1 : 0;
  },
  async stage({ flags, positionals, root, fetchFn }) {
    const key = positionals[0]; if (!key) { console.error(USAGE()); return 2; }
    let c;
    if (/^https?:|\.(glb|gltf)$/i.test(key)) c = { kind: 'model', id: key, title: flags.subject || key.split('/').pop(), files: { glb: key }, licence: 'own', creator: 'unknown' };
    else {
      const last = readJson(lastPath(root), null);
      c = /^\d+$/.test(key) ? last?.candidates?.[Number(key) - 1] : last?.candidates?.find((x) => x.id === key) || readManifest(root).assets.find((a) => a.id === key || a.role === key);
      if (!c && /^si3d:/.test(key)) c = (await searchSi3d(key.slice(5), { fetchFn })).find((x) => x.id === key);
    }
    if (!c || c.kind !== 'model') { console.error(`no model ${key}: assets search "<object>" --kind model first (Poly Haven, Khronos, Smithsonian 3D)`); return 2; }
    const subject = flags.subject || '';
    const fit = subject ? modelFit(subject, c) : { fit: 'unchecked', why: 'no --subject given' };
    console.log(`model: ${c.title} (${c.provider || 'url'}, ${c.licence}) · fit for "${subject || '?'}": ${fit.fit} — ${fit.why}`);
    if (fit.fit === 'none') { console.log('no fitting model: do not stage a different object or primitives as the product. Fall back to photographs: assets fill "<product>" --slot hero-product (assets.md, "Products of invented brands")'); return 1; }
    const glb = c.files?.glb || c.files?.gltf || c.glb; const urlMap = c.files?.urlMap || null;
    let hdri = DEFAULT_HDRI.url, hdriCredit = `${DEFAULT_HDRI.title} HDRI, ${DEFAULT_HDRI.creator}, CC0, via Poly Haven`;
    if (flags.hdri) { hdri = /^https?:/.test(flags.hdri) ? flags.hdri : `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${flags.hdri}_1k.hdr`; hdriCredit = `${flags.hdri.split('/').pop()} HDRI, CC0, via Poly Haven`; }
    let extra = {};
    if (flags.options) { try { extra = JSON.parse(flags.options); } catch { console.error('--options takes JSON, e.g. \'{"rim":0.8,"material":{"tint":"#9c9a86","roughness":0.6,"clearcoat":0.2}}\''); return 2; } }
    const out = resolve(flags.out || join(root, 'stage', 'index.html'));
    const credits = [`“${c.title}”, ${c.creator || 'unknown'}, ${c.licence}${c.provider ? `, via ${c.provider}` : ''}${fit.fit === 'closest' ? ' (stand-in: the closest real object)' : ''}`, hdriCredit];
    writeStage(out, { model: glb, urlMap, hdri, ground: flags.ground || '#ece8e1', title: c.title, credits, options: { ...(c.draco ? { draco: true } : {}), ...extra } });
    const m = readManifest(root);
    upsert(m, { id: c.id, kind: 'model', source: 'library', provider: c.provider || 'url', slot: 'hero-product', role: flags.as || 'stage', title: c.title, creator: c.creator, licence: c.licence, licenceClass: 'free', page: c.page || null, glb, urlMap, fit: fit.fit, added: new Date().toISOString() });
    writeManifest(root, m);
    console.log(`stage page: ${out} (the preset inlined: it opens from file:// too). Render it and look: framing, shadow, the material under the HDRI (three-d.md, "Product stage")`);
    return 0;
  },
  async generate({ flags, positionals, root, fetchFn }) {
    const subject = positionals.join(' ').trim(); const slot = flags.slot;
    if (!subject || !slot) { console.error(USAGE()); return 2; }
    if (GEN_REFUSED_SLOTS.includes(slot)) { console.error(`generation is refused for ${slot}: never generate the product or a person (assets.md)`); return 2; }
    const cfg = genConfig(); if (!cfg.ok) { console.error(cfg.why); return 1; }
    const id = flags.id || slot;
    const f = readFill(root, id) || { version: 1, slot, id, subject, plan: { ...SLOTS[slot], sources: [] }, policy: 'open', candidates: [], rejected: [], errors: [], searched: [] };
    const g = await generate({ subject, slot, shot: SLOTS[slot]?.shot, out: genFile(root, slot), fetchFn });
    const lab = await openLab(); let m; try { m = await analyse(lab, g.buf, { atWidth: SLOTS[slot].minWidth }); } finally { await lab.close(); }
    const v = labVerdict(m, { minWidth: Math.min(SLOTS[slot].minWidth, 1500) });
    const n = Math.max(0, ...f.candidates.map((c) => c.n)) + 1;
    f.candidates.push({ n, status: 'pending-vision', id: g.id, kind: 'photo', provider: g.provider, generated: true, prompt: g.prompt, title: `Generated: ${subject}`, creator: `${g.provider}${g.model ? ` ${g.model}` : ''}`, licence: 'generated', file: g.file, width: m.width, height: m.height, lab: m, slot, subject, rank: { score: 0, notes: ['generated'] } });
    mkdirSync(join(root, '.apollo', 'assets'), { recursive: true }); writeFill(root, f);
    console.log(`generated candidate ${n} in fill ${id}: ${m.width}×${m.height}${v.ok ? '' : ` (lab: ${v.why.join('; ')})`}. It still needs the vision check: assets vision ${id} --record …`);
    return 0;
  },
};
