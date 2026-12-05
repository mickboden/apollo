// The image lab: Chrome (already required by Apollo) decodes, measures, grades, resizes and encodes
// photographs, so the pipeline has no npm dependency and no image library to install. AVIF needs an encoder
// on the machine (avifenc, vips with heif, ImageMagick with AVIF write, or ffmpeg with libaom/libsvtav1);
// without one the pipeline writes WebP only and says so.
// Measures per image (analyse):
//   L2 / L50 / L98   percentiles of L* (tone), a / b / C mean a*, b*, chroma (grade), sdL contrast
//   detail           80th-percentile tile of mean |Laplacian| at native size (sharpness where in focus)
//   upscale          r2/r4: energy lost by a 2× down-and-up round trip against a 4× one, on the sharpest tiles.
//                    A photo enlarged from half its size has almost nothing at the finest scale (< UPSCALED).
//   border           a flat band along an edge (scan margins, mats, letterbox, a frame)
//   grey             colour photo without colour (C < 2.5)
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launch } from './cdp.mjs';

export const LAB_LIMITS = { upscaled: 0.42, soft: 1.6, border: 0.015, grey: 2.5, dimL50: 22, flat: 14 };

const cropJs = (crop) => crop ? `{ const W0 = full.width, H0 = full.height; full = await createImageBitmap(full, Math.round(W0 * ${crop[0]} / 100), Math.round(H0 * ${crop[1]} / 100), Math.round(W0 * ${crop[2]} / 100), Math.round(H0 * ${crop[3]} / 100)); }` : '';
const ANALYSE = (b64, atWidth, crop) => String.raw`(async () => {
  const blob = await (await fetch('data:application/octet-stream;base64,${b64}')).blob();
  let full = await createImageBitmap(blob); ${cropJs(crop)}
  const W = full.width, H = full.height;
  // Detail is judged at the width the photo will be shown at: a large original is downscaled first.
  const sk = Math.min(1, ${atWidth} / W);
  const bmp = sk < 1 ? await createImageBitmap(full, { resizeWidth: Math.round(W * sk), resizeHeight: Math.round(H * sk), resizeQuality: 'high' }) : full;
  const BW = bmp.width, BH = bmp.height;
  // Tone and colour on a 768px copy.
  const k = Math.min(1, 768 / Math.max(W, H)); const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const small = await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  const c = new OffscreenCanvas(w, h); const x = c.getContext('2d'); x.drawImage(small, 0, 0); const d = x.getImageData(0, 0, w, h).data;
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const g = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const hist = new Float64Array(101); let sa = 0, sb = 0, sC = 0, sL = 0, sL2 = 0, n = 0;
  const Ls = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = f(d[i*4]), gg = f(d[i*4+1]), b = f(d[i*4+2]);
    const X = (0.4124 * r + 0.3576 * gg + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b, Z = (0.0193 * r + 0.1192 * gg + 0.9505 * b) / 1.08883;
    const fx = g(X), fy = g(Y), fz = g(Z); const L = 116 * fy - 16, A = 500 * (fx - fy), B = 200 * (fy - fz);
    Ls[i] = L; hist[Math.max(0, Math.min(100, Math.round(L)))]++; sa += A; sb += B; sC += Math.hypot(A, B); sL += L; sL2 += L * L; n++;
  }
  const pct = (p) => { let acc = 0; for (let v = 0; v <= 100; v++) { acc += hist[v]; if (acc >= p * n) return v; } return 100; };
  const meanL = sL / n;
  // Flat bands along each edge: rows/columns whose spread stays under 2.5 L*, counted inward.
  const band = (get, len, depth) => { let k2 = 0; for (; k2 < depth; k2++) { let s = 0, s2 = 0; for (let j = 0; j < len; j++) { const v = get(k2, j); s += v; s2 += v * v; } const m = s / len; if (Math.sqrt(Math.max(0, s2 / len - m * m)) > 2.5) break; } return k2; };
  const depthY = Math.floor(h * 0.12), depthX = Math.floor(w * 0.12);
  const edges = { top: band((k2, j) => Ls[k2 * w + j], w, depthY) / h, bottom: band((k2, j) => Ls[(h - 1 - k2) * w + j], w, depthY) / h, left: band((k2, j) => Ls[j * w + k2], h, depthX) / w, right: band((k2, j) => Ls[j * w + (w - 1 - k2)], h, depthX) / w };
  // Detail and upscaling at native size on a centre crop of at most 1600 × 1600.
  const cw = Math.min(BW, 1600), ch = Math.min(BH, 1600), cx = Math.floor((BW - cw) / 2), cy = Math.floor((BH - ch) / 2);
  const cc = new OffscreenCanvas(cw, ch); const cx2 = cc.getContext('2d'); cx2.drawImage(bmp, cx, cy, cw, ch, 0, 0, cw, ch);
  const dd = cx2.getImageData(0, 0, cw, ch).data; const G = new Float32Array(cw * ch);
  for (let i = 0; i < cw * ch; i++) G[i] = 0.299 * dd[i*4] + 0.587 * dd[i*4+1] + 0.114 * dd[i*4+2];
  // Down by s (box) and back up (bilinear): the residual is the detail finer than s pixels.
  const resid = (s) => {
    const sw = Math.floor(cw / s), sh = Math.floor(ch / s); const S = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x2 = 0; x2 < sw; x2++) { let a = 0; for (let j = 0; j < s; j++) for (let i2 = 0; i2 < s; i2++) a += G[(y * s + j) * cw + x2 * s + i2]; S[y * sw + x2] = a / (s * s); }
    const R = new Float32Array(cw * ch);
    for (let y = 0; y < sh * s; y++) for (let x2 = 0; x2 < sw * s; x2++) {
      const fx2 = Math.min(sw - 1.001, Math.max(0, (x2 + 0.5) / s - 0.5)), fy2 = Math.min(sh - 1.001, Math.max(0, (y + 0.5) / s - 0.5));
      const x0 = Math.floor(fx2), y0 = Math.floor(fy2), tx = fx2 - x0, ty = fy2 - y0;
      const v = (S[y0 * sw + x0] * (1 - tx) + S[y0 * sw + x0 + 1] * tx) * (1 - ty) + (S[(y0 + 1) * sw + x0] * (1 - tx) + S[(y0 + 1) * sw + x0 + 1] * tx) * ty;
      R[y * cw + x2] = Math.abs(G[y * cw + x2] - v);
    }
    return { R, wUsed: sw * s, hUsed: sh * s };
  };
  const r2 = resid(2), r4 = resid(4);
  const TX = 8, TY = 6; const t2 = new Float64Array(TX * TY), t4 = new Float64Array(TX * TY), tl = new Float64Array(TX * TY), tn = new Float64Array(TX * TY);
  const wU = Math.min(r2.wUsed, r4.wUsed), hU = Math.min(r2.hUsed, r4.hUsed);
  for (let y = 1; y < hU - 1; y++) for (let x2 = 1; x2 < wU - 1; x2++) {
    const i = y * cw + x2; const t = Math.min(TY - 1, Math.floor(y * TY / hU)) * TX + Math.min(TX - 1, Math.floor(x2 * TX / wU));
    t2[t] += r2.R[i]; t4[t] += r4.R[i]; tl[t] += Math.abs(4 * G[i] - G[i-1] - G[i+1] - G[i-cw] - G[i+cw]) * (100 / 255); tn[t]++;
  }
  const tiles = [...t4].map((v, t) => ({ r2: t2[t] / tn[t], r4: v / tn[t], lap: tl[t] / tn[t] })).filter((t) => t.r4 > 0.5).sort((a, b) => b.r4 - a.r4);
  const sharp = tiles.slice(0, Math.max(1, Math.ceil(tiles.length * 0.25)));
  const up = sharp.length ? sharp.reduce((s, t) => s + t.r2, 0) / Math.max(1e-6, sharp.reduce((s, t) => s + t.r4, 0)) : null;
  const laps = [...tl].map((v, t) => v / tn[t]).sort((a, b) => a - b);
  return { width: W, height: H, L2: pct(0.02), L50: pct(0.5), L98: pct(0.98), sdL: +Math.sqrt(Math.max(0, sL2 / n - meanL * meanL)).toFixed(1), a: +(sa / n).toFixed(2), b: +(sb / n).toFixed(2), C: +(sC / n).toFixed(2), detail: +laps[Math.floor(laps.length * 0.8)].toFixed(2), upscale: up === null ? null : +up.toFixed(3), edges: Object.fromEntries(Object.entries(edges).map(([k3, v]) => [k3, +v.toFixed(3)])) };
})()`;

// Trilinear LUT on every pixel, then each width encoded as WebP (and PNG for an AVIF encoder).
const PROCESS = (b64, lutB64, size, widths, quality, png, crop) => String.raw`(async () => {
  const blob = await (await fetch('data:application/octet-stream;base64,${b64}')).blob();
  let full = await createImageBitmap(blob); ${cropJs(crop)}
  const bmp = full; const W = bmp.width, H = bmp.height;
  const c = new OffscreenCanvas(W, H); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
  ${lutB64 ? String.raw`
  const lut = Uint8Array.from(atob('${lutB64}'), (ch) => ch.charCodeAt(0)); const N = ${size}; const s = (N - 1) / 255;
  const img = x.getImageData(0, 0, W, H); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const fr = d[i] * s, fg = d[i+1] * s, fb = d[i+2] * s;
    const r0 = Math.min(N - 2, fr | 0), g0 = Math.min(N - 2, fg | 0), b0 = Math.min(N - 2, fb | 0);
    const tr = fr - r0, tg = fg - g0, tb = fb - b0;
    for (let ch = 0; ch < 3; ch++) {
      const at = (r, g, b) => lut[((b * N + g) * N + r) * 3 + ch];
      const c00 = at(r0, g0, b0) * (1 - tr) + at(r0 + 1, g0, b0) * tr, c10 = at(r0, g0 + 1, b0) * (1 - tr) + at(r0 + 1, g0 + 1, b0) * tr;
      const c01 = at(r0, g0, b0 + 1) * (1 - tr) + at(r0 + 1, g0, b0 + 1) * tr, c11 = at(r0, g0 + 1, b0 + 1) * (1 - tr) + at(r0 + 1, g0 + 1, b0 + 1) * tr;
      d[i + ch] = (c00 * (1 - tg) + c10 * tg) * (1 - tb) + (c01 * (1 - tg) + c11 * tg) * tb;
    }
  }
  x.putImageData(img, 0, 0);` : ''}
  const graded = await createImageBitmap(c);
  const b64of = async (bl) => { const u = new Uint8Array(await bl.arrayBuffer()); let s2 = ''; for (let i = 0; i < u.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s2); };
  const out = [];
  for (const tw of ${JSON.stringify(widths)}) {
    const w = Math.min(tw, W), h = Math.round(H * w / W);
    const r = w === W ? graded : await createImageBitmap(graded, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    const oc = new OffscreenCanvas(w, h); oc.getContext('2d').drawImage(r, 0, 0);
    const webp = await oc.convertToBlob({ type: 'image/webp', quality: ${quality} });
    out.push({ width: w, height: h, webp: await b64of(webp), png: ${png ? 'await b64of(await oc.convertToBlob({ type: "image/png" }))' : 'null'} });
  }
  return { width: W, height: H, out };
})()`;

export async function openLab({ browser } = {}) {
  const own = !browser; const b = browser || await launch();
  const page = await b.newPage();
  await page.goto('about:blank', { until: 'dom' }).catch(() => null);
  return { page, browser: b, close: async () => { if (own) await b.close(); } };
}

export async function analyse(lab, buf, { atWidth = 2400, crop = null } = {}) {
  return lab.page.eval(ANALYSE(Buffer.from(buf).toString('base64'), Math.max(320, Math.round(atWidth)), crop));
}

// Verdict from the lab's measurements (pure, for tests): reasons to reject before anyone looks.
export function labVerdict(m, { minWidth = 1600, limits = LAB_LIMITS, needColour = true } = {}) {
  const why = [];
  if (!m) return { ok: false, why: ['could not decode'] };
  if (m.width < minWidth) why.push(`low-res: ${m.width}px wide, needs ${minWidth}`);
  if (Math.min(m.width, m.height) < 700) why.push(`low-res: ${Math.min(m.width, m.height)}px short side`);
  // Enlarged files have almost nothing finer than 2px at the size shown, and they are soft: both together.
  if (m.upscale !== null && m.upscale < limits.upscaled && m.detail < limits.soft * 1.25) why.push(`upscaled: almost no detail finer than 2px at the size shown (r2/r4 ${m.upscale}, detail ${m.detail}); enlarged from a smaller file or heavily smoothed`);
  else if (m.detail < limits.soft) why.push(`soft: sharpest tiles reach only ${m.detail} at the size shown (needs ${limits.soft})`);
  const edge = Object.entries(m.edges || {}).filter(([, v]) => v >= limits.border);
  if (edge.length >= 1 && !(edge.length === 1 && m.L98 - m.L2 > 60 && edge[0][1] < 0.04)) why.push(`border: flat band on the ${edge.map(([k, v]) => `${k} (${Math.round(v * 100)}%)`).join(', ')}; a scan margin, mat or frame (crop it off or reject)`);
  if (needColour && m.C < limits.grey) why.push(`greyscale (chroma ${m.C})`);
  if (m.L50 < limits.dimL50 && m.sdL < limits.flat) why.push(`dim and flat (median L* ${m.L50}, spread ${m.sdL})`);
  return { ok: !why.length, why };
}

// An AVIF encoder found on the machine, or null.
export function findAvifEncoder({ run = spawnSync } = {}) {
  const has = (cmd, args) => { try { const r = run(cmd, args, { encoding: 'utf8', timeout: 8000 }); return r.status === 0 ? `${r.stdout || ''}${r.stderr || ''}` : null; } catch { return null; } };
  if (has('avifenc', ['--version'])) return 'avifenc';
  const v = has('vips', ['-l', 'foreign']); if (v && /heifsave/i.test(v)) return 'vips';
  const m = has('magick', ['-list', 'format']); if (m && /AVIF\s+\S+\s+rw/i.test(m)) return 'magick';
  const f = has('ffmpeg', ['-hide_banner', '-encoders']); if (f && /libaom-av1|libsvtav1/.test(f)) return /libaom-av1/.test(f) ? 'ffmpeg-aom' : 'ffmpeg-svt';
  return null;
}
export function avifArgs(enc, src, dst, q = 55) {
  const crf = Math.round(63 - q * 0.5);
  if (enc === 'avifenc') return ['avifenc', ['-q', String(q), '-s', '6', src, dst]];
  if (enc === 'vips') return ['vips', ['heifsave', src, dst, '--Q', String(q), '--compression', 'av1']];
  if (enc === 'magick') return ['magick', [src, '-quality', String(q), dst]];
  const color = ['-vf', 'scale=out_color_matrix=bt709:out_range=pc', '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-pix_fmt', 'yuv420p'];
  if (enc === 'ffmpeg-aom') return ['ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', String(crf), '-cpu-used', '6', ...color, dst]];
  return ['ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-c:v', 'libsvtav1', '-crf', String(crf), ...color, dst]];
}

// Grade (optional LUT) and write every width as WebP, plus AVIF when an encoder exists. Returns the files.
export async function processImage(lab, buf, { crop = null, lut = null, lutSize = 33, widths = [640, 1024, 1600, 2400], quality = 0.82, outDir, name, avif = findAvifEncoder() } = {}) {
  mkdirSync(outDir, { recursive: true });
  const r = await lab.page.eval(PROCESS(Buffer.from(buf).toString('base64'), lut ? Buffer.from(lut).toString('base64') : '', lutSize, [...new Set(widths)].sort((a, b) => a - b), quality, !!avif, crop));
  const files = []; const seen = new Set();
  for (const o of r.out) {
    if (seen.has(o.width)) continue; seen.add(o.width);
    const webp = join(outDir, `${name}-${o.width}.webp`); writeFileSync(webp, Buffer.from(o.webp, 'base64'));
    const f = { width: o.width, height: o.height, webp, bytes: { webp: readFileSync(webp).length } };
    if (avif && o.png) {
      const tmp = join(tmpdir(), `apollo-lab-${process.pid}-${o.width}.png`); writeFileSync(tmp, Buffer.from(o.png, 'base64'));
      const dst = join(outDir, `${name}-${o.width}.avif`); const [cmd, args] = avifArgs(avif, tmp, dst);
      const p = spawnSync(cmd, args, { encoding: 'utf8', timeout: 120000 });
      if (p.status === 0) { f.avif = dst; f.bytes.avif = readFileSync(dst).length; }
      rmSync(tmp, { force: true });
    }
    files.push(f);
  }
  return { width: r.width, height: r.height, files, avif: avif || null };
}

// Responsive widths for a slot: up to the native width, never past it.
export function widthsFor(native, { max = 2400 } = {}) {
  const steps = [640, 1024, 1600, 2400].filter((w) => w <= Math.min(native, max));
  if (!steps.length || steps[steps.length - 1] < Math.min(native, max)) steps.push(Math.min(native, max));
  return [...new Set(steps)];
}
