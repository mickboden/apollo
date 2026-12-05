// One stock picture recoloured per variant (the proof run's Tolva page: one white cone tinted oat, iron and
// celadon, the same reflections in every glaze) reads as fake to the rater and caps a product page at 3.
// This reads every local raster image a page references, and fails `recolored-variant` when two or more
// share their structure (the same edges and highlights, z-scored luminance and gradients) but differ in colour.
// Separate photographs of real variants differ in their highlights and fine detail, so they pass.
import { readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import { launch } from './cdp.mjs';
import { readPage } from './patterns.mjs';

export const VARIANTS = { grid: 48, aspect: 0.03, lum: 0.9, edge: 0.8, colour: 8, light: 12, maxFiles: 40, maxBytes: 4 * 1024 * 1024 };
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif' };

// In the browser: per image, z-scored luminance and gradient magnitude on a grid, and the mean L*, a*, b* of
// its opaque pixels.
const MEASURE = (list, n) => String.raw`(async () => {
  const out = [];
  for (const it of ${JSON.stringify(list)}) {
    try {
      const img = new Image(); img.src = it.url; await img.decode();
      const c = document.createElement('canvas'); c.width = ${n}; c.height = ${n};
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, ${n}, ${n}); const d = x.getImageData(0, 0, ${n}, ${n}).data;
      const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const g = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
      const Y = new Array(${n} * ${n}).fill(0); let sL = 0, sa = 0, sb = 0, k = 0;
      for (let i = 0; i < ${n} * ${n}; i++) {
        const al = d[i*4+3] / 255; const r = f(d[i*4]), gg = f(d[i*4+1]), b = f(d[i*4+2]);
        const X = (0.4124 * r + 0.3576 * gg + 0.1805 * b) / 0.95047, yy = 0.2126 * r + 0.7152 * gg + 0.0722 * b, Z = (0.0193 * r + 0.1192 * gg + 0.9505 * b) / 1.08883;
        const fx = g(X), fy = g(yy), fz = g(Z); const L = 116 * fy - 16;
        Y[i] = L * al; if (al > 0.5) { sL += L; sa += 500 * (fx - fy); sb += 200 * (fy - fz); k++; }
      }
      out.push({ file: it.file, w: img.naturalWidth, h: img.naturalHeight, Y, L: k ? sL / k : 0, a: k ? sa / k : 0, b: k ? sb / k : 0 });
    } catch (e) { out.push({ file: it.file, error: String(e && e.message || e) }); }
  }
  return JSON.stringify(out);
})()`;

const z = (v) => { const m = v.reduce((a, x) => a + x, 0) / v.length; const sd = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / v.length) || 1; return v.map((x) => (x - m) / sd); };
const corr = (a, b) => { const A = z(a), B = z(b); let s = 0; for (let i = 0; i < A.length; i++) s += A[i] * B[i]; return s / A.length; };
function ranks(v) { const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 / v.length; i = j + 1; } return r; }
function edges(Y, n) { const e = []; for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; e.push(Math.hypot(Y[i + 1] - Y[i - 1], Y[i + n] - Y[i - n])); } return e; }

// Pure: groups of images that are one picture recoloured. images: [{file, w, h, Y, L, a, b}].
export function recoloredGroups(images, { limits = VARIANTS } = {}) {
  const ok = images.filter((m) => m.Y && m.w && m.h);
  const n = Math.round(Math.sqrt(ok[0]?.Y.length || 0));
  // rank-normalised luminance: a recolour is a monotone tone curve (a tint, a multiply, a gradient map), which keeps
  // every pixel's rank, so a dark glaze made from a white cone still matches it
  const R = new Map(ok.map((m) => [m, ranks(m.Y)]));
  const E = new Map(ok.map((m) => [m, edges(R.get(m), n)]));
  const pairs = [];
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const p = ok[i], q = ok[j];
    if (Math.abs(p.w / p.h - q.w / q.h) > limits.aspect * Math.max(p.w / p.h, q.w / q.h)) continue;
    const lum = Math.max(corr(p.Y, q.Y), corr(R.get(p), R.get(q))), edge = corr(E.get(p), E.get(q));
    if (lum < limits.lum || edge < limits.edge) continue;
    const dC = Math.hypot(p.a - q.a, p.b - q.b), dL = Math.abs(p.L - q.L);
    if (dC < limits.colour && dL < limits.light) continue; // the same picture twice (a size or crop copy), not a recolour
    pairs.push({ a: p.file, b: q.file, lum: +lum.toFixed(3), edge: +edge.toFixed(3), dC: +dC.toFixed(1), dL: +dL.toFixed(1) });
  }
  // union the pairs into groups
  const parent = new Map(); const find = (x) => { while (parent.has(x) && parent.get(x) !== x) x = parent.get(x); return x; };
  for (const { a, b } of pairs) { if (!parent.has(a)) parent.set(a, a); if (!parent.has(b)) parent.set(b, b); parent.set(find(a), find(b)); }
  const groups = new Map(); for (const f of parent.keys()) { const r = find(f); groups.set(r, [...(groups.get(r) || []), f]); }
  return { pairs, groups: [...groups.values()].map((g) => g.sort()) };
}

export function variantFinding(groups) {
  if (!groups.length) return [];
  const short = (f) => f.split('/').slice(-2).join('/');
  return [{ rule: 'recolored-variant', detail: `${groups.map((g) => g.map(short).join(' + ')).join('; ')}: one picture recoloured per variant (same edges and highlights, other colour). The rater reads it as fake and it caps the page at 3. Photograph each variant, render it in 3D with real materials, show a close real object per variant, or change the direction so the page does not depend on product photos (imagery.md, "The product photo")` }];
}

export async function readVariants(target, { browser, limits = VARIANTS } = {}) {
  const page = readPage(target);
  if (!page) return { images: [], findings: [] };
  const files = page.assetFiles.filter((f) => MIME[extname(f).toLowerCase()] && statSync(f).size <= limits.maxBytes).slice(0, limits.maxFiles);
  if (files.length < 2) return { images: [], pairs: [], findings: [] };
  const own = !browser; const b = browser || await launch();
  try {
    const tab = await b.newPage();
    const list = files.map((f) => ({ file: f, url: `data:${MIME[extname(f).toLowerCase()]};base64,${readFileSync(f).toString('base64')}` }));
    const images = [];
    for (let i = 0; i < list.length; i += 6) images.push(...JSON.parse(await tab.eval(MEASURE(list.slice(i, i + 6), limits.grid))));
    const { pairs, groups } = recoloredGroups(images, { limits });
    return { images: images.map(({ Y, ...m }) => m), pairs, groups, findings: variantFinding(groups) };
  } finally { if (own) await b.close(); }
}
