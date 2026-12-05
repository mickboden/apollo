// The 3D gate's numbers: measure a render's pixels in Chrome (canvas getImageData) and grade them.
// Catches what a render engine gets wrong in ways a viewer reads as "cheap CG": leftover sampling noise,
// fireflies, blown highlights and crushed blacks. Realism, scale and the "CG plastic" look are judged
// by the vision critic (agents/critic-3d.md); these numbers only stop a technically broken frame.
import { readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { launch } from './cdp.mjs';

export const LIMITS = {
  noise: 2.2,          // median |Laplacian| of luminance (0-255) in smooth areas; denoised renders sit near 0.5-1.5
  fireflies: 12,       // isolated hot pixels per megapixel
  clipped: 0.012,      // share of pixels with a channel at 255 (emitters and specular glints excluded by size)
  crushed: 0.12,       // share of pixels at luminance <= 3
};

/** Pure: metrics from RGBA bytes. Runs in Node (tests) and in the page (stringified). */
export function computeMetrics(data, w, h) {
  const n = w * h;
  const L = new Float32Array(n);
  let clipped = 0, crushed = 0, sum = 0;
  for (let i = 0, p = 0; p < n; p++, i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    L[p] = y; sum += y;
    if (r >= 254 || g >= 254 || b >= 254) clipped++;
    if (y <= 3) crushed++;
  }
  // noise: |Laplacian| where the local gradient is small (flat backdrop, smooth panels), median of those
  const lap = []; const step = n > 4e6 ? 2 : 1;
  let ff = 0;
  for (let y = 1; y < h - 1; y += step) {
    for (let x = 1; x < w - 1; x += step) {
      const p = y * w + x;
      const c = L[p], l = L[p - 1], r = L[p + 1], u = L[p - w], d = L[p + w];
      const gx = Math.abs(r - l), gy = Math.abs(d - u);
      const lp = Math.abs(4 * c - l - r - u - d);
      if (gx + gy < 6) lap.push(lp);
      // firefly: a single pixel far brighter than all 8 neighbours, which are themselves similar
      if (c > 60) {
        const nb = [l, r, u, d, L[p - w - 1], L[p - w + 1], L[p + w - 1], L[p + w + 1]];
        let mx = 0, mn = 255; for (const v of nb) { if (v > mx) mx = v; if (v < mn) mn = v; }
        if (c - mx > 45 && mx - mn < 40) ff++;
      }
    }
  }
  lap.sort((a, b) => a - b);
  const median = lap.length ? lap[Math.floor(lap.length / 2)] : 0;
  const mp = (n / (step * step)) / 1e6;
  return { width: w, height: h, mean: sum / n, noise: median, smoothShare: lap.length / (n / (step * step)), fireflies: Math.round(ff / mp), clipped: clipped / n, crushed: crushed / n };
}

export function gradeMetrics(m, limits = LIMITS) {
  const f = [];
  if (m.noise > limits.noise) f.push({ rule: 'render-noise', detail: `grain ${m.noise.toFixed(2)} in smooth areas (limit ${limits.noise}): more samples, keep the denoiser on, or a lower adaptive threshold` });
  if (m.fireflies > limits.fireflies) f.push({ rule: 'render-fireflies', detail: `${m.fireflies} hot pixels per megapixel (limit ${limits.fireflies}): clamp indirect, blur glossy, remove tiny bright emitters` });
  if (m.clipped > limits.clipped) f.push({ rule: 'blown-highlights', detail: `${(m.clipped * 100).toFixed(2)}% of pixels clipped (limit ${(limits.clipped * 100).toFixed(1)}%): lower exposure or the key, use AgX` });
  if (m.crushed > limits.crushed) f.push({ rule: 'crushed-blacks', detail: `${(m.crushed * 100).toFixed(1)}% of pixels black (limit ${(limits.crushed * 100).toFixed(0)}%): lift fill or the world light, open exposure` });
  return f;
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif' };

/** Metrics for image files, decoded and read in headless Chrome. */
export async function imageMetrics(files, { browser } = {}) {
  const b = browser || await launch();
  const out = [];
  try {
    const page = await b.newPage();
    await page.goto('about:blank');
    await page.eval(`window.__m = ${computeMetrics.toString()}; true`);
    for (const f of files) {
      const url = `data:${MIME[extname(f).toLowerCase()] || 'image/png'};base64,${readFileSync(f).toString('base64')}`;
      const m = await page.eval(`(async () => {
        const img = new Image(); img.src = ${JSON.stringify(url)}; await img.decode();
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        return window.__m(d, c.width, c.height);
      })()`);
      out.push({ file: resolve(f), ...m });
    }
  } finally { if (!browser) await b.close(); }
  return out;
}
