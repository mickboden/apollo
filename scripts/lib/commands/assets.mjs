import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from '../args.mjs';
import { searchPhotos, search3d, snippet, creditLine, parseFocus } from '../assets.mjs';
import { launch, toUrl } from '../cdp.mjs';
import { waitForImages } from '../images.mjs';
import { cachingFetch } from '../httpcache.mjs';
import { fetchFont } from '../fonts.mjs';

const USAGE = `Usage:
  assets search "<what the shot shows>" [--kind photo|model|hdri|texture] [--min 1600] [--orientation landscape|portrait] [--limit 12] [--sources openverse,commons[,unsplash,pexels]] [--res 1k|2k] [--sheet <png>] [--project dir] [--json]
  assets add <n | id> [--as <role>] [--focus x,y,w,h] [--alt "text"] [--project dir]   (n = number from the last search)
  assets list [--project dir] [--html]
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
  try { ({ flags, positionals } = parseArgs(rest, { string: ['kind', 'min', 'orientation', 'limit', 'sources', 'res', 'sheet', 'project', 'as', 'focus', 'alt', 'source', 'weights', 'out'], boolean: ['json', 'html', 'italic', 'no-cache'] })); }
  catch (e) { console.error(`${e.message}\n${USAGE}`); return 2; }
  const root = resolve(flags.project || '.');
  const fetchFn = cachingFetch(fetch, { off: flags['no-cache'] || process.env.APOLLO_NO_CACHE === '1' });
  if (sub === 'font') {
    const family = positionals.join(' ').trim(); if (!family) { console.error(USAGE); return 2; }
    try {
      const r = await fetchFont(family, { source: flags.source || 'fontshare', weights: flags.weights ? flags.weights.split(',') : [400, 700], italic: flags.italic, out: flags.out || join(root, 'fonts'), fetchFn });
      console.log(`${family}: ${r.files.length} file(s) and ${r.css}${fetchFn.stats.hits ? ` (${fetchFn.stats.hits} from cache)` : ''}\n${r.link}`);
      return 0;
    } catch (e) { console.error(`assets font: ${e.message}`); return 1; }
  }
  if (sub === 'search') {
    const q = positionals.join(' ').trim(); if (!q) { console.error(USAGE); return 2; }
    const kind = flags.kind || 'photo';
    const limit = Number(flags.limit || (kind === 'photo' ? 12 : 8));
    const r = kind === 'photo'
      ? await searchPhotos(q, { limit, minWidth: Number(flags.min || 1600), orientation: flags.orientation, sources: flags.sources ? flags.sources.split(',') : undefined, fetchFn })
      : await search3d(kind, q, { limit, res: flags.res || '1k', fetchFn });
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
    const key = positionals[0]; if (!key) { console.error(USAGE); return 2; }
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
  console.error(USAGE); return 2;
}
