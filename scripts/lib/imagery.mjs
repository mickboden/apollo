// Imagery: are the photographs good enough to carry the page, and do they read as one set?
// Round 6: the night-train page (r6-01) used dim, soft night photos at full width; the rater: "poor
// image quality and looks outdated". The portfolio (r6-06) mixed warm and cool stock shots. The
// bike-shop refine (r6-07) used bright, crisp, consistently graded photos; the rater: "pictures are
// used quite good". This check photographs every large raster image as it is displayed (text and
// overlays hidden) and measures it:
//   1. Light and contrast: mean and spread of L*. A photo that is both dark and flat reads as dim.
//   2. Detail: mean absolute Laplacian of L* at displayed size (fine edges per pixel). Soft, blown-up
//      or heavily compressed photos have little; a large photo with little detail reads as cheap.
//   3. Native size: drawn wider than its own pixels (after object-fit) means it is blurred.
//   4. Grade: mean warmth (b*) and colourfulness (C*) per photo. Three or more photos whose warmth or
//      colourfulness spread far apart look collected, not shot for the page.
import { launch, toUrl, sleep } from './cdp.mjs';
import { waitForImages, primeLazy } from './images.mjs';

// shown: share of the photo's box that must actually paint when isolated (clip-path, mask or opacity can
// hide a photo that is laid out: it is skipped, not judged dim); minArea: share of the viewport an image needs to count; dimL/flatL: a photo darker than dimL with
// an L* spread under flatL is dim; darkL: darker than this is dim at any contrast; detail: mean |Laplacian|
// (L* units per pixel, the 80th-percentile tile of 8 × 6, so shallow depth of field still passes) under which a large photo (bigArea+) is low-detail; native: drawn more than this
// times its own pixels; gradeB/gradeC: spread of per-photo mean b* / C* across gradeMin+ photos.
export const IMAGERY = { shown: 0.5, minArea: 0.03, max: 12, dimL: 38, flatL: 20, darkL: 26, detail: 2.0, bigArea: 0.2, native: 1.05, gradeB: 18, gradeC: 22, gradeMin: 3 };

const TAG = (minArea, max) => String.raw`(() => {
  const vw = innerWidth, vh = innerHeight; const out = [];
  const urlOf = (bg) => { const m = /url\(["']?([^"')]+)["']?\)/.exec(bg); return m && !m[1].startsWith('data:image/svg') ? m[1] : null; };
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    let src = null, nw = 0, nh = 0, kind = 'img';
    if (el.tagName === 'IMG') { src = el.currentSrc || el.src; nw = el.naturalWidth; nh = el.naturalHeight; if (!nw || /\.svg(\?|#|$)/i.test(src) || src.startsWith('data:image/svg')) continue; }
    else { src = urlOf(cs.backgroundImage); if (!src) continue; kind = 'bg'; }
    const r = el.getBoundingClientRect(); const area = Math.min(r.width, vw) * Math.min(r.height, vh) / (vw * vh);
    if (area < ${minArea}) continue;
    out.push({ el, src, nw, nh, kind, area, fit: cs.objectFit, bgSize: cs.backgroundSize, product: !!el.closest('[data-product], [data-image=product]'), sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList[0] ? '.' + el.classList[0] : '') });
  }
  out.sort((a, b) => b.area - a.area);
  window.__apolloImg = out.slice(0, ${max}).map((o) => o.el);
  return out.slice(0, ${max}).map((o, i) => ({ i, src: o.src.slice(0, 160), nw: o.nw, nh: o.nh, kind: o.kind, area: +o.area.toFixed(3), fit: o.fit, bgSize: o.bgSize, product: o.product, sel: o.sel }));
})()`;

// Background images: their natural size comes from loading the URL again.
const BG_SIZE = (src) => `new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([0, 0]); i.src = ${JSON.stringify(src)}; })`;

// Show only the image: everything else hidden (children of a background element too), animations done.
const ISOLATE = (i) => String.raw`(async () => {
  const el = window.__apolloImg[${i}]; el.scrollIntoView({ block: 'center', behavior: 'instant' }); dispatchEvent(new Event('scroll'));
  await new Promise((r) => setTimeout(r, 700));
  document.querySelectorAll('[data-apollo-only]').forEach((n) => n.removeAttribute('data-apollo-only'));
  el.setAttribute('data-apollo-only', '');
  let s = document.getElementById('__apollo_iso'); if (!s) { s = document.createElement('style'); s.id = '__apollo_iso'; document.head.appendChild(s); }
  s.textContent = 'html,body{scroll-behavior:auto!important;background:transparent!important} body *{visibility:hidden!important} [data-apollo-only]{visibility:visible!important} [data-apollo-only] *{visibility:hidden!important} [data-apollo-only]::before,[data-apollo-only]::after{display:none!important}';
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
  const left = Math.max(0, r.left), top = Math.max(0, r.top), right = Math.min(innerWidth, r.right), bottom = Math.min(innerHeight, r.bottom);
  if (right - left < 40 || bottom - top < 40) return null;
  // Drawn size: the layout box times the scale of every transform on the way up. The bounding box of a
  // rotated photo is larger than the photo, so it would read as shown past its native size.
  let k = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const t = getComputedStyle(a).transform; if (t && t !== 'none') { const m = new DOMMatrix(t); k *= Math.hypot(m.a, m.b) || 1; } }
  const w = el.offsetWidth ? el.offsetWidth * k : r.width, h = el.offsetHeight ? el.offsetHeight * k : r.height;
  // Hidden on purpose: a clip-path or mask on the way up, or faded out. Only then is a mostly transparent capture skipped (a cut-out PNG is measured on its own pixels).
  let masked = false, op = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const s = getComputedStyle(a); op *= +s.opacity; if ((s.clipPath && s.clipPath !== 'none') || ((s.maskImage || s.webkitMaskImage || 'none') !== 'none')) masked = true; }
  return { x: left + scrollX, y: top + scrollY, width: right - left, height: bottom - top, w, h, fit: cs.objectFit, bgSize: cs.backgroundSize, opacity: +op.toFixed(2), masked: masked || op < 0.5 };
})()`;
const RESTORE = `(() => { const s = document.getElementById('__apollo_iso'); if (s) s.remove(); document.querySelectorAll('[data-apollo-only]').forEach((n) => n.removeAttribute('data-apollo-only')); return true; })()`;

// L*, a*, b* per pixel, then the statistics.
export const STATS = (b64) => String.raw`(async () => {
  const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
  const W = img.width, H = img.height; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, W, H).data;
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const g = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const L = new Float32Array(W * H); let sL = 0, sL2 = 0, sb = 0, sC = 0, n = 0;
  for (let i = 0; i < W * H; i++) {
    if (d[i*4+3] < 128) { L[i] = NaN; continue; } n++;
    const r = f(d[i*4]), gg = f(d[i*4+1]), b = f(d[i*4+2]);
    const X = (0.4124 * r + 0.3576 * gg + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b, Z = (0.0193 * r + 0.1192 * gg + 0.9505 * b) / 1.08883;
    const fx = g(X), fy = g(Y), fz = g(Z); const l = 116 * fy - 16, A = 500 * (fx - fy), B = 200 * (fy - fz);
    L[i] = l; sL += l; sL2 += l * l; sb += B; sC += Math.hypot(A, B);
  }
  const shown = n / Math.max(1, W * H); if (!n) return { W, H, shown: 0 };
  const mean = sL / n; const sd = Math.sqrt(Math.max(0, sL2 / n - mean * mean));
  // Detail where the photo is in focus: mean |Laplacian| per tile (8 × 6), the 80th-percentile tile.
  // Shallow depth of field leaves most tiles soft, but a sharp photo always has some sharp tiles.
  const TX = 8, TY = 6; const ts = new Float64Array(TX * TY), tn = new Float64Array(TX * TY); let lap = 0, m = 0;
  for (let y = 1; y < H - 1; y++) for (let k = 1; k < W - 1; k++) { const i = y * W + k; const v = Math.abs(4 * L[i] - L[i-1] - L[i+1] - L[i-W] - L[i+W]); if (!(v >= 0)) continue; lap += v; m++; const t = Math.min(TY - 1, Math.floor(y * TY / H)) * TX + Math.min(TX - 1, Math.floor(k * TX / W)); ts[t] += v; tn[t]++; }
  const tiles = [...ts].map((v, t) => tn[t] ? v / tn[t] : null).filter((v) => v !== null).sort((a, b) => a - b); if (!tiles.length) tiles.push(0);
  return { W, H, shown: +shown.toFixed(2), L: +mean.toFixed(1), sdL: +sd.toFixed(1), lap: +(lap / Math.max(1, m)).toFixed(2), detail: +tiles[Math.floor(tiles.length * 0.8)].toFixed(2), b: +(sb / n).toFixed(1), C: +(sC / n).toFixed(1) };
})()`;

// Findings from measured photos (pure, for tests).
export function judgeImagery(photos, { limits = IMAGERY } = {}) {
  const findings = [];
  const name = (p) => p.src.startsWith('data:') ? `${p.sel || 'inline image'} (inline)` : p.src.replace(/^https?:\/\/(www\.)?/, '').split('?')[0].slice(-60);
  const dim = photos.filter((p) => p.L < limits.darkL || (p.L < limits.dimL && p.sdL < limits.flatL));
  if (dim.length) findings.push({ rule: 'dim-photo', detail: `${dim.map((p) => `${name(p)} (L* ${p.L}, spread ${p.sdL})`).join(', ')}: dark and flat as shown. A dim photo reads as dated and cheap at this size; pick a brighter, higher-contrast shot or grade it (imagery.md, "Photo quality")` });
  const soft = photos.filter((p) => p.area >= limits.bigArea && p.detail < limits.detail);
  if (soft.length) findings.push({ rule: 'low-detail-photo', detail: `${soft.map((p) => `${name(p)} (detail ${p.detail} at ${Math.round(p.area * 100)}% of the viewport)`).join(', ')}: soft at the size it is shown. Use a sharper, larger source or show it smaller (imagery.md, "Photo quality")` });
  const big = photos.filter((p) => p.scale > limits.native);
  if (big.length) findings.push({ rule: 'past-native', detail: `${big.map((p) => `${name(p)} at ${p.scale}× its pixels`).join(', ')}: drawn wider than the source, so it blurs. Never show a photo past its native width; request a larger rendition (imagery.md, "Photo quality")` });
  // The product itself in a weak photo sinks the page: any quality finding on a photo marked as the
  // product (data-product, or data-image="product") is its own must-fix.
  const weak = new Set([...dim, ...soft, ...big]);
  const prod = photos.filter((p) => p.product && weak.has(p));
  if (prod.length) findings.push({ rule: 'weak-product-photo', detail: `the product is shown in a weak photo (${prod.map(name).join(', ')}). The product photo is the one image the page cannot fake: reshoot, find a better one, or draw the product (imagery.md, "The product photo")` });
  const graded = photos.filter((p) => p.area >= limits.minArea && p.C >= 4);
  if (graded.length >= limits.gradeMin) {
    const bs = graded.map((p) => p.b), cs = graded.map((p) => p.C);
    const db = Math.max(...bs) - Math.min(...bs), dc = Math.max(...cs) - Math.min(...cs);
    if (db > limits.gradeB || dc > limits.gradeC) findings.push({ rule: 'mixed-grade', detail: `${graded.length} photos do not share a grade: warmth (b*) runs ${Math.min(...bs)} to ${Math.max(...bs)}, colourfulness (C*) ${Math.min(...cs)} to ${Math.max(...cs)}. A set shot for the page has one grade; choose photos that match or apply one treatment to all (imagery.md, "One grade")` });
  }
  return findings;
}

export async function readImagery(target, { width = 1440, height = 900, browser, navTimeoutMs = 30000, limits = IMAGERY } = {}) {
  const own = !browser; const b = browser || await launch();
  try {
    const lab = await b.newPage();
    const page = await b.newPage();
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await page.goto(toUrl(target), { timeoutMs: navTimeoutMs });
    await waitForImages(page).catch(() => null);
    await primeLazy(page).catch(() => null);
    await sleep(800);
    const list = await page.eval(TAG(limits.minArea, limits.max));
    const photos = []; const skipped = [];
    for (const it of list) {
      if (it.kind === 'bg') [it.nw, it.nh] = await page.eval(BG_SIZE(it.src));
      const clip = await page.eval(ISOLATE(it.i));
      if (!clip || !it.nw) continue;
      // Transparent page background: whatever the photo does not paint (clip-path, mask, a reveal not yet
      // run) stays transparent and is left out of the statistics.
      await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      let data;
      try { ({ data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 } })); }
      finally { await page.send('Emulation.setDefaultBackgroundColorOverride', {}); }
      const s = await lab.eval(STATS(data));
      if (!s.shown || (clip.masked && s.shown < limits.shown)) { skipped.push({ src: it.src, sel: it.sel, shown: s.shown, why: 'mostly hidden when isolated (clip-path, mask or opacity)' }); continue; }
      const cover = it.kind === 'bg' ? clip.bgSize === 'cover' || /%|auto/.test(clip.bgSize) : clip.fit === 'cover';
      const scale = cover ? Math.max(clip.w / it.nw, clip.h / it.nh) : clip.fit === 'contain' ? Math.min(clip.w / it.nw, clip.h / it.nh) : clip.w / it.nw;
      photos.push({ src: it.src, sel: it.sel, kind: it.kind, product: it.product, area: it.area, w: Math.round(clip.w), h: Math.round(clip.h), nw: it.nw, nh: it.nh, scale: +scale.toFixed(2), ...s });
    }
    await page.eval(RESTORE);
    return { width, photos, skipped, findings: judgeImagery(photos, { limits }) };
  } finally { if (own) await b.close(); }
}
