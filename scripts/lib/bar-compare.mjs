// bar compare: screenshot the build and 1-3 references the same way (1440 wide, scrolled through once, images
// waited for), then compose one side-by-side sheet so a critic can judge the build next to the bar.
// Everything goes to an .apollo/ folder (screenshots of other people's sites are never committed).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, toUrl, sleep, TargetError } from './cdp.mjs';
import { waitForImages } from './images.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = (s) => String(s).toLowerCase().replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'ref';

async function shoot(browser, url, { width, height, capHeight, navTimeoutMs, imageTimeoutMs, settleMs = 0 }, base) {
  const page = await browser.newPage();
  try {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.goto(url, { until: 'dom', timeoutMs: navTimeoutMs });
    // Studio sites often open on a preloader or an intro; give them time to reach the real first view.
    if (settleMs) await sleep(settleMs);
    // Scroll through once so lazy content and reveals fire, then back to the top.
    await page.eval(`(async () => { const h = Math.min(${capHeight}, document.documentElement.scrollHeight); const go = (y) => scrollTo({ top: y, left: 0, behavior: 'instant' }); for (let y = 0; y < h; y += innerHeight * 0.8) { go(y); await new Promise((r) => setTimeout(r, 120)); } go(0); return true; })()`);
    const images = await waitForImages(page, { timeoutMs: imageTimeoutMs });
    await sleep(600);
    const fold = `${base}-fold.png`;
    await page.screenshot(fold, { captureBeyondViewport: false });
    const fullHeight = Math.ceil(await page.eval('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)'));
    const h = Math.max(height, Math.min(fullHeight, capHeight));
    const page2 = `${base}-page.png`;
    await page.screenshot(page2, { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } });
    return { fold, page: page2, height: h, fullHeight, images, title: await page.eval('document.title') };
  } finally { await page.close().catch(() => {}); }
}

export function compareHtml({ build, refs, width }) {
  const cols = [{ label: 'Build', sub: build.target, shot: build }, ...refs.filter((r) => r.shot).map((r) => ({ label: r.name, sub: r.url, shot: r.shot }))];
  const col = (c) => `<figure><figcaption><b>${esc(c.label)}</b><span>${esc(c.sub)}</span></figcaption><img src="${pathToFileURL(c.shot.page).href}" alt=""></figure>`;
  const failed = refs.filter((r) => !r.shot).map((r) => `<li>${esc(r.name)} (${esc(r.url)}): ${esc(r.error)}</li>`).join('');
  return `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; padding: 24px; background: #111; color: #eee; font: 14px/1.4 system-ui, sans-serif; width: ${width - 48}px; }
  .row { display: grid; grid-template-columns: repeat(${cols.length}, 1fr); gap: 20px; align-items: start; }
  figure { margin: 0; } figcaption { display: flex; flex-direction: column; gap: 2px; margin-bottom: 8px; }
  figcaption span { color: #999; font-size: 12px; overflow-wrap: anywhere; } img { width: 100%; display: block; background: #fff; }
  ul { color: #f99; }
</style><div class="row">${cols.map(col).join('')}</div>${failed ? `<ul>${failed}</ul>` : ''}`;
}

// refs: [{ name, url }]. Throws TargetError when the build can't be loaded; a reference that fails is noted, not fatal.
export async function barCompare(target, refs, { outDir, width = 1440, height = 900, capHeight = 2700, navTimeoutMs = 30000, imageTimeoutMs = 8000, settleMs = 1500, browser } = {}) {
  const url = toUrl(target);
  mkdirSync(outDir, { recursive: true });
  const own = !browser;
  const b = browser || await launch();
  try {
    const opts = { width, height, capHeight, navTimeoutMs, imageTimeoutMs, settleMs };
    let buildShot;
    try { buildShot = await shoot(b, url, opts, join(outDir, 'build')); }
    catch (e) { throw e instanceof TargetError ? e : new TargetError(`could not shoot the build ${target}: ${e.message}`); }
    const build = { target, ...buildShot };
    const out = [];
    for (const [i, r] of refs.entries()) {
      try { out.push({ ...r, shot: await shoot(b, r.url, opts, join(outDir, `ref${i + 1}-${slug(r.name || r.url)}`)) }); }
      catch (e) { out.push({ ...r, shot: null, error: e.message.split('\n')[0] }); }
    }
    const html = join(outDir, 'compare.html');
    writeFileSync(html, compareHtml({ build, refs: out, width: 1800 }));
    const sheet = join(outDir, 'compare.png');
    const page = await b.newPage();
    try {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1800, height: 900, deviceScaleFactor: 1, mobile: false });
      await page.goto(pathToFileURL(html).href);
      await page.eval('Promise.all([...document.images].map((i) => i.decode().catch(() => null))).then(() => true)');
      const h = Math.min(16000, Math.ceil(await page.eval('document.documentElement.scrollHeight')));
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1800, height: h, scale: 1 } });
      writeFileSync(sheet, Buffer.from(data, 'base64'));
    } finally { await page.close().catch(() => {}); }
    const result = { at: new Date().toISOString(), width, sheet, build, refs: out.map(({ shot, ...r }) => ({ ...r, ...(shot ? { fold: shot.fold, page: shot.page, images: shot.images, title: shot.title } : {}) })) };
    writeFileSync(join(outDir, 'bar.json'), JSON.stringify(result, null, 2));
    return result;
  } finally { if (own) await b.close(); }
}
