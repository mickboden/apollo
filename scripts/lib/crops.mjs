// Subject-aware crops: does each photo keep its subject in frame at 1440, 1024 and 390, and is it credited?
// Round 8: "some photos are cropped badly (headless adult, white strip through the teens photo)". A photo is
// cropped by object-fit / background-size and by every box around it, differently at every width, so a crop
// that holds at 1440 can cut a head at 390. The builder marks the subject once, on the element, as a box in
// percent of the photo: data-focus="x,y,w,h" (from `cli.mjs assets add --focus`, after looking at the photo).
// This check maps that box through the real layout at each width and fails when less than 90% of it shows.
// It also writes crops.png: each photo whole, with the subject box and the visible region at each width drawn
// on it, plus the subject at its real pixels, so the builder can see cut heads and AI artefacts by eye.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launch, toUrl, sleep } from './cdp.mjs';
import { waitForImages, primeLazy } from './images.mjs';

export const CROPS = { minArea: 0.04, bigArea: 0.15, keep: 0.9, widths: [[1440, 900], [1024, 768], [390, 844]] };

// Which part of the natural image (in percent) a box of w×h shows, for an object-fit / background-size mode
// and a position like "50% 30%" or "12px 0px". Pure, for tests.
export function visibleRegion({ nw, nh, w, h, fit = 'cover', pos = '50% 50%' }) {
  if (!nw || !nh || !w || !h) return null;
  let s;
  if (fit === 'cover') s = Math.max(w / nw, h / nh);
  else if (fit === 'contain' || fit === 'scale-down') s = Math.min(w / nw, h / nh);
  else if (fit === 'fill') return { x: 0, y: 0, w: 100, h: 100 };
  else s = 1; // none / auto
  const dw = nw * s, dh = nh * s;
  const [px, py] = String(pos).trim().split(/\s+/).concat('50%').slice(0, 2);
  const off = (v, free) => v.endsWith('%') ? free * parseFloat(v) / 100 : v === 'center' ? free / 2 : v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? free : parseFloat(v) || 0;
  const ox = off(px, w - dw), oy = off(py, h - dh);
  const x0 = Math.max(0, -ox / dw), y0 = Math.max(0, -oy / dh), x1 = Math.min(1, (w - ox) / dw), y1 = Math.min(1, (h - oy) / dh);
  return { x: x0 * 100, y: y0 * 100, w: Math.max(0, x1 - x0) * 100, h: Math.max(0, y1 - y0) * 100 };
}
// Share of the focus box inside a region (both in percent of the photo).
export function shareInside(f, r) {
  if (!f || !r) return 1;
  const ix = Math.max(0, Math.min(f.x + f.w, r.x + r.w) - Math.max(f.x, r.x)), iy = Math.max(0, Math.min(f.y + f.h, r.y + r.h) - Math.max(f.y, r.y));
  return (ix * iy) / Math.max(1e-6, f.w * f.h);
}

const MEASURE = (minArea) => String.raw`(async () => {
  const vw = innerWidth, vh = innerHeight; const out = [];
  const urlOf = (bg) => { const m = /url\(["']?([^"')]+)["']?\)/.exec(bg); return m && !m[1].startsWith('data:image/svg') ? m[1] : null; };
  const comments = []; const tw = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT); while (tw.nextNode()) comments.push(tw.currentNode.nodeValue);
  const credited = (el, src) => {
    if (el.closest('[data-credit]')) return true;
    let p = el.previousSibling; while (p && p.nodeType === 3 && !p.nodeValue.trim()) p = p.previousSibling;
    if (p && p.nodeType === 8 && /photo|image|credit|cc0|public domain|licen|unsplash|pexels|openverse|commons/i.test(p.nodeValue)) return true;
    const file = decodeURIComponent(String(src).split('?')[0].split('/').pop() || '').slice(0, 24);
    return file.length > 5 && comments.some((c) => c.includes(file) || decodeURIComponent(c).includes(file));
  };
  const big = (el) => { const r = el.getBoundingClientRect(); return Math.min(r.width, vw) * Math.min(r.height, vh) / (vw * vh); };
  const sizeOf = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([0, 0]); i.src = src; });
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    let src, nw, nh, fit, pos, kind;
    if (el.tagName === 'IMG') { src = el.currentSrc || el.src; nw = el.naturalWidth; nh = el.naturalHeight; if (!nw || /\.svg(\?|#|$)/i.test(src) || src.startsWith('data:image/svg')) continue; fit = cs.objectFit; pos = cs.objectPosition; kind = 'img'; }
    else { src = urlOf(cs.backgroundImage); if (!src) continue; [nw, nh] = await sizeOf(src); if (!nw) continue; const bs = cs.backgroundSize; fit = bs === 'cover' ? 'cover' : bs === 'contain' ? 'contain' : bs === '100% 100%' ? 'fill' : 'cover'; pos = cs.backgroundPosition.split(',')[0]; kind = 'bg'; }
    const area = big(el); if (area < ${minArea}) continue;
    // The box as laid out, then the part of it that survives every clipping ancestor (overflow, not the viewport height: pages scroll).
    const r = el.getBoundingClientRect(); const k = el.offsetWidth ? r.width / el.offsetWidth : 1;
    let cx0 = Math.max(0, r.left), cy0 = r.top, cx1 = Math.min(vw, r.right), cy1 = r.bottom;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a); if (s.overflow === 'visible' && s.overflowX === 'visible' && s.clipPath === 'none') continue;
      const q = a.getBoundingClientRect(); cx0 = Math.max(cx0, q.left); cy0 = Math.max(cy0, q.top); cx1 = Math.min(cx1, q.right); cy1 = Math.min(cy1, q.bottom);
    }
    const focusAttr = el.getAttribute('data-focus') || el.closest('[data-focus]')?.getAttribute('data-focus') || null;
    out.push({ src: src.slice(0, 300), kind, nw, nh, fit, pos, w: el.offsetWidth || r.width, h: el.offsetHeight || r.height, k, box: { l: r.left, t: r.top, w: r.width, h: r.height }, clip: { l: cx0, t: cy0, r: cx1, b: cy1 }, area: +area.toFixed(3), focus: focusAttr, credited: credited(el, src), sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : '') });
  }
  return out;
})()`;

const parse = (s) => { const v = String(s || '').split(/[ ,]+/).map(Number); return v.length === 4 && v.every(Number.isFinite) ? { x: v[0], y: v[1], w: v[2], h: v[3] } : null; };

// The region of the photo actually seen: the fit region, cut further by clipping ancestors.
export function seenRegion(m) {
  const fitR = visibleRegion({ nw: m.nw, nh: m.nh, w: m.w, h: m.h, fit: m.fit, pos: m.pos }); if (!fitR) return null;
  const { box, clip } = m; if (!box.w || !box.h) return null;
  // box px → photo percent inside fitR
  const toX = (px) => fitR.x + ((px - box.l) / box.w) * fitR.w, toY = (py) => fitR.y + ((py - box.t) / box.h) * fitR.h;
  const x0 = Math.max(fitR.x, toX(clip.l)), x1 = Math.min(fitR.x + fitR.w, toX(clip.r)), y0 = Math.max(fitR.y, toY(clip.t)), y1 = Math.min(fitR.y + fitR.h, toY(clip.b));
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

export function judgeCrops(byWidth, { limits = CROPS } = {}) {
  const findings = []; const photos = new Map();
  const name = (m) => m.src.startsWith('data:') ? `${m.sel} (inline)` : decodeURIComponent(m.src.split('?')[0].split('/').pop()).slice(-48);
  for (const [width, list] of byWidth) for (const m of list) {
    const key = m.src; const p = photos.get(key) || { m, seen: {}, share: {}, maxArea: 0 }; photos.set(key, p);
    const f = parse(m.focus); const seen = seenRegion(m);
    p.seen[width] = seen; p.maxArea = Math.max(p.maxArea, m.area); if (f) p.focus = f; p.credited = p.credited || m.credited;
    if (f && seen) p.share[width] = +shareInside(f, seen).toFixed(2);
  }
  for (const p of photos.values()) {
    const cut = Object.entries(p.share).filter(([, s]) => s < limits.keep);
    if (cut.length) findings.push({ rule: 'cut-subject', detail: `${name(p.m)}: the marked subject is cut at ${cut.map(([w, s]) => `${w}px (${Math.round(s * 100)}% shows)`).join(', ')}. Move object-position onto the subject at that width, give the phone its own crop (<picture> or a media query), or pick a photo whose subject fits the frame (imagery.md, "Crop by the subject")` });
    if (!p.focus && p.maxArea >= limits.bigArea) findings.push({ rule: 'focus-unmarked', detail: `${name(p.m)} fills ${Math.round(p.maxArea * 100)}% of a screen but has no data-focus: look at the photo, mark its subject (faces, the product) as data-focus="x,y,w,h" in percent, so the crop is checked at every width` });
    if (!p.credited) findings.push({ rule: 'uncredited-photo', detail: `${name(p.m)} has no credit: a data-credit attribute or an HTML comment naming the photo, its maker and licence (\`cli.mjs assets add\` prints it). A photo with no source is a photo you may not have the right to use` });
  }
  return { photos: [...photos.values()].map((p) => ({ src: p.m.src, nw: p.m.nw, nh: p.m.nh, focus: p.focus || null, share: p.share, seen: p.seen, credited: p.credited })), findings };
}

// One row per photo: the whole photo with the subject box (yellow) and what each width shows (1440 red,
// 1024 blue, 390 green), and the subject at real pixels to check faces, hands and artefacts.
function sheetHtml(photos) {
  const col = { 1440: '#e5392f', 1024: '#2f6fe5', 390: '#22b24c' };
  const rows = photos.map((p) => {
    const rects = Object.entries(p.seen).filter(([, r]) => r).map(([w, r]) => `<i style="left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%;border-color:${col[w]}"><em style="background:${col[w]}">${w}</em></i>`).join('');
    const f = p.focus; const fz = f ? `<i style="left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%;border:3px dashed #ffd400"></i>` : '';
    const zoom = f ? `<div class="z" style="background-image:url('${p.src}');background-size:${(100 / f.w) * 100}% auto;background-position:${f.w >= 100 ? 0 : (f.x / (100 - f.w)) * 100}% ${f.h >= 100 ? 0 : (f.y / (100 - f.h)) * 100}%;aspect-ratio:${(f.w * p.nw) / (f.h * p.nh)}"></div>` : '<div class="z none">no subject marked</div>';
    return `<section><div class="w"><img src="${p.src}">${fz}${rects}</div>${zoom}<p>${decodeURIComponent(p.src.split('?')[0].split('/').pop()).slice(-60)} · ${p.nw}×${p.nh} · ${Object.entries(p.share).map(([w, s]) => `${w}: ${Math.round(s * 100)}%`).join(' · ') || 'no subject marked'}${p.credited ? '' : ' · UNCREDITED'}</p></section>`;
  }).join('');
  return `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#ddd;font:13px system-ui;width:1400px}section{display:grid;grid-template-columns:900px 1fr;gap:12px;background:#fff;padding:10px;margin-bottom:14px}.w{position:relative}.w img{width:100%;display:block}i{position:absolute;border:3px solid;box-sizing:border-box}em{position:absolute;left:0;top:0;color:#fff;font:bold 11px system-ui;padding:1px 4px;font-style:normal}.z{background-repeat:no-repeat;max-height:600px;width:100%}.none{display:grid;place-items:center;background:#f3f3f3;color:#a00;height:200px}p{grid-column:1/-1;margin:0}</style>${rows}`;
}

export async function readCrops(target, { browser, out, limits = CROPS, navTimeoutMs = 30000 } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const byWidth = [];
    for (const [width, height] of limits.widths) {
      const page = await b.newPage();
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      await page.goto(toUrl(target), { timeoutMs: navTimeoutMs });
      await waitForImages(page).catch(() => null);
      // Scroll through once so lazy images (data-src too) and scroll-placed photos settle.
      await primeLazy(page).catch(() => null);
      await page.eval(`(() => { document.documentElement.style.scrollBehavior = 'auto'; return true; })()`);
      await sleep(400);
      // Measure at every half screen and keep, per photo, the position where most of it is on screen.
      // A photo in a layer that is off screen at one scroll position (a pinned stage still to slide in,
      // a horizontal track) is judged where it actually shows, not reported as "0% shows".
      const best = new Map();
      const H = await page.eval('document.documentElement.scrollHeight');
      const onScreen = (m) => Math.max(0, Math.min(m.clip.r, width) - Math.max(m.clip.l, 0)) * Math.max(0, Math.min(m.clip.b, height) - Math.max(m.clip.t, 0));
      for (let y = 0; y < H; y += Math.round(height / 2)) {
        await page.eval(`(() => { scrollTo(0, ${y}); dispatchEvent(new Event('scroll')); return true; })()`); await sleep(250);
        for (const m of await page.eval(MEASURE(limits.minArea))) {
          const a = onScreen(m); if (a <= 0) continue;
          const prev = best.get(m.src); if (!prev || a > prev.a) best.set(m.src, { a, m });
        }
      }
      byWidth.push([width, [...best.values()].map((v) => v.m)]);
      await page.close().catch(() => null);
    }
    const r = judgeCrops(byWidth, { limits });
    if (out && r.photos.length) {
      const tmp = join(tmpdir(), `apollo-crops-${process.pid}.html`); writeFileSync(tmp, sheetHtml(r.photos));
      const page = await b.newPage();
      await page.send('Emulation.setDeviceMetricsOverride', { width: 1432, height: 900, deviceScaleFactor: 1, mobile: false });
      await page.goto(toUrl(tmp), { until: 'dom' }); await waitForImages(page, { timeoutMs: 20000 }).catch(() => null);
      const h = await page.eval('document.body.scrollHeight');
      await page.screenshot(join(out, 'crops.png'), { captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1432, height: Math.min(h, 16000), scale: 1 } });
      r.sheet = join(out, 'crops.png');
    }
    return r;
  } finally { if (own) await b.close(); }
}
